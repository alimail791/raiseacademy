import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import api from "../../api/axios";

// Admin → College Predictor: NEET counselling clients (₹1,999 / ₹4,999 students and
// institute batches). Support happens on WhatsApp; this list tracks who needs what.

type Note = { at: string; text: string };
type Student = { _id: string; name: string; phone: string; air?: number; stateRank?: number; score?: number; category: string; homeStateName: string; course: string; plan: "mcc" | "full"; paidAt: string; wa: string; counselling: { status: string; notes: Note[] } };
type Inst = { _id: string; name: string; city: string; contactName: string; phone: string; email: string; seats: number; used: number; code: string; amount: number; paidAt: string; status: string; notes: Note[]; wa: string };
const STATUS = [["new", "New — send welcome"], ["active", "Active"], ["done", "Done"]];
const errMsg = (e: any) => e?.response?.data?.message || "Something went wrong.";
const day = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

function Row({ kind, id, title, sub, wa, status, notes, reload }: { kind: "student" | "institute"; id: string; title: string; sub: string; wa: string; status: string; notes: Note[]; reload: () => void }) {
  const [note, setNote] = useState("");
  const save = async (body: { status?: string; note?: string }) => {
    try { await api.post(`/predictor/admin/counselling/${kind}/${id}`, body); setNote(""); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <li className={`p-4 rounded-2xl border ${status === "new" ? "border-gold bg-gold/10" : "border-ink/10 dark:border-paper/15"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><p className="font-bold">{title}</p><p className="text-sm text-ink/70 dark:text-paper/70">{sub}</p></div>
        <div className="flex gap-2 items-center">
          <select value={status || "new"} onChange={(e) => save({ status: e.target.value })} className="px-3 py-2 rounded-lg border border-ink/20 bg-paper dark:bg-ink text-sm">
            {STATUS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <a href={wa} target="_blank" rel="noreferrer" className="px-3 py-2 rounded-lg bg-rise-dark text-paper text-sm font-semibold">WhatsApp</a>
        </div>
      </div>
      {notes?.length > 0 && <ul className="mt-2 text-sm space-y-1">{notes.slice(-3).map((n, i) => <li key={i}><span className="text-ink/60 dark:text-paper/60">{day(n.at)}:</span> {n.text}</li>)}</ul>}
      <div className="mt-2 flex gap-2">
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note (e.g. Round 1 choices filled)" className="flex-1 px-3 py-2 rounded-lg border border-ink/20 bg-paper dark:bg-ink text-sm" />
        <button disabled={!note.trim()} onClick={() => save({ note })} className="px-3 py-2 rounded-lg border border-ink/30 text-sm font-semibold disabled:opacity-50">Save</button>
      </div>
    </li>
  );
}

export default function AdminCounselling() {
  const [d, setD] = useState<{ counts: Record<string, number>; students: Student[]; institutes: Inst[] } | null>(null);
  const load = () => api.get("/predictor/admin/counselling").then((r) => setD(r.data)).catch((e) => toast.error(errMsg(e)));
  useEffect(() => { load(); }, []);
  if (!d) return null;
  const planName = { mcc: "₹1,999 MCC support", full: "₹4,999 complete" };
  return (
    <section className="mt-8">
      <h2 className="font-display text-lg font-bold">NEET counselling clients</h2>
      <p className="text-sm text-ink/70 dark:text-paper/70">Reports: {d.counts.report || 0} · MCC support: {d.counts.mcc || 0} · Complete: {d.counts.full || 0} · Institutes: {d.institutes.length}. Message new clients on WhatsApp from 94434 24064 within 24 hours.</p>
      {d.students.length + d.institutes.length === 0 ? <p className="mt-3 text-sm">No counselling clients yet.</p> : (
        <ul className="mt-3 space-y-3">
          {d.institutes.map((i) => (
            <Row key={i._id} kind="institute" id={i._id} wa={i.wa} status={i.status} notes={i.notes} reload={load}
              title={`🏫 ${i.name}${i.city ? `, ${i.city}` : ""}`}
              sub={`${i.contactName || "Coordinator"} · ${i.phone}${i.email ? ` · ${i.email}` : ""} · code ${i.code} · ${i.used}/${i.seats} seats used · ₹${i.amount.toLocaleString("en-IN")} · ${day(i.paidAt)}`} />
          ))}
          {d.students.map((s) => (
            <Row key={s._id} kind="student" id={s._id} wa={s.wa} status={s.counselling?.status} notes={s.counselling?.notes || []} reload={load}
              title={`${s.name || "Student"} · ${planName[s.plan]}`}
              sub={`${s.phone} · AIR ${s.air ?? "-"}${s.stateRank ? ` · state rank ${s.stateRank}` : ""}${s.score ? ` · ${s.score} marks` : ""} · ${s.category} · ${s.homeStateName || "-"} · ${s.course} · ${s.paidAt ? day(s.paidAt) : ""}`} />
          ))}
        </ul>
      )}
    </section>
  );
}
