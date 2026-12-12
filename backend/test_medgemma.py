#!/usr/bin/env python3
"""Diagnostic script verifying local Ollama connectivity and streamlined inference."""

from __future__ import annotations

import argparse
import json
import logging
import os
import re
import sys
import time
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Any

import httpx

BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

logger = logging.getLogger(__name__)
_THINK_BLOCK_RE = re.compile(r"<think>.*?</think>\s*", re.DOTALL)


@dataclass(frozen=True)
class OllamaDiagnosticConfig:
    """Resolved Ollama runtime configuration matching backend settings."""

    base_url: str
    model: str
    timeout: int
    num_ctx: int
    num_predict: int
    keep_alive: str


def _load_ollama_config() -> OllamaDiagnosticConfig:
    """Load streamlined Ollama settings from backend .env / Settings with safe fallbacks."""
    env_path = BACKEND_DIR / ".env"
    try:
        from dotenv import load_dotenv

        if env_path.exists():
            load_dotenv(env_path, override=False)
    except Exception:
        pass

    try:
        from app.core.config import get_settings

        settings = get_settings()
        return OllamaDiagnosticConfig(
            base_url=settings.OLLAMA_BASE_URL.rstrip("/"),
            model=settings.OLLAMA_MODEL,
            timeout=settings.OLLAMA_TIMEOUT,
            num_ctx=settings.OLLAMA_NUM_CTX,
            num_predict=min(settings.OLLAMA_NUM_PREDICT, 256),
            keep_alive=settings.OLLAMA_KEEP_ALIVE,
        )
    except Exception:
        return OllamaDiagnosticConfig(
            base_url=os.getenv("OLLAMA_BASE_URL", "http://localhost:11434").rstrip("/"),
            model=os.getenv("OLLAMA_MODEL", "qwen-smol:latest"),
            timeout=int(os.getenv("OLLAMA_TIMEOUT", "90")),
            num_ctx=int(os.getenv("OLLAMA_NUM_CTX", "4096")),
            num_predict=min(int(os.getenv("OLLAMA_NUM_PREDICT", "768")), 256),
            keep_alive=os.getenv("OLLAMA_KEEP_ALIVE", "10m"),
        )


def _strip_thinking(text: str) -> str:
    """Remove residual reasoning tags emitted by thinking models."""
    return _THINK_BLOCK_RE.sub("", text).strip()


def _generate_local(
    client: httpx.Client,
    cfg: OllamaDiagnosticConfig,
    *,
    prompt: str,
    temperature: float,
    response_format: str | None = None,
) -> dict[str, Any]:
    """Call Ollama /api/generate using the streamlined GPU-safe options."""
    payload: dict[str, Any] = {
        "model": cfg.model,
        "prompt": prompt,
        "stream": False,
        "keep_alive": cfg.keep_alive,
        "options": {
            "num_ctx": cfg.num_ctx,
            "num_predict": cfg.num_predict,
            "temperature": temperature,
        },
    }
    if response_format:
        payload["format"] = response_format
    if "qwen" in cfg.model.lower():
        payload["think"] = False

    response = client.post(
        f"{cfg.base_url}/api/generate",
        json=payload,
        timeout=cfg.timeout,
    )
    response.raise_for_status()
    return response.json()


def _configure_logging(save_log: bool = False) -> Path | None:
    """Configure console logging and optional file logging under backend/logs/."""
    handlers: list[logging.Handler] = [logging.StreamHandler()]
    log_path: Path | None = None
    if save_log:
        logs_dir = BACKEND_DIR / "logs"
        logs_dir.mkdir(parents=True, exist_ok=True)
        log_path = logs_dir / f"medgemma_test_{datetime.now().strftime('%Y%m%d_%H%M%S')}.log"
        handlers.insert(0, logging.FileHandler(log_path))

    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s - %(levelname)s - %(message)s",
        handlers=handlers,
    )
    return log_path


def test_medgemma() -> bool:
    """Verify Ollama reachability, model availability, and streamlined inference."""
    cfg = _load_ollama_config()

    logger.info("=" * 60)
    logger.info(
        "Local Ollama Diagnostic Test (model=%s, num_ctx=%d, num_predict=%d, keep_alive=%s)",
        cfg.model,
        cfg.num_ctx,
        cfg.num_predict,
        cfg.keep_alive,
    )
    logger.info("=" * 60)

    with httpx.Client() as client:
        # Test 1: Check if Ollama is running and configured model exists
        logger.info("\n[1] Checking Ollama connection...")
        try:
            response = client.get(f"{cfg.base_url}/api/tags", timeout=5)
            response.raise_for_status()
            models = response.json().get("models", [])
            logger.info("✓ Ollama is running (%s)", cfg.base_url)
            logger.info("✓ Available models: %d", len(models))
            available_names = [m.get("name", "") for m in models]
            for m in models:
                size_label = m.get("details", {}).get("parameter_size", "unknown")
                logger.info("  - %s (%s)", m.get("name"), size_label)
            if cfg.model not in available_names:
                logger.warning("⚠ Configured OLLAMA_MODEL '%s' not found in /api/tags", cfg.model)
        except Exception as e:
            logger.error("✗ Failed to connect to Ollama: %s", e)
            return False

        # Test 2: Concise medical query with streamlined options
        logger.info("\n[2] Testing concise medical query...")
        try:
            start_time = time.time()
            result = _generate_local(
                client,
                cfg,
                prompt="List 3 common symptoms of hypertension in one short bullet list.",
                temperature=0.3,
            )
            elapsed = time.time() - start_time
            content = _strip_thinking(result.get("response", ""))

            logger.info("✓ Model responded in %.2f seconds", elapsed)
            logger.info("\nResponse preview:\n%s", content[:300])
            logger.info("\nFull metrics:")
            logger.info("  - Total duration: %s ns", result.get("total_duration", "N/A"))
            logger.info("  - Load duration: %s ns", result.get("load_duration", "N/A"))
            logger.info("  - Prompt eval count: %s", result.get("prompt_eval_count", "N/A"))
            logger.info("  - Eval count: %s", result.get("eval_count", "N/A"))
        except httpx.TimeoutException:
            logger.error("✗ Request timed out after %ds", cfg.timeout)
            return False
        except Exception as e:
            logger.error("✗ Failed to query model: %s", e)
            return False

        # Test 3: Structured JSON entity extraction matching pipeline format="json"
        logger.info("\n[3] Testing structured JSON entity extraction...")
        try:
            start_time = time.time()
            result = _generate_local(
                client,
                cfg,
                prompt=(
                    'Extract entities from: "Patient reports persistent headache, fever of 102F, '
                    'and fatigue for 3 days."\n'
                    'Return ONLY valid JSON: {"symptoms": [...], "duration": "...", "severity": "..."}'
                ),
                temperature=0.2,
                response_format="json",
            )
            elapsed = time.time() - start_time
            raw_content = _strip_thinking(result.get("response", ""))
            parsed = json.loads(raw_content)

            logger.info("✓ JSON entity extraction completed in %.2f seconds", elapsed)
            logger.info("Extracted JSON: %s", json.dumps(parsed))
        except Exception as e:
            logger.error("✗ Failed entity extraction test: %s", e)
            return False

    logger.info("\n" + "=" * 60)
    logger.info("✓ All tests passed! Local Ollama pipeline (%s) is healthy.", cfg.model)
    logger.info("=" * 60)
    return True


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Verify local Ollama connectivity and streamlined inference.")
    parser.add_argument("--save-log", action="store_true", help="Save diagnostic output under backend/logs/")
    args = parser.parse_args()
    log_path = _configure_logging(save_log=args.save_log)
    ok = test_medgemma()
    if log_path is not None:
        logger.info("Log file saved to: %s", log_path)
    raise SystemExit(0 if ok else 1)
