import React, { useEffect, useState } from "react";
import { api } from "../api.js";
import ChangePassword from "./ChangePassword.jsx";

export default function Account({ user, onPasswordChanged }) {
  const [status, setStatus] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => { api("/api/v1/status").then(setStatus).catch((e) => setErr(e.message)); }, []);
  const mode = status?.llm === "claude" ? `Claude (${status.model})` : "Rules only (no Claude key configured)";
  return (
    <div className="two">
      <section className="panel" aria-labelledby="prof-h">
        <h2 id="prof-h">Your profile</h2>
        <dl className="dl">
          <dt>Name</dt><dd>{user.name}</dd>
          <dt>Employee code</dt><dd>{user.code}</dd>
          <dt>Email</dt><dd>{user.email}</dd>
          <dt>Role</dt><dd>{user.role}</dd>
        </dl>
        <h2>System status</h2>
        {err && <p className="err" role="alert">{err}</p>}
        {status && (
          <dl className="dl">
            <dt>Node API</dt><dd>{status.node === "ok" ? "Running" : "Problem"}</dd>
            <dt>Python analysis engine</dt><dd>{status.python === "ok" ? "Running" : "Not reachable — chat will show an error"}</dd>
            <dt>Language layer</dt><dd>{mode}</dd>
          </dl>
        )}
        <small className="muted">The Python engine calculates every number. Claude, when enabled, only helps understand unusual wording and writes a short summary that is checked against the engine's numbers.</small>
      </section>
      <ChangePassword user={user} onDone={onPasswordChanged} />
    </div>
  );
}
