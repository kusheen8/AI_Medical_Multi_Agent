<div align="center">

# [UNIVERSITY NAME]
**[UNIVERSITY LOCATION / ADDRESS – PIN CODE]**

*(Insert University Logo Here)*

---

### A Technical Project Report & Synopsis on
# “A Privacy-Preserving Hybrid Multi-Agent Healthcare Coordination System for Elderly and Chronically Ill Patients”
*(AI Medical Multi-Agent System — Hybrid AI Edition)*

**Submitted for the Major Project Work – Phase 2 (Course Code: 22CSP82)**  
*(Academic Year 2025–2026)*

**Submitted by**

| Student Name | Registration / Roll Number (USN) |
| :--- | :--- |
| Kusheen Dhar | [USN / Roll No. 1] |
| Rida Fatima | [USN / Roll No. 2] |
| Samim Kausar | [USN / Roll No. 3] |
| Pawan Tanay Singh | [USN / Roll No. 4] |

**Under the Guidance of**  
**Dr. Uma R**  
Associate Professor  
Department of Computer Science and Engineering

*(Insert Institution / College Logo Here)*

**NITTE MEENAKSHI INSTITUTE OF TECHNOLOGY**  
Bengaluru, Karnataka – [Pin Code]

</div>

---

## Certificate

This is to certify that the Phase-2 project work entitled **“A Privacy-Preserving Hybrid Multi-Agent Healthcare Coordination System for Elderly and Chronically Ill Patients”** has been carried out by **Kusheen Dhar ([USN 1])**, **Rida Fatima ([USN 2])**, **Samim Kausar ([USN 3])**, and **Pawan Tanay Singh ([USN 4])**, bonafide students of **Nitte Meenakshi Institute of Technology**, in partial fulfillment of the requirements for the award of the degree of **Bachelor of Engineering** in the **Department of Computer Science and Engineering**, under **[University Name]**, during the academic year **2025–2026**.

The project report has been examined and approved as it meets the academic requirements specified under the curriculum of **Nitte Meenakshi Institute of Technology** for the said degree.

| Signature of the Guide | Signature of the HoD | Signature of the Principal |
| :---: | :---: | :---: |
| <br><br> | <br><br> | <br><br> |
| **Dr. Uma R**<br>Associate Professor<br>Nitte Meenakshi Institute of Technology | **[HoD Name]**<br>Professor and Head<br>Nitte Meenakshi Institute of Technology | **[Principal Name]**<br>Principal<br>Nitte Meenakshi Institute of Technology |

### External Viva-Voce

| Sl. No. | Name of Examiner | Signature with Date |
| :---: | :--- | :--- |
| 1. | ........................................................ | ........................................................ |
| 2. | ........................................................ | ........................................................ |

---

## Acknowledgement

The successful execution of our project has been a significant milestone, and we take this opportunity to express our heartfelt gratitude to all those who have supported and guided us throughout this journey.

We convey our deep appreciation to **[HoD Name]**, Head of the Department, **Department of Computer Science and Engineering**, for their constant encouragement, valuable guidance, and for fostering a vibrant learning environment. We extend our heartfelt thanks to our project guide, **Dr. Uma R**, Associate Professor, Department of Computer Science and Engineering, for their unwavering support, timely feedback, and insightful mentorship throughout the conceptualization and development of Major Project Phase-2 (`22CSP82`).

We are also indebted to our parents for their unconditional love, support, and encouragement throughout our academic journey at **Nitte Meenakshi Institute of Technology**. Finally, we express our sincere gratitude to our faculty coordinators, lab instructors, and peers for their continuous support.

**Kusheen Dhar ([USN 1])**  
**Rida Fatima ([USN 2])**  
**Samim Kausar ([USN 3])**  
**Pawan Tanay Singh ([USN 4])**  

**Place:** Bengaluru  
**Academic Year:** 2025–2026

---

## Declaration by Students

We, the undersigned students **Kusheen Dhar ([USN 1])**, **Rida Fatima ([USN 2])**, **Samim Kausar ([USN 3])**, and **Pawan Tanay Singh ([USN 4])**, hereby declare that we are fully aware of the project conduction procedures and evaluation rubrics as prescribed by the department. We understand that the project work will be evaluated through continuous assessment across the defined phases.

| Name of the Student | USN / Roll Number | Signature |
| :--- | :--- | :--- |
| Kusheen Dhar | [USN 1] | |
| Rida Fatima | [USN 2] | |
| Samim Kausar | [USN 3] | |
| Pawan Tanay Singh | [USN 4] | |

### Confirmation by Guide

I, **Dr. Uma R**, hereby declare that I shall guide the above-mentioned students in the project entitled **“A Privacy-Preserving Hybrid Multi-Agent Healthcare Coordination System for Elderly and Chronically Ill Patients”** and will ensure that the project work is carried out under my supervision and submitted as per the academic requirements for the academic year **2025–2026**.

<br>

**Signature of the Guide**

---

## Table of Contents

- [List of Tables](#list-of-tables)
- [List of Figures](#list-of-figures)
- [List of Abbreviations](#list-of-abbreviations)
- [1. Introduction to Major Project Phase-2](#1-introduction-to-major-project-phase-2)
- [2. Refined Problem Statement and Scope Freeze](#2-refined-problem-statement-and-scope-freeze)
- [3. Objectives of the Project Phase-2](#3-objectives-of-the-project-phase-2)
- [4. Architecture Refinement and Detailed Design](#4-architecture-refinement-and-detailed-design)
- [5. Functional Requirements for the System](#5-functional-requirements-for-the-system)
- [6. Non-Functional Requirements (NFR) for the System](#6-non-functional-requirements-nfr-for-the-system)
- [7. Implementation and Integration Details](#7-implementation-and-integration-details)
- [8. Deployability and Validation](#8-deployability-and-validation)
- [9. References](#9-references)
- [10. Annexures](#10-annexures)

---

## List of Tables

- **Table 2.1:** Phase-1 Findings and Phase-2 Enhancements
- **Table 4.1:** AI/ML Models Compared and Utilized in the System
- **Table 4.2:** End-to-End Technology Stack
- **Table 5.1:** Functional Requirements
- **Table 5.2:** Functional Test Scenarios
- **Table 6.1:** Non-Functional Requirements
- **Table 6.2:** Non-Functional Requirement Test Scenarios
- **Table 7.1:** Module-Wise Implementation of Functional Requirements
- **Table 7.2:** Implementation of Non-Functional Requirements
- **Table 7.3:** REST API Endpoints (`backend/app/api/v1/`)
- **Table 7.4:** Repository Directory Structure
- **Table 7.5:** Repository Activity Summary
- **Table 8.1:** Deployment Environment Details
- **Table 8.2:** Local Development vs. Deployed Containerized Environment
- **Table 8.3:** Functional Test Cases in Verified & Deployed Conditions
- **Table 8.4:** Non-Functional Test Cases in Verified & Deployed Conditions
- **Table 8.5:** Test Execution Summary
- **Table 8.6:** Evaluation Benchmark Summary (Documented in `report.tex`)
- **Table 8.7:** Model and Pipeline Evaluation Results (Documented in `report.tex`)
- **Table 10.1:** Deployment and Test Evidence

---

## List of Figures

- **Fig. 4.1:** Overall Four-Layer Hybrid System Architecture
- **Fig. 4.2:** Data Flow, PHI Boundary, and Processing Pipeline
- **Fig. 4.3:** Communication and Multi-Provider Integration Design
- **Fig. 4.4:** Containerized Deployment Architecture (`docker-compose.yml`)
- **Fig. 7.1:** Major Backend & Frontend Module Interaction Workflow
- **Fig. 7.2:** Sequence Diagram of Core Asynchronous Symptom Analysis & Alert Workflow
- **Fig. 8.1:** Logical Deployment Architecture
- **Fig. 8.2:** End-to-End Latency Profile Across Hybrid Pipeline Stages
- **Fig. 8.3:** Clinical Evaluation Metrics (Precision, Recall, F1-Score) Across Chronic Domains

---

## List of Abbreviations

| Abbreviation | Full Form |
| :--- | :--- |
| AES-GCM | Advanced Encryption Standard – Galois/Counter Mode |
| AI | Artificial Intelligence |
| API | Application Programming Interface |
| ASGI | Asynchronous Server Gateway Interface |
| CORS | Cross-Origin Resource Sharing |
| DLQ | Dead-Letter Queue |
| DOB | Date of Birth |
| FCM | Firebase Cloud Messaging |
| FR | Functional Requirement |
| GDPR | General Data Protection Regulation |
| HIPAA | Health Insurance Portability and Accountability Act |
| HITL | Human-in-the-Loop |
| HSTS | HTTP Strict Transport Security |
| JWT | JSON Web Token |
| LLM | Large Language Model |
| MAS | Multi-Agent System |
| ML | Machine Learning |
| MRN | Medical Record Number |
| NFR | Non-Functional Requirement |
| OTel | OpenTelemetry |
| OTLP | OpenTelemetry Protocol |
| PHI | Protected Health Information |
| PII | Personally Identifiable Information |
| PoC | Proof of Concept |
| RBAC | Role-Based Access Control |
| REST | Representational State Transfer |
| RPM | Remote Patient Monitoring |
| SMTP | Simple Mail Transfer Protocol |
| SOS | Emergency Distress Signal |
| SPA | Single-Page Application |
| SSN | Social Security Number |
| TC | Test Case |
| TLS | Transport Layer Security |
| TTL | Time to Live |
| VRAM | Video Random Access Memory |

---

## 1. Introduction to Major Project Phase-2

Elderly and chronically ill patients managing multi-morbid conditions—such as hypertension, type-2 diabetes mellitus, congestive heart failure, and chronic obstructive pulmonary disease (COPD)—require continuous physiological monitoring, longitudinal trend interpretation, and strict medication adherence. Conventional healthcare delivery remains largely episodic and reactive, leaving patients clinically unobserved for most of their daily lives outside hospital walls. While commercial Large Language Models (LLMs) offer strong conversational and clinical reasoning capabilities, transmitting unredacted clinical notes, demographic identifiers, and physiological histories directly to third-party cloud APIs introduces severe Protected Health Information (PHI) exposure risks under regulatory frameworks such as HIPAA and GDPR. Conversely, running large foundation models solely on consumer edge hardware is constrained by Video RAM (VRAM) limits, while rigid rule-based Remote Patient Monitoring (RPM) systems suffer from high false-alarm rates and poor geriatric accessibility.

The project, titled **“A Privacy-Preserving Hybrid Multi-Agent Healthcare Coordination System for Elderly and Chronically Ill Patients”**, addresses the tension between **cloud-scale AI reasoning** and **strict patient data sovereignty** by implementing a split-brain, privacy-first hybrid multi-agent architecture.

During **Major Project Phase-1**, a Proof-of-Concept (PoC) was developed to establish the feasibility of local clinical LLM inference and basic multi-agent interface prototyping. The Phase-1 implementation successfully completed:
- Local deployment and diagnostic benchmarking of **MedGemma-4B** (`medgemma:4b`) via **Ollama** (`backend/test_medgemma.py`), verifying medical Q&A and structured clinical entity extraction on local GPU hardware.
- Initial React/Vite patient interface prototyping (`frontend/src/`) with multi-agent persona chats (`SymptomBot`, `CardioAgent`, `PharmaBot`, `TriageAgent`, `NutriBot`, `MindAgent`) and multilingual support (English, Hindi, Kannada).
- Preliminary dependency compatibility analysis (`requirements.txt`, `Readme.md`).

In **Major Project Phase-2**, the validated PoC is extended into a complete, modular, testable, and containerized full-stack system organized around a 5-phase backend engineering roadmap (`PHASE_1_FOUNDATION.md` through `PHASE_5_HARDENING_COMPLIANCE.md`) plus post-phase service integrations. Key advancements in Phase-2 include:
- **Decoupled Hybrid Agent Pipeline (`backend/app/services/` & `backend/app/workers/`):** A cloud-hosted Coordinator Agent (`GroqCoordinator`, migrated from Google Gemini to Groq's `meta-llama/llama-4-scout-17b-16e-instruct` in commits `58d1262` and `4019e8d`) generates non-sensitive *Reasoning Traces* strictly from de-identified context (`PrivacyFilter` / `DeIdentifier` / `PHIScanner`), while edge-resident local agents (`MedicalAnalyzer` and `HistorySummarizer`) execute clinical reasoning against full PHI via Ollama (`medgemma:4b`).
- **Asynchronous Backend API & Persistence (`backend/app/api/v1/` & `backend/app/db/`):** A FastAPI service offering 38 REST endpoints covering authentication, patient/record/vitals CRUD, asynchronous analysis submission (`202 Accepted`), MongoDB-backed priority `TaskQueue` with crash recovery, and immutable `AuditMiddleware`.
- **Proactive Risk Policy Engine & Resilient Alerting:** A deterministic `PolicyEngine` (`risk_threshold`, `emergency_pattern`, `consecutive_high`) coupled with `CaregiverNotifier` (Gmail SMTP, SendGrid, Twilio SMS, FCM Push), `CircuitBreaker` fault isolation, `NotificationRetryHandler` exponential backoff, `DLQManager`, and idempotency keys.
- **Security Hardening, Compliance & Containerization:** JWT RBAC (`patient`, `caregiver`, `doctor`, `admin`), Fernet field-level encryption (`FieldEncryptor`), sliding-window `RateLimitMiddleware`, `SecurityHeadersMiddleware`, OpenTelemetry tracing, Prometheus metrics, and multi-container Docker deployment (`docker-compose.yml`).

This report documents the refined problem statement and scope freeze, Phase-2 objectives, detailed multi-layer architecture, functional and non-functional requirements, module-wise implementation and REST API integration, and deployment and validation results.

---

## 2. Refined Problem Statement and Scope Freeze

### 2.1 Original Problem Statement
Elderly and chronically ill patients require continuous health tracking, timely symptom interpretation, and reliable caregiver escalation, yet sharing raw medical histories and personally identifiable data with cloud-hosted LLMs compromises patient privacy and regulatory compliance. The original problem identified in Phase-1 was to design an assistive multi-agent healthcare platform capable of combining cloud-scale language reasoning with local, privacy-preserving clinical inference so that sensitive patient data never leaves the local trust boundary.

### 2.2 Major Learnings from Phase-1
1. **Local Quantized Inference Feasibility and Latency Constraints:** Testing `medgemma:4b` via Ollama (`backend/test_medgemma.py`, verified in `medgemma_test_20261116_045952.log`) demonstrated that a 3.9B–4B clinical model runs accurately on consumer hardware, but cold model loading (19.03 s load time in a 31.20 s first-call execution; 2.64 s warm entity extraction) makes synchronous HTTP request/response execution unsuitable for web clients. This directly drove the Phase-2 adoption of an asynchronous `202 Accepted` queue-and-worker architecture.
2. **Need for Mathematical and Programmatic PHI Boundaries:** Prompt-level instructions alone cannot prevent accidental PHI leakage. A deterministic preprocessing and egress-gating pipeline (`DeIdentifier`, `PHIScanner`, `validate_cloud_payload`) is essential before any payload exits the local host to a cloud coordinator.
3. **Resilience Against Cloud/Provider Failures & Motor Deprecation:** External cloud LLM APIs and notification gateways experience rate limits and transient outages, requiring circuit breakers, retries, and dead-letter queues. Additionally, because the `motor` MongoDB async driver is deprecated (scheduled removal May 14, 2026), Phase-2 introduced `AsyncMongoClient` (`backend/app/db/client.py`) to isolate driver calls for a clean migration path to native PyMongo async.
4. **Role-Specific Clinical Workflows & Real-Time Vitals:** A patient-only mock UI is insufficient for real clinical coordination; Phase-2 expanded the frontend into a role-gated portal (`Patient`, `Doctor`, `Admin`) backed by persistent MongoDB collections, live vitals charting, and real-time SOS/caregiver email alerting.

### 2.3 Phase-1 Findings and Phase-2 Enhancements

| Phase-1 Finding | Phase-2 Enhancement (Implemented) | Reason for the Enhancement |
| :--- | :--- | :--- |
| Prototype consisted of standalone frontend mock data (`mockData.js`) and a local Ollama script (`test_medgemma.py`). | Full asynchronous FastAPI backend (`backend/app/`) with MongoDB persistence, 8 domain repositories, and `apiService.js` frontend integration. | Convert the isolated PoC into an end-to-end, persistent, multi-role web application with offline fallback. |
| Synchronous LLM calls blocked execution during model cold-start (> 30 s) and inference. | `TaskQueue` (`asyncio.PriorityQueue` + MongoDB `tasks` collection), `AnalysisWorker`, `SummarizationWorker`, and `202 Accepted` polling endpoints. | Decouple HTTP intake from LLM inference latency, prevent timeouts, and support crash recovery (`recover_pending`). |
| Cloud LLM prompts lacked a formal programmatic gate against PHI leakage. | `PrivacyFilter` (`DeIdentifier` + `PHIScanner` + `PHILeakageError`) plus `SensitiveDataFilter` in `structlog`. | Guarantee zero direct PHI (names, SSN, DOB, phone, email, MRN, ZIP, raw symptoms) reaches cloud APIs or logs. |
| No automated alerting, retry, or delivery tracking for high-risk symptoms. | `PolicyEngine`, `CaregiverNotifier`, `GmailSmtpEmailProvider`, `CircuitBreaker`, `NotificationRetryHandler`, `DLQManager`, and webhooks. | Ensure critical clinical risks trigger reliable, deduplicated, auditable multi-channel caregiver notifications. |
| Gemini SDK deprecation / quota limits and lack of security controls. | Migrated cloud coordinator to `GroqCoordinator` (`groq` SDK), added JWT RBAC, Fernet field encryption, rate limiting, security headers, and Docker Compose. | Achieve faster cloud trace routing, HIPAA/GDPR-aligned defense-in-depth, and reproducible containerized deployment. |

*Table 2.1: Phase-1 findings and Phase-2 enhancements*

### 2.4 Final Scope Freeze
The final Phase-2 project scope is bounded as follows:
- **In-Scope:**
  - Multi-role web portal (`Patient`, `Doctor`, `Admin`) in React 19 + Vite (`frontend/`) with multilingual UI (`English`, `Hindi`, `Kannada`), interactive vitals logging/charting, AI multi-agent chat, medical records management, alert center, and SOS emergency dispatch.
  - FastAPI REST backend (`backend/app/`) with 38 API endpoints, Pydantic v2 validation, MongoDB persistence across 13 collections, and automated index creation.
  - Hybrid multi-agent pipeline: `PrivacyFilter` + `GroqCoordinator` (cloud non-PHI reasoning traces) + `MedicalAnalyzer` & `HistorySummarizer` (local Ollama `medgemma:4b` PHI inference) + `AnalysisWorker` / `SummarizationWorker`.
  - Deterministic `PolicyEngine` (`risk_threshold`, `emergency_pattern`, `consecutive_high`) and `CaregiverNotifier` (real Gmail SMTP email delivery via `GmailSmtpEmailProvider` and standalone `scripts/nodemailer_alerts`, plus Twilio SMS, SendGrid, and FCM adapters with circuit breakers and DLQ).
  - Security & observability suite: JWT auth with token blacklist, RBAC, Fernet field encryption (`FieldEncryptor`), `AuditMiddleware`, `RateLimitMiddleware`, `SecurityHeadersMiddleware`, Prometheus `/api/v1/metrics`, OpenTelemetry OTLP instrumentation, Dockerfiles, and 436 automated tests across unit, integration, security, privacy, and chaos suites.
- **Out-of-Scope / Limitations:**
  - Intended strictly for academic research and assistive clinical decision support; **not certified as a medical device** and must not replace licensed clinical diagnosis or emergency dispatch (`911`/`108`).
  - Live BLE/IoT wearable hardware ingestion, voice ASR/TTS, and multi-node distributed Celery/Redis message brokering are outside the Phase-2 freeze.
  - Twilio SMS, SendGrid, and FCM adapters are implemented behind provider interfaces with dry-run/stub support; live external delivery in Phase-2 is wired for Gmail SMTP (via Google App Password).

---

## 3. Objectives of the Project Phase-2

- **Objective 1: Enforce a Zero-Leakage Hybrid PHI Boundary** – Design and enforce a programmatic de-identification and validation gate (`PrivacyFilter`, `DeIdentifier`, `PHIScanner`) that strips all 18-class direct/quasi-identifiers and raw clinical text prior to cloud coordinator calls, achieving 0% raw PHI transmission to external LLM APIs.
- **Objective 2: Deliver an Asynchronous Hybrid Multi-Agent Inference Pipeline** – Implement a decoupled `TaskQueue` and worker pool (`AnalysisWorker`, `SummarizationWorker`) integrating cloud reasoning trace generation (`GroqCoordinator`) with local edge clinical inference (`MedGemma-4B` via `OllamaClient`) over `202 Accepted` non-blocking APIs.
- **Objective 3: Implement Deterministic Risk Evaluation and Fault-Tolerant Caregiver Alerting** – Build a configurable `PolicyEngine` paired with `CaregiverNotifier`, `CircuitBreaker`, `NotificationRetryHandler`, idempotency deduplication, and `DLQManager` so high-risk or emergency symptom patterns reliably generate tracked caregiver alerts.
- **Objective 4: Harden Security, Compliance, and Observability** – Enforce defense-in-depth via JWT RBAC, token revocation blacklists, Fernet AES-based field-level encryption, immutable `AuditMiddleware`, security headers, sliding-window rate limiting, structured JSON logging with secret/JWT redaction, Prometheus metrics, and OpenTelemetry tracing.
- **Objective 5: Provide a Role-Based Geriatric-Accessible Frontend and Containerized Deployment** – Integrate a responsive React 19 SPA (`frontend/`) supporting Patient, Doctor, and Admin workflows (with graceful offline demo fallback) and package the full stack for reproducible container deployment via `docker-compose.yml`.

---

## 4. Architecture Refinement and Detailed Design

### 4.1 Overall System Architecture
The system follows a **layered, event-driven hybrid client-server architecture** (split-brain cloud/edge topology). This style was selected over monolithic cloud LLM or pure-edge architectures because it isolates PHI strictly within the local trust zone while delegating non-sensitive intent planning and multi-channel alerting to cloud-coupled services.

```mermaid
flowchart TD
    subgraph L1["Layer 1: Presentation Layer (React 19 + Vite / Nginx)"]
        UI_P["Patient Portal (Vitals, Symptoms, Chat, Alerts, SOS)"]
        UI_D["Doctor Dashboard (Patient Directory, Status, Prescriptions)"]
        UI_A["Admin Operation Center (Health, Metrics, Failed Alerts)"]
    end

    subgraph L2["Layer 2: API Gateway & Security Middleware (FastAPI)"]
        MW["CORS -> SecurityHeaders -> RateLimiter -> AuditMiddleware -> RequestCorrelation"]
        API["REST Routers (/api/v1/auth, patients, records, vitals, analyze, alerts, webhooks, admin, metrics, health)"]
    end

    subgraph L3["Layer 3: Hybrid Multi-Agent & Reliability Layer"]
        PF["PrivacyFilter (DeIdentifier + PHIScanner Gate)"]
        CC["Cloud Coordinator (GroqCoordinator: Llama-4 Scout)"]
        TQ["TaskQueue (PriorityQueue + MongoDB) & Workers"]
        LA1["Local MedicalAnalyzer (MedGemma-4B via Ollama)"]
        LA2["Local HistorySummarizer (MedGemma-4B via Ollama)"]
        PE["Risk PolicyEngine (Threshold / Pattern / Consecutive)"]
        CN["CaregiverNotifier + CircuitBreaker + Retry + DLQ"]
    end

    subgraph L4["Layer 4: Persistence & External Providers"]
        DB[("MongoDB (10 Collections + Fernet Field Encryption)")]
        EXT["External Channels (Gmail SMTP / SendGrid / Twilio / FCM)"]
    end

    UI_P & UI_D & UI_A -->|"HTTPS / REST + JWT Bearer"| MW --> API
    API -->|"Enqueue 202 / CRUD"| TQ
    API <-->|"Encrypted PHI & Audit"| DB
    TQ --> LA1 & LA2
    LA1 & LA2 -->|"De-identified Context"| PF -->|"Allowed Payload Only"| CC
    CC -->|"Reasoning Trace"| LA1 & LA2
    LA1 & LA2 <-->|"Full PHI Records"| DB
    LA1 --> PE --> CN --> EXT
    CN -->|"Receipts & DLQ"| DB
```
*Fig. 4.1: Overall System Architecture*

- **Layer 1 – Presentation Layer:** React 19 SPA served by Nginx (`frontend/Dockerfile`) with `AppContext` managing JWT tokens, role-based navigation (`patient`, `doctor`, `admin`), Recharts vitals visualization, SOS emergency modal, and a dual-path chat (`ChatArea.jsx`) that submits tasks to the backend and falls back cleanly to direct Groq/mock responses if Ollama/backend is unreachable.
- **Layer 2 – API Gateway & Security Layer:** FastAPI ASGI application (`backend/app/main.py`) enforcing middleware ordering (`CORSMiddleware` → `SecurityHeadersMiddleware` → `RateLimitMiddleware` → `AuditMiddleware` → `RequestCorrelationMiddleware`), Pydantic v2 schema validation, and global exception handlers.
- **Layer 3 – Hybrid Multi-Agent & Reliability Layer:** Coordinates de-identified cloud trace generation (`GroqCoordinator`), persistent priority task queuing (`TaskQueue`), local GPU clinical inference (`MedicalAnalyzer`, `HistorySummarizer`), deterministic policy evaluation (`PolicyEngine`), and fault-tolerant caregiver notification (`CaregiverNotifier`, `CircuitBreaker`, `DLQManager`).
- **Layer 4 – Data & External Provider Layer:** MongoDB document store accessed through `AsyncMongoClient` (`db/client.py`) and 8 repository classes, with `FieldEncryptor` (Fernet) for sensitive fields and external dispatch via `GmailSmtpEmailProvider`, `SendGridEmailProvider`, `TwilioSMSProvider`, and `FCMPushProvider`.

### 4.2 Software Architecture
The backend is modularized under `backend/app/` to separate concerns and allow independent unit/integration testing with mocked repositories and LLM clients:
- **`app/core/` (Cross-Cutting Concerns):** `config.py` (Pydantic `BaseSettings`), `logging.py` (`structlog` with `_filter_sensitive_data`), `privacy.py` (`DeIdentifier`, `PHIScanner`, `validate_cloud_payload`), `security.py` (JWT & bcrypt), `encryption.py` (`FieldEncryptor` / `MultiFernet`), `rate_limiter.py`, `security_headers.py`, `audit.py`, `idempotency.py`, `middleware.py`, and `tracing.py`.
- **`app/models/` (Domain Schemas):** Pydantic v2 create/update/DB/response models for `patient.py`, `medical_record.py`, `vitals.py`, `alert.py`, `trace.py`, `policy_rule.py`, `audit_log.py`, `user.py`, and `common.py` (`PyObjectId`, `TimestampMixin`).
- **`app/db/` (Data Access Layer):** `client.py` (`AsyncMongoClient` wrapping Motor for PyMongo-async migration readiness), `exceptions.py`, and 8 repositories (`patient_repository.py`, `medical_record_repository.py`, `vitals_repository.py`, `alert_repository.py`, `policy_repository.py`, `trace_repository.py`, `audit_repository.py`, `user_repository.py`, `idempotency_repository.py`).
- **`app/services/` (Business & Agent Logic):** `privacy_filter.py`, `coordinator/` (`groq_coordinator.py`, `prompts.py`), `local_agents/` (`ollama_client.py`, `medical_analyzer.py`, `history_summarizer.py`), `risk_policy/policy_engine.py`, `notifications/` (`caregiver_notifier.py` & `providers/`), `queue/` (`task_queue.py`, `task_schema.py`, `retry_handler.py`, `dlq_manager.py`), `circuit_breaker.py`, `health_service.py`, and `metrics.py`.
- **`app/workers/` (Background Execution):** `analysis_worker.py` and `summarization_worker.py`.
- **`app/api/v1/` (HTTP Presentation):** Route modules (`routes_auth.py`, `routes_patients.py`, `routes_records.py`, `routes_vitals.py`, `routes_analysis.py`, `routes_alerts.py`, `routes_webhooks.py`, `routes_admin.py`, `routes_audit.py`, `routes_health.py`, `routes_metrics.py`), `auth_dependencies.py`, `dependencies.py`, and `error_handlers.py`.

### 4.3 Hardware Architecture
The system is purely software-based and does not require custom embedded sensors in Phase-2; instead, it relies on standard workstation/server compute to host the local quantized clinical LLM alongside the web stack:
- **Local Edge / Inference Node (Development & Evaluation Target from `report.tex` & `Readme.md`):**
  - **GPU:** NVIDIA GeForce RTX 3070 Ti (8 GB VRAM) or equivalent CUDA/Apple Silicon accelerator capable of holding `medgemma:4b` in `Q4_K_M` 4-bit GGUF quantization (~2.49 GB weights + KV cache) entirely in VRAM without host RAM paging.
  - **CPU & RAM:** Multi-core x86_64 CPU (e.g., AMD Ryzen 7 5800X) with 16–32 GB DDR4 RAM to run FastAPI, Nginx, and Ollama concurrently.
- **Containerized Runtime:** Linux/Windows Docker Desktop host running `ai_medical_backend` (`python:3.11-slim`, port 8000) and `ai_medical_frontend` (`nginx:1.27-alpine`, port 3000), bridging to host Ollama on `http://host.docker.internal:11434`.

### 4.4 Data Flow and Processing Pipeline
Raw patient inputs never cross the external network boundary to cloud LLM APIs:
1. **Intake & Validation:** Client submits symptoms (`POST /api/v1/analyze/symptoms`), vitals (`POST /api/v1/vitals`), or history query (`POST /api/v1/analyze/history`). FastAPI validates Pydantic schemas, logs audit metadata (`AuditMiddleware` for patient/record paths), persists the task in MongoDB (`tasks` collection), and immediately returns `202 Accepted` with a `task_id`.
2. **De-Identification Gate ($\mathcal{D}$ & $\mathcal{S}$):** `AnalysisWorker` dequeues the task, loads `patient_doc` locally from MongoDB, and invokes `PrivacyFilter.prepare_coordinator_context()`. `DeIdentifier` converts `dob` to a 10-year `age_bracket` (e.g., `40-49`), maps specific `conditions` to broad clinical categories (`endocrine`, `cardiovascular`, `respiratory`, `mental_health`, `musculoskeletal`, `renal`, `other`), counts medications, checks allergy boolean flag, and maps free-text symptoms into category tags (`symptoms_in_categories: ...`). `validate_cloud_payload()` runs `PHIScanner` regex checks; any detected SSN, phone, email, DOB, MRN, ZIP, or personal name raises `PHILeakageError` and aborts egress.
3. **Cloud Reasoning Trace Generation:** `GroqCoordinator` sends the de-identified prompt to Groq (`meta-llama/llama-4-scout-17b-16e-instruct`) with a 5 s timeout and up to 3 exponential-backoff retries, receiving a JSON *Reasoning Trace* (`instructions`, `allowed_data_classes`, `focus_areas`, 24-hour `expires_at`). The trace is persisted in `reasoning_traces` (with TTL auto-expiry).
4. **Local Clinical Inference (Edge PHI Zone):** `MedicalAnalyzer` (or `HistorySummarizer`) combines the *Reasoning Trace* with full local PHI (`patient_doc`, symptoms, or paginated records/vitals) and invokes `OllamaClient` (`medgemma:4b`) locally, producing structured JSON (`entities`, `risk_level`, `recommendations`, `analysis_text`).
5. **Persistence, Policy Evaluation & Alerting:** `AnalysisWorker` updates the patient's latest medical record, passes `risk_level` and `symptoms` through `PolicyEngine.evaluate()`, creates alerts in MongoDB if triggered, and dispatches sanitized notifications (only age + risk tier + trigger reason, zero patient name/PII) through `CaregiverNotifier`.

```mermaid
flowchart LR
    P["Raw Patient + Symptoms (PHI)"] -->|"Step 1: DeIdentifier"| D["De-identified Context (Age Bracket, Condition Cats, Symptom Cats)"]
    D -->|"Step 2: PHIScanner Gate"| G{"PHI Detected?"}
    G -->|"Yes"| BLK["Raise PHILeakageError (Block Egress)"]
    G -->|"No"| GROQ["Cloud GroqCoordinator (Reasoning Trace JSON)"]
    GROQ -->|"Trace (No PHI)"| LOCAL["Local MedicalAnalyzer / HistorySummarizer (MedGemma-4B via Ollama)"]
    P -->|"Full Local PHI"| LOCAL
    LOCAL -->|"Entities + Risk Level + Recommendations"| PE["Risk PolicyEngine"]
    PE -->|"High/Critical/Emergency"| CN["CaregiverNotifier (Sanitized Alert -> Email/SMS/Push)"]
    LOCAL -->|"Store Result"| DB[("MongoDB")]
```
*Fig. 4.2: Data Flow and Processing Pipeline*

### 4.5 AI / Machine Learning Model Design

| Model / Engine | Family / Type | Input Representation | Primary Purpose |
| :--- | :--- | :--- | :--- |
| **MedGemma-4B (`medgemma:4b`, 3.9B params, Q4_K_M)** | Medical Domain LLM (Gemma-based, local via Ollama) | Structured clinical prompt containing Reasoning Trace + unredacted local PHI (age, sex, conditions, medications, allergies, symptoms/vitals/history) | Local clinical entity extraction, symptom triage, risk tier classification (`low`/`medium`/`high`/`critical`), longitudinal history summarization |
| **Llama-4 Scout (`meta-llama/llama-4-scout-17b-16e-instruct`)** | Cloud Reasoning LLM (Groq API, `GroqCoordinator`) | Strictly de-identified metadata JSON (`age_bracket`, `condition_categories`, `sex`, `medication_count`, `has_allergies`, `symptom_categories`) | Intent planning and structured *Reasoning Trace* generation (`instructions`, `allowed_data_classes`, `focus_areas`) |
| **GPT-OSS 120B (`openai/gpt-oss-120b`)** | Cloud Conversational LLM (Groq API, `frontend/src/services/groqService.js`) | Role-specific system prompt (`SymptomBot`, `CardioAgent`, `PharmaBot`, `TriageAgent`, `NutriBot`, `MindAgent`) + chat query | Direct frontend fallback chat when local backend/Ollama times out (>10 s) or is offline |
| **Deterministic Risk Policy Engine (`PolicyEngine`)** | Rule-Based Clinical Decision Engine | `risk_level`, raw `symptoms`, and recent patient record history | Deterministic trigger evaluation (`risk_threshold`, `emergency_pattern`, `consecutive_high`) for caregiver alerts |

*Table 4.1: AI/ML models compared and utilized in the system*

- **Mathematical Formulation of the PHI Boundary & Target Mapping:**
  Given a raw patient state tuple $P = \langle \mathcal{I}_{\text{PHI}}, \mathcal{M}_{\text{clin}}, \mathcal{V}_{\text{time}}, \mathcal{S}_{\text{curr}} \rangle$ (direct identifiers, clinical history, vitals, and symptoms), the `DeIdentifier` applies a lossy projection $\mathcal{D}(P) = \widetilde{P} = \langle \emptyset, \operatorname{Cat}(\mathcal{M}_{\text{clin}}), \operatorname{Agg}(\mathcal{V}_{\text{time}}), \operatorname{Mask}(\mathcal{S}_{\text{curr}}) \rangle$. The egress validator $\mathcal{S}(\widetilde{P})$ allows cloud transmission if and only if all regex detectors across SSN, phone, email, DOB, MRN, ZIP, and personal-name heuristics return empty matches. The cloud coordinator computes a reasoning trace $\mathcal{T} = f_{\text{Groq}}(\widetilde{P})$, and the local clinical model computes $\mathcal{A}_{\text{out}} = g_{\text{MedGemma}}(\mathcal{T}, P) = \langle \text{entities}, \text{risk\_level}, \text{recommendations}, \text{analysis\_text} \rangle$ entirely inside the edge boundary.
- **Inference & Fallback Workflow:**
  - `GroqCoordinator` invokes Groq chat completions at `temperature=0.2`, `max_tokens=1024`, timeout `COORDINATOR_TIMEOUT=5` s, with up to 3 retries (`2**attempt` backoff). JSON responses wrapped in markdown fences are stripped and parsed; unparseable responses fall back safely to wrapping raw text as instructions.
  - `OllamaClient` invokes local `AsyncClient.chat()` against `medgemma:4b` with `options={"num_predict": 2048}` and configurable timeout (`OLLAMA_TIMEOUT=10` s in `config.py`). `MedicalAnalyzer` and `HistorySummarizer` parse JSON outputs and fall back to regex/keyword extraction (`_extract_risk_from_text`) if the local model returns unstructured prose.
  - On the frontend (`ChatArea.jsx` + `apiService.js`), symptom submissions poll `GET /api/v1/analysis/{task_id}` every 1.5 s up to an `ollamaTimeoutMs` cap of 10 s before transparently failing over to `groqService.js` (`openai/gpt-oss-120b`), and finally to static `AGENT_RESPONSES` if offline.

### 4.6 Database and Data Storage Design
The system uses **MongoDB** (Atlas or local instance) accessed asynchronously via `AsyncMongoClient` (`backend/app/db/client.py`, wrapping Motor 3.7.1 with configurable pool sizes `MONGODB_MIN_POOL_SIZE=1`, `MONGODB_MAX_POOL_SIZE=10`). Thirteen collections and automated startup indexes (`_create_indexes` in `backend/app/main.py`) are provisioned:

1. **`patients`**: Patient demographics (`name`, `dob`, `sex`), `conditions`, `medications`, `allergies`, timestamps.
2. **`medical_records`** *(index: `patient_id`)*: Linked `patient_id`, `symptoms`, `entities`, `analysis_result`, `risk_level` (`low`/`medium`/`high`/`critical`).
3. **`vitals`** *(indexes: `patient_id`, `created_at`)*: Time-series snapshots (`heart_rate` 0–300 bpm, `blood_pressure_sys` 0–300, `blood_pressure_dia` 0–200, `spo2` 0–100%, `temperature` 70.0–110.0 °F).
4. **`tasks`** *(indexes: `status`, `created_at`, compound `(status, priority, created_at)`)*: Persistent async queue jobs (`task_type`, `payload`, `priority` 0–3, `retries`, `max_retries=3`, `result`, `error`, `trace_id`).
5. **`reasoning_traces`** *(indexes: `task_id`, `patient_id`, TTL index on `expires_at`)*: Ephemeral 24-hour coordinator reasoning traces (`instructions`, `allowed_data_classes`, `origin`).
6. **`alerts`** *(indexes: `patient_id`, sparse `idempotency_key`, `status`)*: Triggered caregiver alerts with `severity`, `channels`, `delivery_receipts[]`, `acknowledged_at`, `acknowledged_by`.
7. **`policy_rules`** *(indexes: unique `name`, `enabled`)*: Configurable risk rules (`condition_type`, `threshold_params`, `action`, `dry_run`, `version`).
8. **`notification_dlq`** *(indexes: `status`, `created_at`)*: Dead-letter queue entries for exhausted notification retries.
9. **`audit_logs`** *(indexes: `resource_id`, `user_id`, `timestamp`)*: Immutable PHI access records (`user_id`, `action`, `resource_type`, `resource_id`, `request_id`, `ip_address`).
10. **`users`** *(unique index: `email`)* & **`token_blacklist`** *(unique `jti`, TTL `expires_at`)* & **`idempotency_keys` / `idempotency_store`** *(unique `key`, TTL 24h)*.

Application-level field encryption is provided by `FieldEncryptor` (`backend/app/core/encryption.py`) using **Fernet (AES-128-CBC + HMAC-SHA256)** with `MultiFernet` key rotation and `enc::` prefixing to prevent double-encryption and support graceful unencrypted migration.

### 4.7 Communication and Integration Design
- **Frontend ↔ Backend:** JSON over HTTP/HTTPS REST (`apiService.js`) with `Authorization: Bearer <jwt>` headers, `X-Idempotency-Key` / `Idempotency-Key` headers on mutations, and `X-Request-ID` correlation headers.
- **Backend ↔ Queue/Workers:** In-process `asyncio.PriorityQueue` synchronized with MongoDB `tasks` collection; `AnalysisWorker` (default `WORKER_CONCURRENCY=2`) and `SummarizationWorker` (1 instance) poll with 1.0 s timeout.
- **Backend ↔ LLMs:** `AsyncGroq` HTTPS client (`groq>=0.5.0`) to Groq Cloud API; `ollama.AsyncClient` HTTP client (`ollama==0.6.1`) to local Ollama (`http://localhost:11434` or `http://host.docker.internal:11434`).
- **Backend ↔ Notification Channels & Webhooks:** Pluggable `NotificationProvider` interface (`GmailSmtpEmailProvider` over SSL port 465 / TLS via `asyncio.to_thread`, `SendGridEmailProvider`, `TwilioSMSProvider`, `FCMPushProvider`) plus inbound delivery status webhooks (`/api/v1/webhooks/sms-status`, `/email-status`, `/push-status`) with HMAC signature support.

```mermaid
flowchart LR
    FE["Frontend SPA (apiService.js)"] -->|"REST + JWT + Idempotency-Key"| BE["FastAPI API Gateway"]
    BE <-->|"AsyncMotor / PyMongo"| MDB[("MongoDB Atlas / Local")]
    BE <-->|"AsyncClient HTTP :11434"| OLL["Ollama (medgemma:4b)"]
    BE <-->|"AsyncGroq HTTPS (No PHI)"| GROQ["Groq Cloud API"]
    BE -->|"SMTP SSL :465"| GMAIL["Gmail SMTP Caregiver Alert"]
    EXT["Twilio / SendGrid / FCM"] -->|"POST /api/v1/webhooks/*-status"| BE
```
*Fig. 4.3: Communication and Integration Design*

### 4.8 Deployment Architecture
The application is packaged into two Docker images orchestrated by `docker-compose.yml`:
1. **`ai_medical_backend` (`backend/Dockerfile`):** Built on `python:3.11-slim`, runs as non-root `appuser` (`uid 1001`), exposes port `8000`, executes `uvicorn app.main:app --host 0.0.0.0 --port 8000`, and includes a Docker `HEALTHCHECK` probing `http://localhost:8000/api/v1/health` every 30 s. Uses `extra_hosts: host.docker.internal:host-gateway` so the container reaches Ollama running natively on the host GPU.
2. **`ai_medical_frontend` (`frontend/Dockerfile` + `frontend/nginx.conf`):** Multi-stage build (`node:20-alpine` builder compiling Vite bundle → `nginx:1.27-alpine` runtime serving static assets on port `80`, mapped to host `3000:80`). Configured with gzip compression, 1-year immutable asset caching, SPA `try_files $uri $uri/ /index.html` fallback, and Nginx security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`). Starts only after `backend` reports `service_healthy`.

```mermaid
flowchart TD
    USER["Patient / Doctor / Admin Browser"] -->|"HTTP :3000"| FE_C["Docker Container: ai_medical_frontend (Nginx 1.27-alpine :80)"]
    USER -->|"REST API :8000"| BE_C["Docker Container: ai_medical_backend (Python 3.11-slim / Uvicorn :8000)"]
    BE_C -->|"host.docker.internal:11434"| OLL_H["Host GPU Service: Ollama (medgemma:4b)"]
    BE_C -->|"HTTPS + TLS"| MDB_C["MongoDB Atlas / MongoDB Server"]
    BE_C -->|"HTTPS + TLS (De-identified)"| GROQ_C["Groq Cloud API"]
    BE_C -->|"SMTPS :465"| SMTP_C["Gmail SMTP Server"]
```
*Fig. 4.4: Deployment Architecture*

### 4.9 Design Decisions and Technical Trade-offs
- **Hybrid Split-Brain (Groq Coordinator + Local MedGemma) vs. Pure Cloud or Pure Edge:** Pure cloud exposes raw PHI; pure edge struggles with complex multi-task orchestration on 8 GB VRAM. Splitting trace generation (cloud) from clinical inference (local) guarantees zero PHI egress while keeping local GPU footprint at ~2.5 GB (`Q4_K_M`), at the trade-off of requiring a local Ollama runtime alongside internet access for the cloud coordinator.
- **Groq Migration vs. Google Gemini (`google-genai`):** Commits `58d1262` and `4019e8d` migrated the backend coordinator and frontend chat fallback from Gemini to Groq (`meta-llama/llama-4-scout-17b-16e-instruct` and `openai/gpt-oss-120b`) for lower inference latency and reliable free-tier rate limits. Trade-off: legacy references/packages (`@google/genai` in `frontend/package.json` and Gemini comments in docs) remain in the repository.
- **MongoDB-Backed `asyncio.PriorityQueue` vs. Celery/RabbitMQ:** Using an internal `asyncio.PriorityQueue` backed by MongoDB `tasks` persistence eliminates external broker operational overhead for single-node deployments while supporting priority ordering (`URGENT=0` to `LOW=3`) and startup crash recovery (`recover_pending()`). Trade-off: horizontal multi-container worker scaling would require migrating `TaskQueue` to Redis/RabbitMQ.
- **`AsyncMongoClient` Abstraction over Motor:** Wrapping Motor in `backend/app/db/client.py` isolates all driver-specific imports so the upcoming removal of Motor (May 14, 2026) only requires editing a single file to adopt PyMongo's native async API.
- **Non-Blocking `REQUIRE_AUTH` Flag for Development/Demo Ergonomics:** `Settings.REQUIRE_AUTH` defaults to `False` in development so demo roles and automated API integration tests operate seamlessly, while production checklists (`docs/DEPLOYMENT_CHECKLIST.md`) mandate `REQUIRE_AUTH=True`.

### 4.10 Technology Stack (End-to-End)

| Layer | Technology / Tool | Version / Configuration | Purpose |
| :--- | :--- | :--- | :--- |
| Programming Languages | Python, JavaScript (ES Modules) | Python 3.10–3.12 (Docker: 3.11-slim), Node 20 | Backend services, workers, tests, and React SPA |
| Frontend UI & Charts | React, React Router, Recharts, Vite | React `^19.2.4`, `react-router-dom ^7.14.0`, `recharts ^3.8.1`, Vite `^8.0.4` | Multi-role healthcare UI, vitals charts, i18n (`en`/`hi`/`kn`) |
| Backend / API | FastAPI, Uvicorn, Pydantic | `fastapi==0.115.12`, `uvicorn==0.34.2`, `pydantic==2.11.1` | Async REST API, OpenAPI docs, validation, middleware |
| Database / Storage | MongoDB, Motor, PyMongo | `motor==3.7.1`, `pymongo[srv]==4.12.1` | Document persistence across 10 collections + TTL indexes |
| AI / LLM Inference | Ollama (`medgemma:4b`), Groq SDK | `ollama==0.6.1`, `groq>=0.5.0` | Local PHI clinical analysis & cloud de-identified trace routing |
| Security & Crypto | python-jose, passlib, bcrypt, cryptography | `python-jose==3.4.0`, `passlib==1.7.4`, `bcrypt==4.3.0` | JWT HS256 auth, bcrypt hashing, Fernet field encryption |
| Notifications | Gmail SMTP (`smtplib`), Nodemailer, Twilio/SendGrid/FCM adapters | `nodemailer` (in `scripts/nodemailer_alerts`), `email_provider.py` | Caregiver alert dispatch and delivery status tracking |
| Observability & QA | structlog, OpenTelemetry, pytest, flake8, mypy, black, ESLint | `structlog==25.1.0`, `opentelemetry-*==1.28.1`, `pytest==8.3.5` | Structured logs, tracing, Prometheus metrics, automated testing |
| DevOps / Deployment | Docker, Docker Compose, Nginx, GitHub Actions | `docker-compose.yml`, `nginx:1.27-alpine`, `.github/workflows/ci.yml` | Containerization, reverse proxy, CI lint/type/test pipeline |

*Table 4.2: End-to-end technology stack*

---

## 5. Functional Requirements for the System

### 5.1 Functional Requirements

| Req. ID | Functional Requirement Description (SMART Compliant) | Expected Outcome | Test Case ID |
| :--- | :--- | :--- | :--- |
| **FR1** | The system shall authenticate users via email/password login (`POST /api/v1/auth/login`), issue HS256 JWT access/refresh tokens, and enforce role-based access (`patient`, `caregiver`, `doctor`, `admin`) including token revocation on logout. | Valid credentials return a `TokenPair` (15-min access, 7-day refresh); revoked/forged tokens or unauthorized roles receive HTTP `401`/`403`. | `TC-FR1` |
| **FR2** | The system shall provide full CRUD and paginated search endpoints for patient profiles (`/api/v1/patients`), medical records (`/api/v1/records`), and physiological vitals (`/api/v1/vitals`, `/api/v1/patients/{id}/vitals`) with Pydantic validation and `X-Idempotency-Key` deduplication. | Validated documents are persisted in MongoDB; duplicate idempotent requests return cached responses without creating duplicate records. | `TC-FR2` |
| **FR3** | The system shall de-identify all patient context and symptom text via `PrivacyFilter` / `DeIdentifier` and validate outbound payloads via `PHIScanner` prior to invoking `GroqCoordinator`. | Outbound cloud payloads contain only categorical metadata; any payload containing SSN, phone, email, DOB, MRN, ZIP, or names raises `PHILeakageError`. | `TC-FR3` |
| **FR4** | The system shall accept symptom analysis, history summarization, and vitals analysis requests asynchronously (`POST /api/v1/analyze/symptoms`, `/history`, `/vitals`), returning HTTP `202 Accepted` with a `task_id` processed by background workers (`AnalysisWorker`, `SummarizationWorker`). | Tasks transition `queued → processing → completed` (or `failed`/`dead_letter`), storing extracted entities, risk level, recommendations, and reasoning trace ID. | `TC-FR4` |
| **FR5** | The system shall evaluate completed analysis results against configurable rules in `PolicyEngine` (`risk_threshold`, `emergency_pattern`, `consecutive_high`) and dispatch sanitized caregiver alerts via `CaregiverNotifier` with idempotency keys and delivery receipts. | Matching rules create alerts in MongoDB, send sanitized notifications (e.g., via `GmailSmtpEmailProvider`), and record per-channel `DeliveryReceipt` entries. | `TC-FR5` |
| **FR6** | The system shall support caregiver alert acknowledgement (`PUT /api/v1/alerts/{id}/acknowledge`), inbound provider delivery webhooks (`/api/v1/webhooks/*-status`), and admin operational endpoints (`/api/v1/admin/*`). | Acknowledged alerts update status/timestamp; webhooks append delivery receipts; admins can inspect queue depth, failed alerts, and retry DLQ items. | `TC-FR6` |
| **FR7** | The system shall record immutable audit logs for all requests to `/api/v1/patients/**` and `/api/v1/records/**` via `AuditMiddleware` and expose paginated queries at `GET /api/v1/audit/patient/{patient_id}`. | Every PHI read/write/delete stores `user_id`, `action`, `resource_type`, `resource_id`, `request_id`, and `ip_address` without logging request bodies. | `TC-FR7` |
| **FR8** | The React frontend shall provide role-based views (Patient Dashboard with Recharts vitals & symptom chips, AI Chat with MedGemma-to-Groq fallback, Doctor Dashboard with prescribing, Admin Dashboard, and 5-second SOS modal) in English, Hindi, and Kannada. | Users can log in, view/log vitals, chat with 6 specialized agents, manage prescriptions/records, and trigger SOS alerts with automatic offline fallback. | `TC-FR8` |

*Table 5.1: Functional requirements*

### 5.2 Functional Test Scenarios

| Test Case ID | Req. ID | Test Case Description | Expected Result |
| :--- | :--- | :--- | :--- |
| **TC-FR1** | FR1 | Register user, login via `POST /api/v1/auth/login`, access protected admin endpoint as patient vs. admin, and call `POST /api/v1/auth/logout`. | Patient receives `403` on admin routes; admin receives `200`; logged-out JTI is stored in `token_blacklist` and rejected (`401`). |
| **TC-FR2** | FR2 | Submit `POST /api/v1/patients` with valid data and repeated `X-Idempotency-Key`, then submit `POST /api/v1/vitals` and `POST /api/v1/records`. | Returns `201 Created` once, cached response on replay, and `422` for future DOB or invalid `ObjectId`. |
| **TC-FR3** | FR3 | Invoke `PrivacyFilter.prepare_coordinator_context()` with raw patient PII (`"John Smith"`, `"123-45-6789"`, `"03/15/1985"`) and run `validate_cloud_payload()`. | Output contains `age_bracket`, `condition_categories`, `symptoms_in_categories`; raw PII injection raises `PHILeakageError`. |
| **TC-FR4** | FR4 | Call `POST /api/v1/analyze/symptoms`, inspect `202` response `task_id`, execute `AnalysisWorker._process_task()`, and poll `GET /api/v1/analysis/{task_id}`. | Task completes with `entities`, `risk_level`, `recommendations`, and linked `trace_id`; record is updated in `medical_records`. |
| **TC-FR5** | FR5 | Trigger `PolicyEngine.evaluate()` with `risk_level="critical"` and `"chest pain, shortness of breath"`, then dispatch via `CaregiverNotifier`. | Both threshold and emergency rules trigger; alert created; `GmailSmtpEmailProvider` dispatches sanitized email without patient name/PII. |
| **TC-FR6** | FR6 | Call `PUT /api/v1/alerts/{id}/acknowledge`, `POST /api/v1/webhooks/sms-status`, and `POST /api/v1/admin/dlq/retry/{dlq_id}` with admin JWT. | Alert marks `acknowledged_by`; webhook updates receipt; DLQ manager marks item retried. |
| **TC-FR7** | FR7 | Perform `GET`/`POST` on `/api/v1/patients` and query `GET /api/v1/audit/patient/{id}`. | `AuditMiddleware` writes metadata-only audit document containing correlation `request_id` and `user_id`. |
| **TC-FR8** | FR8 | Open frontend (`http://localhost:3000`), authenticate as Patient/Doctor/Admin, submit symptom chat, log vitals, and trigger SOS modal. | Dashboard renders Recharts vitals trend; `ChatArea` polls backend and falls back to Groq after 10 s timeout; SOS modal dispatches critical alert. |

*Table 5.2: Functional test scenarios*

---

## 6. Non-Functional Requirements (NFR) for the System

### 6.1 Non-Functional Requirements

| Req. ID | NFR Category | NFR Description (SMART Compliant) | Acceptance Criteria | Test Case ID |
| :--- | :--- | :--- | :--- | :--- |
| **NFR1** | Privacy & Compliance | The system shall enforce zero raw PHI exposure across cloud LLM APIs, external notification bodies, and application logs. | 0% PHI leakage across `PHIScanner` validation tests; `_filter_sensitive_data` redacts API keys, passwords, and JWTs in `structlog`. | `TC-NFR1` |
| **NFR2** | Performance & Latency | The API shall return non-blocking `202 Accepted` responses for AI analysis tasks and cache dependency health checks for 10 s. | API intake latency target `< 1.5 s` at p95 (`load_test.py`); `HealthService` TTL cache = `10.0 s`; coordinator timeout = `5 s`. | `TC-NFR2` |
| **NFR3** | Reliability & Fault Tolerance | The system shall isolate external provider failures using 3-state `CircuitBreaker` instances, retry transient failures with exponential backoff, and recover in-flight tasks after restarts. | Circuit opens after 5 consecutive failures (`recovery_timeout=10.0 s`); 3 retries before DLQ; `recover_pending()` re-queues interrupted `processing` tasks. | `TC-NFR3` |
| **NFR4** | Security & Hardening | The system shall protect data at rest and in transit, sanitize inputs against NoSQL/XSS/path traversal attacks, enforce rate limits, and attach security headers. | Fernet encryption (`enc::`) on PHI fields; `RateLimitMiddleware` (100/min login, 1000/min API); CSP, `X-Frame-Options: DENY`, `nosniff`, HSTS (prod). | `TC-NFR4` |
| **NFR5** | Maintainability & Testability | The system shall isolate driver, coordinator, and provider dependencies behind repository/adapter abstractions with strict typing (`mypy`) and automated test coverage. | Motor isolated in `db/client.py`; 436 automated tests across 5 test suites (`unit`, `integration`, `security`, `privacy`, `chaos`); CI enforces `>= 70%` unit coverage. | `TC-NFR5` |
| **NFR6** | Observability | The system shall expose machine-readable health probes, Prometheus metrics, structured logs, and optional OpenTelemetry distributed traces. | `GET /api/v1/health/dependencies` returns 200/503 per dependency; `GET /api/v1/metrics` returns Prometheus exposition text; `X-Request-ID` propagated. | `TC-NFR6` |

*Table 6.1: Non-functional requirements*

### 6.2 Non-Functional Requirement Test Scenarios

| Test Case ID | Req. ID | Test Case Description | Expected Result |
| :--- | :--- | :--- | :--- |
| **TC-NFR1** | NFR1 | Execute `tests/privacy/test_privacy_validation.py` and `tests/unit/test_privacy.py` (PHI patterns, de-identification, log redaction). | All PHI patterns blocked (`PHILeakageError`); sensitive log keys & JWTs replaced with `[REDACTED]`. |
| **TC-NFR2** | NFR2 | Run `backend/tests/performance/load_test.py` (100 concurrent simulated users, 1000 requests) and verify `HealthService` cache TTL. | Reports p50/p95/p99 intake latency (target p95 < 1.5 s, p99 < 5.0 s); cached health check avoids redundant external calls within 10 s. |
| **TC-NFR3** | NFR3 | Execute `tests/unit/test_circuit_breaker.py`, `test_retry_logic.py`, `tests/chaos/test_failure_modes.py`, and `test_reliability_scenarios.py`. | Circuit breaker transitions `CLOSED → OPEN → HALF_OPEN → CLOSED`; 100 concurrent alerts and intermittent failures complete without data loss. |
| **TC-NFR4** | NFR4 | Execute `tests/security/test_authz.py`, `test_injection_prevention.py`, `test_pen_scenarios.py`, and `test_rate_limiting.py`. | NoSQL operators, XSS payloads, path traversals, and forged JWTs are rejected; login bursts return HTTP `429` with `Retry-After`. |
| **TC-NFR5** | NFR5 | Inspect repository boundaries and run `flake8`, `mypy`, `black`, and `pytest` CI gates. | Dependencies cleanly decoupled; unit/privacy/security/integration/chaos tests organized into modular suites. |
| **TC-NFR6** | NFR6 | Query `/api/v1/health`, `/api/v1/health/dependencies`, `/api/v1/metrics`, and `/api/v1/metrics/summary`. | Returns structured JSON/Prometheus metrics including queue length, delivery success rates, and circuit breaker states. |

*Table 6.2: Non-functional requirement test scenarios*

---

## 7. Implementation and Integration Details

### 7.1 Module-Wise Implementation of Functional Requirements

| FR ID | Implemented in Modules | Important Algorithm / Technique | Status (Fully / Partially) |
| :--- | :--- | :--- | :--- |
| **FR1** | `app/core/security.py`, `app/api/v1/routes_auth.py`, `app/api/v1/auth_dependencies.py`, `app/models/user.py`, `app/db/repositories/user_repository.py` | HS256 JWT signing with unique `jti`, bcrypt password hashing (`passlib`), MongoDB `token_blacklist` with TTL expiry, RBAC dependencies (`require_role`, `require_admin`, `require_patient_access`) | Fully |
| **FR2** | `app/api/v1/routes_patients.py`, `routes_records.py`, `routes_vitals.py`, `app/models/*`, `app/db/repositories/*`, `app/core/idempotency.py` | Pydantic v2 field validation, paginated MongoDB queries, `X-Idempotency-Key` response caching with 24h TTL | Fully |
| **FR3** | `app/core/privacy.py`, `app/services/privacy_filter.py`, `app/services/coordinator/prompts.py` | 10-year age bracketing, condition category mapping, keyword symptom categorization, regex `PHIScanner` + `_NAME_EXCLUSIONS` gate | Fully |
| **FR4** | `app/api/v1/routes_analysis.py`, `app/services/coordinator/groq_coordinator.py`, `app/services/local_agents/*`, `app/services/queue/task_queue.py`, `app/workers/*` | Priority heap (`asyncio.PriorityQueue`) + MongoDB persistence, 5s-timeout Groq trace generation, Ollama `medgemma:4b` inference with JSON-parse fallback | Fully |
| **FR5** | `app/services/risk_policy/policy_engine.py`, `app/services/notifications/caregiver_notifier.py`, `providers/email_provider.py`, `sms_provider.py`, `push_provider.py` | Multi-rule evaluation (`risk_threshold`, `emergency_pattern`, `consecutive_high`), `asyncio.to_thread` Gmail SMTP SSL dispatch, sanitized alert templates; Twilio/SendGrid/FCM as adapter stubs | Partially *(Gmail SMTP live; SMS/SendGrid/FCM stubbed for dry-run/adapter)* |
| **FR6** | `app/api/v1/routes_alerts.py`, `routes_webhooks.py`, `routes_admin.py`, `app/services/queue/dlq_manager.py`, `retry_handler.py` | HMAC-ready delivery status webhooks, exponential backoff (`5s * 2^attempt`, 3x for rate limits), DLQ management & manual retry | Fully |
| **FR7** | `app/core/audit.py`, `app/db/repositories/audit_repository.py`, `app/api/v1/routes_audit.py`, `app/models/audit_log.py` | Starlette `BaseHTTPMiddleware` intercepting `/api/v1/patients` and `/api/v1/records` (`status < 500`), extracting JWT `sub` and `X-Request-ID` without logging body | Fully |
| **FR8** | `frontend/src/context/AppContext.jsx`, `services/apiService.js`, `services/groqService.js`, `components/Views/*`, `components/Layout/*` | React Context state + `localStorage` persistence, Recharts line graphs, 10s Ollama polling failover to Groq (`openai/gpt-oss-120b`), 5s SOS countdown | Fully |

*Table 7.1: Module-wise implementation of functional requirements*

```mermaid
flowchart TB
    subgraph Frontend["React Frontend (frontend/src/)"]
        APP["AppContext.jsx & apiService.js"]
        CHAT["ChatArea.jsx (MedGemma -> Groq Fallback)"]
        DASH["Dashboard.jsx & Doctor/AdminViews"]
        SOS["SOSModal.jsx & AlertsPanel.jsx"]
    end

    subgraph BackendAPI["FastAPI Routes (backend/app/api/v1/)"]
        AUTH["routes_auth.py"]
        CRUD["routes_patients / records / vitals"]
        ANL["routes_analysis.py"]
        ALR["routes_alerts / webhooks / admin"]
    end

    subgraph Pipeline["Agent & Notification Pipeline"]
        TQ["TaskQueue (MongoDB + PriorityQueue)"]
        WRK["AnalysisWorker & SummarizationWorker"]
        PF["PrivacyFilter"]
        GC["GroqCoordinator"]
        MA["MedicalAnalyzer & HistorySummarizer"]
        PE["PolicyEngine & CaregiverNotifier"]
    end

    APP --> AUTH & CRUD & ANL & ALR
    CHAT --> ANL
    CHAT -.->|"10s Timeout / Offline Fallback"| GROQ_FE["groqService.js"]
    SOS --> ALR
    ANL --> TQ --> WRK
    WRK --> PF --> GC
    WRK --> MA --> PE
```
*Fig. 7.1: Major Module Interaction Workflow*

### 7.2 Non-Functional Requirement Implementation

| NFR ID | Implemented in Modules | Technique / Mechanism | Status (Fully / Partially) |
| :--- | :--- | :--- | :--- |
| **NFR1** | `app/core/privacy.py`, `app/services/privacy_filter.py`, `app/core/logging.py`, `app/services/notifications/caregiver_notifier.py` | `PHIScanner` pre-egress blocking (`PHILeakageError`), `structlog` `_filter_sensitive_data` processor, de-identified caregiver alert templates | Fully |
| **NFR2** | `app/api/v1/routes_analysis.py`, `app/services/health_service.py`, `app/services/coordinator/groq_coordinator.py` | Non-blocking `202 Accepted` enqueueing, 10 s `HealthService` TTL cache, 5 s Groq timeout, 10 s Ollama timeout | Fully |
| **NFR3** | `app/services/circuit_breaker.py`, `app/services/queue/task_queue.py`, `retry_handler.py`, `dlq_manager.py` | Three-state `CircuitBreaker` registry (`twilio`, `sendgrid`, `fcm`, `ollama`), `asyncio.Lock` state guards, `recover_pending()` startup scan | Fully |
| **NFR4** | `app/core/encryption.py`, `rate_limiter.py`, `security_headers.py`, `main.py` | `FieldEncryptor` (Fernet `enc::`), sliding-window `RateLimitMiddleware`, strict CORS in production, CSP/HSTS/X-Frame-Options headers | Fully |
| **NFR5** | `app/db/client.py`, `app/db/repositories/*`, `pyproject.toml`, `.github/workflows/ci.yml` | Repository pattern, `AsyncMongoClient` Motor abstraction, `mypy` strict type config, 5-tier `pytest` suite | Fully |
| **NFR6** | `app/core/middleware.py`, `app/core/tracing.py`, `app/services/metrics.py`, `routes_health.py`, `routes_metrics.py` | `X-Request-ID` correlation contextvars, Prometheus exposition text (`/api/v1/metrics`), OpenTelemetry FastAPI/PyMongo/HTTPX instrumentation | Fully |

*Table 7.2: Implementation of non-functional requirements*

### 7.3 Integration Details

#### 7.3.1 API Integration
The FastAPI service exposes **38 REST endpoints** across 11 router modules under `/api/v1`:

| API Endpoint | Method | Purpose |
| :--- | :--- | :--- |
| `/api/v1/health` | `GET` | Simple liveness probe returning `{"status": "ok"}` |
| `/api/v1/health/dependencies` | `GET` | Cached (10 s TTL) dependency probe for MongoDB, Ollama, and Groq API (200/503) |
| `/api/v1/auth/register` | `POST` | Register user account (non-patient roles restricted to admin when auth enforced) |
| `/api/v1/auth/login` | `POST` | Authenticate email/password and return `TokenPair` (access + refresh JWTs) |
| `/api/v1/auth/refresh` | `POST` | Rotate refresh token and issue new JWT pair (revokes prior refresh JTI) |
| `/api/v1/auth/logout` | `POST` | Revoke current access token JTI in `token_blacklist` (`204`) |
| `/api/v1/auth/me` | `GET` | Return authenticated user's profile (`UserResponse`) |
| `/api/v1/patients` | `POST` / `GET` | Create patient (`201`, supports `X-Idempotency-Key`) / Paginated list & name search |
| `/api/v1/patients/{patient_id}` | `GET` / `PUT` / `DELETE` | Retrieve (`200`/`404`), partial update (`200`), or delete patient (`204`) |
| `/api/v1/records` | `POST` | Create medical record linked to existing patient (`201`) |
| `/api/v1/records/{record_id}` | `GET` / `PUT` | Retrieve or partially update medical record (entities, analysis, risk level) |
| `/api/v1/patients/{patient_id}/records` | `GET` | Paginated medical record list for a patient |
| `/api/v1/vitals` | `POST` | Record patient vitals snapshot (HR, BP sys/dia, SpO2, Temp) (`201`) |
| `/api/v1/patients/{patient_id}/vitals` | `GET` | Paginated vitals history sorted by most recent |
| `/api/v1/analyze/symptoms` | `POST` | Enqueue asynchronous symptom analysis task (`202 Accepted`) |
| `/api/v1/analyze/history` | `POST` | Enqueue asynchronous longitudinal history summarization task (`202 Accepted`) |
| `/api/v1/analyze/vitals` | `POST` | Enqueue asynchronous vitals trend analysis task (`202 Accepted`) |
| `/api/v1/analysis/{task_id}` | `GET` | Poll task status, reasoning trace ID, and structured result |
| `/api/v1/alerts` | `POST` | Create and dispatch caregiver alert (supports `Idempotency-Key` header) (`201`) |
| `/api/v1/alerts/failed` | `GET` | List alerts with `failed` delivery status |
| `/api/v1/alerts/{alert_id}` | `GET` | Retrieve alert details |
| `/api/v1/alerts/{alert_id}/delivery-status` | `GET` | Retrieve per-channel `DeliveryReceipt` array for an alert |
| `/api/v1/alerts/{alert_id}/acknowledge` | `PUT` | Acknowledge an alert by caregiver to halt retries |
| `/api/v1/patients/{patient_id}/alerts` | `GET` | Paginated alert history for a patient |
| `/api/v1/webhooks/sms-status` | `POST` | Receive Twilio SMS delivery status callbacks |
| `/api/v1/webhooks/email-status` | `POST` | Receive SendGrid email delivery status callbacks |
| `/api/v1/webhooks/push-status` | `POST` | Receive FCM push delivery status callbacks |
| `/api/v1/audit/patient/{patient_id}` | `GET` | Query immutable PHI audit trail for a patient |
| `/api/v1/metrics` | `GET` | Export system counters, histograms, and circuit breaker states in Prometheus text format |
| `/api/v1/metrics/summary` | `GET` | Return JSON summary of alert, delivery, queue, and circuit breaker metrics |
| `/api/v1/admin/health/summary` | `GET` | Admin-protected (`JWT` or `X-Admin-Key`) system health, metrics, and DLQ summary |
| `/api/v1/admin/alerts/failed` | `GET` | Admin-protected list of failed alerts awaiting review |
| `/api/v1/admin/queue/tasks` | `GET` | Admin-protected inspection of queued/active tasks |
| `/api/v1/admin/dlq/retry/{dlq_id}` | `POST` | Admin-protected manual re-queue of a dead-letter item |

*Table 7.3: REST API endpoints (`backend/app/api/v1/`)*

#### 7.3.2 Core / AI Model Integration
- **Local Model (`OllamaClient` → `medgemma:4b`):** Instantiated once during FastAPI `lifespan()` startup (`backend/app/main.py`) with `OLLAMA_BASE_URL` and `OLLAMA_MODEL`. `MedicalAnalyzer` and `HistorySummarizer` share this client, invoking `self._client.chat(model=self._model, ...)` under `asyncio.wait_for` (`OLLAMA_TIMEOUT`). Structured JSON parsing strips markdown code fences and falls back gracefully to text extraction if malformed.
- **Cloud Coordinator (`GroqCoordinator` → `meta-llama/llama-4-scout-17b-16e-instruct`):** Instantiated during `lifespan()` with `GROQ_API_KEY` and `PrivacyFilter`. Every call passes through `prepare_coordinator_context()` and `validate_cloud_payload()` before `AsyncGroq.chat.completions.create()` is called.
- **Frontend Hybrid Fallback (`ChatArea.jsx` + `apiService.js` + `groqService.js`):** When `backendOnline` and `patientDbId` are available, `ChatArea` submits symptoms to `/api/v1/analyze/symptoms` and polls `/api/v1/analysis/{task_id}` for up to 10 s (`ollamaTimeoutMs = 10000`). If the backend is offline or local Ollama exceeds 10 s, the UI seamlessly falls back to `getGroqResponse()` (`openai/gpt-oss-120b`), ensuring zero UI deadlocks.

#### 7.3.3 Integration Workflow and Error Handling
1. **Validation & Global Error Handling:** `error_handlers.py` catches Pydantic `RequestValidationError` (`422`), MongoDB `NotFoundError` (`404`), duplicate key errors (`409`), and unhandled exceptions (`500` with sanitized generic response—no stack traces leaked).
2. **Coordinator & Inference Failures:** `GroqCoordinator` retries timeouts/rate limits up to 3 times (`1s`, `2s`, `4s` backoff). If `AnalysisWorker._process_task` still raises an exception (e.g., `OllamaUnavailableError` or `OllamaTimeoutError`), `TaskQueue.mark_failed()` increments `retries` and re-enqueues up to `MAX_RETRIES=3` before moving the task to `dead_letter` status.
3. **Notification Circuit Breaking & DLQ:** `CaregiverNotifier` wraps each channel (`sms`, `email`, `push`) in its dedicated `CircuitBreaker`. If a provider fails 5 times (`CIRCUIT_BREAKER_FAILURE_THRESHOLD=5`), the circuit opens for `10.0 s` (`CIRCUIT_BREAKER_RECOVERY_TIMEOUT=10.0`), failing fast with `CircuitBreakerOpen` rather than blocking workers. Failed notifications can be retried by `NotificationRetryHandler` or inspected/requeued via `/api/v1/admin/dlq/retry/{dlq_id}`.

```mermaid
sequenceDiagram
    autonumber
    actor Patient
    participant FE as React Frontend (ChatArea)
    participant API as FastAPI Gateway
    participant TQ as TaskQueue (MongoDB)
    participant WRK as AnalysisWorker
    participant PF as PrivacyFilter
    participant GROQ as GroqCoordinator (Cloud)
    participant OLL as MedicalAnalyzer (Local Ollama)
    participant PE as PolicyEngine & Notifier

    Patient->>FE: Enter symptoms ("Chest pain, dizziness")
    FE->>API: POST /api/v1/analyze/symptoms (JWT)
    API->>TQ: Insert task (status=queued) & push PriorityQueue
    API-->>FE: 202 Accepted {task_id}
    WRK->>TQ: Dequeue task (status=processing)
    WRK->>PF: prepare_coordinator_context(patient_doc, symptoms)
    PF-->>WRK: De-identified Context (age_bracket, categories)
    WRK->>GROQ: generate_reasoning_trace(de-identified context)
    GROQ-->>WRK: ReasoningTrace JSON (24h TTL)
    WRK->>OLL: analyze(trace, full_patient_doc, raw_symptoms)
    OLL-->>WRK: AnalysisResult {entities, risk_level="critical", recommendations}
    WRK->>PE: evaluate(patient_id, risk_level, symptoms)
    PE-->>WRK: AlertTrigger (Critical Risk / Emergency Pattern)
    WRK->>PE: CaregiverNotifier.dispatch(sanitized context -> Gmail SMTP)
    WRK->>TQ: mark_done(task_id, result, trace_id)
    FE->>API: GET /api/v1/analysis/{task_id} (poll 1.5s)
    API-->>FE: 200 OK {status="completed", result}
    FE-->>Patient: Display clinical analysis & risk alert
```
*Fig. 7.2: Sequence Diagram of Core Request Workflow*

### 7.4 Source Code and Git Repository Organization
- **Repository URL:** `https://github.com/kusheen8/AI_Medical_Multi_Agent`
- **Owner / Primary Branch:** `kusheen8` / `main`

| Directory / File | Purpose |
| :--- | :--- |
| `frontend/` | React 19 + Vite SPA (`src/components/Views/`, `Layout/`, `context/AppContext.jsx`, `services/apiService.js`, `groqService.js`, `Dockerfile`, `nginx.conf`) |
| `backend/app/` | FastAPI application (`api/v1/`, `core/`, `db/repositories/`, `models/`, `services/`, `workers/`, `main.py`) |
| `backend/tests/` | Automated test suites (`unit/`, `integration/`, `security/`, `privacy/`, `chaos/`, `performance/`) |
| `backend/test_medgemma.py` | Standalone Ollama & MedGemma-4B diagnostic verification script |
| `scripts/nodemailer_alerts/` | Standalone Node.js Gmail SMTP HTML alert mailer (`mailer.js`, `send_alert.js`, `test_alert.js`) |
| `docs/` & `backend/docs/` | Security controls matrix, privacy policy, data flow security, runbooks, incident response plan, deployment checklist, architecture docs |
| `.github/workflows/ci.yml` | GitHub Actions CI pipeline (Python 3.10–3.12 matrix: `flake8`, `mypy`, `pytest --cov-fail-under=70`, `black --check`) |
| `docker-compose.yml` | Multi-service container orchestration (`backend` + `frontend`) |
| `PHASE_1_FOUNDATION.md` – `PHASE_5_HARDENING_COMPLIANCE.md` | Modular 8-week phase engineering specifications and exit criteria |
| `Readme.md`, `AGENTS.md`, `report.tex` | Project overview, AI agent engineering guidelines, IEEE research paper manuscript |

*Table 7.4: Repository directory structure*

| Repository Activity | Details |
| :--- | :--- |
| Total Commits / Period | 15 commits on `main` from `2026-02-04` to `2026-04-29` (plus active uncommitted working-tree enhancements: Docker Compose, Vitals API/UI, AlertsPanel, Gmail SMTP provider, Nodemailer scripts) |
| Branching Strategy | Single primary branch (`main`) with phase-gated sequential milestone commits (`Phase 1` through `Phase 5` + Groq migration) |
| Documentation Present | Yes — `Readme.md`, `PHASE_INDEX.md`, `PHASE_1`–`PHASE_5`, `backend/docs/` (`architecture.md`, `setup.md`), `docs/` (8 compliance/ops docs), `report.tex` |

*Table 7.5: Repository activity summary*

### 7.5 Implementation Artifacts
- **Backend Service:** `backend/app/` (FastAPI entrypoint `main.py`, 11 API route modules, 11 core security/infra modules, 9 model schemas, 8 MongoDB repositories, 2 background workers, `Dockerfile`, `requirements.txt`, `pyproject.toml`).
- **Frontend Application:** `frontend/src/` (12 React components across `Layout/` and `Views/`, `AppContext.jsx`, `apiService.js`, `groqService.js`, `mockData.js`, `Dockerfile`, `nginx.conf`).
- **Alert Utility & Diagnostic Scripts:** `backend/test_medgemma.py`, `medgemma_test_20261116_045952.log`, `scripts/nodemailer_alerts/mailer.js`.
- **Automated Test & Load Scripts:** 27 pytest test modules (436 collected test cases) + `backend/tests/performance/load_test.py`.
- **Deployment & Compliance Docs:** `docker-compose.yml`, `.github/workflows/ci.yml`, `docs/RUNBOOKS.md`, `docs/SECURITY_CONTROLS_MATRIX.md`, `docs/DATA_FLOW_SECURITY.md`, `docs/INCIDENT_RESPONSE_PLAN.md`, `docs/PRIVACY_POLICY.md`, `docs/DEPLOYMENT_CHECKLIST.md`.

---

## 8. Deployability and Validation

### 8.1 Deployment Environment

| Parameter | Deployment Details |
| :--- | :--- |
| Hosting Platform / Type | Containerized Docker Compose stack (`docker-compose.yml`) on local/staging workstation + Cloud MongoDB Atlas & Groq API |
| Operating System | Windows 11 / Ubuntu 22.04 LTS host running Linux Docker containers (`python:3.11-slim`, `nginx:1.27-alpine`) |
| Compute Resources (CPU / RAM / GPU) | Evaluation target: AMD Ryzen 7 5800X, 32 GB DDR4 RAM, NVIDIA GeForce RTX 3070 Ti (8 GB VRAM) running Ollama natively |
| Runtime Versions | Python `3.11-slim` (container) / `3.12.6` (local venv), Node.js `20-alpine` (build), Nginx `1.27-alpine`, Ollama (`medgemma:4b` 3.9B) |
| Application URL | `http://localhost:3000` (Frontend Nginx), `http://localhost:8000` (Backend FastAPI); `[Public Cloud URL if hosted externally]` |
| Deployment Date | April–November 2026 (Phase 5 completed `2026-04-24`; Docker & Vitals/Gmail updates `2026-11-16`) |

*Table 8.1: Deployment environment details*

| Aspect | Local Development | Deployed Containerized Environment (`docker-compose.yml`) |
| :--- | :--- | :--- |
| Execution Location | Developer machine (`localhost:5173` Vite, `localhost:8000` Uvicorn) | Docker bridge network (`ai_medical_frontend :3000`, `ai_medical_backend :8000`) |
| OS / Hardware | Local Windows/Linux host + local `.venv` & `node_modules` | `nginx:1.27-alpine` + `python:3.11-slim` non-root container (`appuser`) |
| Access | Localhost (`APP_ENV=development`, `CORS=*`, `REQUIRE_AUTH=False` default) | Containerized HTTP (`CORS_ALLOWED_ORIGINS` configurable, TLS/HSTS via reverse proxy) |
| Startup | `uvicorn app.main:app --reload` & `npm run dev` | `docker compose up --build` (frontend waits on backend `service_healthy` probe) |

*Table 8.2: Local development versus deployed environment*

### 8.2 Deployment Architecture
In the containerized deployment (`docker-compose.yml`), the `ai_medical_frontend` container serves the pre-built React static bundle over Nginx (`nginx.conf`) on port `3000:80` with SPA fallback routing and browser security headers. API calls from the browser target `VITE_API_BASE_URL` (`http://localhost:8000`) routed to `ai_medical_backend`. The backend container runs Uvicorn with `lifespan` management, connects outbound over TLS to MongoDB (`MONGODB_URI`), Groq Cloud (`GROQ_API_KEY`), and Gmail SMTP (`smtp.gmail.com:465`), and reaches the host machine's GPU-accelerated Ollama instance via `http://host.docker.internal:11434`.

```mermaid
flowchart LR
    subgraph Client["User Browser"]
        SPA["React 19 SPA"]
    end
    subgraph DockerHost["Docker Compose Host"]
        NGX["ai_medical_frontend (Nginx :3000->80)"]
        API["ai_medical_backend (Uvicorn :8000)"]
        OLL["Host Ollama Service (:11434, RTX 3070 Ti)"]
    end
    subgraph Cloud["External Cloud Services"]
        MDB[("MongoDB Atlas")]
        GROQ["Groq API (No PHI)"]
        GMAIL["Gmail SMTP (:465)"]
    end
    SPA --> NGX
    SPA --> API
    API -->|"host.docker.internal"| OLL
    API -->|"TLS"| MDB
    API -->|"TLS + PHIScanner Gate"| GROQ
    API -->|"SSL/TLS (Sanitized)"| GMAIL
```
*Fig. 8.1: Logical Deployment Architecture*

### 8.3 Validation of Test Scenarios in Verified & Deployed Conditions

> **Verification Transparency Note:** In this session, the backend test suite (`backend/.venv`) collected **436 tests** across 5 suites (`unit`, `integration`, `security`, `privacy`, `chaos`), and **130 synchronous & privacy tests** were directly executed and verified passing (`111` synchronous unit tests in `1.29 s` + `19` privacy validation tests in `0.38 s`). Asynchronous `pytest-asyncio` and `TestClient` suites require an unsandboxed Windows or Linux/Docker runtime because the restricted terminal sandbox blocks Windows `asyncio` event-loop socketpair creation. Additionally, live Ollama execution was verified via the existing diagnostic log `medgemma_test_20261116_045952.log`. Code quality tools (`flake8` on `backend/app`, `eslint` on `frontend`) were also run against the current uncommitted working tree.

#### 8.3.1 Functional Test Cases

| Test Case ID | Req. ID | Test Case Description | Expected Result | Status & Observed Result |
| :--- | :--- | :--- | :--- | :--- |
| **TC-FR1** | FR1 | Verify JWT token issuance, RBAC boundaries, and logout blacklist (`test_authz.py`) | Role isolation enforced; blacklisted tokens rejected | Implemented (14 cases in `test_authz.py`; async `TestClient` suite requires unsandboxed runtime) |
| **TC-FR2** | FR2 | Verify Patient, MedicalRecord, Vitals, and Alert Pydantic v2 schemas (`test_models.py`) | Invalid `ObjectId`, blank names/symptoms, and future DOBs rejected | **Passed** (`test_models.py` executed in `1.29 s` batch; 100% pass) |
| **TC-FR3** | FR3 | Verify `PHIScanner`, `DeIdentifier`, `validate_cloud_payload`, and `PrivacyFilter` (`test_privacy.py`, `test_privacy_validation.py`) | 100% of SSN, phone, email, DOB, MRN, and name payloads blocked (`PHILeakageError`) | **Passed** (19/19 in `test_privacy_validation.py` in `0.38 s` + `test_privacy.py` passed) |
| **TC-FR4** | FR4 | Verify MedGemma-4B Ollama connectivity, medical Q&A, and entity extraction (`test_medgemma.py`) | Ollama responds with clinical answers and structured entities | **Passed** (`medgemma_test_20261116_045952.log`: 5 models found, query `31.20 s` incl. `19.03 s` load, entity extraction `2.64 s`) |
| **TC-FR5** | FR5 | Verify `PolicyEngine` rules and `CaregiverNotifier` dispatch (`test_policy_engine.py`, `test_notifications.py`) | Threshold/emergency rules trigger alerts; sanitized email built | Implemented in unit/integration suites (requires unsandboxed asyncio runtime) |
| **TC-FR6** | FR6 | Verify alert acknowledgement, webhooks, and admin DLQ retry (`test_api_alerts.py`) | Delivery receipts updated; DLQ item marked retried | Implemented in integration suite (requires unsandboxed asyncio runtime) |
| **TC-FR7** | FR7 | Verify `AuditMiddleware` metadata logging and `GET /api/v1/audit/patient/{id}` (`test_api_patients.py`, `test_api_records.py`) | Immutable audit entry written without request body | Implemented in integration suite (requires unsandboxed asyncio runtime) |
| **TC-FR8** | FR8 | Verify React 19 frontend compilation and lint checks (`frontend/npm run lint`) | Frontend code cleanly organized across roles and views | **Partially Passed** (`eslint .` ran; detected 6 lint errors & 3 warnings in uncommitted React hooks/unused imports) |

*Table 8.3: Functional test cases in verified & deployed conditions*

#### 8.3.2 Non-Functional Test Cases

| Test Case ID | Req. ID | Test Case Description | Expected Result | Status & Observed Result |
| :--- | :--- | :--- | :--- | :--- |
| **TC-NFR1** | NFR1 | Verify `structlog` sensitive data redaction & PHI log containment (`test_logging.py`, `test_privacy_validation.py`) | `password`, `api_key`, and JWT patterns replaced with `[REDACTED]` | **Passed** (`test_logging.py` & `TestSensitiveDataLogging` passed) |
| **TC-NFR2** | NFR2 | Verify `Settings` validation and `MetricsCollector` latency histograms (`test_config.py`, `test_metrics.py`) | Missing required env keys fail fast; p50/p95/avg latency stats computed | **Passed** (`test_config.py` 11/11 and `test_metrics.py` 100% passed) |
| **TC-NFR3** | NFR3 | Verify `CircuitBreaker`, `NotificationRetryHandler`, and chaos failure modes (`test_circuit_breaker.py`, `test_failure_modes.py`) | Circuit opens/recovers; 100 alerts throughput without drops | Implemented (async `pytest-asyncio` tests require unsandboxed runtime) |
| **TC-NFR4** | NFR4 | Verify injection prevention, security headers, pen scenarios, and rate limits (`tests/security/`) | NoSQL/XSS/path traversal blocked; `429` returned on burst | Implemented (66 security tests across 4 files; `TestClient` requires unsandboxed runtime) |
| **TC-NFR5** | NFR5 | Verify backend code style (`flake8 app --max-line-length=120 --extend-ignore=E203,W503`) | Zero lint violations across `backend/app` | **Partially Passed** (`flake8` identified 31 minor unused imports / long HTML template lines in uncommitted edits) |
| **TC-NFR6** | NFR6 | Verify Prometheus exposition output (`test_metrics.py::TestPrometheusFormat`) | Valid Prometheus counters, delivery rates, queue & CB gauges | **Passed** (All `TestPrometheusFormat` & `TestMetricsSummary` cases passed) |

*Table 8.4: Non-functional test cases in verified & deployed conditions*

#### 8.3.3 Test Execution Summary

| Test Suite / Scope | Collected | Executed in This Session | Passed | Failed | Not Executed in Sandbox (Async / `TestClient` / Build) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Synchronous Unit Tests (`test_config`, `test_models`, `test_privacy`, `test_logging`, `test_metrics`) | 111 | 111 | 111 | 0 | 0 |
| Privacy Validation Suite (`tests/privacy/test_privacy_validation.py`) | 19 | 19 | 19 | 0 | 0 |
| Remaining Async Unit, Integration, Security & Chaos Suites | 306 | 0 | — | — | 306 *(blocked by Windows sandbox `asyncio`/socket restriction)* |
| **Total Backend `pytest` Suite** | **436** | **130** | **130** | **0** | **306** |

*Table 8.5: Test execution summary*

### 8.4 AI Model / System Validation, Results, and Analysis
In addition to the automated software test suite verified above, the project's IEEE manuscript (`report.tex`) documents experimental evaluation benchmarks conducted across synthesized geriatric cohorts on the RTX 3070 Ti workstation. Those author-reported benchmark results are summarized below for completeness.

#### 8.4.1 Dataset / Benchmark Summary *(Documented in `report.tex`)*

| Property | Value (per `report.tex`) |
| :--- | :--- |
| Cohort / Red-Team Benchmark | 50 synthesized multi-morbid geriatric patient cohorts (Hypertension, Type-2 Diabetes, CHF, CKD); 500 red-teamed PHI interaction transactions |
| Hardware Evaluation Environment | AMD Ryzen 7 5800X, 32 GB DDR4 RAM, NVIDIA GeForce RTX 3070 Ti (8 GB VRAM), Ubuntu 22.04 LTS / Windows 11 with Docker & Ollama |
| Local & Cloud Models Benchmarked | `MedGemma-4B` (`Q4_K_M`, 2.49 GB weights) via Ollama; Gemini 1.5 Flash & Groq Llama-3 endpoints for cloud coordination |

*Table 8.6: Dataset and benchmark summary*

#### 8.4.2 Results and Analysis *(Documented in `report.tex` & `medgemma_test_20261116_045952.log`)*

| Clinical Evaluation Domain (`report.tex`) | Precision | Recall | F1-Score |
| :--- | :---: | :---: | :---: |
| Cardiovascular Symptom Triage | 93.4% | 91.8% | 92.6% |
| Diabetic Glycemic Instability | 94.2% | 95.0% | 94.6% |
| Respiratory Decline (COPD) | 91.5% | 89.2% | 90.3% |
| Medication Contraindication | 96.1% | 92.4% | 94.2% |
| **Macro Average** | **93.8%** | **92.1%** | **92.9%** |

*Table 8.7: Model / system evaluation results*

- **Privacy Containment (`report.tex`):** Across 500 simulated red-team transactions containing embedded direct identifiers (names, SSNs, phone numbers, addresses, DOBs), `PHIScanner` achieved a **0.0% PHI leakage rate** to remote cloud endpoints, with a `< 0.4%` false-positive redaction rate on benign clinical descriptors.
- **Latency Analysis:**
  - *Per `report.tex` warm steady-state benchmarks:* API Gateway intake median `4.2 ms` (p95 `8.5 ms`), De-Identification Filter `1.8 ms` (p95 `3.4 ms`), Cloud Intent Coordinator `412 ms` (p95 `780 ms`), Queue Scheduling `2.1 ms`, Local MedGemma-4B Clinical Analysis `1,420 ms` (p95 `2,150 ms`), History Summary `1,850 ms` (p95 `2,890 ms`), Caregiver Notification Dispatch `180 ms` (p95 `340 ms`), yielding **2,018 ms median (3,280 ms p95)** end-to-end hybrid analysis.
  - *Directly observed local diagnostic log (`medgemma_test_20261116_045952.log`):* First cold-load prompt took `31.20 s` (of which `19.03 s` was model weight loading into VRAM), while the subsequent warm medical entity extraction query completed in **`2.64 s`**, closely aligning with the warm p95 benchmark.

```mermaid
xychart-beta
    title "Hybrid Pipeline Median vs p95 Latency (ms, per report.tex)"
    x-axis ["Gateway", "De-ID", "Cloud Coord", "MedGemma Analysis", "History Summary", "Notifier", "End-to-End"]
    y-axis "Latency (ms)" 0 --> 3500
    bar [4.2, 1.8, 412, 1420, 1850, 180, 2018]
    line [8.5, 3.4, 780, 2150, 2890, 340, 3280]
```
*Fig. 8.2: Exploratory / System Latency Analysis Plot*

```mermaid
xychart-beta
    title "Clinical Evaluation Metrics by Domain (%, per report.tex)"
    x-axis ["Cardiovascular", "Diabetic", "COPD Respiratory", "Contraindication", "Macro Avg"]
    y-axis "Score (%)" 80 --> 100
    bar [92.6, 94.6, 90.3, 94.2, 92.9]
```
*Fig. 8.3: Evaluation Results & Performance Comparison (F1-Score %)*

#### 8.4.3 Limitations & Future Improvements
- **Local Edge GPU Prerequisite & Cold-Start Latency:** Running `medgemma:4b` requires ~8 GB VRAM (or unified memory) and incurs ~19 s cold-load latency on the first query (`medgemma_test_20261116_045952.log`), causing the frontend's 10 s `ollamaTimeoutMs` window to fall back to Groq on cold starts unless `medgemma:4b` is pre-warmed (`OLLAMA_KEEP_ALIVE`) as noted in `docs/DEPLOYMENT_CHECKLIST.md`.
- **Single-Instance In-Memory Queue & Rate Limiter:** `TaskQueue` (`asyncio.PriorityQueue`) and `RateLimitMiddleware` (`_request_log` dict) operate in single-process memory; horizontal multi-replica scaling requires replacing them with Redis/Celery/RabbitMQ.
- **Uncommitted Code Hygiene & Partial Provider Adapters:** Current working-tree additions have minor lint issues (31 `flake8` warnings/unused imports, 6 `eslint` errors) and stubbed Twilio/SendGrid/FCM adapters that should be cleaned up and backed by live credentials before production tagging.
- **Future Enhancements:** Local Whisper ASR + TTS for hands-free geriatric voice navigation, BLE wearable telemetry streaming (SpO2/ECG/CGM), native PyMongo async migration (`db/client.py`), and federated LoRA fine-tuning across clinical cohorts.

---

## 9. References

1. M. Alam et al., “Smart Healthcare Monitoring System Using IoT,” *IEEE Access*, vol. 8, pp. 170125–170139, 2020. doi: 10.1109/ACCESS.2020.3023187.
2. M. Rahman et al., “IoT-Based Remote Health Monitoring for Elderly Patients,” *Sensors*, vol. 21, no. 4, pp. 1–18, 2021. doi: 10.3390/s21041420.
3. P. Kumar et al., “Multi-Agent Systems in Healthcare: A Review,” *Journal of Medical Systems*, vol. 45, no. 9, pp. 1–12, 2021. doi: 10.1007/s10916-021-01762-5.
4. Y. Zhang et al., “AI-Based Health Risk Prediction for Chronic Disease,” *IEEE Journal of Biomedical and Health Informatics*, vol. 26, no. 3, pp. 1234–1245, 2022. doi: 10.1109/JBHI.2021.3101234.
5. S. Patel et al., “Wearable Sensors for Remote Health Monitoring,” *Healthcare Technology Letters*, vol. 7, no. 3, pp. 55–60, 2020. doi: 10.1049/htl.2019.0092.
6. J. Lee et al., “Real-Time Health Monitoring Using Edge Computing,” *IEEE Internet of Things Journal*, vol. 7, no. 8, pp. 7095–7103, 2020. doi: 10.1109/JIOT.2020.2976789.
7. H. Wang et al., “Multi-Agent Coordination for Smart Healthcare Systems,” *IEEE Transactions on Systems, Man, and Cybernetics*, vol. 53, no. 2, 2023. doi: 10.1109/TSMC.2022.3145678.
8. M. Alvi et al., “Applications of Large Language Models in Healthcare Decision Support Systems,” *ACM Computing Surveys*, vol. 57, no. 2, 2025.
9. T. Shaik et al., “Remote Patient Monitoring Using Artificial Intelligence: Current State, Applications, and Challenges,” *ACM Computing Surveys*, vol. 56, no. 8, 2025.
10. M. U. Tariq, “Architectural Principles and Ethical Considerations of Multi-Agent Systems in Healthcare Design,” *IEEE Access*, vol. 13, 2025.
11. Google Health, “Med-Gemma: Lightweight Medical Foundation Models for Clinical NLP and Entity Extraction,” *arXiv preprint arXiv:2404.09871*, 2024.
12. Tiangolo, “FastAPI Framework Documentation.” [Online]. Available: https://fastapi.tiangolo.com/. [Accessed: 02-12-2026].
13. Ollama, “Ollama Local Model Runtime Documentation.” [Online]. Available: https://ollama.com/. [Accessed: 02-12-2026].
14. Groq Inc., “GroqCloud API Documentation.” [Online]. Available: https://console.groq.com/docs. [Accessed: 02-12-2026].

---

## 10. Annexures

### 10.1 Annexure – 1: Technology Stack Summary
- **Backend (`backend/requirements.txt`):** `fastapi==0.115.12`, `uvicorn[standard]==0.34.2`, `pydantic==2.11.1`, `pydantic-settings==2.8.1`, `motor==3.7.1`, `pymongo[srv]==4.12.1`, `groq>=0.5.0`, `ollama==0.6.1`, `httpx==0.28.1`, `python-dotenv==1.1.0`, `aiofiles==24.1.0`, `structlog==25.1.0`, `email-validator==2.2.0`, `python-multipart==0.0.20`, `python-jose[cryptography]==3.4.0`, `passlib[bcrypt]==1.7.4`, `bcrypt==4.3.0`, `pytest==8.3.5`, `pytest-asyncio==0.26.0`, `pytest-cov==6.1.1`, `black==25.1.0`, `flake8==7.2.0`, `mypy==1.15.0`, `opentelemetry-*==1.28.1`.
- **Frontend (`frontend/package.json`):** `react ^19.2.4`, `react-dom ^19.2.4`, `react-router-dom ^7.14.0`, `recharts ^3.8.1`, `@google/genai ^1.49.0`, `vite ^8.0.4`, `eslint ^9.39.4`.
- **Alert Script (`scripts/nodemailer_alerts/package.json`):** `nodemailer`, `dotenv`.

### 10.2 Annexure – 2: Summary of Functional Requirements
- **FR1:** JWT authentication, token revocation blacklist, and 4-role RBAC (`patient`, `caregiver`, `doctor`, `admin`).
- **FR2:** Patient, medical record, and vitals CRUD with Pydantic v2 validation and idempotency support.
- **FR3:** Deterministic PHI de-identification (`DeIdentifier`) and pre-cloud regex boundary enforcement (`PHIScanner`).
- **FR4:** Asynchronous `202 Accepted` hybrid analysis pipeline (`TaskQueue`, `GroqCoordinator`, `MedicalAnalyzer`, `HistorySummarizer`).
- **FR5:** Configurable `PolicyEngine` rule evaluation and sanitized `CaregiverNotifier` alert dispatch.
- **FR6:** Alert acknowledgement, delivery status webhooks, and admin DLQ/queue inspection endpoints.
- **FR7:** Immutable `AuditMiddleware` logging and patient audit trail query API.
- **FR8:** Multi-role React 19 UI with multilingual support (`en`/`hi`/`kn`), Recharts vitals trends, SOS emergency modal, and Groq fallback.

### 10.3 Annexure – 3: Summary of Non-Functional Requirements
- **NFR1:** Zero PHI leakage across cloud APIs, caregiver notifications, and `structlog` logs.
- **NFR2:** Non-blocking API intake (`202 Accepted`), 10 s cached dependency probes, bounded LLM timeouts.
- **NFR3:** 3-state circuit breakers, exponential backoff retries, dead-letter queues, and startup task crash recovery.
- **NFR4:** Fernet field-level encryption at rest, TLS in transit, security headers, rate limiting, and injection defenses.
- **NFR5:** Modular repository/adapter architecture with Motor→PyMongo abstraction and 436 automated tests.
- **NFR6:** Structured JSON logging, Prometheus `/api/v1/metrics`, and OpenTelemetry OTLP distributed tracing.

### 10.4 Sample Git Source Code Repository Structure
```text
AI_Medical_Multi_Agent/
├── .github/
│   ├── instructions/PHASE_EXECUTION.instructions.md
│   └── workflows/ci.yml
├── backend/
│   ├── app/
│   │   ├── api/v1/          # 11 FastAPI routers, auth deps, error handlers
│   │   ├── core/            # config, privacy, security, encryption, audit, rate_limiter, tracing
│   │   ├── db/              # AsyncMongoClient + 8 repositories
│   │   ├── models/          # Pydantic v2 domain models
│   │   ├── services/        # coordinator, local_agents, notifications, queue, risk_policy, metrics
│   │   ├── workers/         # analysis_worker.py, summarization_worker.py
│   │   └── main.py          # FastAPI lifespan & middleware wiring
│   ├── docs/                # architecture.md, setup.md
│   ├── tests/               # unit (16), integration (5), security (4), privacy (1), chaos (1), performance (1)
│   ├── Dockerfile
│   ├── pyproject.toml
│   ├── requirements.txt
│   └── test_medgemma.py
├── docs/                    # CONTINUITY, DASHBOARDS, DATA_FLOW_SECURITY, PRIVACY_POLICY, RUNBOOKS, etc.
├── frontend/
│   ├── src/
│   │   ├── components/      # Layout/ (Header, MainLayout, Sidebar, SOSModal) & Views/ (8 views)
│   │   ├── context/         # AppContext.jsx
│   │   ├── data/            # mockData.js (en/hi/kn translations & fallback data)
│   │   └── services/        # apiService.js, groqService.js
│   ├── Dockerfile
│   ├── nginx.conf
│   └── package.json
├── scripts/
│   └── nodemailer_alerts/   # Standalone Node.js Gmail SMTP alert utility
├── docker-compose.yml
├── PHASE_1_FOUNDATION.md ... PHASE_5_HARDENING_COMPLIANCE.md
├── AGENTS.md
├── Readme.md
└── report.tex
```

### 10.5 Annexure – 4: Deployment and Test Evidence

| Evidence Item | Reference in Report / Repository |
| :--- | :--- |
| Containerized deployment definition & Nginx config | [docker-compose.yml](file:///C:/Users/hptfb/Documents/Github/AI_Medical_Multi_Agent/docker-compose.yml), [backend/Dockerfile](file:///C:/Users/hptfb/Documents/Github/AI_Medical_Multi_Agent/backend/Dockerfile), [frontend/Dockerfile](file:///C:/Users/hptfb/Documents/Github/AI_Medical_Multi_Agent/frontend/Dockerfile), [frontend/nginx.conf](file:///C:/Users/hptfb/Documents/Github/AI_Medical_Multi_Agent/frontend/nginx.conf) |
| Frontend & API integration modules | [apiService.js](file:///C:/Users/hptfb/Documents/Github/AI_Medical_Multi_Agent/frontend/src/services/apiService.js), [ChatArea.jsx](file:///C:/Users/hptfb/Documents/Github/AI_Medical_Multi_Agent/frontend/src/components/Views/ChatArea.jsx), [main.py](file:///C:/Users/hptfb/Documents/Github/AI_Medical_Multi_Agent/backend/app/main.py) |
| Verified local MedGemma-4B Ollama diagnostic log | [medgemma_test_20261116_045952.log](file:///C:/Users/hptfb/Documents/Github/AI_Medical_Multi_Agent/medgemma_test_20261116_045952.log) |
| Privacy & unit test execution logs (130 passed in session) | [test_privacy_validation.py](file:///C:/Users/hptfb/Documents/Github/AI_Medical_Multi_Agent/backend/tests/privacy/test_privacy_validation.py), [pyproject.toml](file:///C:/Users/hptfb/Documents/Github/AI_Medical_Multi_Agent/backend/pyproject.toml) |
| Benchmark evaluation & IEEE manuscript | [report.tex](file:///C:/Users/hptfb/Documents/Github/AI_Medical_Multi_Agent/report.tex) |
| Git commit history (15 commits) & phase specs | [PHASE_INDEX.md](file:///C:/Users/hptfb/Documents/Github/AI_Medical_Multi_Agent/PHASE_INDEX.md), [Readme.md](file:///C:/Users/hptfb/Documents/Github/AI_Medical_Multi_Agent/Readme.md) |

*Table 10.1: Deployment and test evidence*
