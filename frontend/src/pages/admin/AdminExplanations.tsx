import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import api from "../../api/axios";

// Admin: detailed explanations for the public question pages, drafted by
// Claude (backend utils/questionExplain.js). Queue pages → review drafts →
// approve → "Publish to website" rebuilds www.yneet.in with them.

type Wrong = { letter: string; why: string };
type Item = {
  _id: string; slug: string; path: string; status: string; batch: string; error: string; answerDoubt: string;
  questionText: string; options: string[]; answer: number; subject: string; chapter: string;
  correct: string; wrong: Wrong[]; concept: string; tip: string; updatedAt: string;
};
type Data = { items: Item[]; counts: Record<string, number>; running: boolean; costUsd: number; batches: { id: string; label: string; size: number }[]; keySet: boolean };

const TABS: [string, string][] = [["draft", "To review"], ["flagged", "Answer doubts"], ["approved", "Approved"], ["pending", "Queued"], ["failed", "Failed"], ["rejected", "Rejected"]];
const L = ["A", "B", "C", "D", "E"];

export default function AdminExplanations() {
  const [tab, setTab] = useState("draft");
  const [data, setData] = useState<Data | null>(null);
  const [urls, setUrls] = useState("");
  const [busy, setBusy] = useState(false);

  const load = (quiet = false) => {
    if (!quiet) setData(null);
    api.get("/question-explanations", { params: { status: tab } })
      .then((r) => setData(r.data))
      .catch(() => { if (!quiet) toast.error("Couldn't load"); });
  };
  useEffect(() => load(), [tab]); // eslint-disable-line react-hooks/exhaustive-deps
  // While drafts are being written, refresh the counts every 15 s.
  useEffect(() => {
    if (!data?.running) return;
    const t = setInterval(() => load(true), 15000);
    return () => clearInterval(t);
  }, [data?.running, tab]); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (fn: () => Promise<{ data: Record<string, unknown> }>, ok: (d: Record<string, unknown>) => string) => {
    setBusy(true);
    try { const r = await fn(); toast.success(ok(r.data)); load(true); }
    catch (e: unknown) { toast.error((e as { response?: { data?: { message?: string } } })?.response?.data?.message || "Something went wrong"); }
    finally { setBusy(false); }
  };
  const queue = (body: Record<string, unknown>) => act(() => api.post("/question-explanations/queue", body), (d) => `Queued ${d.queued} page(s)${d.skipped ? `, ${d.skipped} already done` : ""}${d.invalid ? `, ${d.invalid} not question URLs` : ""}`);

  const update = async (id: string, patch: Partial<Item>) => {
    try {
      const r = await api.patch(`/question-explanations/${id}`, patch);
      setData((d) => d && { ...d, items: patch.status && patch.status !== tab ? d.items.filter((i) => i._id !== id) : d.items.map((i) => (i._id === id ? r.data.item : i)) });
      if (patch.status) load(true);
      toast.success(patch.status === "approved" ? "Approved" : patch.status === "rejected" ? "Rejected" : "Saved");
    } catch (e: unknown) { toast.error((e as { response?: { data?: { message?: string } } })?.response?.data?.message || "Couldn't save"); }
  };

  const c = data?.counts || {};
  return (
    <section>
      <h1 className="font-display text-2xl font-bold">Question explanations</h1>
      <p className="text-sm text-ink/60 mt-1">Detailed explanations for the free question pages, so Google indexes them. Claude writes a draft, you check it, approved ones go on the website after “Publish”. The YNeet app is not changed.</p>

      {data && !data.keySet && <p className="mt-4 rounded-lg bg-red-50 text-red-700 p-3 text-sm">ANTHROPIC_API_KEY is not set on the backend service in Railway.</p>}

      <div className="mt-5 rounded-xl border border-ink/15 p-4 space-y-3">
        <p className="text-sm">
          {data?.running ? <b className="text-rise-dark">Writing drafts… </b> : null}
          Queued {c.pending || 0} · To review {c.draft || 0} · Doubts {c.flagged || 0} · Approved {c.approved || 0} · Failed {c.failed || 0}
          {data ? <span className="text-ink/50"> · AI cost so far ≈ ${data.costUsd.toFixed(2)} (₹{Math.round(data.costUsd * 88)})</span> : null}
        </p>
        <div className="flex flex-wrap gap-2">
          {data?.batches.map((b) => (
            <button key={b.id} disabled={busy} onClick={() => queue({ batch: b.id })} className="px-4 py-2 rounded-full bg-gold text-ink font-semibold text-sm disabled:opacity-50">
              Write drafts: {b.label} ({b.size})
            </button>
          ))}
          {(c.draft || 0) > 0 && (
            <button disabled={busy} onClick={() => { if (confirm(`Approve all ${c.draft} drafts without reviewing the rest?`)) act(() => api.post("/question-explanations/approve-all"), (d) => `Approved ${d.approved}`); }} className="px-4 py-2 rounded-full border border-ink/20 font-semibold text-sm">
              Approve all drafts
            </button>
          )}
          {(c.failed || 0) > 0 && <button disabled={busy} onClick={() => act(() => api.post("/question-explanations/run"), () => "Retrying failed pages")} className="px-4 py-2 rounded-full border border-ink/20 font-semibold text-sm">Retry failed</button>}
          {(c.approved || 0) > 0 && (
            <button disabled={busy} onClick={() => act(() => api.post("/question-explanations/publish"), (d) => String(d.message))} className="px-4 py-2 rounded-full bg-rise text-white font-semibold text-sm">
              Publish to website
            </button>
          )}
        </div>
        <details>
          <summary className="text-sm cursor-pointer text-rise-dark font-semibold">Add other pages (paste URLs)</summary>
          <textarea value={urls} onChange={(e) => setUrls(e.target.value)} rows={4} placeholder="One www.yneet.in/neet-question/… or /class-10-questions/… URL per line" className="mt-2 w-full rounded-lg border border-ink/20 p-2 text-sm" />
          <button disabled={busy || !urls.trim()} onClick={() => queue({ urls: urls.split(/\s+/).filter(Boolean) })} className="mt-2 px-4 py-2 rounded-full bg-ink text-paper text-sm font-semibold disabled:opacity-50">Write drafts for these</button>
        </details>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {TABS.map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)} className={`px-3 py-1.5 rounded-full text-sm font-medium ${tab === k ? "bg-gold text-ink" : "bg-ink/5"}`}>{label} ({c[k] || 0})</button>
        ))}
      </div>

      {data === null && <p className="mt-6 text-ink/60">Loading…</p>}
      {data && data.items.length === 0 && <p className="mt-6 text-ink/60">Nothing here.</p>}
      <div className="mt-4 space-y-4">
        {data?.items.map((i) => <Card key={i._id} i={i} onUpdate={update} />)}
      </div>
    </section>
  );
}

function Card({ i, onUpdate }: { i: Item; onUpdate: (id: string, p: Partial<Item>) => void }) {
  const [edit, setEdit] = useState(false);
  const [f, setF] = useState({ correct: i.correct, concept: i.concept, tip: i.tip, wrong: i.wrong });
  useEffect(() => setF({ correct: i.correct, concept: i.concept, tip: i.tip, wrong: i.wrong }), [i]);
  const box = "w-full rounded-lg border border-ink/20 p-2 text-sm";
  return (
    <div className="rounded-xl border border-ink/15 p-4 text-sm">
      <div className="flex flex-wrap items-center gap-2 text-xs text-ink/50">
        <span>{i.subject} · {i.chapter}</span>
        <a href={`https://www.yneet.in${i.path}`} target="_blank" rel="noreferrer" className="underline text-rise-dark">Open page</a>
      </div>
      {i.questionText ? <p className="mt-2 font-semibold whitespace-pre-line">{i.questionText}</p> : <p className="mt-2 text-ink/50 break-all">{i.path}</p>}
      {i.options.length > 0 && (
        <ul className="mt-2 space-y-0.5">
          {i.options.map((o, k) => <li key={k} className={k === i.answer - 1 ? "text-rise-dark font-semibold" : ""}>({L[k]}) {o}{k === i.answer - 1 ? "  ✓ answer key" : ""}</li>)}
        </ul>
      )}
      {i.error && <p className="mt-3 rounded-lg bg-red-50 text-red-700 p-2">{i.error}</p>}
      {i.answerDoubt && <p className="mt-3 rounded-lg bg-gold/20 p-2"><b>Claude thinks the answer key may be wrong:</b> {i.answerDoubt}<br /><span className="text-ink/60">Check it, fix the question in the YNeet admin if needed, then reject this and queue the page again.</span></p>}

      {(i.correct || edit) && (
        edit ? (
          <div className="mt-3 space-y-2">
            <label className="block font-semibold">Why ({L[i.answer - 1]}) is correct<textarea className={box} rows={4} value={f.correct} onChange={(e) => setF({ ...f, correct: e.target.value })} /></label>
            {f.wrong.map((w, k) => (
              <label key={w.letter} className="block font-semibold">Why ({w.letter}) is wrong<textarea className={box} rows={2} value={w.why} onChange={(e) => setF({ ...f, wrong: f.wrong.map((x, j) => (j === k ? { ...x, why: e.target.value } : x)) })} /></label>
            ))}
            <label className="block font-semibold">Concept<textarea className={box} rows={3} value={f.concept} onChange={(e) => setF({ ...f, concept: e.target.value })} /></label>
            <label className="block font-semibold">Exam tip<textarea className={box} rows={2} value={f.tip} onChange={(e) => setF({ ...f, tip: e.target.value })} /></label>
          </div>
        ) : (
          <div className="mt-3 space-y-2 text-ink/80">
            <p><b>Why ({L[i.answer - 1]}) is correct:</b> {i.correct}</p>
            {i.wrong.map((w) => <p key={w.letter}><b>({w.letter})</b> {w.why}</p>)}
            <p><b>Concept:</b> {i.concept}</p>
            {i.tip && <p><b>Tip:</b> {i.tip}</p>}
          </div>
        )
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {edit ? (
          <>
            <button onClick={() => { onUpdate(i._id, f); setEdit(false); }} className="px-4 py-1.5 rounded-full bg-ink text-paper font-semibold">Save</button>
            <button onClick={() => { onUpdate(i._id, { ...f, status: "approved" }); setEdit(false); }} className="px-4 py-1.5 rounded-full bg-gold text-ink font-semibold">Save & approve</button>
            <button onClick={() => setEdit(false)} className="px-4 py-1.5 rounded-full border border-ink/20">Cancel</button>
          </>
        ) : (
          <>
            {i.correct && i.status !== "approved" && <button onClick={() => onUpdate(i._id, { status: "approved" })} className="px-4 py-1.5 rounded-full bg-gold text-ink font-semibold">Approve</button>}
            {i.correct && <button onClick={() => setEdit(true)} className="px-4 py-1.5 rounded-full border border-ink/20">Edit</button>}
            {i.status !== "rejected" && i.status !== "pending" && <button onClick={() => onUpdate(i._id, { status: "rejected" })} className="px-4 py-1.5 rounded-full border border-ink/20 text-red-700">{i.status === "approved" ? "Remove from site" : "Reject"}</button>}
          </>
        )}
      </div>
    </div>
  );
}
