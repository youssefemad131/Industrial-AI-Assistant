"""Zero-dependency web server for the demo:  python -m backend.serve   (default http://localhost:8000)
Serves web/factorylens_web.html at "/" and the chatbot API at POST /chat (CORS enabled)."""
import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from .engine import FactoryLens, ERROR_MSG
from .web_adapter import to_web

PAGE = Path(__file__).parent.parent / "web" / "factorylens_web.html"
bot = FactoryLens()


class Handler(BaseHTTPRequestHandler):
    def _send(self, code, body: bytes, ctype="application/json"):
        self.send_response(code)
        self.send_header("Content-Type", ctype + "; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")          # CORS for pages opened from another origin/file
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.end_headers()
        self.wfile.write(body)

    def _json(self, code, obj):
        self._send(code, json.dumps(obj, ensure_ascii=False).encode("utf8"))

    def do_OPTIONS(self):
        self._send(204, b"")

    def do_GET(self):
        if self.path in ("/", "/index.html", "/factorylens_web.html"):
            self._send(200, PAGE.read_bytes(), "text/html")
        elif self.path == "/health":
            self._json(200, {"status": "ok", "data": "synthetic"})
        else:
            self._json(404, {"error": "not found"})

    def do_POST(self):
        if self.path != "/chat":
            return self._json(404, {"error": "not found"})
        try:
            body = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
            text = str(body.get("message") or body.get("prompt") or "").strip()
            sid = body.get("session_id") or "ip-" + self.client_address[0]
        except (ValueError, TypeError):
            return self._json(400, {"reply": "Bad request: send JSON with a message field.", "error": "bad_request"})
        try:
            self._json(200, to_web(bot.ask(text, sid), body.get("persona")))
        except Exception:  # E5: plain message, never a stack trace
            self._json(200, {"reply": ERROR_MSG["en"], "observed": "Not applicable.", "hypothesis": "None.",
                             "missing_data": "Not assessed.", "evidence_strength": "Not assessed", "source": "-",
                             "time_range": "-", "next_check": "Retry or talk to a person.",
                             "quick_replies": ["Retry", "Talk to a person"], "type": "error"})

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    port = int(os.getenv("PORT", "8000"))
    print(f"FactoryLens AI web demo: http://localhost:{port}   (Ctrl+C to stop)")
    ThreadingHTTPServer(("0.0.0.0", port), Handler).serve_forever()
