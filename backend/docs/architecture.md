# Backend Architecture Overview

## System Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                         FastAPI Application                          │
│                                                                      │
│  CORS ─▶ SecurityHeaders ─▶ RateLimit ─▶ Audit ─▶ Correlation        │
│                                                                      │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │ API v1 Routers (/api/v1/...)                                   │  │
│  │ auth · patients · records · vitals · analysis · alerts ·       │  │
│  │ webhooks · audit · metrics · admin · health                    │  │
│  └───────────────┬────────────────────────────────┬───────────────┘  │
│                  │                                │                  │
│                  ▼                                ▼                  │
│        ┌──────────────────┐             ┌──────────────────┐         │
│        │  HealthService   │             │    TaskQueue     │         │
│        │  (10s TTL cache) │             │ (Mongo-backed)   │         │
│        └─────────┬────────┘             └─────────┬────────┘         │
│                  │                                │                  │
│     ┌────────────┼────────────┐                   ▼                  │
│     ▼            ▼            ▼         ┌──────────────────┐         │
│  MongoDB      Ollama         Groq       │  Worker Pool     │         │
│  (Async)      (HTTP)        (HTTP)      │  Analysis /      │         │
│                                         │  Summarization   │         │
│                                         └─────────┬────────┘         │
│                                                   │                  │
│                                                   ▼                  │
│                                         ┌──────────────────┐         │
│                                         │  PolicyEngine +  │         │
│                                         │CaregiverNotifier │         │
│                                         └──────────────────┘         │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Module Structure

| Package | Purpose |
|---|---|
| `app/api/v1/` | Versioned FastAPI routes, dependencies, auth guards, and global error handlers |
| `app/core/` | `config.py` (Pydantic settings), `logging.py` (`structlog` + PHI/secret scrubbing), `privacy.py` (de-identification & leak checks), `security.py` (JWT/bcrypt), `encryption.py` (Fernet), `rate_limiter.py`, `security_headers.py`, `audit.py`, `idempotency.py`, `tracing.py` (OTel) |
| `app/db/` | `AsyncMongoClient` abstraction (wrapping Motor with a clean PyMongo async migration path) and entity repositories |
| `app/models/` | Pydantic request/response and DB models (`patient`, `medical_record`, `vitals`, `alert`, `trace`, `user`, `policy_rule`, `audit_log`, `common`) |
| `app/services/coordinator/` | `GroqCoordinator` and prompt templates for non-PHI cloud reasoning traces |
| `app/services/local_agents/` | `OllamaClient`, `MedicalAnalyzer`, and `HistorySummarizer` for local PHI-safe inference |
| `app/services/queue/` | `TaskQueue`, `TaskSchema`, `RetryHandler`, and `DLQManager` |
| `app/services/risk_policy/` | `PolicyEngine` for evaluating clinical risk thresholds |
| `app/services/notifications/` | `CaregiverNotifier` with circuit breakers and providers (Gmail SMTP, SendGrid, Twilio, FCM) |
| `app/workers/` | `AnalysisWorker` and `SummarizationWorker` background loops |

---

## Hybrid PHI Boundary

1. **Before Cloud Calls**: `PrivacyFilter` (`app/services/privacy_filter.py`) uses `DeIdentifier` and `validate_cloud_payload` (`app/core/privacy.py`) to strip patient identifiers and reject any leaked PHI before calling `GroqCoordinator`.
2. **Local Execution**: `MedicalAnalyzer` and `HistorySummarizer` execute the returned `ReasoningTrace` locally using Ollama (`medgemma:4b`) against the patient's clinical record and vitals.
3. **Outbound Alerts**: Notification templates contain de-identified alert metadata (severity, trigger, age, risk tier, alert ID) rather than raw patient names or histories.
