// One NEET question per page (/neet-question/<question-words>-<id>), for
// people who search the text of a question. Built as real HTML at deploy time
// by scripts/prerender.mjs; pages added after a deploy load from the YNeet API.
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import axios from "axios";
import { ArrowRight, Check } from "lucide-react";
import { SITE_ORIGIN } from "../seo";
import { useInitialPracticeData, YNEET_API, questionMeta, questionPath, schoolSubject, shorten, type QuestionPageData } from "../practice/practiceData";
import NotFound from "./NotFound";
import ReportQuestion from "../components/ReportQuestion";
import { ShortPlayer } from "../components/QuizShorts";
import { NCERT_NOTES } from "../ncert/notes";
import NeetEssentials from "../components/NeetEssentials";
import { QuickSignup, StickySignupBar, track, useAnswerGate, AnswerGateSheet } from "../components/SignupNudge";

const LETTERS = ["A", "B", "C", "D"];

function setMeta(q: QuestionPageData) {
  const m = questionMeta(q);
  const url = `${SITE_ORIGIN}${questionPath(q)}`;
  document.title = m.title;
  const set = (sel: string, attr: string, val: string, make: () => HTMLElement) => {
    let el = document.head.querySelector(sel) as HTMLElement | null;
    if (!el) { el = make(); document.head.appendChild(el); }
    el.setAttribute(attr, val);
  };
  const meta = (k: string, prop = false) => () => { const e = document.createElement("meta"); e.setAttribute(prop ? "property" : "name", k); return e; };
  set('meta[name="description"]', "content", m.description, meta("description"));
  set('meta[name="robots"]', "content", q.noindex ? "noindex, follow" : "index, follow", meta("robots"));
  set('meta[property="og:title"]', "content", m.title, meta("og:title", true));
  set('meta[property="og:description"]', "content", m.description, meta("og:description", true));
  set('meta[property="og:url"]', "content", url, meta("og:url", true));
  set('link[rel="canonical"]', "href", url, () => { const l = document.createElement("link"); l.setAttribute("rel", "canonical"); return l; });
}

// Author for the Q&A markup: the questions are written and checked by YNeet.
const YNEET_ORG = { "@type": "Organization", name: "YNeet", url: SITE_ORIGIN };

// classNum set → a Class 6–10 page (/class-<n>-questions/<slug>); otherwise NEET.
const QuestionPage = ({ classNum }: { classNum?: number }) => {
  const { slug = "" } = useParams();
  const initial = useInitialPracticeData();
  const pre = initial.question && initial.question.slug === slug ? initial.question : undefined;
  const [q, setQ] = useState<QuestionPageData | null | undefined>(pre);
  const [shown, setShown] = useState(false);
  const answerRef = useRef<HTMLDetailsElement>(null);
  const gate = useAnswerGate("question_page");

  useEffect(() => {
    setShown(false);
    if (pre) { setQ(pre); return; }
    if (!YNEET_API) { setQ(null); return; }
    let alive = true;
    setQ(undefined);
    axios.get(`${YNEET_API}/public/${classNum ? "school-questions" : "questions"}/${encodeURIComponent(slug)}`)
      .then((r) => alive && setQ(r.data.question))
      .catch(() => alive && setQ(null));
    return () => { alive = false; };
  }, [slug]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (q) setMeta(q); }, [q]);

  if (q === null) return <NotFound />;
  if (q === undefined) return <div className="max-w-3xl mx-auto px-4 py-20 text-ink/70">Loading question…</div>;

  const school = q.classNum;
  const hub = school ? `/class-${q.classNum}-questions` : "";
  const chapterLink = school ? `${hub}#${q.chapterSlug}` : `/neet-practice/${q.chapterSlug}`;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <nav className="text-sm text-ink/70 dark:text-paper/70">
        {school
          ? <Link to={hub} className="hover:underline">Class {q.classNum} Science MCQs</Link>
          : <Link to="/neet-practice" className="hover:underline">NEET Practice</Link>}
        {" › "}<span>{q.subject}</span> ›{" "}
        <Link to={chapterLink} className="hover:underline">{q.chapter}</Link>
      </nav>

      <h1 className="font-display text-2xl sm:text-3xl font-bold leading-snug mt-3 whitespace-pre-line">{q.question}</h1>
      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold mt-3">
        {q.pyqYear && <span className="px-2 py-0.5 rounded-full bg-gold/20 text-ink dark:text-paper">NEET {q.pyqYear}</span>}
        {!q.pyqYear && q.boardYear && <span className="px-2 py-0.5 rounded-full bg-ink/5 dark:bg-paper/10">CBSE {q.boardYear} Board</span>}
        {school && <span className="px-2 py-0.5 rounded-full bg-gold/20 text-ink dark:text-paper">Class {q.classNum}</span>}
        <span className="px-2 py-0.5 rounded-full bg-ink/5 dark:bg-paper/10">{school ? schoolSubject(q.subject) : q.subject}</span>
        <span className="text-ink/70 dark:text-paper/70">{q.chapter}{q.topic ? ` · ${q.topic}` : ""}</span>
      </div>

      <ul className="mt-6 space-y-2">
        {q.options.map((o, k) => {
          const right = shown && q.answer === k + 1;
          return (
            <li key={k} className={`flex gap-2 px-4 py-3 rounded-xl border ${right ? "border-rise bg-rise/10" : "border-ink/10 dark:border-paper/15"}`}>
              <b>{LETTERS[k]}.</b> <span className="whitespace-pre-line">{o}</span>
              {right && <Check size={18} className="ml-auto text-rise-dark shrink-0" />}
            </li>
          );
        })}
      </ul>

      {/* The answer is in the HTML (inside <details>) so Google reads it; students see it on tap. */}
      {/* After the free answers, signed-out NEET / Class 9–10 visitors get a sign-up sheet first (soft: "Not now" still opens it). */}
      <details key={slug} ref={answerRef} className="mt-5 p-5 rounded-2xl bg-rise/5 border border-rise/20" onToggle={(e) => setShown((e.target as HTMLDetailsElement).open)}>
        <summary className="cursor-pointer font-semibold text-rise-dark" onClick={(e) => {
          const d = answerRef.current;
          if (!d || d.open || (school && school <= 8)) return; // closing, or a free Class 6–8 page
          e.preventDefault();
          gate.ask(() => { if (answerRef.current) answerRef.current.open = true; });
        }}>Show answer & explanation</summary>
        <h2 className="mt-3 font-bold">Answer: ({LETTERS[q.answer - 1]}) {q.options[q.answer - 1]}</h2>
        <h3 className="mt-3 text-sm font-semibold text-ink/70 dark:text-paper/70">Explanation</h3>
        <p className="mt-1 text-ink/80 dark:text-paper/80 whitespace-pre-line">{q.explanation}</p>
        {q.detail && (
          <>
            <h3 className="mt-4 text-sm font-semibold text-ink/70 dark:text-paper/70">Why ({LETTERS[q.answer - 1]}) is correct</h3>
            <p className="mt-1 text-ink/80 dark:text-paper/80 whitespace-pre-line">{q.detail.correct}</p>
            {q.detail.wrong.length > 0 && (
              <>
                <h3 className="mt-4 text-sm font-semibold text-ink/70 dark:text-paper/70">Why the other options are wrong</h3>
                <ul className="mt-1 space-y-1.5 text-ink/80 dark:text-paper/80">
                  {q.detail.wrong.map((w) => <li key={w.letter}><b>({w.letter})</b> {w.why}</li>)}
                </ul>
              </>
            )}
          </>
        )}
        {shown && <ReportQuestion questionId={q.id} slug={q.slug} questionText={q.question} place="question_page" />}
      </details>

      {/* The concept behind the question: visible without opening the answer, so
          the page teaches something on its own (detailed explanations only). */}
      {q.detail?.concept && (
        <section className="mt-5 p-5 rounded-2xl border border-ink/10 dark:border-paper/15">
          <h2 className="font-display text-lg font-bold">Concept behind this question</h2>
          <p className="mt-2 text-ink/80 dark:text-paper/80 whitespace-pre-line">{q.detail.concept}</p>
          {q.detail.tip && <p className="mt-3 text-sm"><b>Exam tip:</b> {q.detail.tip}</p>}
        </section>
      )}

      {/* Sign-up hook right after the answer: the moment the student is most engaged. */}
      {shown && (
        <div className="mt-5 p-5 rounded-2xl bg-gold/15 border border-gold/40">
          {school && school <= 8 ? (
            <>
              <p className="font-display font-bold text-lg">Try the full Class {school} {q.chapter} test, free</p>
              <p className="text-sm text-ink/70 dark:text-paper/70 mt-1">Free for Class 6–8. A parent signs up with their WhatsApp number in 1 minute.</p>
              <Link to="/register?junior=1&wa=1&from=question_answer" onClick={() => track("signup_nudge_click", { place: "question_answer_junior" })}
                className="mt-3 inline-flex items-center gap-2 bg-[#25D366] text-white font-bold px-6 py-3 rounded-full">Sign up free with WhatsApp <ArrowRight size={16} /></Link>
            </>
          ) : (
            <>
              <p className="font-display font-bold text-lg">Got it? Practise every {q.chapter} question with a timer</p>
              <p className="text-sm text-ink/70 dark:text-paper/70 mt-1">Chapter tests, your score and weak topics. 30 days free, no payment.</p>
              <QuickSignup place="question_answer" />
              {!school && <p className="text-sm mt-3"><Link to="/neet-readiness" onClick={() => track("signup_nudge_click", { place: "question_answer", kind: "readiness" })} className="font-semibold text-rise-dark underline">Or try 15 more questions like this and get your NEET score →</Link></p>}
            </>
          )}
        </div>
      )}

      <div className="my-8 rounded-2xl bg-ink text-paper p-6">
        {school && school <= 8 ? (
          <>
            <p className="font-display font-bold text-xl">Free Class {school} tests, puzzles and quizzes</p>
            <p className="text-sm text-paper/75 mt-2">YNeet is free for Class 6–8: chapter tests on your school syllabus, daily puzzles and a weekly Brain Teaser.</p>
          </>
        ) : school ? (
          <>
            <p className="font-display font-bold text-xl">Class {school} Science tests + NEET Foundation</p>
            <p className="text-sm text-paper/75 mt-2">Chapter tests on your Class {school} syllabus, your score and weak topics, and an early start on NEET.</p>
          </>
        ) : (
          <>
            <p className="font-display font-bold text-xl">Practise every {q.chapter} question with a timer</p>
            <p className="text-sm text-paper/75 mt-2">Chapter tests, full NEET mocks, your score and weak topics — 70,000+ questions on YNeet.</p>
          </>
        )}
        {school && school <= 8 ? (
          <Link to="/register?junior=1&from=question_page" onClick={() => track("signup_nudge_click", { place: "question_page" })} className="mt-4 inline-flex items-center gap-2 bg-gold text-ink font-semibold px-6 py-3 rounded-full hover:bg-gold-dark">
            Start free <ArrowRight size={16} />
          </Link>
        ) : (
          // Sign up right here (Google or WhatsApp number) instead of a trip to /register:
          // question pages get the most search traffic (Search Console, Dec 2026).
          <div className="mt-4 rounded-2xl bg-paper text-ink p-4">
            <QuickSignup place="question_page" />
          </div>
        )}
        <p className="text-xs mt-2 text-paper/60">No payment, no card. Sign up in 30 seconds.</p>
        <StickySignupBar text={school && school <= 8 ? `Free Class ${school} tests, sign up` : `Free ${q.chapter} test + score`} place="question_page_bar" to={school && school <= 8 ? "/register?junior=1&wa=1&from=question_page_bar" : undefined} />
        {!school && <p className="web-only text-sm mt-3 text-paper/75">For Class 11, 12 and droppers, see what the <Link to="/courses" className="text-gold font-semibold underline">YNeet NEET online course</Link> includes.</p>}
      </div>

      {/* Education Q&A markup (one multiple-choice question, its accepted answer and explanation).
          Thin pages (noindex) get none. */}
      {!q.noindex && q.options[q.answer - 1] && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org", "@type": "QAPage",
            mainEntity: {
              "@type": "Question",
              name: shorten(q.question.replace(/\s+/g, " "), 110),
              text: `${q.question}\n${q.options.map((o, k) => `(${LETTERS[k]}) ${o}`).join("\n")}`,
              eduQuestionType: "Multiple choice",
              answerCount: 1,
              about: { "@type": "Thing", name: q.chapter },
              educationalLevel: school ? `Class ${q.classNum}` : "NEET UG",
              author: YNEET_ORG,
              ...(q.datePublished ? { datePublished: q.datePublished } : {}),
              acceptedAnswer: {
                "@type": "Answer",
                author: YNEET_ORG,
                upvoteCount: 0,
                ...(q.datePublished ? { datePublished: q.datePublished } : {}),
                text: `(${LETTERS[q.answer - 1]}) ${q.options[q.answer - 1]}${q.detail ? `. ${q.detail.correct}` : q.explanation ? `. ${q.explanation}` : ""}`,
                url: `${SITE_ORIGIN}${questionPath({ slug: q.slug, classNum: q.classNum })}`,
              },
            },
          }).replace(/</g, "\\u003c"),
        }} />
      )}

      <AnswerGateSheet open={gate.open} onSkip={gate.skip} onClose={gate.close} chapter={q.chapter} place="question_page" />

      {!school && <ChapterFacts q={q} />}
      {school && <SchoolChapterFacts q={q} />}

      {q.short && (
        <section className="mb-8">
          <h2 className="font-display text-xl font-bold">Watch it as a 25-second quiz</h2>
          <div className="mt-3 max-w-[280px]"><ShortPlayer s={{ videoId: q.short.videoId, thumbnail: q.short.thumbnail, title: q.short.title || "", subject: q.subject, chapter: q.chapter, questionSlug: q.slug, date: "" }} /></div>
          <Link to="/neet-quiz-shorts" className="inline-block mt-2 text-sm font-semibold text-rise-dark underline">More daily NEET quiz Shorts →</Link>
        </section>
      )}

      {q.related.length > 0 && (
        <section>
          <h2 className="font-display text-xl font-bold">More {q.chapter} questions</h2>
          <ul className="mt-3 space-y-2">
            {q.related.map((r) => (
              <li key={r.slug}>
                <Link to={questionPath({ slug: r.slug, classNum: q.classNum })} className="text-rise-dark hover:underline">
                  {shorten(r.question, 110)}{r.pyqYear ? ` (NEET ${r.pyqYear})` : ""}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Link to={school ? hub : chapterLink} className="inline-block mt-6 text-sm font-semibold underline">
        {school ? `All Class ${q.classNum} Science questions →` : `All free ${q.chapter} PYQs →`}
      </Link>
      {!school && <NeetEssentials />}
    </div>
  );
};

// "About this chapter": the chapter's NEET weightage, PYQ years, common topics
// and NCERT notes, so each question page carries real chapter-specific text.
function ChapterFacts({ q }: { q: QuestionPageData }) {
  const c = q.chapterInfo;
  const note = NCERT_NOTES.find((n) => n.subject === q.subject && n.chapter.toLowerCase() === q.chapter.toLowerCase());
  if (!c && !note) return null;
  const w = c?.weightage;
  const yrs = c?.pyqYears ? (c.pyqYears[0] === c.pyqYears[1] ? `${c.pyqYears[0]}` : `${c.pyqYears[0]}–${c.pyqYears[1]}`) : "";
  return (
    <section className="mb-8 p-5 rounded-2xl border border-ink/10 dark:border-paper/15">
      <h2 className="font-display text-xl font-bold">About {q.chapter} in NEET</h2>
      <ul className="mt-3 space-y-1.5 text-sm text-ink/80 dark:text-paper/80 list-disc pl-5">
        {w && <li>NEET asks about <b>{w.expectedQs} question{w.expectedQs === 1 ? "" : "s"} ({w.marks} marks)</b> from {q.chapter} in a paper. It ranks #{w.rank} of {w.ofChapters} {q.subject} chapters, a <b>{w.priority.toLowerCase()} priority</b> chapter{w.yearsUsed ? `, asked in ${w.yearsAppeared} of the last ${w.yearsUsed} years` : ""}.</li>}
        {c && c.pyqCount > 0 && <li>YNeet has <b>{c.pyqCount} previous-year NEET questions</b> from this chapter{yrs ? ` (${yrs})` : ""}, out of {c.total} practice questions.</li>}
        {c && c.classes.length > 0 && <li>NCERT: {c.classes.map((k) => `Class ${k}`).join(" and ")} {q.subject}.</li>}
        {c && c.topTopics.length > 0 && <li>Most-asked topics: {c.topTopics.map((t) => t.topic).join(", ")}.</li>}
      </ul>
      <p className="mt-3 text-sm flex flex-wrap gap-x-4 gap-y-1">
        <Link to={`/neet-practice/${q.chapterSlug}`} className="font-semibold text-rise-dark underline">All {q.chapter} PYQs{c?.pagesInChapter ? ` (${c.pagesInChapter} with answers)` : ""}</Link>
        {note && <Link to={`/ncert-notes/${note.slug}`} className="font-semibold text-rise-dark underline">{q.chapter} NCERT notes</Link>}
        <Link to="/neet-chapter-wise-weightage" className="font-semibold text-rise-dark underline">Chapter-wise weightage</Link>
      </p>
    </section>
  );
}

// Class 6–10 version: the chapter's size and the class's other chapters in the
// same subject, so each page links across its class and carries more than the MCQ.
function SchoolChapterFacts({ q }: { q: QuestionPageData }) {
  const s = q.schoolInfo;
  if (!s || !q.classNum) return null;
  const hub = `/class-${q.classNum}-questions`;
  const others = s.chapters.filter((c) => c.slug !== q.chapterSlug && c.count > 0);
  return (
    <section className="mb-8 p-5 rounded-2xl border border-ink/10 dark:border-paper/15">
      <h2 className="font-display text-xl font-bold">About {q.chapter} (Class {q.classNum} {q.subject})</h2>
      <p className="mt-3 text-sm text-ink/80 dark:text-paper/80">
        {s.chapterCount > 0 ? <>YNeet has <b>{s.chapterCount} free {q.chapter} MCQs</b> for Class {q.classNum}, with answers. </> : null}
        <Link to={`${hub}#${q.chapterSlug}`} className="font-semibold text-rise-dark underline">See all {q.chapter} questions</Link>
      </p>
      {others.length > 0 && (
        <>
          <h3 className="mt-4 text-sm font-semibold">Other Class {q.classNum} {q.subject} chapters</h3>
          <p className="mt-1 text-sm flex flex-wrap gap-x-4 gap-y-1">
            {others.map((c) => (
              <Link key={c.slug} to={`${hub}#${c.slug}`} className="text-rise-dark hover:underline">{c.chapter} ({c.count})</Link>
            ))}
          </p>
        </>
      )}
    </section>
  );
}

export default QuestionPage;
