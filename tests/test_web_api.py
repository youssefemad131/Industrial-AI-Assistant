"""Starts the real HTTP server on a free port and checks the contract the web page expects.
   python tests/test_web_api.py"""
import json, sys, threading, urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent.parent))
import os; os.environ.setdefault("LOG_FILE", "/tmp/web_test_log.jsonl")
from backend.serve import Handler

srv = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
base = f"http://127.0.0.1:{srv.server_address[1]}"
threading.Thread(target=srv.serve_forever, daemon=True).start()

def post(msg, sid="web-test", persona="Mariam"):
    req = urllib.request.Request(base + "/chat", json.dumps({"message": msg, "prompt": msg, "persona": persona, "session_id": sid}).encode(),
                                 {"Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(req).read())

KEYS = {"reply", "observed", "hypothesis", "missing_data", "evidence_strength", "source", "time_range", "next_check"}
fails = []
def check(name, cond):
    print(("PASS " if cond else "FAIL ") + name); cond or fails.append(name)

page = urllib.request.urlopen(base + "/").read().decode()
check("GET / serves the web page", "FactoryLens AI" in page and "session_id:sessionId" in page)
check("GET /health", json.loads(urllib.request.urlopen(base + "/health").read())["status"] == "ok")
pre = urllib.request.urlopen(urllib.request.Request(base + "/chat", method="OPTIONS"))
check("CORS preflight (204 + Allow-Origin)", pre.status == 204 and pre.headers["Access-Control-Allow-Origin"] == "*")

r = post("Did defects go up this week?", persona="Omar")
check("contract keys present", KEYS <= set(r))
check("quick check numbers", "3.8%" in r["observed"] and "2.0%" in r["observed"] and r["evidence_strength"].startswith("Not assessed"))

r1 = post("Help me investigate the increase in paint defects", sid="flow")
check("clarifying question + quick replies", r1["type"] == "clarify" and "Latest week (25-29 Oct)" in r1["quick_replies"])
r2 = post("Latest week (25-29 Oct)", sid="flow")
check("quick reply answered in same session -> investigation", r2["intent"] == "guided_investigation" and r2["evidence_strength"] == "moderate")
check("hypothesis block + missing data block filled", "may contribute" in r2["hypothesis"] and "L-018" in r2["missing_data"])
r3 = post("Is the oven definitely the cause?", sid="flow")
check("refuses to confirm cause + handover", r3["intent"].startswith("handover") and "cannot confirm a root cause" in r3["reply"])
check("Start over resets to greeting", post("Start over", sid="flow")["intent"] == "greeting")
post("What's the weather?", sid="rt"); check("Retry re-runs previous question", post("Retry", sid="rt")["intent"] in ("fallback", "handover:two_fallbacks"))
req = urllib.request.Request(base + "/chat", b"not json", {"Content-Type": "application/json"})
try: urllib.request.urlopen(req); check("bad JSON -> 400", False)
except urllib.error.HTTPError as e: check("bad JSON -> 400", e.code == 400)
print("\nALL PASS" if not fails else f"\nFAILED: {fails}"); sys.exit(1 if fails else 0)
