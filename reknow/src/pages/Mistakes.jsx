import { useEffect, useState } from "react";
import { api, YNEET_APP } from "../api.js";
import { useLang } from "../App.jsx";

const L = ["A", "B", "C", "D"];
const plain = (s) => String(s || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

function MistakeCard({ m, onDone }) {
  const { lang } = useLang();
  const q = m.question;
  const opts = [q.optionA, q.optionB, q.optionC, q.optionD];
  const [open, setOpen] = useState(false);
  const [angle, setAngle] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState(null);
  const [err, setErr] = useState("");

  const load = async () => {
    setOpen(true);
    if (angle) return;
    setBusy(true);
    try { setAngle(await api(`/mistakes/${m.questionId}/angle`, { method: "POST", body: { lang } })); }
    catch (e) { setErr(e.message); }
    setBusy(false);
  };

  const done = async () => {
    try { await api(`/mistakes/${m.questionId}/done`, { method: "POST" }); onDone(m.questionId); }
    catch (e) { setErr(e.message); }
  };

  return (
    <div className={`card ${m.done ? "faded" : ""}`}>
      <div className="small muted">{q.subject} · {q.chapter}{m.count > 1 ? ` · missed ${m.count} times` : ""}</div>
      <p className="b">{plain(q.questionText)}</p>
      {!open ? (
        <button className="btn outline-orange" onClick={load}>{m.done ? "Look again" : "Rediscover this"}</button>
      ) : (
        <>
          <div className="eyebrow orange">A NEW ANGLE</div>
          {busy ? <p className="muted">Thinking of a better way to explain…</p> : <p className="pre">{angle?.text}</p>}
          <p className="small b">Now try it again:</p>
          <div className="options">
            {opts.map((o, i) => {
              const cls = pick === null ? "" : i === q.correctOpt ? "right" : i === pick ? "wrong" : "dim";
              return (
                <button key={i} className={`option ${cls}`} disabled={pick !== null} onClick={() => setPick(i)}>
                  <span className="letter">{L[i]}</span><span>{plain(o)}</span>
                </button>
              );
            })}
          </div>
          {pick !== null && (pick === q.correctOpt
            ? <p className="good b">Correct! You've rediscovered it.</p>
            : <p className="miss b">Not yet. The answer is ({L[q.correctOpt]}). Read the new angle again.</p>)}
          {pick !== null && !m.done && <button className="btn primary block" onClick={done}>Mark as rediscovered</button>}
        </>
      )}
      {err && <p className="error">{err}</p>}
    </div>
  );
}

export default function Mistakes() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => { api("/mistakes").then(setD).catch((e) => setErr(e.message)); }, []);

  if (err) return <p className="error">{err}</p>;
  if (!d) return <div className="center muted">Loading…</div>;

  const open = d.mistakes.filter((m) => !m.done);
  const done = d.mistakes.filter((m) => m.done);
  const markDone = (qid) => setD({ ...d, mistakes: d.mistakes.map((m) => (m.questionId === qid ? { ...m, done: true } : m)) });

  return (
    <div className="stack">
      <div>
        <h1>Mistake Museum</h1>
        <p className="muted">Questions you got wrong in YNeet tests, explained from a new angle so you never repeat them.</p>
      </div>
      {!d.available && <p className="card muted">We couldn't reach your YNeet test history just now. Please try again in a little while.</p>}
      {d.available && d.mistakes.length === 0 && (
        <div className="card">
          <p className="muted">No mistakes yet. Take a test on YNeet and any question you get wrong will come here to rediscover.</p>
          <a className="btn primary" href={YNEET_APP}>Take a YNeet test</a>
        </div>
      )}
      {open.map((m) => <MistakeCard key={m.questionId} m={m} onDone={markDone} />)}
      {done.length > 0 && <h2>Rediscovered ({done.length})</h2>}
      {done.map((m) => <MistakeCard key={m.questionId} m={m} onDone={markDone} />)}
    </div>
  );
}
