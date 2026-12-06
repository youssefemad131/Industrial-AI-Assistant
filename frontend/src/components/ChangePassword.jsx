import React, { useState } from "react";
import { api } from "../api.js";

export default function ChangePassword({ forced, user, onDone, onLogout }) {
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault(); setError("");
    if (next.length < 8) return setError("New password must be at least 8 characters.");
    if (next !== again) return setError("The two new passwords do not match.");
    setBusy(true);
    try { await api("/api/v1/auth/change-password", { method: "PATCH", body: { currentPassword: cur, newPassword: next } }); onDone(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  const form = (
    <form className="panel loginbox" onSubmit={submit} aria-labelledby="cp-h">
      <h2 id="cp-h">{forced ? "Choose a new password" : "Change password"}</h2>
      {forced && <p className="info">Hello {user?.name}. Your account uses a temporary password, so you must set your own before you continue.</p>}
      <label htmlFor="cur">Current (temporary) password</label>
      <input id="cur" type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" required />
      <label htmlFor="new">New password (8+ characters)</label>
      <input id="new" type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" required minLength={8} />
      <label htmlFor="again">Repeat new password</label>
      <input id="again" type="password" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" required minLength={8} />
      {error && <p className="err" role="alert">{error}</p>}
      <button className="primary full" type="submit" disabled={busy}>{busy ? "Saving…" : "Save new password"}</button>
      {forced && <button type="button" className="secondary full" onClick={onLogout}>Log out</button>}
      <small className="muted">After saving you will be asked to log in again.</small>
    </form>
  );
  if (!forced) return form;
  return <div className="loginwrap"><header><div className="top"><div><h1>FactoryLens AI</h1></div></div></header><main>{form}</main></div>;
}
