import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api.js";

const side = (p, fallback) => (
  <div className="duel-side">
    <div className="duel-num">{p?.score ?? "–"}</div>
    <div className="b small">{p ? (p.isMe ? "You" : p.name) : fallback}</div>
  </div>
);

export default function DuelJoin() {
  const { code } = useParams();
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    api(`/duels/${code}/join`, { method: "POST" }).then(setD).catch((e) => setErr(e.message));
  }, [code]);

  if (err) return <div className="stack"><p className="error">{err}</p><Link to="/duel" className="btn ghost">Back to duels</Link></div>;
  if (!d) return <div className="center muted">Loading…</div>;

  const me = d.creator.isMe ? d.creator : d.opponent;
  const link = `${window.location.origin}/d/${d.code}`;
  const msg = d.creator.score != null
    ? `I scored ${d.creator.score} on "${d.concept.title}" in ReKnow. Can you explain it better than me? ${link}`
    : `Let's duel on "${d.concept.title}" in ReKnow! Who can explain it better? ${link}`;
  const both = d.creator.score != null && d.opponent?.score != null;
  const verdict = !both ? null : d.creator.score === d.opponent.score ? "It's a tie!" : (d.creator.score > d.opponent.score) === !!d.creator.isMe ? "You're winning!" : "Your friend is ahead. Try again to beat them!";

  return (
    <div className="stack">
      <div>
        <h1>Duel: {d.concept.title}</h1>
        <p className="muted">{d.concept.hook}</p>
      </div>
      <div className="card">
        <div className="duel">
          {side(d.creator, "")}
          <div className="vs">VS</div>
          {side(d.opponent, "Waiting for a friend")}
        </div>
        {verdict && <p className="b center">{verdict}</p>}
      </div>
      <Link className="btn primary block" to={`/replay/${d.concept.id}`}>{me?.score != null ? "Play again to improve" : "Play this concept"}</Link>
      {d.creator.isMe && (
        <>
          <a className="btn whatsapp block" href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer">Share on WhatsApp</a>
          <p className="small muted center">Or copy this link: {link}</p>
        </>
      )}
      <Link to="/duel" className="back">All duels</Link>
    </div>
  );
}
