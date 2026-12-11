import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";

const LABEL = { understood: "Understood", memorised: "Memorised", notyet: "Not yet" };
const ORDER = ["junior", "foundation", "neet"];

export default function Mirror() {
  const [d, setD] = useState(null);
  const [band, setBand] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    api("/concepts").then((r) => { setD(r); setBand(r.myBand); }).catch((e) => setErr(e.message));
  }, []);

  if (err) return <p className="error">{err}</p>;
  if (!d) return <div className="center muted">Loading…</div>;

  const list = d.concepts.filter((c) => c.band === band);
  const counts = { understood: 0, memorised: 0, notyet: 0 };
  list.forEach((c) => counts[c.status]++);
  const weakest = [...list].sort((a, b) => (a.best ?? -1) - (b.best ?? -1))[0];

  return (
    <div className="stack">
      <div>
        <h1>Knowledge Mirror</h1>
        <p className="muted">What you truly understand, and what you only memorised. 70+ is understood, 40–69 is memorised.</p>
      </div>
      <div className="tabs" role="tablist">
        {ORDER.map((b) => (
          <button key={b} role="tab" aria-selected={band === b} className={band === b ? "on" : ""} onClick={() => setBand(b)}>{d.bands[b].label}</button>
        ))}
      </div>
      <div className="grid3">
        <div className="pill green"><b>{counts.understood}</b><span>Understood</span></div>
        <div className="pill orange"><b>{counts.memorised}</b><span>Memorised</span></div>
        <div className="pill grey"><b>{counts.notyet}</b><span>Not yet</span></div>
      </div>
      <div className="card list">
        {list.map((c) => (
          <Link key={c.id} to={`/replay/${c.id}`} className="topic">
            <div className="between">
              <span className="b">{c.title}</span>
              <span className={`small b ${c.status}`}>{LABEL[c.status]}{c.best != null ? ` · ${c.best}` : ""}</span>
            </div>
            <div className="small muted">{c.subject} · {c.hook}</div>
            <div className="bar thin"><div className={c.status} style={{ width: `${c.best ?? 0}%` }} /></div>
          </Link>
        ))}
      </div>
      {weakest && <Link className="btn primary block" to={`/replay/${weakest.id}`}>Rediscover my weakest concept</Link>}
      <p className="small muted center">More Discovery Replays are added regularly.</p>
    </div>
  );
}
