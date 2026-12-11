// ReKnow talks to the Raise Academy API (same login as YNeet).
export const API = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace(/\/$/, "");
export const SITE = (import.meta.env.VITE_SITE_URL || "https://www.yneet.in").replace(/\/$/, "");
export const YNEET_APP = (import.meta.env.VITE_YNEET_URL || "https://app.yneet.in").replace(/\/$/, "");

const KEY = "rk_token";
export const getToken = () => { try { return localStorage.getItem(KEY) || ""; } catch { return ""; } };
export const setToken = (t) => { try { localStorage.setItem(KEY, t); } catch { /* private mode */ } };
export const clearToken = () => { try { localStorage.removeItem(KEY); } catch { /* ignore */ } };

// Where to go after login (e.g. a duel link opened before logging in).
export const rememberAfter = (path) => { try { localStorage.setItem("rk_after", path); } catch { /* ignore */ } };
export const takeAfter = () => {
  try { const p = localStorage.getItem("rk_after"); localStorage.removeItem("rk_after"); return p && p.startsWith("/") ? p : "/"; } catch { return "/"; }
};

export const loginUrl = (register = false) => `${SITE}/${register ? "register" : "login"}?next=reknow`;

export async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(`${API}/reknow${path}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    clearToken();
    window.dispatchEvent(new Event("rk-logout"));
  }
  if (!res.ok) throw new Error(data.message || "Something went wrong. Please try again.");
  return data;
}
