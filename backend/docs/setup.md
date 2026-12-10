# Backend Development Setup Guide

## Prerequisites

- **Python 3.10+**
- **MongoDB** — Atlas or local MongoDB instance
- **Ollama** — Local LLM runtime with `medgemma:4b` pulled
- **Groq API Key** — For the cloud reasoning coordinator

---

## Quick Start

### 1. Create Virtual Environment & Install Dependencies

```bash
cd backend
python -m venv .venv

# Windows
.venv\Scripts\activate

# macOS/Linux
source .venv/bin/activate

pip install --upgrade pip
pip install -r requirements.txt
```

### 2. Configure Environment

```bash
cp .env.example .env
```

Minimum required variables in `backend/.env`:
- `GROQ_API_KEY` — Groq API key for `GroqCoordinator`
- `MONGODB_URI` — MongoDB connection string
- `OLLAMA_BASE_URL` — Default `http://localhost:11434`
- `OLLAMA_MODEL` — Default `medgemma:4b`

Optional features in `.env.example` include Gmail SMTP / SendGrid alert credentials, `NOTIFICATION_DRY_RUN`, JWT auth (`REQUIRE_AUTH`), Fernet `FIELD_ENCRYPTION_KEY`, and OpenTelemetry tracing (`ENABLE_TRACING`).

### 3. Verify Ollama & MedGemma

```bash
ollama pull medgemma:4b
python test_medgemma.py
```

### 4. Run the API Server

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Verify health endpoints:
- `GET http://localhost:8000/api/v1/health`
- `GET http://localhost:8000/api/v1/health/dependencies`

---

## Running Tests & Quality Checks

```bash
cd backend

# Full test suite (unit, integration, security, privacy, chaos)
pytest -q

# Unit tests with coverage
pytest tests/unit -v --cov=app --cov-report=term-missing

# Linting, formatting, and type checking
flake8 app --max-line-length=120 --extend-ignore=E203,W503
black --check app tests
mypy app --ignore-missing-imports
```

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| `ModuleNotFoundError: app` | Ensure commands run from `backend/` |
| MongoDB connection timeout | Verify `MONGODB_URI` in `backend/.env` and network access |
| Ollama not reachable | Ensure `ollama serve` is running and `medgemma:4b` is pulled |
| `ValidationError` on startup | Check required env vars (`GROQ_API_KEY`, `MONGODB_URI`) in `backend/.env` |
