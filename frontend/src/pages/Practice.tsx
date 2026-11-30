import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { ArrowRight, BookOpen } from "lucide-react";
import { useInitialPracticeData, YNEET_API, SUBJECTS, type PracticeChapterSummary } from "../practice/practiceData";

// Blitz target (Search Console, Nov 2026): "neet pyq chapterwise" / "neet pyqs chapter wise"
// sat at positions 10–22 while the chapter pages under this hub ranked ~5. The page
// needed real text, numbers from the data and an FAQ, not just a list of links.
function hubStats(chapters: PracticeChapterSummary[]) {
  const pyqs = chapters.reduce((n, c) => n + (c.pyqCount || 0), 0);
  const years = chapters.flatMap((c) => c.pyqYears || []);
  const top = [...chapters].filter((c) => c.pyqCount > 0).sort((a, b) => b.pyqCount - a.pyqCount).slice(0, 3);
  return { chapters: chapters.length, pyqs, from: years.length ? Math.min(...years) : null, to: years.length ? Math.max(...years) : null, top };
}

function hubFaqs(st: ReturnType<typeof hubStats>): [string, string][] {
  const range = st.from && st.to ? ` from ${st.from} to ${st.to}` : "";
  return [
    ["Where can I practise NEET PYQs chapter-wise for free?", `On this page: YNeet has free NEET previous year questions${range} for ${st.chapters || "every"} Physics, Chemistry and Biology chapters, each with the answer and an explanation. No login is needed to start.`],
    ["How should I use chapter-wise PYQs for NEET?", "Finish the NCERT chapter first, then solve all its PYQs without looking at the answers. Mark every question you got wrong or guessed, read the explanation, and redo those questions a week later. Chapters with high weightage deserve two full rounds."],
    ["Are NEET PYQs enough to score well?", "PYQs show you what NTA asks and how often a topic repeats, which makes them the best place to start. They are not enough on their own: add timed chapter tests and full mock tests so you build speed and handle new questions."],
    ["Which NEET chapters have the most PYQs?", st.top.length
      ? `On YNeet, the chapters with the most previous year questions are ${st.top.map((c) => `${c.chapter} (${c.subject}, ${c.pyqCount} PYQs)`).join(", ")}. The chapter-wise weightage page shows how many questions each chapter is expected to carry in NEET.`
      : "High-weightage chapters have the most repeated questions. The chapter-wise weightage page shows how many questions each chapter is expected to carry in NEET."],
    ["Can I download NEET chapter-wise PYQs as a PDF?", "Yes. The YNeet NEET PYQ books have chapter-wise previous year questions with answer keys and solutions, in NCERT order. Free chapter booklets are also available."],
  ];
}

const Practice = () => {
  const initial = useInitialPracticeData();
  const [chapters, setChapters] = useState<PracticeChapterSummary[] | null>(initial.chapters || null);

  useEffect(() => {
    if (!YNEET_API) return;
    axios.get(`${YNEET_API}/public/practice`).then((r) => setChapters(r.data.chapters || [])).catch(() => setChapters((c) => c || []));
  }, []);

  const stats = hubStats(chapters || []);
  const faqs = hubFaqs(stats);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12">
      <p className="text-gold-deep dark:text-gold font-semibold uppercase tracking-widest text-sm">Free · No login</p>
      <h1 className="font-display text-3xl sm:text-4xl font-bold mt-2">NEET Chapter-wise PYQs (Previous Year Questions) with Answers</h1>
      <p className="text-ink/70 dark:text-paper/70 mt-3 text-lg max-w-3xl">
        Free NEET previous year questions for every Physics, Chemistry and Biology chapter, with answers and explanations. Pick a chapter and start practising — no sign-up needed.
      </p>
      {stats.chapters > 0 && (
        <p className="mt-3 max-w-3xl text-ink/80 dark:text-paper/80">
          <b>{stats.pyqs.toLocaleString("en-IN")} NEET PYQs</b>{stats.from && stats.to ? <> from <b>{stats.from}–{stats.to}</b></> : null} across <b>{stats.chapters} chapters</b>, sorted chapter-wise in NCERT order, each with the correct answer and a step-by-step explanation.
        </p>
      )}
      <div className="mt-6 p-5 rounded-2xl bg-gold/15 border border-gold/40 flex flex-wrap items-center justify-between gap-3">
        <p className="font-semibold">Want timed chapter tests, full mocks, your score and weak topics? <span className="font-normal text-ink/70 dark:text-paper/70">Free for 30 days.</span></p>
        <Link to="/register" className="inline-flex items-center gap-2 bg-ink text-paper font-semibold px-5 py-2.5 rounded-full">Start free trial <ArrowRight size={16} /></Link>
      </div>

      <p className="mt-4 text-sm">Not sure where to start? <Link to="/neet-readiness" className="text-rise-dark font-semibold underline">Take the free 15-question NEET Readiness Test</Link> to find your weak chapters, or practise a <Link to="/neet-question-papers" className="text-rise-dark font-semibold underline">full year's NEET paper</Link>.</p>

      {chapters === null && <p className="mt-10 text-ink/70">Loading chapters…</p>}
      {stats.chapters > 0 && (
        <div className="mt-8 overflow-x-auto max-w-xl">
          <table className="w-full text-sm border-collapse">
            <thead><tr className="text-left border-b border-ink/15 dark:border-paper/20"><th className="py-2 pr-3">Subject</th><th className="py-2 pr-3">Chapters</th><th className="py-2">PYQs with answers</th></tr></thead>
            <tbody>
              {SUBJECTS.map((s) => {
                const list = (chapters || []).filter((c) => c.subject === s);
                if (!list.length) return null;
                return <tr key={s} className="border-b border-ink/5 dark:border-paper/10"><td className="py-2 pr-3 font-semibold">NEET {s}</td><td className="py-2 pr-3">{list.length}</td><td className="py-2">{list.reduce((n, c) => n + (c.pyqCount || 0), 0).toLocaleString("en-IN")}</td></tr>;
              })}
            </tbody>
          </table>
        </div>
      )}
      {chapters !== null && chapters.length === 0 && <p className="mt-10 text-ink/70">Chapters are being prepared. Meanwhile, <Link to="/neet-trial" className="underline font-semibold">try YNeet free for 30 days</Link>.</p>}
      {SUBJECTS.map((s) => {
        const list = (chapters || []).filter((c) => c.subject === s);
        if (!list.length) return null;
        return (
          <section key={s} className="mt-10">
            <h2 className="font-display text-2xl font-bold">NEET {s} — {list.length} chapter{list.length === 1 ? "" : "s"}</h2>
            <ul className="mt-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {list.map((c) => (
                <li key={c.slug}>
                  <Link to={`/neet-practice/${c.slug}`} className="flex items-start gap-3 p-4 rounded-xl border border-ink/10 dark:border-paper/15 hover:border-gold transition-colors h-full">
                    <BookOpen size={18} className="text-gold-deep dark:text-gold mt-0.5 shrink-0" />
                    <span>
                      <span className="font-semibold block">{c.chapter}</span>
                      <span className="text-xs text-ink/70 dark:text-paper/70">{c.pyqCount > 0 ? `${c.pyqCount} PYQs` : `${c.total} questions`}{c.pyqYears ? ` · ${c.pyqYears[0]}–${c.pyqYears[1]}` : ""}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <section className="mt-14 max-w-3xl space-y-3 text-ink/80 dark:text-paper/80">
        <h2 className="font-display text-2xl font-bold text-ink dark:text-paper">How to practise NEET PYQs chapter-wise</h2>
        <p>Previous year questions show what NTA actually asks: which topics come every year, how a concept is twisted, and how long the statements and assertion–reason questions are. Practising them chapter by chapter, right after you finish the NCERT chapter, is the fastest way to find your weak topics while the chapter is still fresh.</p>
        <ol className="list-decimal pl-5 space-y-1">
          <li>Read the NCERT chapter (and the <Link to="/ncert-notes" className="text-rise-dark font-semibold underline">NCERT notes</Link>) first.</li>
          <li>Solve the chapter's PYQs here without looking at the answers. Note every question you got wrong or guessed.</li>
          <li>Read the explanation for each one, then redo only those questions a week later.</li>
          <li>Start with high-weightage chapters: see the <Link to="/neet-chapter-wise-weightage" className="text-rise-dark font-semibold underline">NEET chapter-wise weightage</Link>.</li>
          <li>Once a chapter is done, take a timed chapter test and, every few weeks, a full mock to build speed.</li>
        </ol>
        <p>Want the same questions offline? The <Link to="/neet-pyq-books" className="text-rise-dark font-semibold underline">NEET chapter-wise PYQ books (PDF)</Link> have answer keys and solutions at the end of each chapter. To practise a whole year's paper instead, use the <Link to="/neet-question-papers" className="text-rise-dark font-semibold underline">NEET question papers with solutions</Link>.</p>
      </section>

      <section className="mt-10 max-w-3xl">
        <h2 className="font-display text-2xl font-bold">NEET chapter-wise PYQs: common questions</h2>
        <div className="mt-4 space-y-3">
          {faqs.map(([q, a]) => (
            <details key={q} className="rounded-2xl border border-ink/10 dark:border-paper/15 p-4">
              <summary className="cursor-pointer font-semibold">{q}</summary>
              <p className="mt-2 text-ink/75 dark:text-paper/75">{a}</p>
            </details>
          ))}
        </div>
        <script type="application/ld+json" dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org", "@type": "FAQPage",
            mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
          }).replace(/</g, "\\u003c"),
        }} />
      </section>
    </div>
  );
};

export default Practice;
