"""FactoryLens Python analysis service (FastAPI). Run from the repository root:
    python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
Private endpoint used by the Node API: POST /internal/chat (needs X-Internal-API-Key)."""
import os
import secrets

from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel

load_dotenv()
from .engine import FactoryLens, ERROR_MSG  # noqa: E402  (after load_dotenv so LOG_FILE etc. are read)
from .web_adapter import to_web  # noqa: E402

app = FastAPI(title="FactoryLens Python Analysis Service", description="Synthetic factory data only")
bot = FactoryLens()


class Ask(BaseModel):
    question: str
    session_id: str | None = None
    persona: str | None = None


@app.get("/health")
def health():
    return {"status": "ok", "service": "factorylens-python", "data": "synthetic"}


def verify_internal_key(x_internal_api_key: str | None):
    expected = os.getenv("PYTHON_SERVICE_API_KEY", "")
    if not expected:
        raise HTTPException(status_code=503, detail="Python internal API key is not configured")
    if not x_internal_api_key or not secrets.compare_digest(x_internal_api_key, expected):
        raise HTTPException(status_code=401, detail="Invalid internal API key")


def _answer(body: Ask):
    try:
        return to_web(bot.ask(body.question, body.session_id), body.persona)
    except Exception:  # E5: plain message, never a stack trace
        msg = ERROR_MSG["en"]
        return {"reply": msg, "full_text": msg, "observed": "Not applicable.", "hypothesis": "None.", "missing_data": "Not assessed.",
                "evidence_strength": "Not assessed", "source": "-", "time_range": "-", "next_check": "Retry or talk to a person.",
                "quick_replies": ["Retry", "Talk to a person"], "type": "error", "intent": "error", "lang": "en"}


@app.post("/internal/chat")
def internal_chat(body: Ask, x_internal_api_key: str | None = Header(default=None, alias="X-Internal-API-Key")):
    verify_internal_key(x_internal_api_key)
    return _answer(body)


# Backward compatible with the M3 demo route.
@app.post("/chat")
def chat(body: Ask, x_internal_api_key: str | None = Header(default=None, alias="X-Internal-API-Key")):
    verify_internal_key(x_internal_api_key)
    return _answer(body)
