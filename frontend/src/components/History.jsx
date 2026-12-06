import React, { useEffect, useState } from "react";
import { api } from "../api.js";

export default function History({ onOpen }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(null);
  const load = () => api("/api/v1/chat").then((d) => setRows(d.conversations)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const open = async (id) => {
    try { const { conversation: c } = await api(`/api/v1/chat/${id}`); onOpen({ id: c._id, persona: c.persona, messages: c.messages }); }
    catch (e) { setError(e.message); }
  };
  const del = async (id) => {
    try { await api(`/api/v1/chat/${id}`, { method: "DELETE" }); setConfirm(null); load(); }
    catch (e) { setError(e.message); }
  };

  return (
    <section className="panel" aria-labelledby="hist-h">
      <h2 id="hist-h">Your conversations</h2>
      {error && <p className="err" role="alert">{error}</p>}
      {rows === null && !error && <p className="muted">Loading…</p>}
      {rows?.length === 0 && <p className="muted">No conversations yet. Start one in the Investigation tab.</p>}
      <ul className="list">
        {rows?.map((c) => (
          <li key={c.id}>
            <div className="grow">
              <strong>{c.title}</strong>
              <div className="muted small">{new Date(c.updatedAt).toLocaleString()}</div>
            </div>
            <button type="button" className="secondary" onClick={() => open(c.id)}>Open</button>
            {confirm === c.id
              ? <><button type="button" className="danger" onClick={() => del(c.id)}>Confirm delete</button><button type="button" className="secondary" onClick={() => setConfirm(null)}>Cancel</button></>
              : <button type="button" className="secondary" onClick={() => setConfirm(c.id)} aria-label={`Delete conversation ${c.title}`}>Delete</button>}
          </li>
        ))}
      </ul>
    </section>
  );
}
