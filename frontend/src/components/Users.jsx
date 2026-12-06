import React, { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";

const ROLES = ["admin", "supervisor", "worker"];

export default function Users({ me }) {
  const isAdmin = me.role === "admin";
  const [users, setUsers] = useState(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", code: "", email: "", role: "worker" });
  const [busy, setBusy] = useState(false);
  const [temp, setTemp] = useState(null); // { who, password }
  const [okMsg, setOkMsg] = useState("");

  const load = useCallback(() => api("/api/v1/user/getallusers").then((d) => setUsers(d.users)).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const create = async (e) => {
    e.preventDefault(); setError(""); setOkMsg(""); setBusy(true);
    try {
      const r = await api("/api/v1/user/createuser", { method: "POST", body: { ...form, role: isAdmin ? form.role : "worker" } });
      setTemp({ who: `${r.user.name} (${r.user.code})`, password: r.temporaryPassword });
      setForm({ name: "", code: "", email: "", role: "worker" }); load();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  const run = async (fn, msg) => { setError(""); setOkMsg(""); try { await fn(); setOkMsg(msg); load(); } catch (err) { setError(err.message); } };
  const toggle = (u) => run(() => api(`/api/v1/user/${u._id}/status`, { method: "PATCH", body: { isActive: !u.isActive } }), `${u.name} ${u.isActive ? "deactivated" : "activated"}.`);
  const role = (u, r) => run(() => api(`/api/v1/user/${u._id}/updateuser`, { method: "PATCH", body: { role: r } }), `Role of ${u.name} changed to ${r}.`);
  const reset = async (u) => {
    setError(""); setOkMsg("");
    try { const r = await api(`/api/v1/user/${u._id}/reset-password`, { method: "PATCH" }); setTemp({ who: `${u.name} (${u.code})`, password: r.temporaryPassword }); }
    catch (err) { setError(err.message); }
  };

  return (
    <div className="two">
      <section className="panel" aria-labelledby="add-h">
        <h2 id="add-h">Add user</h2>
        <form onSubmit={create}>
          <label htmlFor="u-name">Full name</label>
          <input id="u-name" value={form.name} onChange={set("name")} required maxLength={100} />
          <label htmlFor="u-code">Employee code</label>
          <input id="u-code" value={form.code} onChange={set("code")} required />
          <label htmlFor="u-email">Email</label>
          <input id="u-email" type="email" value={form.email} onChange={set("email")} required />
          <label htmlFor="u-role">Role</label>
          <select id="u-role" value={isAdmin ? form.role : "worker"} onChange={set("role")} disabled={!isAdmin}>
            {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          {!isAdmin && <small className="muted">Supervisors can create workers only.</small>}
          <button className="primary full" type="submit" disabled={busy}>{busy ? "Creating…" : "Create user"}</button>
        </form>
        {temp && (
          <div className="temp" role="status">
            <strong>Temporary password for {temp.who}</strong>
            <code>{temp.password}</code>
            <small>Shown only once. Give it to the user — they must change it at first login.</small>
            <button type="button" className="secondary" onClick={() => navigator.clipboard?.writeText(temp.password)}>Copy</button>
            <button type="button" className="secondary" onClick={() => setTemp(null)}>Hide</button>
          </div>
        )}
      </section>
      <section className="panel" aria-labelledby="all-h">
        <h2 id="all-h">All users</h2>
        {error && <p className="err" role="alert">{error}</p>}
        {okMsg && <p className="okmsg" role="status">{okMsg}</p>}
        {users === null && !error && <p className="muted">Loading…</p>}
        <div className="scroll">
          <table>
            <caption className="sr">Registered users</caption>
            <thead><tr><th scope="col">Name</th><th scope="col">Code</th><th scope="col">Role</th><th scope="col">Status</th>{isAdmin && <th scope="col">Actions</th>}</tr></thead>
            <tbody>
              {users?.map((u) => (
                <tr key={u._id}>
                  <td>{u.name}<div className="muted small">{u.email}</div></td>
                  <td>{u.code}</td>
                  <td>{isAdmin && u._id !== me.id
                    ? <select aria-label={`Role for ${u.name}`} value={u.role} onChange={(e) => role(u, e.target.value)}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select>
                    : u.role}</td>
                  <td><span className={"pill " + (u.isActive ? "on" : "off")}>{u.isActive ? "Active" : "Deactivated"}</span></td>
                  {isAdmin && (
                    <td className="acts">
                      {u._id !== me.id && <button type="button" className="secondary" onClick={() => toggle(u)}>{u.isActive ? "Deactivate" : "Activate"}</button>}
                      <button type="button" className="secondary" onClick={() => reset(u)}>Reset password</button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
