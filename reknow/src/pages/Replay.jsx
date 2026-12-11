import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api.js";
import { useLang } from "../App.jsx";

const LETTERS = ["A", "B", "C", "D"];

export default function Replay() {
  const { id } = useParams();
  const { lang } = useLang();
  const navigate = useNavigate();
  const [c, setC] = useState(null);
  const [err, setErr] = useState("");
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState(null);
  const [phase, setPhase] = useState("replay"); // replay → redefine → result
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [angle, setAngle] = useState(null);
  const [angleN, setAngleN] = useState(0);
  const [chat, setChat] = useState([]);
  const [reply, setReply] = useState("");
  const [satisfied, setSatisfied] = useState(false);

  useEffect(() => {
    setC(null); setStep(0); setPicked(null); setPhase("replay"); setResult(null); setAngle(null); setChat([]); setSatisfied(false); setText("");
    api(`/concepts/${id}`).then(setC).catch((e) => setErr(e.message));
  }, [id]);

  if (err) return <p className="error">{err}</p>;
  if (!c) return <div className="center muted">Loading…</div>;

  const s = c.steps[step];
  const answered = picked !== null;
  const isLast = step === c.steps.length - 1;
  const progress = Math.round(((step + (answered ? 1 : 0)) / c.steps.length) * 100);

  const next = () => {
    if (!isLast) { setStep(step + 1); setPicked(null); window.scrollTo(0, 0); return; }
    api(`/concepts/${c.id}/replayed`, { method: "POST" }).catch(() => {});
    setPhase("redefine");
    window.scrollTo(0, 0);
  };

  const submit = async () => {
    setBusy(true); setErr("");
    try {
      const r = await api(`/concepts/${c.id}/redefine`, { method: "POST", body: { text, lang } });
      setResult(r); setPhase("result"); setAngle(null);
      const j = await api(`/concepts/${c.id}/junior`, { method: "POST", body: { lang, history: [] } });
      setChat([{ role: "junior", text: j.reply }]);
      window.scrollTo(0, 0);
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };

  const getAngle = async () => {
    setBusy(true);
    try { setAngle(await api(`/concepts/${c.id}/angle`, { method: "POST", body: { lang, n: angleN } })); setAngleN(angleN + 1); }
    catch (e) { setErr(e.message); }
    setBusy(false);
  };

  const teach = async () => {
    if (!reply.trim()) return;
    const history = [...chat, { role: "student", text: reply.trim() }];
    setChat(history); setReply(""); setBusy(true);
    try {
      const j = await api(`/concepts/${c.id}/junior`, { method: "POST", body: { lang, history: history.slice(1) } });
      setChat([...history, { role: "junior", text: j.reply }]);
      setSatisfied(j.satisfied);
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };

  const duel = async () => {
    try { const d = await api("/duels", { method: "POST", body: { concept: c.id } }); navigate(`/d/${d.code}`); }
    catch (e) { setErr(e.message); }
  };

  if (phase === "replay") {
    return (
      <div className="stack">
        <div className="between">
          <Link to="/" className="back">Back to Home</Link>
          <span className="small muted b">Step {step + 1} of {c.steps.length}</span>
        </div>
        <div className="bar"><div style={{ width: `${progress}%` }} /></div>
        <div className="small muted">{c.title} · {c.subject}</div>
        <span className="chip">{s.chip}</span>
        <p className="story">{s.story}</p>
        <h2>{s.question}</h2>
        <div className="options">
          {s.options.map((o, i) => {
            const cls = !answered ? "" : i === s.correct ? "right" : i === picked ? "wrong" : "dim";
            return (
              <button key={i} className={`option ${cls}`} disabled={answered} onClick={() => setPicked(i)}>
                <span className="letter">{LETTERS[i]}</span><span>{o}</span>
              </button>
            );
          })}
        </div>
        {answered && (
          <>
            <div className="card"><b>{picked === s.correct ? "Brilliant!" : "Good guess, but not quite."}</b> {s.reveal}</div>
            <button className="btn primary block" onClick={next}>{isLast ? "Now redefine it in your words" : "Continue the story"}</button>
          </>
        )}
      </div>
    );
  }

  if (phase === "redefine") {
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    return (
      <div className="stack">
        <div>
          <h1>Redefine It</h1>
          <p className="muted">Explain <b>{c.title.toLowerCase()}</b> as if to a friend. Use your own words, in English, Tamil or Hindi.</p>
        </div>
        <label htmlFor="explain" className="b small">Your explanation</label>
        <textarea id="explain" rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder="Start with what happens, then why it happens…" />
        <div className="small muted">{words} words{words < 8 ? " · write at least a couple of sentences" : ""}</div>
        {err && <p className="error">{err}</p>}
        <button className="btn primary block" disabled={busy || words < 8} onClick={submit}>{busy ? "Checking…" : "Check my understanding"}</button>
        <details className="card">
          <summary className="b">Stuck? See the summary</summary>
          <p className="muted">{c.summary}</p>
          <p className="small muted">Read it, close it, then explain it your own way.</p>
        </details>
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="card score-card">
        <div className="ring" style={{ "--p": result.score }}><span>{result.score}</span></div>
        <div>
          <div className="card-title">ReKnow Score{result.improved ? " · new best!" : ""}</div>
          {result.gotIt.map((g, i) => <div key={i} className="good small">Got it: {g}</div>)}
          {result.missing.map((m, i) => <div key={i} className="miss small">Missing: {m}</div>)}
        </div>
      </div>
      {result.feedback && <p className="muted">{result.feedback}</p>}

      <div className="card">
        <div className="eyebrow">NEW ANGLE</div>
        {angle ? <p className="pre">{angle.text}</p> : <p className="muted">See {c.title.toLowerCase()} explained a different way: an everyday example, a story or a picture in words.</p>}
        <button className="btn outline" disabled={busy} onClick={getAngle}>{angle ? "Try another angle" : "Re-explain from a new angle"}</button>
      </div>

      <div className="card">
        <div className="eyebrow">TEACH THE JUNIOR</div>
        <div className="chat">
          {chat.map((m, i) => <div key={i} className={`bubble ${m.role}`}>{m.text}</div>)}
          {busy && chat.length > 0 && <div className="bubble junior muted">…</div>}
        </div>
        {satisfied ? (
          <p className="good b">You taught it well. That's real understanding!</p>
        ) : chat.length > 0 && (
          <>
            <label htmlFor="reply" className="small muted">Answer the junior</label>
            <div className="row">
              <input id="reply" value={reply} onChange={(e) => setReply(e.target.value)} onKeyDown={(e) => e.key === "Enter" && teach()} placeholder="Type your answer" />
              <button className="btn primary" disabled={busy || !reply.trim()} onClick={teach}>Send</button>
            </div>
          </>
        )}
      </div>

      {err && <p className="error">{err}</p>}
      <div className="grid2">
        <button className="btn ghost" onClick={() => { setPhase("redefine"); setResult(null); }}>Try again</button>
        <button className="btn ghost" onClick={duel}>Challenge a friend</button>
      </div>
      <Link className="btn primary block" to="/mirror">Next concept</Link>
    </div>
  );
}
