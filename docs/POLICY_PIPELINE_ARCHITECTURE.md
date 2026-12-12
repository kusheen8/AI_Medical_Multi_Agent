# Policy & Alert Pipeline Architecture Changes

This document records the architectural changes applied to streamline risk policy evaluation and caregiver alert dispatch so patient-facing analysis tasks complete promptly without blocking on external notification I/O.

---

## Problem Statement

Previously, `AnalysisWorker._process_task` executed policy evaluation and external notification dispatch synchronously **before** marking the task as `"completed"` in MongoDB:

1. **Blocking critical path:** Slow external SMTP handshakes (`GmailSmtpEmailProvider` taking ~13–28s per connection) blocked `task_queue.mark_done(...)`.
2. **Duplicate overlapping alerts:** Evaluating stacked `risk_threshold` rules (`critical`, `high`, `medium`), `emergency_pattern`, and `consecutive_high` rules emitted up to **3–4 separate alerts and sequential Gmail SMTP sends** for a single high-risk assessment (+63s extra latency).
3. **Sequential channel dispatch & receipt writes:** `CaregiverNotifier.dispatch` sent SMS, Email, and Push one after another, followed by sequential per-channel MongoDB `add_delivery_receipt` updates.
4. **Repeated MongoDB rule & history queries:** Every task re-queried `policy_rules` and each `consecutive_high` rule re-queried `medical_records`.

```mermaid
flowchart LR
    A["Groq + Ollama Analysis"] --> B["Update Medical Record"]
    B --> C["Query Policy Rules & Records (uncached)"]
    C --> D["Emit 3 Overlapping Alerts"]
    D --> E["3x Sequential SMTP/SMS/Push Sends (~63s)"]
    E --> F["mark_done() -> Frontend Timeout & Fallback"]
```

---

## Architectural Changes Implemented

### 1. Asynchronous Post-Completion Alert Pipeline (`AnalysisWorker`)
- **File:** [`backend/app/workers/analysis_worker.py`](../backend/app/workers/analysis_worker.py)
- `await self._queue.mark_done(...)` now executes **immediately** after local analysis completes and the medical record is updated.
- `_schedule_alert_evaluation(...)` schedules `_evaluate_and_alert(...)` on an async background task tracked in `self._background_alert_tasks`.
- `AnalysisWorker.stop()` calls `await self.drain_alerts(timeout=10.0)` so graceful shutdown waits for in-flight notifications without dropping alerts.
- Added per-task deduplication using `idempotency_key = f"task:{task_id}"` checked against `AlertRepository.find_by_idempotency_key(...)`.

### 2. Trigger Consolidation, Rule TTL Caching & History Pre-Fetch (`PolicyEngine`)
- **File:** [`backend/app/services/risk_policy/policy_engine.py`](../backend/app/services/risk_policy/policy_engine.py)
- **`consolidate_triggers(...)`:** Merges multiple overlapping triggers from a single clinical assessment into **one canonical `AlertTrigger`** with the highest severity (`critical > error > warning > info`), highest action (`escalate > alert > info`), unioned channels in canonical priority order (`sms`, `email`, `push`), and combined audit reasons. `evaluate(..., consolidate=False)` preserves full multi-trigger output when explicitly requested.
- **Active rule TTL cache:** Added `rule_cache_ttl` (default `30.0s`) and `invalidate_cache()` (invoked automatically by `seed_default_policies()`) to avoid querying `policy_rules` on every task.
- **Single consecutive-history pre-fetch:** When one or more `consecutive_high` rules are active, patient history is fetched once per `evaluate()` call using `max(consecutive_count) + 2` and shared across rules.

### 3. Concurrent Multi-Channel Dispatch & Tighter SMTP Timeout (`CaregiverNotifier`, `GmailSmtpEmailProvider`)
- **Files:** [`backend/app/services/notifications/caregiver_notifier.py`](../backend/app/services/notifications/caregiver_notifier.py), [`backend/app/services/notifications/providers/email_provider.py`](../backend/app/services/notifications/providers/email_provider.py)
- Replaced sequential `for channel in channels:` awaits in `CaregiverNotifier.dispatch()` with `asyncio.gather(...)`, bounding multi-channel dispatch latency to the slowest single channel while keeping `DeliveryReceipt` ordering aligned with `channels`.
- Reduced `GmailSmtpEmailProvider._send_sync()` socket timeout from `15s` to `10s`.

### 4. Atomic Batch Delivery Receipt & Status Persistence (`AlertRepository`)
- **File:** [`backend/app/db/repositories/alert_repository.py`](../backend/app/db/repositories/alert_repository.py)
- Added `AlertRepository.add_delivery_receipts(alert_id, receipts_data, status=...)` using MongoDB `$push: {"$each": ...}` + `$set: {"status": status}` so all channel receipts and final delivery state (`sent` / `failed`) persist in **one round-trip** instead of `N` sequential updates.

```mermaid
flowchart LR
    A["Groq + Ollama Analysis"] --> B["Update Medical Record"]
    B --> C["mark_done() (~15s total, UI receives Local Result)"]
    B -.->|"Async Background Task"| D["PolicyEngine (Cached Rules + 1 Consolidated Trigger)"]
    D --> E["Concurrent Dispatch (asyncio.gather across SMS/Email/Push)"]
    E --> F["1x Atomic Batch Receipt + Status Update"]
```
