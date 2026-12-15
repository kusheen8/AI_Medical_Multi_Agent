"""
Analysis worker — background executor for symptom analysis tasks.

Polls the task queue for ``symptom_analysis`` tasks and executes them
through the hybrid pipeline:
1. Generate reasoning trace via cloud coordinator (Groq, no PHI)
2. Execute trace locally against PHI via medical analyzer (MedGemma)
3. Store results in the medical record
4. Evaluate risk policies and trigger alerts if warranted
5. Store reasoning trace for audit trail

Error handling:
- Retry with exponential backoff (max 3 attempts)
- Dead-letter queue for permanently failed tasks
- Graceful shutdown: completes in-flight task before stopping
"""

import asyncio
import re
from typing import Any

import structlog

from app.db.repositories.alert_repository import AlertRepository
from app.db.repositories.medical_record_repository import MedicalRecordRepository
from app.db.repositories.patient_repository import PatientRepository
from app.db.repositories.trace_repository import TraceRepository
from app.db.repositories.vitals_repository import VitalsRepository
from app.models.alert import AlertStatus
from app.models.rag import RetrievedChunk
from app.services.coordinator.groq_coordinator import GroqCoordinator
from app.services.local_agents.medical_analyzer import MedicalAnalyzer, extract_specialist_focus
from app.services.local_agents.translator import LocalTranslator, detect_language
from app.services.metrics import MetricsCollector
from app.services.notifications.caregiver_notifier import CaregiverNotifier
from app.services.queue.task_queue import TaskQueue
from app.services.queue.task_schema import TaskCreate, TaskPriority, TaskType
from app.services.rag.indexer import RagIndexer
from app.services.rag.retriever import RagRetriever
from app.services.risk_policy.policy_engine import PolicyEngine

logger = structlog.get_logger(__name__)

_VITALS_QUERY_RE = re.compile(
    r"(?:\b(?:vitals?|blood\s*pressure|bp|heart\s*rate|pulse|spo2|oxygen|temperature|temp)\b|वाइटल्स|वॉइटल्स|ವೈಟಲ್ಸ್)",
    re.IGNORECASE,
)
_DEFAULT_VITALS_RAG_QUERY = "vitals blood pressure heart rate SpO2 temperature trend"


class AnalysisWorker:
    """Background worker that processes symptom analysis tasks.

    Continuously polls the task queue and executes the hybrid pipeline
    for each analysis task.

    Attributes:
        _queue: Task queue to poll.
        _coordinator: Cloud coordinator for reasoning trace generation.
        _analyzer: Local medical analyzer for PHI processing.
        _patient_repo: Repository for patient data access.
        _record_repo: Repository for medical record updates.
        _trace_repo: Repository for storing reasoning traces.
        _policy_engine: Risk policy engine for alert triggering.
        _notifier: Caregiver notification service.
        _alert_repo: Repository for alert persistence.
        _metrics: Metrics collector for observability.
        _running: Flag controlling the polling loop.
        _worker_id: Identifier for logging.
    """

    def __init__(
        self,
        worker_id: str,
        queue: TaskQueue,
        coordinator: GroqCoordinator,
        analyzer: MedicalAnalyzer,
        patient_repo: PatientRepository,
        record_repo: MedicalRecordRepository,
        trace_repo: TraceRepository,
        policy_engine: PolicyEngine | None = None,
        notifier: CaregiverNotifier | None = None,
        alert_repo: AlertRepository | None = None,
        metrics: MetricsCollector | None = None,
        vitals_repo: VitalsRepository | None = None,
        rag_retriever: RagRetriever | None = None,
        rag_indexer: RagIndexer | None = None,
        translator: LocalTranslator | None = None,
    ) -> None:
        self._worker_id = worker_id
        self._queue = queue
        self._coordinator = coordinator
        self._analyzer = analyzer
        self._patient_repo = patient_repo
        self._record_repo = record_repo
        self._trace_repo = trace_repo
        self._policy_engine = policy_engine
        self._notifier = notifier
        self._alert_repo = alert_repo
        self._metrics = metrics
        self._vitals_repo = vitals_repo
        self._rag_retriever = rag_retriever
        self._rag_indexer = rag_indexer
        self._translator = translator
        self._running = False
        self._current_task: asyncio.Task[None] | None = None
        self._background_alert_tasks: set[asyncio.Task[None]] = set()

    async def start(self) -> None:
        """Start the worker polling loop.

        Runs until ``stop()`` is called. Polls the queue with a 1-second
        timeout between checks.
        """
        self._running = True
        await logger.ainfo("worker_started", worker_id=self._worker_id)
        handled_types = {
            TaskType.SYMPTOM_ANALYSIS.value,
            TaskType.VITALS_ANALYSIS.value,
        }

        while self._running:
            try:
                task_doc = await self._queue.dequeue(
                    timeout=1.0,
                    task_types=handled_types,
                )
                if task_doc is None:
                    continue

                if task_doc.get("task_type") not in handled_types:
                    continue

                await self._process_task(task_doc)

            except asyncio.CancelledError:
                await logger.ainfo("worker_cancelled", worker_id=self._worker_id)
                break
            except Exception:
                await logger.aerror(
                    "worker_poll_error",
                    worker_id=self._worker_id,
                    exc_info=True,
                )
                await asyncio.sleep(1)

        await logger.ainfo("worker_stopped", worker_id=self._worker_id)

    async def drain_alerts(self, timeout: float = 10.0) -> None:
        """Wait briefly for in-flight background alert dispatch tasks to finish."""
        pending = list(self._background_alert_tasks)
        if not pending:
            return
        try:
            await asyncio.wait_for(
                asyncio.gather(*pending, return_exceptions=True),
                timeout=timeout,
            )
        except asyncio.TimeoutError:
            await logger.awarning(
                "alert_drain_timeout",
                worker_id=self._worker_id,
                pending_count=len(self._background_alert_tasks),
            )

    async def stop(self) -> None:
        """Gracefully stop the worker.

        Sets the running flag to False and drains in-flight background alert tasks.
        """
        self._running = False
        await self.drain_alerts()
        await logger.ainfo("worker_stopping", worker_id=self._worker_id)

    def _schedule_alert_evaluation(
        self,
        *,
        task_id: str,
        patient_id: str,
        patient_doc: dict[str, Any],
        risk_level: str,
        symptoms: str,
        analysis_result: dict[str, Any],
    ) -> None:
        """Schedule policy evaluation & caregiver dispatch without blocking task completion."""
        if self._policy_engine is None or self._alert_repo is None:
            return

        alert_task = asyncio.create_task(
            self._evaluate_and_alert(
                task_id=task_id,
                patient_id=patient_id,
                patient_doc=patient_doc,
                risk_level=risk_level,
                symptoms=symptoms,
                analysis_result=analysis_result,
            )
        )
        self._background_alert_tasks.add(alert_task)
        alert_task.add_done_callback(self._background_alert_tasks.discard)

    async def _retrieve_context(self, patient_id: str, query: str) -> list[RetrievedChunk]:
        """Safely retrieve local RAG context without impacting analysis reliability."""
        if self._rag_retriever is None or not query.strip():
            return []
        try:
            return await self._rag_retriever.retrieve(patient_id=patient_id, query=query)
        except Exception as exc:
            await logger.awarning(
                "rag_retrieval_skipped",
                worker_id=self._worker_id,
                patient_id=patient_id,
                error=str(exc),
            )
            return []

    async def _schedule_record_reindex(self, patient_id: str, record_id: str) -> None:
        """Enqueue low-priority RAG re-indexing after a medical record update."""
        if self._rag_indexer is None and self._rag_retriever is None:
            return
        try:
            await self._queue.enqueue(
                TaskCreate(
                    task_type=TaskType.RAG_INDEX,
                    patient_id=patient_id,
                    payload={"source_type": "medical_record", "record_id": record_id},
                    priority=TaskPriority.LOW,
                )
            )
        except Exception as exc:
            await logger.awarning(
                "rag_reindex_enqueue_failed",
                worker_id=self._worker_id,
                patient_id=patient_id,
                record_id=record_id,
                error=str(exc),
            )

    async def _process_task(self, task_doc: dict[str, Any]) -> None:
        """Process a single symptom analysis task.

        Pipeline:
        1. Fetch patient data
        2. Generate reasoning trace via coordinator
        3. Execute analysis via local analyzer
        4. Store trace and update medical record
        5. Evaluate risk policies and trigger alerts
        6. Mark task as done

        Args:
            task_doc: The task document from MongoDB.
        """
        task_id = str(task_doc["_id"])
        patient_id = task_doc["patient_id"]
        task_type = task_doc.get("task_type", TaskType.SYMPTOM_ANALYSIS.value)
        payload = task_doc.get("payload", {}) or {}
        raw_symptoms = payload.get("symptoms", "")
        raw_question = payload.get("question")
        raw_focus = payload.get("specialist_focus")
        requested_lang = payload.get("language")
        symptoms, specialist_focus = extract_specialist_focus(raw_symptoms, raw_focus)
        question, specialist_focus = extract_specialist_focus(raw_question, specialist_focus)

        target_lang = detect_language(symptoms or question, requested_lang)
        if self._translator is not None:
            if symptoms:
                symptoms, detected_sym_lang = await self._translator.to_english(
                    symptoms, requested_lang
                )
                if detected_sym_lang != "en":
                    target_lang = detected_sym_lang
            if question:
                question, detected_q_lang = await self._translator.to_english(
                    question, requested_lang
                )
                if detected_q_lang != "en":
                    target_lang = detected_q_lang

        await logger.ainfo(
            "task_processing_started",
            worker_id=self._worker_id,
            task_id=task_id,
            task_type=task_type,
            patient_id=patient_id,
        )

        try:
            # Step 1: Fetch patient
            patient_doc = await self._patient_repo.get_by_id(patient_id)

            if task_type == TaskType.VITALS_ANALYSIS.value:
                vitals_history: list[dict[str, Any]] = []
                if self._vitals_repo is not None:
                    vitals_page = await self._vitals_repo.list_by_patient_id(
                        patient_id=patient_id, page=1, page_size=10
                    )
                    vitals_history = vitals_page.get("items", [])

                rag_query = (
                    f"{question} {_DEFAULT_VITALS_RAG_QUERY}".strip()
                    if question
                    else _DEFAULT_VITALS_RAG_QUERY
                )
                trace_coro = self._coordinator.generate_reasoning_trace(
                    task_type="vitals_analysis",
                    patient_doc=patient_doc,
                    history_count=len(vitals_history),
                )
                if self._rag_retriever is not None:
                    trace_data, retrieved_chunks = await asyncio.gather(
                        trace_coro,
                        self._retrieve_context(patient_id, rag_query),
                    )
                else:
                    trace_data = await trace_coro
                    retrieved_chunks = []

                trace_data["task_id"] = task_id
                trace_data["patient_id"] = patient_id
                trace_doc = await self._trace_repo.create_trace(trace_data)
                trace_id = str(trace_doc["_id"])

                analyze_kwargs: dict[str, Any] = {
                    "trace": trace_data,
                    "patient_doc": patient_doc,
                    "vitals_history": vitals_history,
                }
                if question:
                    analyze_kwargs["question"] = question
                if specialist_focus:
                    analyze_kwargs["specialist_focus"] = specialist_focus
                if retrieved_chunks:
                    analyze_kwargs["retrieved_context"] = retrieved_chunks
                result = await self._analyzer.analyze(**analyze_kwargs)
                alert_context = f"Vitals trend analysis ({len(vitals_history)} readings)"
            else:
                wants_vitals = bool(symptoms and _VITALS_QUERY_RE.search(symptoms))
                recent_vitals: list[dict[str, Any]] | None = None
                if wants_vitals and self._vitals_repo is not None:
                    vitals_page = await self._vitals_repo.list_by_patient_id(
                        patient_id=patient_id, page=1, page_size=10
                    )
                    recent_vitals = vitals_page.get("items", [])

                # Step 2: Run cloud coordinator + local RAG retrieval concurrently
                trace_coro = self._coordinator.generate_reasoning_trace(
                    task_type="symptom_analysis",
                    patient_doc=patient_doc,
                    symptoms=symptoms,
                )
                rag_query = (
                    f"{symptoms} {_DEFAULT_VITALS_RAG_QUERY}".strip()
                    if wants_vitals
                    else symptoms
                )
                if self._rag_retriever is not None and rag_query:
                    trace_data, retrieved_chunks = await asyncio.gather(
                        trace_coro,
                        self._retrieve_context(patient_id, rag_query),
                    )
                else:
                    trace_data = await trace_coro
                    retrieved_chunks = []

                # Step 3: Store reasoning trace
                trace_data["task_id"] = task_id
                trace_data["patient_id"] = patient_id
                trace_doc = await self._trace_repo.create_trace(trace_data)
                trace_id = str(trace_doc["_id"])

                # Step 4: Execute local analysis (with PHI + retrieved local context)
                analyze_kwargs = {
                    "trace": trace_data,
                    "patient_doc": patient_doc,
                    "symptoms": symptoms,
                }
                if recent_vitals is not None:
                    analyze_kwargs["vitals_history"] = recent_vitals
                    analyze_kwargs["question"] = symptoms
                if specialist_focus:
                    analyze_kwargs["specialist_focus"] = specialist_focus
                if retrieved_chunks:
                    analyze_kwargs["retrieved_context"] = retrieved_chunks
                result = await self._analyzer.analyze(**analyze_kwargs)

                # Step 5: Update medical record with analysis results
                records = await self._record_repo.list_by_patient_id(
                    patient_id=patient_id, page=1, page_size=1
                )
                if records.get("items"):
                    record_id = str(records["items"][0]["_id"])
                    await self._record_repo.update(
                        record_id,
                        {
                            "entities": result.entities,
                            "analysis_result": result.analysis_text,
                            "analysis_source": "ai",
                            "risk_level": result.risk_level,
                        },
                    )
                    await self._schedule_record_reindex(patient_id, record_id)
                alert_context = symptoms

            # Step 5: Translate patient-facing response at output boundary (keeping internal records & alerts in English)
            final_result = result
            if self._translator is not None and target_lang in {"hi", "kn"}:
                final_result = await self._translator.from_english_analysis(result, target_lang)

            # Mark task done BEFORE dispatching caregiver notifications so external
            # SMTP/SMS/Push latency never delays analysis completion or triggers UI timeouts
            await self._queue.mark_done(
                task_id=task_id,
                result=final_result.to_dict(),
                trace_id=trace_id,
            )

            # Step 6: Evaluate risk policies and dispatch consolidated alerts asynchronously
            self._schedule_alert_evaluation(
                task_id=task_id,
                patient_id=patient_id,
                patient_doc=patient_doc,
                risk_level=result.risk_level,
                symptoms=alert_context,
                analysis_result=result.to_dict(),
            )

            await logger.ainfo(
                "task_processing_completed",
                worker_id=self._worker_id,
                task_id=task_id,
                risk_level=result.risk_level,
            )

        except Exception as exc:
            await logger.aerror(
                "task_processing_failed",
                worker_id=self._worker_id,
                task_id=task_id,
                error=str(exc),
                exc_info=True,
            )
            retried = await self._queue.mark_failed(task_id, str(exc))
            if not retried:
                await logger.awarning(
                    "task_sent_to_dlq",
                    worker_id=self._worker_id,
                    task_id=task_id,
                )

    async def _evaluate_and_alert(
        self,
        patient_id: str,
        patient_doc: dict[str, Any],
        risk_level: str,
        symptoms: str,
        analysis_result: dict[str, Any],
        task_id: str | None = None,
    ) -> None:
        """Evaluate risk policies, consolidate overlapping triggers, and dispatch alerts.

        Runs asynchronously after the analysis task is marked complete so caregiver
        notification I/O never blocks client-facing response times.
        """
        if self._policy_engine is None or self._alert_repo is None:
            return

        try:
            raw_triggers = await self._policy_engine.evaluate(
                patient_id=patient_id,
                risk_level=risk_level,
                symptoms=symptoms,
                analysis_result=analysis_result,
            )

            if not raw_triggers:
                return

            # Consolidate overlapping rules for one clinical event into a single alert/email
            triggers = PolicyEngine.consolidate_triggers(raw_triggers)

            for trigger in triggers:
                if trigger.dry_run:
                    await logger.ainfo(
                        "alert_dry_run",
                        worker_id=self._worker_id,
                        patient_id=patient_id,
                        rule_name=trigger.rule_name,
                        severity=trigger.severity,
                        reason=trigger.reason,
                    )
                    continue

                idempotency_key = f"task:{task_id}" if task_id else None
                if idempotency_key:
                    existing = await self._alert_repo.find_by_idempotency_key(idempotency_key)
                    if isinstance(existing, dict):
                        await logger.ainfo(
                            "alert_deduplicated_by_task",
                            worker_id=self._worker_id,
                            task_id=task_id,
                            alert_id=str(existing.get("_id", "")),
                        )
                        continue

                # Create alert
                from datetime import datetime, timezone

                now = datetime.now(timezone.utc)
                alert_doc = {
                    "patient_id": patient_id,
                    "severity": trigger.severity,
                    "trigger": trigger.reason,
                    "channels": trigger.channels,
                    "status": "pending",
                    "delivery_receipts": [],
                    "idempotency_key": idempotency_key,
                    "acknowledged_at": None,
                    "acknowledged_by": None,
                    "created_at": now,
                    "updated_at": now,
                }
                created = await self._alert_repo.create(alert_doc)
                alert_id = str(created["_id"])

                # Record metric
                if self._metrics:
                    self._metrics.record_alert_created(trigger.severity)

                await logger.ainfo(
                    "alert_created_by_policy",
                    worker_id=self._worker_id,
                    alert_id=alert_id,
                    patient_id=patient_id,
                    rule_name=trigger.rule_name,
                    severity=trigger.severity,
                )

                # Dispatch notifications concurrently across channels
                if self._notifier:
                    try:
                        # Build de-identified patient context
                        age = patient_doc.get("age", "unknown")
                        if age == "unknown" and patient_doc.get("dob"):
                            from datetime import date

                            try:
                                dob_str = patient_doc["dob"]
                                if isinstance(dob_str, str):
                                    dob = date.fromisoformat(dob_str)
                                    today = date.today()
                                    age = today.year - dob.year
                            except (ValueError, TypeError):
                                pass

                        patient_context = {
                            "age": age,
                            "risk_tier": risk_level,
                        }

                        receipts = await self._notifier.dispatch(
                            alert_doc={**alert_doc, "_id": created["_id"]},
                            patient_context=patient_context,
                        )

                        receipt_dicts = [
                            {
                                "channel": receipt.channel,
                                "status": receipt.status.value,
                                "attempted_at": (
                                    receipt.attempted_at.isoformat()
                                    if receipt.attempted_at
                                    else now.isoformat()
                                ),
                                "error": receipt.error,
                                "provider_response_code": getattr(
                                    receipt, "provider_response_code", None
                                ),
                                "provider_message_id": getattr(
                                    receipt, "provider_message_id", None
                                ),
                                "retry_count": 0,
                            }
                            for receipt in receipts
                        ]

                        if receipt_dicts:
                            any_sent = any(r.status == AlertStatus.SENT for r in receipts)
                            overall_status = (
                                AlertStatus.SENT.value if any_sent else AlertStatus.FAILED.value
                            )
                            await self._alert_repo.add_delivery_receipts(
                                alert_id,
                                receipt_dicts,
                                status=overall_status,
                            )
                    except Exception:
                        await logger.aerror(
                            "alert_dispatch_error",
                            worker_id=self._worker_id,
                            alert_id=alert_id,
                            exc_info=True,
                        )

        except Exception:
            await logger.aerror(
                "policy_evaluation_error",
                worker_id=self._worker_id,
                patient_id=patient_id,
                exc_info=True,
            )
