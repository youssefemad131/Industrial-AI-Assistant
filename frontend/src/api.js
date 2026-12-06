const BASE = (import.meta.env?.VITE_API_URL || "http://localhost:3000").replace(/\/$/, "");
const K = { access: "fl_access", refresh: "fl_refresh", user: "fl_user" };
const ls = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } },
  del: (k) => { try { localStorage.removeItem(k); } catch { /* storage unavailable */ } }
};
export const session = {
  user: () => { try { return JSON.parse(ls.get(K.user) || "null"); } catch { return null; } },
  hasToken: () => Boolean(ls.get(K.access)),
  save: ({ access_token, refresh_token, user }) => {
    if (access_token) ls.set(K.access, access_token);
    if (refresh_token) ls.set(K.refresh, refresh_token);
    if (user) ls.set(K.user, JSON.stringify(user));
  },
  clear: () => Object.values(K).forEach(ls.del)
};
let onExpired = () => {};
export const setOnExpired = (fn) => { onExpired = fn; };

async function call(path, { method = "GET", body, auth = true } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (auth && ls.get(K.access)) headers.Authorization = `Bearer ${ls.get(K.access)}`;
  let res;
  try { res = await fetch(`${BASE}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined }); }
  catch { const e = new Error("Cannot reach the server. Check that the Node API is running."); e.network = true; throw e; }
  const data = await res.json().catch(() => ({}));
  return { res, data };
}
async function refreshTokens() {
  const rt = ls.get(K.refresh);
  if (!rt) return false;
  try {
    const { res, data } = await call("/api/v1/auth/refresh", { method: "POST", body: { refresh_token: rt }, auth: false });
    if (!res.ok) return false;
    session.save(data); return true;
  } catch { return false; }
}
export async function api(path, opts = {}) {
  let { res, data } = await call(path, opts);
  if (res.status === 401 && opts.auth !== false && (await refreshTokens())) ({ res, data } = await call(path, opts));
  if (res.status === 401 && opts.auth !== false) { session.clear(); onExpired(); }
  if (!res.ok) { const e = new Error(data.message || `Request failed (${res.status})`); e.status = res.status; throw e; }
  return data;
}
export const login = async (code, password) => {
  const data = await api("/api/v1/auth/login", { method: "POST", body: { code, password }, auth: false });
  session.save(data); return data.user;
};
export const logout = async () => { try { await api("/api/v1/auth/logout", { method: "POST" }); } catch { /* already invalid */ } session.clear(); };
