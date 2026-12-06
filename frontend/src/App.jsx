import React, { useCallback, useEffect, useState } from "react";
import { api, login as apiLogin, logout as apiLogout, session, setOnExpired } from "./api.js";
import Login from "./components/Login.jsx";
import ChangePassword from "./components/ChangePassword.jsx";
import Chat from "./components/Chat.jsx";
import History from "./components/History.jsx";
import Users from "./components/Users.jsx";
import Account from "./components/Account.jsx";

const TABS = [
  { id: "chat", label: "Investigation" },
  { id: "history", label: "Conversations" },
  { id: "users", label: "Users", roles: ["admin", "supervisor"] },
  { id: "account", label: "Account" }
];

export default function App() {
  const [user, setUser] = useState(session.user());
  const [tab, setTab] = useState("chat");
  const [notice, setNotice] = useState("");
  const [open, setOpen] = useState(null); // { id, messages, persona } to load into the chat
  const [chatKey, setChatKey] = useState(0);

  const expire = useCallback(() => { setUser(null); setNotice("Your session expired. Please log in again."); }, []);
  useEffect(() => { setOnExpired(expire); }, [expire]);
  useEffect(() => { // verify a stored session once
    if (user && session.hasToken()) api("/api/v1/auth/me").then((d) => { session.save({ user: d.user }); setUser(d.user); }).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const doLogin = async (code, password) => { const u = await apiLogin(code, password); setNotice(""); setUser(u); setTab("chat"); };
  const doLogout = async () => { await apiLogout(); setUser(null); setNotice("You have been logged out."); setOpen(null); };
  const newChat = () => { setOpen(null); setChatKey((k) => k + 1); setTab("chat"); };
  const openConversation = (c) => { setOpen(c); setChatKey((k) => k + 1); setTab("chat"); };

  if (!user) return <Login onLogin={doLogin} notice={notice} />;
  if (user.mustChangePassword)
    return <ChangePassword forced user={user} onDone={() => { session.clear(); setUser(null); setNotice("Password changed. Please log in with your new password."); }} onLogout={doLogout} />;

  const tabs = TABS.filter((t) => !t.roles || t.roles.includes(user.role));
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header>
        <div className="top">
          <div><h1>FactoryLens AI</h1><p>Guided quality investigation for paint defects</p></div>
          <div className="who">
            <span className="badge">Synthetic data only · Explainable AI</span>
            <span className="badge" title="Signed-in user">{user.name} · {user.role}</span>
            <button type="button" className="ghost" onClick={doLogout}>Log out</button>
          </div>
        </div>
        <nav aria-label="Main sections" className="tabs">
          {tabs.map((t) => (
            <button key={t.id} type="button" className={"tab" + (tab === t.id ? " on" : "")} aria-current={tab === t.id ? "page" : undefined} onClick={() => setTab(t.id)}>{t.label}</button>
          ))}
        </nav>
      </header>
      <main id="main" tabIndex={-1}>
        <div className="notice"><strong>Important:</strong> FactoryLens AI helps investigate paint-defect patterns. It does not confirm root causes or approve production decisions. The QC engineer remains responsible for the final decision.</div>
        {tab === "chat" && <Chat key={chatKey} initial={open} onNew={newChat} />}
        {tab === "history" && <History onOpen={openConversation} />}
        {tab === "users" && <Users me={user} />}
        {tab === "account" && <Account user={user} onPasswordChanged={() => { session.clear(); setUser(null); setNotice("Password changed. Please log in with your new password."); }} />}
      </main>
      <footer>Accessibility: keyboard-operable controls, visible focus, text labels (not colour alone), responsive layout and screen-reader announcement of new chat messages. Synthetic data only.</footer>
    </>
  );
}
