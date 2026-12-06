import { useEffect, useState, FormEvent } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import QRCode from "qrcode";
import { ArrowLeft, Compass, Copy, Download, MessageCircle, Printer, Plus, ExternalLink } from "lucide-react";
import { INST_TOKEN } from "../../api/instituteApi";

// Institute panel tab: career aptitude test (after Class 10 / 12), like
// ClassCoach's. Create a test → share link / QR / code → see every student's
// report, who needs counselling, and a printable class summary.

const careerApi = axios.create({ baseURL: `${import.meta.env.VITE_API_URL || "http://localhost:5000/api"}/career/institute` });
careerApi.interceptors.request.use((c) => {
  const t = typeof window !== "undefined" ? localStorage.getItem(INST_TOKEN) : null;
  if (t && c.headers) c.headers.Authorization = `Bearer ${t}`;
  return c;
});

type BatchRow = { id: string; title: string; school: string; level: "10" | "12"; language: string; code: string; open: boolean; createdAt: string; done: number; started: number };
type Attempt = {
  id: string; token: string; studentName: string; section: string; rollNo: string; currentStream: string; aspiration: string; parentPhone: string;
  status: string; submittedAt: string; aiStatus: string; top: { name: string; fit: number }[]; interestCode: string; needsCounselling: boolean; counselReasons: string[];
};
type Detail = {
  batch: Omit<BatchRow, "createdAt" | "done" | "started">;
  summary: { total: number; counselling: number; split: { key: string; name: string; n: number; pct: number }[]; aptitudeAvg: { label: string; pct: number }[]; interestAvg: { label: string; pct: number }[] };
  attempts: Attempt[];
};

const SITE_URL = "https://www.yneet.in";
const input = "w-full rounded-lg border border-ink/15 px-3 py-2 text-sm focus:border-gold outline-none bg-white";
const Bar = ({ pct }: { pct: number }) => <div className="h-2 rounded-full bg-ink/10 overflow-hidden"><div className="h-full bg-rise" style={{ width: `${pct}%` }} /></div>;

const InstituteCareer = ({ instituteName }: { instituteName: string }) => {
  const [list, setList] = useState<BatchRow[] | null>(null);
  const [languages, setLanguages] = useState<string[]>(["English"]);
  const [form, setForm] = useState({ title: "", school: "", level: "10", language: "English" });
  const [busy, setBusy] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [d, setD] = useState<Detail | null>(null);
  const [qr, setQr] = useState("");

  const loadList = () => careerApi.get("/").then((r) => { setList(r.data.batches); setLanguages(r.data.languages); }).catch(() => toast.error("Couldn't load career tests"));
  const loadDetail = (id: string) => careerApi.get(`/${id}`).then((r) => setD(r.data)).catch(() => toast.error("Couldn't load this test"));

  useEffect(() => { loadList(); }, []);
  useEffect(() => {
    if (!openId) { setD(null); setQr(""); return; }
    loadDetail(openId);
    // Refresh while students are taking it.
    const t = setInterval(() => loadDetail(openId), 30000);
    return () => clearInterval(t);
  }, [openId]);
  useEffect(() => {
    if (!d) return;
    QRCode.toDataURL(`${SITE_URL}/career-test/c/${d.batch.code}`, { margin: 1, width: 220 }).then(setQr).catch(() => setQr(""));
  }, [d?.batch.code]);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await careerApi.post("/", form);
      setForm({ ...form, title: "" });
      await loadList();
      setOpenId(data.id);
    } catch (err: any) { toast.error(err?.response?.data?.message || "Couldn't create the test"); }
    finally { setBusy(false); }
  };

  const toggle = async () => {
    if (!d) return;
    try { await careerApi.post(`/${d.batch.id}/toggle`); loadDetail(d.batch.id); loadList(); } catch { toast.error("Couldn't change it"); }
  };
  const retry = async (a: Attempt) => {
    try { await careerApi.post(`/attempts/${a.id}/retry-ai`); toast.success("Writing the report again…"); loadDetail(d!.batch.id); } catch { toast.error("Couldn't retry"); }
  };
  const csv = async () => {
    if (!d) return;
    try {
      const r = await careerApi.get(`/${d.batch.id}/export.csv`, { responseType: "blob" });
      const url = URL.createObjectURL(r.data);
      const a = document.createElement("a");
      a.href = url; a.download = `career-${d.batch.code}.csv`;
      document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    } catch { toast.error("Couldn't download"); }
  };
  const copy = async (text: string) => { try { await navigator.clipboard.writeText(text); toast.success("Copied"); } catch { window.prompt("Copy:", text); } };

  // ------------------------------------------------------------------ one test
  if (openId) {
    if (!d) return <div className="bg-white rounded-2xl p-6 border border-ink/10">Loading…</div>;
    const b = d.batch, s = d.summary;
    const link = `${SITE_URL}/career-test/c/${b.code}`;
    const msg = `Students, please take the free career aptitude test from ${b.school || instituteName}. It takes about 30–40 minutes and you get your stream / career report right away — share it with your parents.\n\nOpen: ${link}\nTest code: ${b.code}`;
    const done = d.attempts.filter((a) => a.status === "done");
    return (
      <div className="space-y-5 print:space-y-3">
        <button onClick={() => setOpenId(null)} className="inline-flex items-center gap-1.5 text-sm font-semibold print:hidden"><ArrowLeft size={15} /> All career tests</button>

        <div className="bg-white rounded-2xl p-6 border border-ink/10 grid md:grid-cols-[1fr_auto] gap-6">
          <div>
            <p className="text-xs uppercase tracking-widest text-ink/40 font-semibold">{b.level === "10" ? "After Class 10 — stream choice" : "After Class 12 — career choice"} · {b.language}</p>
            <h2 className="font-display text-2xl font-bold">{b.title}</h2>
            {b.school && <p className="text-sm text-ink/60">{b.school}</p>}
            <div className="mt-4 print:hidden space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <code className="text-sm bg-ink/5 rounded-lg px-3 py-2 break-all">{link}</code>
                <button onClick={() => copy(link)} className="inline-flex items-center gap-1.5 text-sm font-semibold px-3 py-2 rounded-full border border-ink/15"><Copy size={14} /> Copy</button>
              </div>
              <p className="text-sm">Or students open <b>yneet.in/career-test/c/{b.code}</b> — test code <b className="text-lg tracking-widest">{b.code}</b></p>
              <div className="flex flex-wrap gap-2">
                <a href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold px-3 py-2 rounded-full bg-[#25D366] text-white"><MessageCircle size={15} /> Send to students' group</a>
                <button onClick={toggle} className={`text-sm font-semibold px-3 py-2 rounded-full border ${b.open ? "border-ink/15" : "border-rise text-rise-dark"}`}>{b.open ? "Close the test" : "Open the test again"}</button>
              </div>
              {!b.open && <p className="text-sm text-red-600">Closed — students can't start it now.</p>}
            </div>
          </div>
          {qr && <div className="text-center print:hidden"><img src={qr} alt="QR code for the test" className="w-44 h-44 mx-auto" /><p className="text-xs text-ink/50 mt-1">Show on the projector or print</p></div>}
        </div>

        <div className="bg-white rounded-2xl p-6 border border-ink/10 space-y-4">
          <div className="flex flex-wrap justify-between gap-3 items-center">
            <h3 className="font-semibold text-lg">Class summary</h3>
            <div className="flex gap-2 print:hidden">
              <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 text-sm font-semibold px-3 py-2 rounded-full border border-ink/15"><Printer size={14} /> Print for principal</button>
              <button onClick={csv} className="inline-flex items-center gap-1.5 text-sm font-semibold px-3 py-2 rounded-full border border-ink/15"><Download size={14} /> CSV</button>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-ink/5 p-3"><p className="text-xs text-ink/60 font-semibold">Reports ready</p><p className="text-2xl font-bold">{s.total}</p></div>
            <div className="rounded-xl bg-ink/5 p-3"><p className="text-xs text-ink/60 font-semibold">Still taking it</p><p className="text-2xl font-bold">{d.attempts.length - done.length}</p></div>
            <div className="rounded-xl bg-gold/15 p-3"><p className="text-xs text-ink/60 font-semibold">Need counselling</p><p className="text-2xl font-bold">{s.counselling}</p></div>
          </div>
          {s.total > 0 && (
            <div className="grid md:grid-cols-3 gap-6 text-sm">
              <div className="space-y-2"><b>Top match across the class</b>{s.split.map((x) => <div key={x.key}><div className="flex justify-between"><span>{x.name}</span><span>{x.n} ({x.pct}%)</span></div><Bar pct={x.pct} /></div>)}</div>
              <div className="space-y-2"><b>Average aptitude</b>{s.aptitudeAvg.map((x) => <div key={x.label}><div className="flex justify-between"><span>{x.label}</span><span>{x.pct}%</span></div><Bar pct={x.pct} /></div>)}</div>
              <div className="space-y-2"><b>Average interests</b>{s.interestAvg.map((x) => <div key={x.label}><div className="flex justify-between"><span>{x.label}</span><span>{x.pct}%</span></div><Bar pct={x.pct} /></div>)}</div>
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl p-6 border border-ink/10">
          <h3 className="font-semibold text-lg">Students</h3>
          {!d.attempts.length ? <p className="text-sm text-ink/60 mt-2">No one has started yet. Share the link or QR code above.</p> : (
            <div className="overflow-x-auto mt-3">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-ink/60"><th className="py-2 pr-3">Student</th><th className="py-2 pr-3">Top matches</th><th className="py-2 pr-3">Interest</th><th className="py-2 pr-3">Follow up</th><th className="py-2 print:hidden">Report</th></tr></thead>
                <tbody>{d.attempts.map((a) => (
                  <tr key={a.id} className="border-t border-ink/10 align-top">
                    <td className="py-2 pr-3"><p className="font-medium">{a.studentName}</p><p className="text-xs text-ink/50">{[a.section, a.rollNo && `Roll ${a.rollNo}`, a.currentStream].filter(Boolean).join(" · ")}</p>{a.aspiration && <p className="text-xs text-ink/50">Goal: {a.aspiration}</p>}</td>
                    <td className="py-2 pr-3">{a.status === "done" ? a.top.map((t, i) => <p key={i} className={i === 0 ? "font-semibold" : "text-ink/60"}>{t.name} · {t.fit}</p>) : <span className="text-ink/50">Taking the test…</span>}</td>
                    <td className="py-2 pr-3">{a.interestCode}</td>
                    <td className="py-2 pr-3">{a.needsCounselling ? <span className="text-xs">{a.counselReasons.join("; ")}</span> : ""}</td>
                    <td className="py-2 print:hidden whitespace-nowrap">
                      {a.status === "done" && <a href={`/career-test/report/${a.token}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline font-semibold">Open <ExternalLink size={12} /></a>}
                      {a.aiStatus === "pending" && <p className="text-xs text-ink/50">Writing…</p>}
                      {a.aiStatus === "failed" && <button onClick={() => retry(a)} className="block text-xs underline text-red-600">Retry detailed report</button>}
                      {a.status === "done" && a.parentPhone && (
                        <a href={`https://wa.me/91${a.parentPhone}?text=${encodeURIComponent(`Dear parent, ${a.studentName}'s career test report from ${b.school || instituteName}: ${SITE_URL}/career-test/report/${a.token}`)}`}
                          target="_blank" rel="noreferrer" className="block text-xs underline text-[#128C7E]">Send to parent</a>
                      )}
                    </td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------------ list + create
  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl p-6 border border-ink/10">
        <h2 className="font-display text-xl font-bold flex items-center gap-2"><Compass size={20} /> Career aptitude test</h2>
        <p className="text-sm text-ink/70 mt-1">For students after Class 10 (stream choice) and Class 12 (course and career choice). Aptitude, interests and work style — 96 questions, about 30–40 minutes, no login for students. Each student gets a detailed report in the language you choose, to share with parents. Included free with your YNeet plan.</p>
        <form onSubmit={create} className="mt-4 grid sm:grid-cols-2 lg:grid-cols-[2fr_2fr_1fr_1fr_auto] gap-3 items-end">
          <div><label className="text-xs font-medium">Test name</label><input required placeholder='e.g. "Class 10 A — 2026"' className={input} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div><label className="text-xs font-medium">School name on reports <span className="opacity-60">(optional)</span></label><input placeholder={instituteName} className={input} value={form.school} onChange={(e) => setForm({ ...form, school: e.target.value })} /></div>
          <div><label className="text-xs font-medium">Students</label><select className={input} value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })}><option value="10">After Class 10</option><option value="12">After Class 12</option></select></div>
          <div><label className="text-xs font-medium">Report language</label><select className={input} value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })}>{languages.map((l) => <option key={l}>{l}</option>)}</select></div>
          <button disabled={busy} className="inline-flex items-center justify-center gap-1.5 bg-ink text-paper text-sm font-semibold px-5 py-2 rounded-full disabled:opacity-60"><Plus size={15} /> Create</button>
        </form>
        <p className="text-xs text-ink/50 mt-3">See a sample first: <a href="/career-test" target="_blank" rel="noreferrer" className="underline">take the test yourself</a>.</p>
      </div>

      <div className="bg-white rounded-2xl p-6 border border-ink/10">
        <h3 className="font-semibold">Your career tests</h3>
        {!list ? <p className="text-sm text-ink/60 mt-2">Loading…</p> : !list.length ? <p className="text-sm text-ink/60 mt-2">None yet. Create one above for a class or section.</p> : (
          <div className="mt-3 divide-y divide-ink/10">
            {list.map((b) => (
              <button key={b.id} onClick={() => setOpenId(b.id)} className="w-full text-left py-3 flex flex-wrap justify-between gap-2 hover:bg-ink/5 rounded-lg px-2">
                <span><b>{b.title}</b> <span className="text-xs text-ink/50">· {b.level === "10" ? "After Class 10" : "After Class 12"} · code {b.code}{!b.open && " · closed"}</span></span>
                <span className="text-sm text-ink/70">{b.done} report{b.done === 1 ? "" : "s"}{b.started ? ` · ${b.started} taking it` : ""}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default InstituteCareer;
