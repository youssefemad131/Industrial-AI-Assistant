"""Tiny stdlib stand-in for backend.main (no FastAPI needed). Used by the Node AI-layer test.
   python tests/stub_python_service.py 8011"""
import json, sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent.parent))
import os; os.environ.setdefault("LOG_FILE", "/tmp/stub_log.jsonl")
from backend.engine import FactoryLens
from backend.web_adapter import to_web
bot = FactoryLens()

class H(BaseHTTPRequestHandler):
    def _j(self, code, obj):
        b = json.dumps(obj, ensure_ascii=False).encode(); self.send_response(code)
        self.send_header("Content-Type", "application/json"); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self): self._j(200, {"status": "ok"})
    def do_POST(self):
        if self.headers.get("X-Internal-API-Key") != "k": return self._j(401, {"detail": "Invalid internal API key"})
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        self._j(200, to_web(bot.ask(body["question"], body.get("session_id")), body.get("persona")))
    def log_message(self, *a): pass

if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1])), H).serve_forever()
