# Multi-Agent Medical Support System (Hybrid AI Edition)

A **hybrid multi-agent healthcare coordination system** combining cloud reasoning with local medical inference, designed to assist **elderly and chronically ill patients** with privacy-first clinical guidance, vitals tracking, and caregiver alerts.

> **Disclaimer:** This project is for educational and research purposes only. Local medical analysis is performed by MedGemma and does not replace professional clinical judgment.

---

## Architecture & PHI Boundary

```
React SPA (frontend/) ──▶ FastAPI Backend (backend/)
                              │
                              ├──▶ PrivacyFilter (De-identification & PHI Scan)
                              │         │
                              │         ▼
                              │    Groq Cloud Coordinator (Reasoning Traces, no PHI)
                              │
                              ├──▶ Async TaskQueue & Workers
                              │         ├──▶ RagRetriever (Local CPU ONNX + Lexical Cache, parallel w/ Groq)
                              │         ├──▶ RagIndexingWorker (Async Record, PDF/Text & Vitals Indexing)
                              │         ▼
                              │    Local Ollama + MedGemma 4B (Symptom, Vitals, History + RAG + PHI)
                              │
                              └──▶ Risk PolicyEngine ──▶ CaregiverNotifier (Gmail SMTP / SendGrid / Twilio / FCM)
```

### Core Components
- **Cloud Coordinator (`GroqCoordinator`)**: Generates de-identified reasoning instructions via the Groq API (`GROQ_MODEL`). Raw PHI is stripped and validated before any cloud call.
- **Local Medical Agents (`MedicalAnalyzer`, `HistorySummarizer`, `translator.py`)**: Execute reasoning traces locally against full patient context via Ollama (`medgemma:4b`), grounded with top-k retrieved clinical snippets, patient-facing second-person responses, and additive `sources` citations. Non-English inputs (Hindi/Kannada) are translated to English at the local boundary so internal reasoning, RAG, and PHI processing remain in English before translating responses back.
- **Local RAG Pipeline (`app/services/rag/`)**: Privacy-preserving retrieval combining in-process CPU ONNX embeddings (`fastembed` / `BAAI/bge-small-en-v1.5`) with exact lexical overlap scoring and a bounded per-patient LRU+TTL cache (`RagRetriever`). Runs concurrently with `GroqCoordinator` via `asyncio.gather`, indexes `medical_records`, uploaded attachments (`txt`/`md`/`json`/`csv`/`pdf`), and longitudinal `vitals` summaries asynchronously via `RagIndexingWorker`, encrypts chunk text at rest with `FieldEncryptor`, and degrades automatically to lexical retrieval on timeout or unavailability.
- **Persistent Care Assistant Chats (`routes_chats.py`, `ChatRepository`)**: Stores and manages per-patient, per-specialist conversation threads in MongoDB (`POST /api/v1/chats`, `GET /api/v1/patients/{patient_id}/chats`, `DELETE /api/v1/patients/{patient_id}/chats`).
- **Caregiver Alerts (`PolicyEngine` + `CaregiverNotifier`)**: Evaluates clinical risk rules and dispatches de-identified alerts with retry, exponential backoff, circuit breakers, and dead-letter queue recovery.
- **Persistence & Security**: MongoDB (via `AsyncMongoClient` abstraction), JWT auth + RBAC, field-level Fernet encryption, rate limiting, security headers, and audit logging.
- **Frontend (`frontend/`)**: React + Vite + Recharts SPA with patient, doctor, and admin portals, vitals logging, persisted multi-agent chat (`ChatArea`) with RAG-aware vitals routing, record citations, and patient-friendly urgency labels, localized elderly voice assistant (`VoiceAssistantView`, `i18n.js`, `voiceService.js`) supporting English, Hindi (`hi-IN`), and Kannada (`kn-IN`), medical record summaries, alert center, and SOS modal.

---

## Project Layout

```
AI_Medical_Multi_Agent/
├── backend/                 # FastAPI service, async workers, tests
│   ├── app/
│   │   ├── api/v1/          # REST endpoints (auth, patients, records, vitals, chats, rag, analysis, alerts, admin, health)
│   │   ├── core/            # Config, structlog logging, privacy/PHI filter, JWT security, encryption, tracing
│   │   ├── db/              # AsyncMongoClient & domain repositories (including rag_chunks & chat_messages)
│   │   ├── models/          # Pydantic schemas
│   │   ├── services/        # Groq coordinator, Ollama local agents, local RAG pipeline, policy engine, notifications, queue
│   │   └── workers/         # Background analysis, summarization, and RAG indexing workers
│   ├── docs/                # Backend setup & architecture guides
│   └── tests/               # Unit, integration, security, privacy, chaos, and performance tests
├── frontend/                # React + Vite SPA
├── docs/                    # Compliance/security docs, archived phase plans, and academic report
├── docker-compose.yml       # Full-stack local container orchestration
└── AGENTS.md                # Contributor & repository conventions
```

---

## Quick Start

### Option A: Local Development

**Prerequisites:** Python 3.10+, Node.js, MongoDB (local or Atlas), Ollama, and a Groq API key.

1. **Start MongoDB & Local LLM (Ollama)** *(start these before the backend)*:
   - Ensure MongoDB is running locally (e.g., Windows `MongoDB` service on `localhost:27017`) or have a MongoDB Atlas URI ready.
   - Start Ollama and pull the local medical model:
     ```bash
     ollama serve
     ollama pull medgemma:4b
     ```

2. **Start the Backend** (see [backend/docs/setup.md](backend/docs/setup.md) for full details):
   ```bash
   cd backend
   python -m venv .venv
   .venv\Scripts\activate          # Windows (or source .venv/bin/activate on macOS/Linux)
   pip install -r requirements.txt
   cp .env.example .env            # Set GROQ_API_KEY, MONGODB_URI, OLLAMA_BASE_URL, OLLAMA_MODEL
   python test_medgemma.py         # Optional: verify Ollama + medgemma:4b connectivity
   python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
   ```
   Verify backend health:
   - Liveness: `http://localhost:8000/api/v1/health`
   - Dependencies (MongoDB, Ollama, Groq): `http://localhost:8000/api/v1/health/dependencies`
   - OpenAPI docs: `http://localhost:8000/docs`

3. **Start the Frontend**:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   - App URL: `http://localhost:5173/` (Vite proxies `/api` to `http://localhost:8000`; optionally configure `frontend/.env` with `VITE_API_BASE_URL` and `VITE_GROQ_API_KEY` for fallback chat).

4. **Expose Localhost via ngrok (Optional)**:
   ```bash
   ngrok http 5173
   ```
   - Exposes the Vite frontend (and its `/api` proxy to `localhost:8000`) over a public HTTPS URL for remote/mobile testing.

### Option B: Docker Compose

```bash
docker compose up --build
```
- Frontend: `http://localhost:3000`
- Backend API & OpenAPI docs: `http://localhost:8000/docs`

---

## RAG Pipeline & Chat Persistence Endpoints

- **Local RAG Endpoints** (patient-scoped via `require_patient_access`):
  - `POST /api/v1/rag/query` — Run low-latency local hybrid retrieval (`hybrid` / `lexical`) over a patient's indexed records, attachments, and vitals summary.
  - `POST /api/v1/rag/reindex/{patient_id}` — Enqueue an asynchronous full-corpus backfill/reindex (`202 Accepted`).
  - Optional `backend/.env` settings: `RAG_ENABLED`, `RAG_EMBEDDING_PROVIDER` (`fastembed` or `lexical`), `RAG_EMBEDDING_MODEL` (default `BAAI/bge-small-en-v1.5`), `RAG_CACHE_DIR`, `RAG_EMBEDDING_THREADS`, `RAG_TOP_K`, `RAG_MAX_CONTEXT_CHARS`, `RAG_RETRIEVAL_TIMEOUT_MS`.
- **Care Assistant Chat History Endpoints**:
  - `POST /api/v1/chats` — Persist a user or AI message for a patient's specialist thread.
  - `GET /api/v1/patients/{patient_id}/chats` — Fetch paginated chronological chat history (optional `agent_key` filter).
  - `DELETE /api/v1/patients/{patient_id}/chats` — Clear chat history for a patient (all or scoped by `agent_key`).

---

## Verification & Testing

```bash
# Backend
cd backend
pytest -q
flake8 app --max-line-length=120 --extend-ignore=E203,W503
black --check app tests
mypy app --ignore-missing-imports

# Frontend
cd frontend
npm run lint
npm run build
```

---

## Team
- Kusheen Dhar
- Rida Fatima
- Samim Kausar
- Pawan T Singh

## License
Academic coursework project — Developed at Nitte Meenakshi Institute of Technology.
