# ── Stage 1: Base Runtime Environment ──
FROM python:3.11-slim

# Prevent Python from writing .pyc files and buffer stdout/stderr
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PIP_DEFAULT_TIMEOUT=120 \
    PIP_RETRIES=10 \
    PORT=8000

# Install minimal OS dependencies for healthchecks, TLS, and ONNX CPU threading
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    ca-certificates \
    libgomp1 \
 && rm -rf /var/lib/apt/lists/*

# Create non-root user for principle of least privilege
RUN addgroup --system --gid 1001 appgroup && \
    adduser --system --uid 1001 --gid 1001 --no-create-home appuser

WORKDIR /app

# Install Python dependencies first (leverages layer caching)
COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

# Copy application source code
COPY --chown=appuser:appgroup app ./app
COPY --chown=appuser:appgroup pyproject.toml ./pyproject.toml

# Persistent local cache for FastEmbed ONNX models (appuser has --no-create-home)
RUN mkdir -p /app/.rag_cache && chown -R appuser:appgroup /app/.rag_cache
ENV FASTEMBED_CACHE_PATH=/app/.rag_cache \
    RAG_CACHE_DIR=/app/.rag_cache \
    HF_HOME=/app/.rag_cache/hf \
    HF_XET_CACHE=/app/.rag_cache/hf/xet \
    HOME=/tmp

# Switch to non-root user
USER appuser

# Expose backend API port
EXPOSE 8000

# Health check using FastAPI liveness endpoint
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:8000/api/v1/health || exit 1

# Start Uvicorn ASGI server
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
