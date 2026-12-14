import { useEffect, useState, Fragment } from "react";
import { Link, useParams } from "react-router-dom";
import axios from "axios";
import { ArrowRight, Check, Timer, Target, TrendingUp } from "lucide-react";
import { SITE_ORIGIN } from "../seo";
import { useInitialPracticeData, YNEET_API, chapterMeta, shorten, type PracticeChapter as Chapter, type PracticeChapterSummary } from "../practice/practiceData";
import NotFound from "./NotFound";
import { NCERT_NOTES } from "../ncert/notes";
import UpdatedOn from "../components/UpdatedOn";
import ReportQuestion from "../components/ReportQuestion";
import NeetEssentials from "../components/NeetEssentials";
import { QuickSignup, StickySignupBar, RevealNudgeSheet, useRevealNudge, track } from "../components/SignupNudge";

const LETTERS = ["A", "B", "C", "D"];

function setMeta(c: Chapter) {
  const m = chapterMeta(c);
  const url = `${SITE_ORIGIN}/neet-practice/${c.slug}`;
  document.title = m.title;
  const set = (sel: string, attr: string, val: string, make: () => HTMLElement) => {
    let el = document.head.querySelector(sel) as HTMLElement | null;
    if (!el) { el = make(); document.head.appendChild(el); }
    el.setAttribute(attr, val);
  };
  const meta = (k: string, prop = false) => () => { const e = document.createElement("meta"); e.setAttribute(prop ? "property" : "name", k); return e; };
  set('meta[name="description"]', "content", m.description, meta("description"));
  set('meta[name="robots"]', "content", "index, follow", meta("robots"));
  set('meta[property="og:title"]', "content", m.title, meta("og:title", true));
  set('meta[property="og:description"]', "content", m.description, meta("og:description", true));
  set('meta[property="og:url"]', "content", url, meta("og:url", true));
  set('link[rel="canonical"]', "href", url, () => { const l = document.createElement("link"); l.setAttribute("rel", "canonical"); return l; });
}

function Cta({ chapter, total, big }: { chapter: string; total: number; big?: boolean }) {
  return (
    <div className={`my-8 rounded-2xl ${big ? "bg-ink text-paper p-7" : "bg-gold/15 border border-gold/40 p-5"}`}>
      <p className={`font-display font-bold ${big ? "text-2xl" : "text-lg"}`}>Practise all {total} {chapter} questions with a timer</p>
      <ul className={`mt-3 grid sm:grid-cols-3 gap-2 text-sm ${big ? "text-paper/80" : "text-ink/75 dark:text-paper/75"}`}>
        <li className="flex items-center gap-2"><Timer size={16} className="text-gold-deep dark:text-gold" /> Timed chapter test</li>
        <li className="flex items-center gap-2"><Target size={16} className="text-gold-deep dark:text-gold" /> Score + weak topics</li>
        <li className="flex items-center gap-2"><TrendingUp size={16} className="text-gold-deep dark:text-gold" /> Full NEET mocks & rank</li>
      </ul>
      {big ? (
        <div className="mt-4 rounded-2xl bg-paper text-ink p-4">
          <QuickSignup place="practice_chapter_end" />
        </div>
      ) : (
        <Link to="/register?from=practice_chapter_mid" onClick={() => track("signup_nudge_click", { place: "practice_chapter_mid" })} className="mt-4 inline-flex items-center gap-2 bg-gold text-ink font-semibold px-6 py-3 rounded-full hover:bg-gold-dark">
          Start free for 7 days <ArrowRight size={16} />
        </Link>
      )}
      <p className={`text-xs mt-2 ${big ? "text-paper/60" : "text-ink/70 dark:text-paper/70"}`}>No payment, no card. Sign up in 30 seconds.</p>
      <p className={`web-only text-sm mt-3 ${big ? "text-paper/75" : "text-ink/70 dark:text-paper/70"}`}>Chapter tests are part of the <Link to="/courses" className={`font-semibold underline ${big ? "text-gold" : "text-rise-dark"}`}>full NEET online course for Class 11, 12 and droppers</Link>.</p>
    </div>
  );
}

const PracticeChapter = () => {
  const { subject = "", chapter = "" } = useParams();
  const slug = `${subject}/${chapter}`.toLowerCase();
  const initial = useInitialPracticeData();
  const pre = initial.chapter && initial.chapter.slug === slug ? initial.chapter : undefined;
  const [c, setC] = useState<Chapter | null | undefined>(pre);
  const [related, setRelated] = useState<PracticeChapterSummary[]>(initial.chapters || []);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const nudge = useRevealNudge(5);

  useEffect(() => {
    if (!YNEET_API) { if (!pre) setC(null); return; }
    let alive = true;
    if (!pre) axios.get(`${YNEET_API}/public/practice/${slug}`).then((r) => alive && setC(r.data.chapter)).catch((e) => alive && setC(e?.response?.status === 404 ? null : (x) => x ?? null));
    if (!initial.chapters) axios.get(`${YNEET_API}/public/practice`).then((r) => alive && setRelated(r.data.chapters || [])).catch(() => {});
    return () => { alive = false; };
  }, [slug]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (c) setMeta(c); }, [c]);

  if (c === null) return <NotFound />;
  if (c === undefined) return <div className="max-w-3xl mx-auto px-4 py-20 text-ink/70">Loading questions…</div>;

  // Neighbouring chapters (6 before, 6 after, wrapping round), not the first 12:
  // with a fixed first 12, later chapters (Human Reproduction, Oscillations…) got no
  // links from other chapter pages and sat at position 8–10 in Google (Dec 2026).
  const same = related.filter((r) => r.subject === c.subject);
  const at = same.findIndex((r) => r.slug === c.slug);
  const more = at < 0
    ? same.slice(0, 12)
    : Array.from({ length: Math.min(12, same.length - 1) }, (_, k) => same[(at + (k < 6 ? k - 6 : k - 5) + same.length * 2) % same.length]).filter((r, i, arr) => r.slug !== c.slug && arr.findIndex((x) => x.slug === r.slug) === i);
  const yrs = c.pyqYears ? `${c.pyqYears[0]}–${c.pyqYears[1]}` : "";

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <nav className="text-sm text-ink/70 dark:text-paper/70">
        <Link to="/neet-practice" className="hover:underline">NEET Practice</Link> › <span>{c.subject}</span> › <span>{c.chapter}</span>
      </nav>
      <h1 className="font-display text-3xl sm:text-4xl font-bold leading-tight mt-3">NEET {c.chapter} PYQs & Practice Questions</h1>
      <UpdatedOn />
      <p className="text-ink/70 dark:text-paper/70 mt-3">
        {c.questions.length} free NEET {c.subject} questions on <b>{c.chapter}</b>{c.pyqCount > 0 ? <>, starting with previous year questions{yrs ? ` (${yrs})` : ""}</> : null}. Tap “Show answer” to check each one. No login needed.
      </p>
      {(() => {
        const note = NCERT_NOTES.find((n) => n.subject === c.subject && n.chapter.toLowerCase() === c.chapter.toLowerCase());
        return note ? <p className="text-sm mt-2"><Link to={`/ncert-notes/${note.slug}`} className="font-semibold text-rise-dark underline">Read the short NCERT notes for this chapter first</Link></p> : null;
      })()}
      {c.topics.length > 0 && (
        <p className="text-sm text-ink/70 dark:text-paper/70 mt-2">Topics: {c.topics.join(" · ")}</p>
      )}

      {c.weightage && (
        <section className="mt-6 p-5 rounded-2xl border border-gold/40 bg-gold/10">
          <h2 className="font-display text-xl font-bold">{c.chapter} weightage in NEET</h2>
          <dl className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div><dt className="text-xs text-ink/70 dark:text-paper/70">Questions per paper</dt><dd className="font-display text-2xl font-bold">~{c.weightage.expectedQs}</dd></div>
            <div><dt className="text-xs text-ink/70 dark:text-paper/70">Marks</dt><dd className="font-display text-2xl font-bold">~{c.weightage.marks}</dd></div>
            <div><dt className="text-xs text-ink/70 dark:text-paper/70">Rank in {c.subject}</dt><dd className="font-display text-2xl font-bold">#{c.weightage.rank}<span className="text-sm font-normal">/{c.weightage.ofChapters}</span></dd></div>
            <div><dt className="text-xs text-ink/70 dark:text-paper/70">Priority</dt><dd className={`font-display text-2xl font-bold ${c.weightage.priority === "High" ? "text-rise-dark" : ""}`}>{c.weightage.priority}</dd></div>
          </dl>
          <p className="text-sm text-ink/70 dark:text-paper/70 mt-3">
            {c.chapter} (Class {c.weightage.classLevel.replace(/th/g, "")}) is worth about {c.weightage.expectedQs} of the {c.subject === "Biology" ? 90 : 45} {c.subject} questions in a NEET paper
            {c.weightage.yearsUsed > 0 && c.weightage.yearsAppeared > 0 ? `, and was asked in ${c.weightage.yearsAppeared} of the last ${c.weightage.yearsUsed} papers we have` : ""}.
            {" "}It is the {c.weightage.rank === 1 ? "most" : `#${c.weightage.rank} most`} important {c.subject} chapter by weightage.
          </p>
          {c.topTopics && c.topTopics.length > 0 && (
            <>
              <h3 className="font-semibold mt-4">Most-asked topics in {c.chapter} PYQs</h3>
              <ul className="mt-2 flex flex-wrap gap-2 text-sm">
                {c.topTopics.map((t) => (
                  <li key={t.topic} className="px-3 py-1 rounded-full bg-paper dark:bg-ink border border-ink/10 dark:border-paper/15">{t.topic} <span className="text-ink/70 dark:text-paper/70">· {t.count}</span></li>
                ))}
              </ul>
            </>
          )}
          <Link to="/neet-chapter-wise-weightage" className="inline-block mt-4 text-sm font-semibold text-rise-dark underline">NEET chapter-wise weightage: all chapters ranked →</Link>
          <Link to="/neet-pyq-books" className="block mt-2 text-sm font-semibold text-rise-dark underline">Free PDF: every {c.chapter} NEET PYQ with solutions →</Link>
        </section>
      )}

      <ol className="mt-8 space-y-6">
        {c.questions.map((q, i) => (
          <Fragment key={q.id}>
            <li className="p-5 rounded-2xl border border-ink/10 dark:border-paper/15">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span className="text-ink/70 dark:text-paper/70">Q{i + 1}</span>
                {q.pyqYear && <span className="px-2 py-0.5 rounded-full bg-gold/20 text-ink dark:text-paper">NEET {q.pyqYear}</span>}
                {q.topic && <span className="text-ink/45 dark:text-paper/45">{q.topic}</span>}
              </div>
              <p className="mt-2 font-medium whitespace-pre-line">{q.question}</p>
              <ul className="mt-3 space-y-1.5">
                {q.options.map((o, k) => {
                  const right = open[q.id] && q.answer === k + 1;
                  return (
                    <li key={k} className={`flex gap-2 px-3 py-2 rounded-lg border ${right ? "border-rise bg-rise/10" : "border-ink/10 dark:border-paper/10"}`}>
                      <b>{LETTERS[k]}.</b> <span className="whitespace-pre-line">{o}</span>
                      {right && <Check size={16} className="ml-auto text-rise-dark shrink-0" />}
                    </li>
                  );
                })}
              </ul>
              <details className="mt-3" onToggle={(e) => {
                const isOpen = (e.target as HTMLDetailsElement).open;
                if (isOpen && !open[q.id]) nudge.onReveal();
                setOpen((s) => ({ ...s, [q.id]: isOpen }));
              }}>
                <summary className="cursor-pointer text-sm font-semibold text-rise-dark">Show answer</summary>
                <div className="mt-2 text-sm">
                  <p><b>Answer: {LETTERS[q.answer - 1]}</b> — {q.options[q.answer - 1]}</p>
                  {q.explanation && <p className="mt-1 text-ink/75 dark:text-paper/75 whitespace-pre-line">{q.explanation}</p>}
                  {open[q.id] && <ReportQuestion questionId={q.id} questionText={q.question} place="practice_chapter" />}
                </div>
              </details>
            </li>
            {(i === 3 || i === 7) && i < c.questions.length - 1 && <Cta chapter={c.chapter} total={c.total} />}
          </Fragment>
        ))}
      </ol>

      <Cta chapter={c.chapter} total={c.total} big />
      <RevealNudgeSheet open={nudge.open} onClose={nudge.close} title={`Take the full ${c.chapter} test, free`} place="practice_chapter" />
      <StickySignupBar text={`Free ${c.chapter} test + score`} place="practice_chapter_bar" />

      {c.questionLinks && c.questionLinks.length > 0 && (
        <section className="mt-10">
          <h2 className="font-display text-xl font-bold">More {c.chapter} questions with answers</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {c.questionLinks.map((l) => (
              <li key={l.slug}>
                <Link to={`/neet-question/${l.slug}`} className="text-rise-dark hover:underline">
                  {shorten(l.question, 120)}{l.pyqYear ? ` (NEET ${l.pyqYear})` : ""}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {more.length > 0 && (
        <section className="mt-10">
          <h2 className="font-display text-xl font-bold">More NEET {c.subject} chapters</h2>
          <ul className="mt-3 grid sm:grid-cols-2 gap-2">
            {more.map((r) => (
              <li key={r.slug}><Link to={`/neet-practice/${r.slug}`} className="text-rise-dark font-semibold hover:underline">{r.chapter} PYQs</Link></li>
            ))}
          </ul>
          <Link to="/neet-practice" className="inline-block mt-4 text-sm font-semibold underline">All NEET chapter-wise PYQs (Physics, Chemistry, Biology) →</Link>
        </section>
      )}
      <NeetEssentials />
    </div>
  );
};

export default PracticeChapter;
