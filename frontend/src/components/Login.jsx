import React, { useState } from "react";

export default function Login({ onLogin, notice }) {
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError(""); setBusy(true);
    try { await onLogin(code.trim(), password); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  return (
    <div className="loginwrap">
      <header><div className="top"><div><h1>FactoryLens AI</h1><p>Guided quality investigation for paint defects</p></div><span className="badge">Synthetic data only · Explainable AI</span></div></header>
      <main>
        <form className="panel loginbox" onSubmit={submit} aria-labelledby="login-h">
          <h2 id="login-h">Log in</h2>
          {notice && <p className="info" role="status">{notice}</p>}
          <label htmlFor="code">Employee code</label>
          <input id="code" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="username" required autoFocus />
          <label htmlFor="pw">Password</label>
          <input id="pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          {error && <p className="err" role="alert">{error}</p>}
          <button className="primary full" type="submit" disabled={busy}>{busy ? "Signing in…" : "Log in"}</button>
          <small className="muted">Accounts are created by an administrator or supervisor. Forgot your password? Ask an administrator to reset it.</small>
        </form>
      </main>
    </div>
  );
}
