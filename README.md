# FactoryLens AI

Guided quality-investigation assistant for paint defects (HCAI course project, Explainability principle). **All data is synthetic** (18–29 Oct 2026).
Every data answer has three blocks — **Observed fact / Hypothesis / Missing data** — plus source, time range, evidence strength and a next check.
The engineer decides: the system never confirms a root cause, never approves a production decision, never analyses individual workers.

## Architecture

```
React (frontend/, :5173) ──► Node/Express API (node-backend/, :3000) ──► Python engine (backend/, :8000)
   login, chat, users          JWT auth, roles, MongoDB history,           pandas on 4 CSV files, intent rules,
                               optional Claude layer                       number validator, safety rules
```

| Part | What it does |
|---|---|
| `backend/engine.py` | Rule-based intents + pandas. **Every number is computed here.** A validator blocks any number that was not computed. Refusals, handovers and the "never confirm a cause" rule live here. |
| `node-backend/` | Authentication (code + password, access/refresh tokens), roles (admin / supervisor / worker), user management, conversation history (MongoDB), chat API. |
| Claude (optional) | Only used when `ANTHROPIC_API_KEY` + `ANTHROPIC_MODEL` are set. (1) If the engine does not understand a message, Claude maps it to a supported question (tool call) or answers small talk without numbers. (2) For data answers it writes a 1–2 sentence summary; the summary is **dropped** if it contains any number that is not in the engine's answer. Claude never calculates. |
| `frontend/` | Login, forced password change, Investigation (chat + three evidence blocks), Conversations, Users (add user, roles, activate/deactivate, reset password), Account (change password, system status). |

**Which model / key:** Anthropic Claude via `@anthropic-ai/sdk`; model ID goes in `ANTHROPIC_MODEL`. The key is **optional** — leave it empty and the app runs in *rules-only* mode (full app, no Claude). Never commit a key.

## Install

Requirements: Python 3.10+, Node 20+, MongoDB (local service or Atlas URI).

```powershell
# 1) Python engine
py -m venv .venv
.venv\Scripts\Activate.ps1
py -m pip install -r requirements.txt
copy .env.python.example .env        # then set PYTHON_SERVICE_API_KEY to a long random string

# 2) Node API
cd node-backend
npm install
copy .env.example .env               # set MONGODB_URI, both JWT secrets, the SAME PYTHON_SERVICE_API_KEY
                                     # optional: ANTHROPIC_API_KEY and ANTHROPIC_MODEL

# 3) Frontend
cd ..\frontend
npm install
copy .env.example .env               # VITE_API_URL=http://localhost:3000
```

## Run (4 terminals)

```powershell
# T1 (repo root, venv active)
py -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
# T2
cd node-backend; npm run dev
# T3 – create the first admin once
cd node-backend; npm run create-admin -- "Factory Admin" ADMIN01 admin@example.com "ChooseA_StrongPassword123!"
# T4
cd frontend; npm run dev             # open http://localhost:5173 and log in with ADMIN01
```

Add more users in the **Users** tab. A new user gets a one-time temporary password and must choose their own at first login.
Health checks: `http://127.0.0.1:8000/health`, `http://localhost:3000/health`. The **Account** tab shows whether Python is reachable and whether Claude is on.

## Tests

```powershell
py tests/run_testset.py              # Week 6-7 test set (T01-T32) + 3 rows added in Milestone 4 (T33-T35), through the real engine
py tests/test_web_api.py             # engine web contract
cd node-backend; npm test            # Node AI layer (Claude mocked); start tests/stub_python_service.py 8011 first, see header of test/ai.test.mjs
```
The Python test runner checks the engine only. For the Milestone 4 results, run the same prompts through the running app (`POST /api/v1/chat` or the UI) and record what it really returned.

## What the system does NOT do

- It does not use real factory data or any live SAP/machine connection; it only knows 18–29 Oct 2026 and four synthetic tables.
- It never confirms a root cause or approves a production decision, and it does not analyse or compare individual workers (the data has no operator information).
- Humidity, paint viscosity and oven temperature are not recorded, so it cannot measure them; hypotheses come only from maintenance notes and supplier-lot status and are always labelled with evidence strength.
- Understanding is rule-based (plus Claude when enabled): unusual wording can fall back to "I cannot answer that", and two fallbacks in a row hand over to a person.

## Checkpoint

1. Runs end to end from the repository: install and run steps above; key needed: `PYTHON_SERVICE_API_KEY` (own secret, both `.env` files), `ANTHROPIC_API_KEY` optional.
2. Principle feature live: three-block Explainable answer in the Investigation tab. Screenshots: `docs/evidence_investigation.png` (guided investigation, three blocks) and `docs/evidence_compare_shifts.png` (shift comparison, logged in as admin).
