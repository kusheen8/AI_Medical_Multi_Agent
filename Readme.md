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
                              │         │
                              │         ▼
                              │    Local Ollama + MedGemma 4B (Symptom, Vitals, History + PHI)
                              │
                              └──▶ Risk PolicyEngine ──▶ CaregiverNotifier (Gmail SMTP / SendGrid / Twilio / FCM)
```

### Core Components
- **Cloud Coordinator (`GroqCoordinator`)**: Generates de-identified reasoning instructions via the Groq API (`GROQ_MODEL`). Raw PHI is stripped and validated before any cloud call.
- **Local Medical Agents (`MedicalAnalyzer`, `HistorySummarizer`)**: Execute reasoning traces locally against full patient context via Ollama (`medgemma:4b`).
- **Caregiver Alerts (`PolicyEngine` + `CaregiverNotifier`)**: Evaluates clinical risk rules and dispatches de-identified alerts with retry, exponential backoff, circuit breakers, and dead-letter queue recovery.
- **Persistence & Security**: MongoDB (via `AsyncMongoClient` abstraction), JWT auth + RBAC, field-level Fernet encryption, rate limiting, security headers, and audit logging.
- **Frontend (`frontend/`)**: React + Vite + Recharts SPA with patient, doctor, and admin portals, vitals logging, multi-agent chat (with offline/timeout fallback), medical record summaries, alert center, and SOS modal.

---

## Project Layout

```
AI_Medical_Multi_Agent/
├── backend/                 # FastAPI service, async workers, tests
│   ├── app/
│   │   ├── api/v1/          # REST endpoints (auth, patients, records, vitals, analysis, alerts, admin, health)
│   │   ├── core/            # Config, structlog logging, privacy/PHI filter, JWT security, encryption, tracing
│   │   ├── db/              # AsyncMongoClient & domain repositories
│   │   ├── models/          # Pydantic schemas
│   │   ├── services/        # Groq coordinator, Ollama local agents, policy engine, notifications, queue
│   │   └── workers/         # Background analysis & summarization workers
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
