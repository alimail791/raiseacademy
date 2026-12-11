import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api.js";

export default function Duel() {
  const navigate = useNavigate();
  const [concepts, setConcepts] = useState(null);
  const [duels, setDuels] = useState([]);
  const [board, setBoard] = useState(null);
  const [pick, setPick] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    api("/concepts").then((r) => {
      const mine = r.concepts.filter((c) => c.band === r.myBand);
      setConcepts(mine);
      setPick((mine.find((c) => c.best != null) || mine[0])?.id || "");
    }).catch((e) => setErr(e.message));
    api("/duels").then((r) => setDuels(r.duels)).catch(() => {});
    api("/leaderboard").then(setBoard).catch(() => {});
  }, []);

  const create = async () => {
    try { const d = await api("/duels", { method: "POST", body: { concept: pick } }); navigate(`/d/${d.code}`); }
    catch (e) { setErr(e.message); }
  };

  return (
    <div className="stack">
      <div>
        <h1>Rediscover Duel</h1>
        <p className="muted">Challenge a friend on the same concept. The better ReKnow Score wins.</p>
      </div>

      <div className="card">
        <label htmlFor="concept" className="b small">Pick a concept</label>
        <select id="concept" value={pick} onChange={(e) => setPick(e.target.value)}>
          {(concepts || []).map((c) => <option key={c.id} value={c.id}>{c.title}{c.best != null ? ` (your best ${c.best})` : ""}</option>)}
        </select>
        <button className="btn whatsapp block" disabled={!pick} onClick={create}>Create a duel link</button>
      </div>
      {err && <p className="error">{err}</p>}

      {duels.length > 0 && (
        <div className="card list">
          <div className="eyebrow">MY DUELS</div>
          {duels.map((d) => (
            <Link key={d.code} to={`/d/${d.code}`} className="topic">
              <div className="between">
                <span className="b">{d.concept?.title}</span>
                <span className="small muted">
                  {d.creator.score ?? "–"} vs {d.opponent ? (d.opponent.score ?? "–") : "waiting"}
                </span>
              </div>
              <div className="small muted">{d.creator.name} vs {d.opponent?.name || "a friend"}</div>
            </Link>
          ))}
        </div>
      )}

      {board && (
        <div className="card list">
          <div className="eyebrow">THIS WEEK · {board.bandLabel.toUpperCase()}</div>
          {board.rows.length === 0 && <p className="muted">No scores yet this week. Be the first on the board!</p>}
          {board.rows.map((r) => (
            <div key={r.rank} className={`between lb ${r.isMe ? "me" : ""}`}>
              <span><b>{r.rank}</b>&nbsp;&nbsp;{r.isMe ? "You" : r.name}</span>
              <span className="b">{r.score}</span>
            </div>
          ))}
          {board.me && <div className="between lb me"><span><b>{board.me.rank}</b>&nbsp;&nbsp;You</span><span className="b">{board.me.score}</span></div>}
          <p className="small muted">Average of your best scores on concepts done this week.</p>
        </div>
      )}
    </div>
  );
}
