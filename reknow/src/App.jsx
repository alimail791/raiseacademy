import { createContext, useContext, useEffect, useState } from "react";
import { Routes, Route, NavLink, Navigate, useLocation, useNavigate } from "react-router-dom";
import { api, getToken, setToken, clearToken, rememberAfter, takeAfter, loginUrl, YNEET_APP } from "./api.js";
import Home from "./pages/Home.jsx";
import Replay from "./pages/Replay.jsx";
import Mirror from "./pages/Mirror.jsx";
import Mistakes from "./pages/Mistakes.jsx";
import Duel from "./pages/Duel.jsx";
import DuelJoin from "./pages/DuelJoin.jsx";

const LangCtx = createContext({ lang: "en", setLang: () => {} });
export const useLang = () => useContext(LangCtx);

const LANGS = [["en", "EN"], ["ta", "தமிழ்"], ["hi", "हिंदी"]];

// /bridge?token=… — www.yneet.in hands over the login token after sign-in.
function Bridge() {
  const navigate = useNavigate();
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("token");
    if (t) setToken(t);
    navigate(takeAfter(), { replace: true });
  }, [navigate]);
  return <div className="center muted">Signing you in…</div>;
}

function Welcome() {
  return (
    <div className="welcome">
      <div className="logo big"><span>Re</span>Know</div>
      <h1>Don't memorise. Rediscover.</h1>
      <p className="muted">Relive how great discoveries were made, guess each next step, then explain it in your own words and get your ReKnow Score.</p>
      <ul className="ticks">
        <li>Discovery Replays for Class 6 to Dropper</li>
        <li>AI checks your understanding, in English, Tamil or Hindi</li>
        <li>Mistake Museum turns your YNeet mistakes into lessons</li>
        <li>Duel your friends</li>
      </ul>
      <a className="btn primary block" href={loginUrl(false)}>Log in with your YNeet account</a>
      <a className="btn ghost block" href={loginUrl(true)}>New here? Create a free account</a>
      <p className="small muted">ReKnow is part of YNeet. Use the same login.</p>
    </div>
  );
}

export default function App() {
  const location = useLocation();
  const [, rerender] = useState(0);
  const authed = !!getToken();
  const [lang, setLangState] = useState("en");

  useEffect(() => {
    const out = () => rerender((n) => n + 1);
    window.addEventListener("rk-logout", out);
    return () => window.removeEventListener("rk-logout", out);
  }, []);

  const setLang = (l) => {
    setLangState(l);
    api("/settings", { method: "PUT", body: { lang: l } }).catch(() => {});
  };

  if (location.pathname === "/bridge") return <Bridge />;
  if (!authed) {
    if (location.pathname !== "/") rememberAfter(location.pathname);
    return <div className="shell"><Welcome /></div>;
  }

  return (
    <LangCtx.Provider value={{ lang, setLang, setLangState }}>
      <div className="shell">
        <header className="top">
          <NavLink to="/" className="logo"><span>Re</span>Know</NavLink>
          <div className="langs" role="group" aria-label="Language for AI feedback">
            {LANGS.map(([k, label]) => (
              <button key={k} className={lang === k ? "on" : ""} onClick={() => setLang(k)} aria-pressed={lang === k}>{label}</button>
            ))}
          </div>
        </header>
        <main className="content">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/replay/:id" element={<Replay />} />
            <Route path="/mirror" element={<Mirror />} />
            <Route path="/mistakes" element={<Mistakes />} />
            <Route path="/duel" element={<Duel />} />
            <Route path="/d/:code" element={<DuelJoin />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <footer className="foot small muted">
            <a href={YNEET_APP}>Back to YNeet</a>
            <button className="linklike" onClick={() => { clearToken(); rerender((n) => n + 1); }}>Log out</button>
          </footer>
        </main>
        <nav className="bottom" aria-label="Main">
          <NavLink to="/" end>Home</NavLink>
          <NavLink to="/mirror">Mirror</NavLink>
          <NavLink to="/mistakes">Mistakes</NavLink>
          <NavLink to="/duel">Duel</NavLink>
        </nav>
      </div>
    </LangCtx.Provider>
  );
}
