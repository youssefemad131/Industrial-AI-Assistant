import React, { useEffect, useRef, useState } from "react";
import { api } from "../api.js";

const PERSONAS = {
  Mariam: { label: "Mariam — New QC technician", note: "Guided questions, plain wording and bilingual block labels." },
  Omar: { label: "Omar — Shift QC inspector", note: "Short, one-reply checks designed for a busy shift." },
  Salma: { label: "Salma — QC engineer", note: "Counts, evidence strength, calculations and missing-data details." }
};
const SUGGESTED = ["Did defects go up this week?", "Help me investigate the increase in paint defects", "Show me the numbers behind shift 3",
  "Which supplier lot is the problem?", "What maintenance happened?", "Show the calculation", "Talk to a person"];
const HELLO = "Hello, I am FactoryLens AI. I help you investigate paint defects using synthetic data only. I can compare periods, show evidence and identify missing data. I cannot confirm a root cause or make the final production decision. That decision stays with you.";

function Blocks({ d }) {
  const f = (v, fb) => (v === undefined || v === null || v === "" ? fb : v);
  return (
    <>
      <div className="results" aria-label="Explainable answer">
        <div className="block"><h3>Observed fact <span lang="ar">(حقيقة مُلاحظة)</span></h3><p dir="auto">{f(d?.observed, "Observed facts will appear here after you ask a question.")}</p></div>
        <div className="block"><h3>Hypothesis <span lang="ar">(فرضية)</span></h3><p dir="auto">{f(d?.hypothesis, "Possible explanations will appear here, with evidence strength.")}</p></div>
        <div className="block"><h3>Missing data <span lang="ar">(بيانات ناقصة)</span></h3><p dir="auto">{f(d?.missing_data, "Missing information and limitations will appear here.")}</p></div>
      </div>
      <div className="meta">
        <div><b>Evidence strength</b><span>{f(d?.evidence_strength, "Not assessed")}</span></div>
        <div><b>Source &amp; time range</b><span>{d ? [d.source, d.time_range].filter((x) => x && x !== "-").join(" · ") || "-" : "Shown after a response"}</span></div>
        <div><b>Next check</b><span>{f(d?.next_check, "Shown after a response")}</span></div>
      </div>
    </>
  );
}

export default function Chat({ initial, onNew }) {
  const [persona, setPersona] = useState(initial?.persona || "Omar");
  const [convId, setConvId] = useState(initial?.id || null);
  const [msgs, setMsgs] = useState(() => (initial?.messages || []).map((m) => ({ role: m.role, text: m.role === "user" ? m.content : m.data?.reply || m.content, data: m.data })));
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState({ kind: "", msg: initial ? "Conversation loaded." : "Waiting for a question." });
  const box = useRef(null);
  const input = useRef(null);
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [msgs]);

  const last = [...msgs].reverse().find((m) => m.role === "assistant" && m.data);
  const lastData = last?.data;

  const send = async (raw) => {
    const q = (raw || "").trim();
    if (!q || busy) return;
    setMsgs((m) => [...m, { role: "user", text: q }]); setText(""); setBusy(true);
    setStatus({ kind: "", msg: "Contacting the analysis service…" });
    try {
      const r = await api("/api/v1/chat", { method: "POST", body: { message: q, conversationId: convId || undefined, persona } });
      setConvId(r.conversationId);
      setMsgs((m) => [...m, { role: "assistant", text: r.data.reply, data: r.data }]);
      setStatus({ kind: "good", msg: r.data.mode === "claude" ? "Answer computed by the Python engine; language support by Claude." : "Answer computed by the Python engine (rules-only mode)." });
    } catch (err) {
      setMsgs((m) => [...m, { role: "assistant", text: "I couldn't complete that request. " + err.message, error: true }]);
      setStatus({ kind: "error", msg: err.message });
    } finally { setBusy(false); input.current?.focus(); }
  };

  return (
    <div className="layout">
      <aside className="panel" aria-label="Chatbot settings and suggested tasks">
        <h2>Start an investigation</h2>
        <label htmlFor="persona">Choose your user profile</label>
        <select id="persona" value={persona} onChange={(e) => setPersona(e.target.value)}>
          {Object.entries(PERSONAS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <div className="persona-note">{PERSONAS[persona].note}</div>
        <div className="quick" role="group" aria-label="Suggested questions">
          {SUGGESTED.map((s) => <button key={s} type="button" className="secondary" disabled={busy} onClick={() => send(s)}>{s}</button>)}
        </div>
        <button type="button" className="ghost dark" onClick={onNew}>New conversation</button>
      </aside>
      <section className="chatpanel" aria-label="FactoryLens chatbot">
        <div className="chathead"><strong>Investigation assistant</strong><span className="badge ok">Backend-connected interface</span></div>
        <div className="messages" ref={box} role="log" tabIndex={0} aria-label="Conversation" aria-live="polite" aria-relevant="additions">
          <div className="bubble bot">{HELLO}</div>
          {msgs.map((m, i) => (
            <div key={i} className={"bubble " + (m.role === "user" ? "user" : "bot")} dir="auto">
              {m.text}
              {m.data?.ai_summary && <div className="aisum"><b>Plain-language summary (AI, checked against the engine's numbers):</b> {m.data.ai_summary}</div>}
              {m.data?.understood_as && <div className="muted small">Understood as: “{m.data.understood_as}”</div>}
            </div>
          ))}
          {busy && <div className="bubble bot muted">Working on it…</div>}
        </div>
        {!busy && lastData?.quick_replies?.length > 0 && (
          <div className="qr" role="group" aria-label="Quick replies">
            {lastData.quick_replies.map((q) => <button key={q} type="button" className="secondary" onClick={() => send(q)}>{q}</button>)}
          </div>
        )}
        <form className="composer" onSubmit={(e) => { e.preventDefault(); send(text); }}>
          <label htmlFor="message" className="sr">Your question</label>
          <input id="message" ref={input} value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask about paint defects… (English or Arabic)" autoComplete="off" maxLength={2000} />
          <button className="primary" type="submit" disabled={busy || !text.trim()}>Send</button>
        </form>
        <Blocks d={lastData} />
        <div className={"status " + status.kind} role="status">{status.msg}</div>
      </section>
    </div>
  );
}