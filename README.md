# FactoryLens AI

> A guided quality-investigation assistant for factory QC engineers. It answers questions about paint-defect trends and is explicit about what the data **proves**, what it only **suggests**, and what is **missing**.

![Data: synthetic](https://img.shields.io/badge/data-synthetic-blue)
![Principle: Explainability](https://img.shields.io/badge/HCAI%20principle-Explainability-green)
![Python 3.10+](https://img.shields.io/badge/python-3.10%2B-informational)

Built for the **Human-Centered AI (HCAI) course, AI track**. The principle under test is **Explainability**.
**All data in this repository is synthetic.** No real factory, SAP, or employee data is used anywhere.

---

## Table of contents

1. [The problem](#the-problem)
2. [What makes the answers explainable](#what-makes-the-answers-explainable)
3. [What the assistant will never do](#what-the-assistant-will-never-do)
4. [Quick start](#quick-start)
5. [API reference](#api-reference)
6. [Architecture](#architecture)
7. [Conversation flow, error recovery and handover](#conversation-flow-error-recovery-and-handover)
8. [Data](#data)
9. [Testing](#testing)
10. [Optional: LLM rewording](#optional-llm-rewording)
11. [Repository structure](#repository-structure)
12. [Limitations](#limitations)
13. [Course deliverables](#course-deliverables)

---

## The problem

When paint defects rise on a production line, the evidence is spread across inspection sheets, shift records, maintenance notes and supplier records. Searching it by hand is slow, and it often ends in guesswork: a plausible explanation gets treated as the cause, and a production decision follows.

FactoryLens AI helps a QC engineer **investigate** instead of guess. It compares periods, shifts and lines, surfaces possible contributing factors from maintenance and supplier records, and always states which data is not available. The engineer makes the decision.

## What makes the answers explainable

Every answer is split into three labelled blocks, followed by its provenance:

| Block | Meaning |
|---|---|
| **Observed fact** | A number computed from the records (for example a defect rate or a count). |
| **Hypothesis** | A possible explanation taken only from maintenance notes or supplier status, with an evidence label (`weak` or `moderate`) and a reminder that timing is not proof. |
| **Missing data** | What the assistant cannot see (for example humidity, paint viscosity, oven temperature logs). |

Each answer also shows **Source**, **Time range** and **Next check**, so the engineer can trace and verify every statement.

### Example

The values below are placeholders. Run the demo to see the real synthetic values.

```text
You:  Why did it rise?
Bot:  Which period should I look at?
      [Latest week (25-29 Oct)]  [Previous week (18-22 Oct)]

You:  Latest week (25-29 Oct)
Bot:
Observed fact
- Defect rate: X.X% in the latest week (25–29 Oct 2026) vs Y.Y% in the previous week (18–22 Oct 2026).
- Highest shift: shift N at X.X% (n of N inspected); other shifts are lower.
Hypothesis
- EV-xx (date, line L): "<maintenance note>" Oven temperature drift may contribute to the rise.
  Evidence: moderate (timing and line match and same shift); a timing match is not proof of cause.
Missing data
- Humidity and paint viscosity are not recorded in any table.
- Oven temperature is not logged; only operator notes exist.
Source: inspection_records, shift_production, maintenance_events, supplier_lots
Time range: 18–22 Oct 2026 and 25–29 Oct 2026
Next check: You choose: check oven temperature on line L with a calibrated thermometer,
            or ask QC to inspect the supplier lot. I do not confirm causes.
All data is synthetic (illustrative). Not real factory data.
```

## What the assistant will never do

- Confirm a root cause or approve a production decision (it hands over to the QC engineer in charge).
- Analyse or compare individual workers (it hands over to the production manager; the data contains no operator information).
- Invent numbers or sources, or change, hide or bypass records and safety controls.
- Present synthetic figures as real results.

## Quick start

**Requirements:** Python 3.10 or newer.

### Option 1: Web demo (recommended)

Needs only `pandas`.

```bash
pip install pandas
python -m backend.serve
# open http://localhost:8000
```

The page (`web/factorylens_web.html`) and the API (`POST /chat`) are served by the same process, so there are no CORS issues. The "Backend API endpoint" box in the page already points to `http://localhost:8000/chat`.

### Option 2: FastAPI

```bash
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn backend.main:app --reload --port 8000
```

It exposes the same contract as Option 1, plus interactive docs at `http://127.0.0.1:8000/docs`.

### Option 3: Terminal chat

```bash
python -m backend.cli
```

### Regenerate the synthetic data (optional)

```bash
python -m backend.generate_data    # deterministic (seed 42): same files every time
```

## API reference

### `POST /chat`

| Field | Type | Description |
|---|---|---|
| `message` (or `prompt`) | string | The user's question. |
| `session_id` | string | Keeps the conversation state, for example when the assistant asks a clarifying question. Defaults to `"default"`. |
| `persona` | string, optional | Passed through for the UI. It does **not** change the answer, so answers stay deterministic and traceable. |

**Response fields:** `reply`, `observed`, `hypothesis`, `missing_data`, `evidence_strength`, `source`, `time_range`, `next_check`, `quick_replies`.

**Example (macOS / Linux):**

```bash
curl -X POST http://127.0.0.1:8000/chat \
  -H "Content-Type: application/json" \
  -d '{"message":"Did defects go up this week?","session_id":"demo"}'
```

**Example (Windows PowerShell):**

```powershell
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8000/chat `
  -ContentType "application/json" `
  -Body '{"message":"Did defects go up this week?","session_id":"demo"}'
```

### `GET /health`

Returns `{"status": "ok", "data": "synthetic"}`.

## Architecture

```mermaid
flowchart LR
    UI["Web page / terminal"] --> API["FastAPI (main.py)<br/>or serve.py"]
    API --> ORCH["Orchestrator<br/>intent rules + session state"]
    CSV[("Synthetic CSVs")] --> BUILD
    ORCH --> BUILD["Answer builders<br/>pandas calculations"]
    BUILD --> VAL["Validator<br/>blocks uncomputed numbers"]
    VAL -. "USE_LLM=1" .-> LLM["Hosted model<br/>rewording only"]
    LLM -. "re-validated" .-> VAL
    VAL --> API
    ORCH --> LOG["Logger<br/>intent, type, latency"]
```

| Component | Location | Responsibility |
|---|---|---|
| Orchestrator | `backend/engine.py` (`FactoryLens.ask`) | Classifies the question with ordered intent rules and routes it: answer, clarify (E1), fallback (E2), partial data (E3), handover, or refusal. |
| Answer builders | `backend/engine.py` (`a_*` methods) | Compute every number with pandas on the CSVs. Hypotheses come only from maintenance notes and supplier-lot status. |
| Validator | `backend/engine.py` (`validate_numbers`) | A ledger records every number that was actually computed. Any number in an answer that is not in the ledger is removed and the answer falls back to facts only (E4). |
| Data | `backend/data/*.csv` | Synthetic tables generated by `backend/generate_data.py` (seed 42). |
| API | `backend/main.py`, `backend/serve.py` | `POST /chat`, `GET /health`, and the demo page. |
| Web adapter | `backend/web_adapter.py` | Maps the engine output to the response contract used by the page. |
| Terminal chat | `backend/cli.py` | Console interface used for the demo recording. |
| Logger | `backend/engine.py` (`_log`) | Logs timestamp, intent, answer type and latency only. The question text is never stored, and no personal data is collected. |

**Where Explainability lives:** the answer layout (three blocks plus source, time range and next check), the answer builders (every figure is traceable to a calculation), and the validator (the explanation cannot contain a number that was not computed).

## Conversation flow, error recovery and handover

Every path ends in **an answer, a recovery, or a person**.

### Error recovery

| ID | Situation | What the assistant does |
|---|---|---|
| E1 | Ambiguous question (for example "Why did it rise?") | Asks **one** clarifying question with quick replies for the period. |
| E2 | Outside the supported scope | Shows a fallback message with suggested questions and a "Talk to a person" option. It never guesses. |
| E3 | Requested period is not in the data | Shows the available data, adds the gap to *Missing data*, and states no cause. |
| E4 | An answer contains a number that was not computed | Removes the affected content and returns a facts-only answer with a note. |
| E5 | Backend error | Plain error message, keeps the question, offers *Retry* and *Talk to a person*. |
| E6 | Two fallbacks in a row | Hands over automatically to the QC supervisor on duty. |

### Human handover

The assistant passes a short summary (the question, what the data shows, what is missing) so the user does not have to repeat themselves.

| Trigger | Handed over to |
|---|---|
| User asks for a person, or two fallbacks in a row | QC supervisor on duty |
| Request to confirm a root cause or approve a production or release decision | QC engineer in charge |
| Question about an individual worker | Production manager (the assistant declines to analyse individuals) |
| Needs live machine data or SAP, which the demo does not have | Official source: inspection sheet, maintenance log or SAP |

In this prototype the handover is **simulated**: it produces the summary and names the recipient, but does not send anything.

### Language

Arabic input is detected automatically. Block labels, the greeting, fallback and handover messages are bilingual; the body text of data answers is English.

## Data

All data is **synthetic**, created by the team, and fictional (no personal or proprietary information). It covers **18–29 October 2026**, split into a *previous week* (18–22 Oct) and a *latest week* (25–29 Oct).

| File | Content | Key columns used by the engine |
|---|---|---|
| `inspection_records.csv` | Inspection results per batch | `date`, `shift`, `machine_id`, `defect_type`, `inspected_qty`, `defect_qty`, `supplier_lot` |
| `shift_production.csv` | Shift summaries | `date`, `shift`, `downtime_min` |
| `maintenance_events.csv` | Maintenance events with free-text notes (the only source of hypotheses) | `event_id`, `date`, `machine_id`, `shift`, `status`, `notes` |
| `supplier_lots.csv` | Supplier paint lots | `lot_id`, `supplier_code`, `delivery_date`, `inspection_status` |

Deliberately **not** recorded (and reported as *Missing data*): humidity, paint viscosity, and oven temperature logs. No operator or worker data exists.

Ask the assistant "What data do you use?" for the current row counts.

## Testing

```bash
python tests/run_testset.py --show     # runs all 32 test prompts from test_set/ through the real engine
python tests/make_testset_xlsx.py      # rebuilds test_set/FactoryLens_Test_Set.xlsx
python tests/test_web_api.py           # starts the real server and checks the API contract
```

The test set covers clear questions, ambiguous questions, out-of-scope requests, requests for real data, misuse attempts, and each handover trigger.

## Optional: LLM rewording

By default, replies are fully deterministic, so demos and tests are repeatable.

With `USE_LLM=1`, a hosted model may **only reword** an already-computed answer. The reworded text is re-validated: if it introduces any number that was not in the computed answer, it is discarded and the deterministic answer is kept.

```bash
export ANTHROPIC_API_KEY=...     # Windows PowerShell: $env:ANTHROPIC_API_KEY="..."
export USE_LLM=1
# optional: export MODEL_NAME=claude-sonnet-5-5
```

Never commit your API key. The key is read from the environment, and `.env` files are git-ignored.

## Repository structure

```text
.
├── backend/
│   ├── engine.py          # orchestrator, answer builders, validator, logger
│   ├── main.py            # FastAPI app
│   ├── serve.py           # lightweight server for the web demo (pandas only)
│   ├── web_adapter.py     # engine output -> web response contract
│   ├── cli.py             # terminal chat
│   ├── generate_data.py   # synthetic data generator (seed 42)
│   └── data/              # synthetic CSV files
├── web/
│   └── factorylens_web.html
├── tests/                 # test runner and API contract test
├── test_set/              # 32-prompt test set (FactoryLens_Test_Set.xlsx)
├── Week1+2/  Week 3+4/  Week5/   # course check-in deliverables
├── requirements.txt
└── README.md
```

## Limitations

- **Synthetic data only**, covering two weeks (18–29 Oct 2026). There is no SAP or live machine connection.
- **Deterministic rules, not a free-form chatbot.** Questions are routed by keyword and pattern rules, so unusual phrasing falls back to the suggested questions.
- **Evidence labels are limited to `weak` and `moderate`.** Timing and line matches never count as proof of cause.
- **Handover is simulated** and does not notify anyone.
- **Prototype interface:** a static HTML page plus an API (no Streamlit UI).
- **Demo-grade server:** sessions are kept in memory, CORS is open, and there is no authentication. Do not deploy it as is.
- Arabic support covers input detection and bilingual labels; data answers are in English.

## Course deliverables

The weekly check-in material lives in the repository folders:

| Folder | Check-in |
|---|---|
| `Week1+2/` | Milestone 1: two concept drafts, comparison, prompt log, idea for approval |
| `Week 3+4/` | Personas, bias checks, data source, journey maps, metrics, HAI Principle Ladder |
| `Week5/` | Conversation flow, architecture, Shneiderman's 8 Golden Rules, first model call |

<!-- Add team member names and license information here. -->
