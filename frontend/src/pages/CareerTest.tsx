import { useEffect, useMemo, useState, FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, Compass, Clock, FileText, Users } from "lucide-react";
import api from "../api/axios";

// Free career aptitude test (after Class 10 and 12), same test as ClassCoach's.
// /career-test         → anyone: name + WhatsApp number, then the test
// /career-test/c/:code → a student joining their institute's test (no number needed)
// Three parts: aptitude (40 MCQs), interests (36), work style (20). The report
// (/career-test/report/:token) opens right after submitting.

type Sections = {
  aptitude: { area: string; label: string; items: { id: string; q: string; o: string[] }[] }[];
  interests: { id: string; t: string }[];
  traits: { id: string; t: string }[];
};
type Batch = { code: string; title: string; school: string; level: "10" | "12"; language: string; open: boolean; conductor: string };

const input = "w-full rounded-xl border border-ink/15 px-3 py-2.5 text-sm focus:border-rise outline-none bg-white text-ink";
const track = (event: string, params: Record<string, unknown> = {}) => {
  try { (window as any).gtag?.("event", event, params); } catch { /* analytics only */ }
};
const store = {
  get: (k: string) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch { return null; } },
  set: (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
  del: (k: string) => { try { localStorage.removeItem(k); } catch { /* private mode */ } },
};

const INTEREST_SCALE = ["Not at all", "A little", "Not sure", "Quite a bit", "A lot"];
const TRAIT_SCALE = ["Not true", "Rarely", "Sometimes", "Mostly", "Very true"];

const CareerTest = () => {
  const { code } = useParams();
  const navigate = useNavigate();
  const [sections, setSections] = useState<Sections | null>(null);
  const [streams, setStreams] = useState<Record<string, string>>({});
  const [languages, setLanguages] = useState<string[]>(["English"]);
  const [batch, setBatch] = useState<Batch | null>(null);
  const [batchError, setBatchError] = useState("");
  const [form, setForm] = useState({ studentName: "", phone: "", level: "10", currentStream: "", aspiration: "", section: "", rollNo: "", parentPhone: "", language: "English" });
  const [token, setToken] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/career/test").then((r) => { setSections(r.data.sections); setStreams(r.data.streams); setLanguages(r.data.languages); }).catch(() => setError("Couldn't load the test right now. Please try again in a minute."));
    if (code) {
      api.get(`/career/batch/${encodeURIComponent(code)}`)
        .then((r) => { setBatch(r.data); setForm((f) => ({ ...f, level: r.data.level, language: r.data.language })); if (!r.data.open) setBatchError("This test is closed. Ask your teacher to open it."); })
        .catch((e) => setBatchError(e?.response?.data?.message || "That test code was not found."));
    }
    // Resume an unfinished test on this device.
    const saved = store.get(`career_${code || "public"}`);
    if (saved?.token) { setToken(saved.token); setAnswers(saved.answers || {}); setStep(saved.step || 0); }
  }, [code]);

  // Steps: 4 aptitude areas, interests, work style.
  const steps = useMemo(() => {
    if (!sections) return [];
    return [
      ...sections.aptitude.map((s) => ({ key: s.area, title: s.label, kind: "mcq" as const, part: "Part 1 of 3 · Aptitude", mcq: s.items })),
      { key: "interests", title: "What would you enjoy?", kind: "likert" as const, part: "Part 2 of 3 · Interests", items: sections.interests, scale: INTEREST_SCALE },
      { key: "traits", title: "How true is this of you?", kind: "likert" as const, part: "Part 3 of 3 · Work style", items: sections.traits, scale: TRAIT_SCALE },
    ];
  }, [sections]);
  const totalItems = sections ? sections.aptitude.reduce((n, s) => n + s.items.length, 0) + sections.interests.length + sections.traits.length : 0;
  const answered = Object.keys(answers).length;

  useEffect(() => { if (token) store.set(`career_${code || "public"}`, { token, answers, step }); }, [token, answers, step, code]);

  const level = batch ? batch.level : form.level;

  const start = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const utm = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("utm_source") || "" : "";
      const { data } = await api.post("/career/start", { ...form, level, code: batch?.code, utm });
      setToken(data.token); setAnswers({}); setStep(0);
      track("career_test_start", { level, from: batch ? "institute" : "public" });
      window.scrollTo({ top: 0 });
    } catch (err: any) {
      setError(err?.response?.data?.message || "Couldn't start the test. Please try again.");
    } finally { setBusy(false); }
  };

  const submit = async () => {
    if (!token) return;
    const left = totalItems - answered;
    if (left > 0 && !window.confirm(`${left} question${left > 1 ? "s are" : " is"} still unanswered. Submit anyway?`)) return;
    setBusy(true); setError("");
    try {
      await api.post(`/career/submit/${token}`, { answers });
      store.del(`career_${code || "public"}`);
      track("career_test_complete", { level, from: batch ? "institute" : "public" });
      navigate(`/career-test/report/${token}`);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Couldn't submit. Check your internet and try again — your answers are saved.");
    } finally { setBusy(false); }
  };

  const set = (id: string, v: string) => setAnswers((a) => ({ ...a, [id]: v }));
  const go = (n: number) => { setStep(n); window.scrollTo({ top: 0 }); };

  // ------------------------------------------------------------------ test
  if (token && steps.length) {
    const s = steps[Math.min(step, steps.length - 1)];
    const last = step >= steps.length - 1;
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        <div className="sticky top-0 z-10 bg-paper/95 dark:bg-ink/95 backdrop-blur py-3 -mx-4 px-4 sm:-mx-6 sm:px-6">
          <div className="flex justify-between text-xs font-semibold text-ink/60 dark:text-paper/60">
            <span>{s.part}</span><span>{answered}/{totalItems} answered</span>
          </div>
          <div className="mt-2 h-2 rounded-full bg-ink/10 overflow-hidden"><div className="h-full bg-rise transition-all" style={{ width: `${(answered / totalItems) * 100}%` }} /></div>
        </div>
        <h1 className="font-display text-2xl font-bold mt-4">{s.title}</h1>
        {s.kind === "likert" && <p className="text-sm text-ink/60 dark:text-paper/60 mt-1">There are no right or wrong answers. Pick what feels true for you.</p>}

        <div className="mt-5 space-y-4">
          {s.kind === "mcq" && s.mcq.map((q, qi) => (
            <div key={q.id} className="bg-white dark:bg-ink-light rounded-2xl border border-ink/10 p-4">
              <p className="font-medium">{qi + 1}. {q.q}</p>
              <div className="mt-3 grid sm:grid-cols-2 gap-2">
                {q.o.map((o, oi) => (
                  <button key={oi} type="button" onClick={() => set(q.id, String(oi))}
                    className={`text-left rounded-xl border px-3 py-2 text-sm transition-colors ${answers[q.id] === String(oi) ? "border-rise bg-rise-light text-ink font-semibold" : "border-ink/15 hover:border-rise"}`}>
                    {String.fromCharCode(65 + oi)}. {o}
                  </button>
                ))}
              </div>
            </div>
          ))}
          {s.kind === "likert" && s.items.map((it) => (
            <div key={it.id} className="bg-white dark:bg-ink-light rounded-2xl border border-ink/10 p-4">
              <p className="font-medium">{it.t}</p>
              <div className="mt-3 grid grid-cols-5 gap-1.5">
                {s.scale.map((lab, i) => (
                  <button key={i} type="button" onClick={() => set(it.id, String(i + 1))}
                    className={`rounded-xl border px-1 py-2 text-[11px] sm:text-xs leading-tight transition-colors ${answers[it.id] === String(i + 1) ? "border-rise bg-rise-light text-ink font-bold" : "border-ink/15 hover:border-rise"}`}>
                    {lab}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
        <div className="mt-6 flex justify-between gap-3">
          <button disabled={step === 0} onClick={() => go(step - 1)} className="inline-flex items-center gap-1.5 px-5 py-3 rounded-full border border-ink/15 font-semibold disabled:opacity-40"><ArrowLeft size={16} /> Back</button>
          {last
            ? <button disabled={busy} onClick={submit} className="inline-flex items-center gap-1.5 px-6 py-3 rounded-full bg-rise text-white font-bold disabled:opacity-60">{busy ? "Submitting…" : <>See my report <Check size={16} /></>}</button>
            : <button onClick={() => go(step + 1)} className="inline-flex items-center gap-1.5 px-6 py-3 rounded-full bg-ink text-paper font-bold">Next <ArrowRight size={16} /></button>}
        </div>
        <p className="mt-4 text-xs text-ink/50 dark:text-paper/50 text-center">Your answers are saved on this device. You can close the page and come back.</p>
      </div>
    );
  }

  // ------------------------------------------------------------------ intro + start form
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 grid lg:grid-cols-[1.1fr_1fr] gap-8 items-start">
      <div>
        <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-rise-dark"><Compass size={14} /> Free career test</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold mt-2">{batch ? batch.title : "Which stream or career suits you? Free Career Aptitude Test"}</h1>
        {batch && batch.conductor && <p className="mt-1 text-ink/60 dark:text-paper/60">Conducted by {batch.conductor}</p>}
        <p className="mt-4 text-ink/75 dark:text-paper/75">
          For students <b>after Class 10</b> (choosing PCB, PCM, Commerce, Humanities or a diploma) and <b>after Class 12</b> (choosing a course and career field).
          Answer 96 short questions and get a report with your aptitude, interests, work style and your top 3 matches — with the entrance exams for each.
        </p>
        <ul className="mt-5 space-y-2 text-sm">
          <li className="flex gap-2"><Clock size={18} className="text-rise shrink-0" /> About 30–40 minutes. Answers are saved as you go.</li>
          <li className="flex gap-2"><FileText size={18} className="text-rise shrink-0" /> Instant report you can share with your parents.</li>
          <li className="flex gap-2"><Users size={18} className="text-rise shrink-0" /> Schools and coaching institutes can run it for a whole class from the <Link to="/institute/login" className="underline font-semibold">YNeet institute panel</Link>.</li>
        </ul>
        <div className="mt-6 rounded-2xl bg-ink/5 dark:bg-paper/5 p-4 text-sm">
          <b>What it measures</b>
          <p className="mt-1 text-ink/70 dark:text-paper/70">Part 1: verbal, numerical, logical and spatial aptitude (40 questions). Part 2: your interests (RIASEC, 36 statements). Part 3: work style — discipline, curiosity, sociability, empathy and calm under pressure (20 statements).</p>
        </div>
      </div>

      <form onSubmit={start} className="bg-white dark:bg-ink-light rounded-3xl border border-ink/10 p-6 space-y-4 shadow-sm">
        <h2 className="font-display text-xl font-bold">Start the test</h2>
        {batchError && <p className="text-sm text-red-600">{batchError}</p>}
        <div>
          <label className="text-xs font-semibold">Your name</label>
          <input required className={input} value={form.studentName} onChange={(e) => setForm({ ...form, studentName: e.target.value })} />
        </div>
        {!batch && (
          <>
            <div>
              <label className="text-xs font-semibold">Your WhatsApp number</label>
              <input required inputMode="numeric" placeholder="10-digit mobile number" className={input} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div>
              <label className="text-xs font-semibold">Where are you now?</label>
              <div className="grid grid-cols-2 gap-2 mt-1">
                {[["10", "Class 9 / 10 — choosing a stream"], ["12", "Class 11 / 12 — choosing a career"]].map(([v, lab]) => (
                  <button key={v} type="button" onClick={() => setForm({ ...form, level: v })}
                    className={`rounded-xl border px-3 py-2 text-sm text-left ${form.level === v ? "border-rise bg-rise-light text-ink font-semibold" : "border-ink/15"}`}>{lab}</button>
                ))}
              </div>
            </div>
          </>
        )}
        {batch && (
          <div className="grid grid-cols-2 gap-3">
            <div><label className="text-xs font-semibold">Section</label><input className={input} value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })} /></div>
            <div><label className="text-xs font-semibold">Roll no</label><input className={input} value={form.rollNo} onChange={(e) => setForm({ ...form, rollNo: e.target.value })} /></div>
          </div>
        )}
        {level === "12" && (
          <div>
            <label className="text-xs font-semibold">Your Class 12 stream</label>
            <select required className={input} value={form.currentStream} onChange={(e) => setForm({ ...form, currentStream: e.target.value })}>
              <option value="">Choose…</option>
              {Object.entries(streams).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
        )}
        <div>
          <label className="text-xs font-semibold">What do you want to become? <span className="font-normal opacity-60">(optional)</span></label>
          <input placeholder="e.g. Doctor, Engineer, CA" className={input} value={form.aspiration} onChange={(e) => setForm({ ...form, aspiration: e.target.value })} />
        </div>
        <div>
          <label className="text-xs font-semibold">Parent's WhatsApp number <span className="font-normal opacity-60">(optional)</span></label>
          <input inputMode="numeric" className={input} value={form.parentPhone} onChange={(e) => setForm({ ...form, parentPhone: e.target.value })} />
        </div>
        {batch && (
          <div>
            <label className="text-xs font-semibold">Report language</label>
            <select className={input} value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })}>
              {languages.map((l) => <option key={l}>{l}</option>)}
            </select>
          </div>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button disabled={busy || !sections || !!batchError} className="w-full inline-flex items-center justify-center gap-2 bg-rise text-white font-bold px-6 py-3 rounded-full disabled:opacity-60">
          {busy ? "Starting…" : <>Start the free test <ArrowRight size={16} /></>}
        </button>
        <p className="text-[11px] text-ink/50 dark:text-paper/50">This test is guidance, not a final decision. Talk it over with your parents, teachers or a counsellor.</p>
      </form>
    </div>
  );
};

export default CareerTest;
