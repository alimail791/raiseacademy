import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { MessageCircle, Printer, Sparkles, ArrowRight } from "lucide-react";
import api from "../api/axios";
import { SITE } from "../utils/siteInfo";
import { QuickSignup } from "../components/SignupNudge";

// /career-test/report/:token — the career test report (shareable with parents).
// Rule-based result straight away; for institute tests an AI write-up (in the
// chosen language) is added when ready — this page polls for it.

type Score = { key: string; label: string; pct: number; correct?: number; total?: number };
type Option = { key: string; name: string; fit: number; band: string; leadsTo?: string; degrees?: string; exams: string[]; needs?: string };
type Result = {
  level: "10" | "12"; levelLabel: string; currentStreamLabel: string;
  aptitude: Score[]; interests: Score[]; traits: Score[]; interestCode: string;
  top: Option[]; blocked: Option[]; aspiration: string; aspirationMatch: boolean | null;
  needsCounselling: boolean; counselReasons: string[];
};
type Ai = {
  summary: string; strengths: string[]; toDevelop: string[];
  recommendations: { name: string; why: string; nextSteps: string[] }[];
  aboutGoal: string; parentNote: string; studyTips: string[];
};
type Report = {
  token: string; status: string; level: "10" | "12"; source: string; studentName: string; language: string;
  submittedAt: string; conductor: string; result: Result | null; aiStatus: string; ai: Ai | null;
};

const Bar = ({ pct, color = "bg-rise" }: { pct: number; color?: string }) => (
  <div className="h-2.5 rounded-full bg-ink/10 overflow-hidden print:[print-color-adjust:exact]"><div className={`h-full ${color}`} style={{ width: `${pct}%` }} /></div>
);
const Card = ({ children }: { children: React.ReactNode }) => (
  <section className="bg-white dark:bg-ink-light rounded-2xl border border-ink/10 p-5 sm:p-6 space-y-3 break-inside-avoid">{children}</section>
);
// Medicine / PCB matches lead into NEET — the natural next step on YNeet.
const neetPick = (r: Result) => r.top.slice(0, 2).some((t) => t.key === "pcb" || t.key === "medicine");

const CareerReport = () => {
  const { token } = useParams();
  const [rep, setRep] = useState<Report | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let tries = 0;
    const load = () => api.get(`/career/report/${token}`).then((r) => {
      setRep(r.data);
      if (r.data.aiStatus === "pending" && tries++ < 40) timer = setTimeout(load, 6000);
    }).catch((e) => setError(e?.response?.data?.message || "Couldn't load this report."));
    load();
    return () => clearTimeout(timer);
  }, [token]);

  if (error) return <div className="max-w-xl mx-auto px-4 py-20 text-center"><p>{error}</p><Link to="/career-test" className="underline font-semibold mt-3 inline-block">Take the free career test</Link></div>;
  if (!rep) return <div className="min-h-[60vh] flex items-center justify-center"><div className="h-8 w-8 border-4 border-rise border-t-transparent rounded-full animate-spin" /></div>;
  if (rep.status !== "done" || !rep.result) {
    return <div className="max-w-xl mx-auto px-4 py-20 text-center"><p>This test isn't finished yet.</p><Link to="/career-test" className="underline font-semibold mt-3 inline-block">Continue the test</Link></div>;
  }

  const r = rep.result, ai = rep.ai;
  const url = `https://www.yneet.in/career-test/report/${rep.token}`;
  const kind = r.level === "10" ? "streams" : "career fields";
  const counselText = `Hi YNeet, I'd like a career counselling session for ${rep.studentName} after the career test. Report: ${url}`;
  const shareText = `${rep.studentName}'s career test report: ${url}\n\nTake the free career test: https://www.yneet.in/career-test`;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-5">
      <header className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-widest text-rise-dark">YNeet Career Report</p>
        <h1 className="font-display text-3xl font-bold">{rep.studentName}</h1>
        <p className="text-sm text-ink/60 dark:text-paper/60">
          {r.levelLabel}{r.currentStreamLabel && <> · Currently in {r.currentStreamLabel}</>}{rep.conductor && <> · {rep.conductor}</>}
          {rep.submittedAt && <> · {new Date(rep.submittedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</>}
        </p>
        <div className="flex flex-wrap gap-2 print:hidden">
          <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-full border border-ink/15"><Printer size={15} /> Print / Save as PDF</button>
          <a href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-full bg-[#25D366] text-white"><MessageCircle size={15} /> Share with parents</a>
        </div>
      </header>

      {rep.aiStatus === "pending" && <p className="rounded-xl bg-gold/15 px-4 py-3 text-sm print:hidden">Your detailed report{rep.language !== "English" ? ` in ${rep.language}` : ""} is being written. It appears here on its own in a minute.</p>}

      <Card>
        <h2 className="font-display text-xl font-bold">Summary</h2>
        {ai?.summary ? <p className="leading-relaxed">{ai.summary}</p> : (
          <p className="leading-relaxed">
            Your strongest match is <b>{r.top[0]?.name}</b> ({r.top[0]?.band}, {r.top[0]?.fit}/100){r.top[1] && <>, followed by <b>{r.top[1].name}</b></>}{r.top[2] && <> and <b>{r.top[2].name}</b></>}.
            Your interest code is <b>{r.interestCode}</b> — {r.interests.slice(0, 2).map((i) => i.label.split(" (")[0].toLowerCase()).join(" and ")} activities appeal to you most.
          </p>
        )}
        {ai && (ai.strengths.length > 0 || ai.toDevelop.length > 0) && (
          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <div><b>Strengths</b><ul className="list-disc pl-5 mt-1 space-y-1">{ai.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul></div>
            <div><b>To build</b><ul className="list-disc pl-5 mt-1 space-y-1">{ai.toDevelop.map((s, i) => <li key={i}>{s}</li>)}</ul></div>
          </div>
        )}
      </Card>

      <Card>
        <h2 className="font-display text-xl font-bold">Recommended {kind}</h2>
        {r.top.map((t, i) => {
          const a = ai?.recommendations?.[i];
          return (
            <div key={t.key} className={`rounded-xl border p-4 space-y-2 ${i === 0 ? "border-rise bg-rise-light/40" : "border-ink/10"}`}>
              <div className="flex justify-between gap-3 font-semibold"><span>{i + 1}. {t.name}</span><span className="whitespace-nowrap text-sm">{t.band} · {t.fit}/100</span></div>
              <Bar pct={t.fit} />
              {a?.why && <p className="text-sm">{a.why}</p>}
              {t.leadsTo && <p className="text-sm"><b>Leads to:</b> {t.leadsTo}</p>}
              {t.degrees && <p className="text-sm"><b>Courses:</b> {t.degrees}</p>}
              <div className="text-sm"><b>Exams:</b> {t.exams.map((e) => <span key={e} className="inline-block text-xs bg-ink/5 dark:bg-paper/10 rounded-full px-2.5 py-0.5 m-0.5">{e}</span>)}</div>
              {a?.nextSteps?.length ? <div className="text-sm"><b>Next steps</b><ul className="list-disc pl-5 mt-1 space-y-1">{a.nextSteps.map((s, j) => <li key={j}>{s}</li>)}</ul></div> : null}
            </div>
          );
        })}
        {r.blocked.length > 0 && (
          <div className="text-sm rounded-xl bg-ink/5 dark:bg-paper/5 p-4">
            <b>Also a strong match, but needs different Class 12 subjects</b>
            <ul className="list-disc pl-5 mt-1">{r.blocked.map((b) => <li key={b.key}>{b.name} ({b.fit}/100) — needs {b.needs}. Talk to a counsellor about bridge options.</li>)}</ul>
          </div>
        )}
        {r.aspiration && (
          <div className="text-sm">
            <b>About your goal: “{r.aspiration}”</b>
            <p className="mt-1">{ai?.aboutGoal || (r.aspirationMatch === true
              ? "Good news — your goal matches what the test found. Keep going and start preparing for the exams listed above."
              : r.aspirationMatch === false
                ? "The test points to other areas too. Your goal still matters: talk it through with a counsellor to understand what it would take and what fits you best."
                : "Discuss your goal with a counsellor to see how it connects with the fields above.")}</p>
          </div>
        )}
      </Card>

      {neetPick(r) && (
        <section className="rounded-2xl bg-ink text-paper p-6 print:hidden">
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-gold"><Sparkles size={14} /> {r.level === "10" ? "Biology (PCB) fits you" : "Medicine fits you"}</p>
          <h2 className="font-display text-2xl font-bold mt-2">{r.level === "10" ? "Start your NEET foundation early" : "Prepare for NEET-UG with YNeet"}</h2>
          <p className="mt-2 text-paper/80 text-sm">Mock tests, chapter-wise PYQs and instant analysis for Class {r.level === "10" ? "9–10 (NEET Foundation)" : "11, 12 and droppers"}. 30 days free.</p>
          <QuickSignup place="career_report" dark />
          <Link to="/neet-readiness" className="mt-3 inline-flex items-center gap-1.5 text-sm underline">Or check your NEET readiness score first <ArrowRight size={14} /></Link>
        </section>
      )}

      <Card>
        <h2 className="font-display text-xl font-bold">Your scores</h2>
        <div className="grid sm:grid-cols-2 gap-6">
          <div className="space-y-2">
            <b className="text-sm">Aptitude</b>
            {r.aptitude.map((s) => <div key={s.key} className="text-sm"><div className="flex justify-between"><span>{s.label}</span><span>{s.correct}/{s.total}</span></div><Bar pct={s.pct} /></div>)}
          </div>
          <div className="space-y-2">
            <b className="text-sm">Interests · code {r.interestCode}</b>
            {r.interests.map((s) => <div key={s.key} className="text-sm"><div className="flex justify-between"><span>{s.label}</span><span>{s.pct}%</span></div><Bar pct={s.pct} color="bg-emerald-500" /></div>)}
          </div>
        </div>
        <div className="space-y-2 pt-2">
          <b className="text-sm">Work style</b>
          <div className="grid sm:grid-cols-2 gap-x-6 gap-y-2">
            {r.traits.map((s) => <div key={s.key} className="text-sm"><div className="flex justify-between"><span>{s.label}</span><span>{s.pct}%</span></div><Bar pct={s.pct} color="bg-gold" /></div>)}
          </div>
        </div>
      </Card>

      {ai?.parentNote && <Card><h2 className="font-display text-xl font-bold">For parents</h2><p className="leading-relaxed">{ai.parentNote}</p></Card>}
      {ai?.studyTips?.length ? <Card><h2 className="font-display text-xl font-bold">Study tips that suit you</h2><ul className="list-disc pl-5 space-y-1">{ai.studyTips.map((s, i) => <li key={i}>{s}</li>)}</ul></Card> : null}

      <section className="rounded-2xl border-2 border-rise p-5 sm:p-6 print:hidden">
        <h2 className="font-display text-xl font-bold">Want to talk it through?</h2>
        <p className="mt-1 text-sm">Book a career counselling session to go over this report with you and your parents{r.needsCounselling ? " — your results suggest it would really help" : ""}.</p>
        <a href={`https://wa.me/${SITE.whatsappNumber}?text=${encodeURIComponent(counselText)}`} target="_blank" rel="noreferrer"
          className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold px-5 py-2.5 rounded-full bg-[#25D366] text-white"><MessageCircle size={15} /> Book on WhatsApp</a>
      </section>

      <p className="text-xs text-ink/50 dark:text-paper/50">This report is guidance based on one test, not a final verdict. Interests and abilities grow with time — use it to start a conversation with your parents, teachers and a counsellor.</p>
      {rep.source === "public" && <p className="text-sm print:hidden">Know a friend deciding their stream? <Link to="/career-test" className="underline font-semibold">Share the free career test</Link>.</p>}
    </div>
  );
};

export default CareerReport;
