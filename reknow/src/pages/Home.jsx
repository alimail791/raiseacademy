import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, YNEET_APP } from "../api.js";
import { useLang } from "../App.jsx";

const hello = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

export default function Home() {
  const { setLangState } = useLang();
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    api("/home").then((r) => { setD(r); setLangState(r.lang); }).catch((e) => setErr(e.message));
  }, [setLangState]);

  if (err) return <p className="error">{err}</p>;
  if (!d) return <div className="center muted">Loading…</div>;

  return (
    <div className="stack">
      <div>
        <h1>{hello()}, {d.user.firstName}</h1>
        <p className="muted">Don't memorise. Rediscover. · {d.user.bandLabel}</p>
      </div>

      <div className="grid2">
        <div className="card stat">
          <div className="label">Daily streak</div>
          <div className="num">{d.streak} {d.streak === 1 ? "day" : "days"}</div>
        </div>
        <div className="card stat">
          <div className="label">ReKnow Score</div>
          <div className="num accent">{d.score ?? "–"}<small> / 100</small></div>
        </div>
      </div>

      <div className="hero">
        <div className="eyebrow light">TODAY'S REDISCOVER · 3 MIN</div>
        <div className="hero-title">{d.today.hook}</div>
        <p>{d.today.title} · {d.today.subject}{d.today.best != null ? ` · your best: ${d.today.best}` : ""}</p>
        <Link className="btn white" to={`/replay/${d.today.id}`}>Start Discovery Replay</Link>
      </div>

      <div className="card warm">
        <div className="eyebrow orange">MISTAKE MUSEUM</div>
        {d.mistakesOpen == null ? (
          <p className="muted">Your YNeet test mistakes will show here, each ready to rediscover from a new angle.</p>
        ) : d.mistakesOpen > 0 ? (
          <>
            <div className="card-title">{d.mistakesOpen} {d.mistakesOpen === 1 ? "mistake" : "mistakes"} from your YNeet tests</div>
            <p className="muted">Each wrong answer comes back as a short rediscovery from a new angle, so you don't repeat it.</p>
          </>
        ) : (
          <p className="muted">No open mistakes. Take a YNeet test and your wrong answers will appear here to rediscover.</p>
        )}
        <Link className="btn outline-orange" to="/mistakes">Open the museum</Link>
      </div>

      <div className="card">
        <div className="eyebrow">KNOWLEDGE MIRROR · {d.user.bandLabel.toUpperCase()}</div>
        <div className="grid3">
          <div className="pill green"><b>{d.mirror.understood}</b><span>Understood</span></div>
          <div className="pill orange"><b>{d.mirror.memorised}</b><span>Memorised</span></div>
          <div className="pill grey"><b>{d.mirror.notyet}</b><span>Not yet</span></div>
        </div>
        <Link className="btn ghost" to="/mirror">See all concepts</Link>
      </div>

      <div className="card row">
        <div className="icon-tile" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#15803D" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
        </div>
        <div>
          <div className="card-title">Parent Pulse</div>
          {d.user.hasParent ? (
            <p className="muted">Your parent gets your weekly YNeet progress on WhatsApp.</p>
          ) : (
            <p className="muted">Add a parent's WhatsApp number in YNeet so they get your weekly progress. <a href={YNEET_APP}>Open YNeet</a></p>
          )}
        </div>
      </div>
    </div>
  );
}
