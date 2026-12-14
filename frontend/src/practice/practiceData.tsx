// Free chapter practice pages (/neet-practice, /neet-practice/<subject>/<chapter>).
// Same pattern as blog/blogData.tsx: scripts/prerender.mjs fetches the data from
// the YNeet API at build time, renders real HTML for Google, and embeds the
// data as window.__PRACTICE_DATA__ so the browser shows it without a reload.
import { createContext, useContext, type ReactNode } from "react";
import { marksForRank } from "../score/scoring";

export type PracticeQuestion = {
  id: string;
  topic: string;
  question: string;
  options: string[];
  answer: number; // 1-based (optionA = 1)
  explanation: string;
  pyqYear: number | null;
};
export type PracticeChapterSummary = {
  slug: string;
  subject: string;
  chapter: string;
  total: number;
  pyqCount: number;
  pyqYears: [number, number] | null;
  classes: string[];
  topics: string[];
  // NEET weightage (same numbers as the app's Chapter Priority map); null when the chapter has none.
  weightage?: ChapterWeightage | null;
  topTopics?: { topic: string; count: number }[];
};
export type ChapterWeightage = {
  expectedQs: number;
  marks: number;
  classLevel: string;
  yearsAppeared: number;
  yearsUsed: number;
  rank: number;
  ofChapters: number;
  priority: "High" | "Medium" | "Low";
};
export type QuestionLink = { slug: string; question: string; pyqYear: number | null };
export type PracticeChapter = PracticeChapterSummary & { questions: PracticeQuestion[]; questionLinks?: QuestionLink[] };
// One-question page (/neet-question/<slug>).
export type QuestionPageData = PracticeQuestion & {
  slug: string;
  subject: string;
  chapter: string;
  chapterSlug: string;
  related: (QuestionLink & { id: string })[];
  classNum?: number; // set on Class 6–10 pages (/class-<n>-questions/<slug>)
  boardYear?: number | null; // a CBSE Class 12 board PYQ (not a NEET question)
  short?: { videoId: string; thumbnail?: string; title?: string } | null; // its daily quiz Short on YouTube
  // Facts about the question's chapter (added at build time; absent on pages loaded later).
  chapterInfo?: {
    total: number; pyqCount: number; pyqYears: [number, number] | null; classes: string[];
    topTopics: { topic: string; count: number }[]; weightage: ChapterWeightage | null; pagesInChapter: number;
  } | null;
  // Class 6–10 pages: the chapter's question count and the class's other chapters in this subject (build time).
  schoolInfo?: { chapterCount: number; chapters: { slug: string; chapter: string; count: number }[] } | null;
  datePublished?: string | null; // when the question was added to the bank (ISO)
  noindex?: boolean; // a thin page (no real explanation yet): built, but kept out of Google
  // Approved detailed explanation (build time; backend utils/questionExplain.js).
  detail?: QuestionDetail | null;
};
export type QuestionDetail = { correct: string; wrong: { letter: string; why: string }[]; concept: string; tip: string };
// Class 6–10 hub (/class-<n>-questions): chapters with links to their questions.
export type SchoolChapter = { subject: string; chapter: string; slug: string; count: number };
export type SchoolClassSummary = { classNum: number; total: number };
export type SchoolHubData = {
  classNum: number;
  classes: SchoolClassSummary[];
  chapters: SchoolChapter[];
  links: { slug: string; chapterSlug: string; question: string }[];
};
export const SCHOOL_CLASSES = [6, 7, 8, 9, 10] as const;
// School students call Physics/Chemistry/Biology "Science".
export const schoolSubject = (s: string) => `Science (${s})`;
export const questionPath = (q: { slug: string; classNum?: number }) =>
  q.classNum ? `/class-${q.classNum}-questions/${q.slug}` : `/neet-question/${q.slug}`;
export type PaperQuestion = { id: string; chapter: string; question: string; options: string[]; answer: number; explanation: string };
export type PaperSummary = { year: number; total: number; counts: Record<string, number> };
export type Paper = PaperSummary & { subjects: Record<string, PaperQuestion[]> };
export type PracticeData = {
  chapters?: PracticeChapterSummary[];
  chapter?: PracticeChapter | null;
  papers?: PaperSummary[];
  paper?: Paper | null;
  question?: QuestionPageData | null;
  school?: SchoolHubData | null;
  cutoffs?: CutoffState[];
  quizShorts?: import("../components/QuizShorts").QuizShort[];
  cutoff?: CutoffState | null;
  missed?: MissedStats | null;
  dailyQuiz?: import("../pages/NeetDailyQuiz").DailyQuizData;
};
// Most-missed NEET chapters and questions (/neet-most-missed-chapters): totals
// from YNeet mock-test and practice answers (GET /public/missed-stats).
export type MissedChapter = { slug: string; subject: string; chapter: string; answers: number; accuracy: number; expectedQs: number | null };
export type MissedQuestion = { slug: string; subject: string; chapter: string; chapterSlug: string; question: string; pyqYear: number | null; answers: number; accuracy: number };
export type MissedStats = {
  ready: boolean;
  updatedAt: string;
  totals: { answers: number; students: number; accuracy: number | null; chapters: number };
  minChapterAnswers: number;
  subjectAccuracy: Record<string, { answers: number; accuracy: number } | null>;
  hardestChapters: MissedChapter[];
  bySubject: Record<string, MissedChapter[]>;
  missedQuestions: MissedQuestion[];
};
// NEET cutoff pages (/neet-cutoff, /neet-cutoff/<state>), from the College Predictor's data.
export type CutoffRange = { colleges: number; toughest: number; last: number };
export type CutoffState = {
  code: string;
  slug: string;
  name: string;
  year: number;
  round: number;
  rankType: "AIR" | "STATE" | "SCORE";
  categories: string[];
  colleges: { college: string; type: string; closing: Record<string, number> }[];
  categorySummary: { category: string; toughest: number; last: number; colleges: number }[];
  privateMbbs: CutoffRange | null;
  govtBds: CutoffRange | null;
};
export const cutoffTitleName = (c: Pick<CutoffState, "code" | "name">) => (c.code === "AIQ" ? "All India Quota (AIQ)" : c.name);
export function cutoffMeta(c: CutoffState) {
  const open = c.categorySummary.find((x) => x.category === "OPEN");
  const unit = c.rankType === "SCORE" ? "marks" : c.rankType === "STATE" ? "state rank" : "AIR";
  const fig = open ? ` General category closed at ${unit} ${open.last.toLocaleString("en-IN")} for the last government seat.` : "";
  // Search Console (Nov 2026): these pages sat at positions 5–7 with ~1% CTR.
  // People search "<state> neet cut off 2026 for mbbs government college" and
  // want a number, so the title leads with the General closing mark when the
  // list is by marks or All India Rank (AIR converted to approximate marks).
  // State-rank lists can't be converted, so they keep the plain title.
  const marks = open ? (c.rankType === "SCORE" ? open.last : c.rankType === "AIR" ? marksForRank(open.last) : null) : null;
  const approx = c.rankType === "AIR" ? "about " : "";
  const withMarks = marks ? `${cutoffTitleName(c)} NEET Cutoff ${c.year}: Govt MBBS at ${c.rankType === "AIR" ? "~" : ""}${marks} Marks (General)` : "";
  const fig2 = marks && c.rankType === "AIR" ? ` General category closed at AIR ${open!.last.toLocaleString("en-IN")} (${approx}${marks} marks) for the last government seat.` : fig;
  // State-rank lists: students search "neet sr <state>" (SR = state rank on the
  // state merit list; Search Console Dec 2026: "neet sr rajasthan" 279 impressions,
  // 0 clicks), so say "State Rank (SR)" in the title and description.
  const withSr = c.rankType === "STATE" ? `${cutoffTitleName(c)} NEET Cutoff ${c.year}: Govt MBBS Closing State Rank (SR) | YNeet` : "";
  const sr = c.rankType === "STATE" ? ` Closing State Rank (SR) on the ${c.name} NEET merit list.` : "";
  return {
    title: withMarks && withMarks.length <= 70 ? withMarks : withSr && withSr.length <= 75 ? withSr : `${cutoffTitleName(c)} NEET Cutoff ${c.year} for Government MBBS (Category-wise) | YNeet`,
    description: `${cutoffTitleName(c)} NEET ${c.year} closing ranks for every government MBBS college, category-wise.${sr}${fig2} Plus private MBBS and BDS ranges. Free college predictor.`,
  };
}

const Ctx = createContext<PracticeData>({});

export function PracticeDataProvider({ value, children }: { value?: PracticeData; children: ReactNode }) {
  return <Ctx.Provider value={value || {}}>{children}</Ctx.Provider>;
}

export function useInitialPracticeData(): PracticeData {
  const ctx = useContext(Ctx);
  if (ctx.chapters || ctx.chapter || ctx.papers || ctx.paper || ctx.question || ctx.school || ctx.cutoffs || ctx.cutoff || ctx.quizShorts || ctx.missed || ctx.dailyQuiz) return ctx;
  if (typeof window !== "undefined") return (window as any).__PRACTICE_DATA__ || {};
  return {};
}

export const YNEET_API = (import.meta.env.VITE_YNEET_API_URL || "").replace(/\/$/, "");
export const SUBJECTS = ["Physics", "Chemistry", "Biology"] as const;

export function chapterMeta(c: PracticeChapterSummary) {
  const years = c.pyqYears ? ` (${c.pyqYears[0]}–${c.pyqYears[1]})` : "";
  // Chapter name first and short enough not to be cut off on mobile: people
  // search "<chapter> neet pyqs" / "<chapter> neet questions".
  const long = `${c.chapter} NEET PYQs & Questions with Answers | YNeet`;
  const w = c.weightage ? ` Weightage: about ${c.weightage.expectedQs} questions (${c.weightage.marks} marks) per paper.` : "";
  return {
    title: long.length <= 65 ? long : `${c.chapter} NEET PYQs with Answers | YNeet`,
    description: `Free ${c.chapter} NEET previous year questions${years} with answers and explanations — ${c.subject}, no login needed.${w || ` Then take the timed ${c.chapter} chapter test free for 7 days on YNeet.`}`,
  };
}

export const subjectSlug = (s: string) => s.toLowerCase();
export function paperMeta(p: PaperSummary, subject?: string) {
  if (subject) {
    const n = p.counts[subject] || 0;
    return {
      title: `NEET ${p.year} ${subject} Question Paper with Answers & Solutions | YNeet`,
      description: `NEET ${p.year} ${subject} questions with answers and step-by-step explanations: ${n} questions, chapter-wise. Free, no login. Then take timed NEET ${subject} mocks free for 7 days on YNeet.`,
    };
  }
  return {
    title: `NEET ${p.year} Question Paper with Answers & Explanations | YNeet`,
    description: `NEET ${p.year} previous year questions with answers and explanations: ${p.total} questions across Physics, Chemistry and Biology. Free, no login. Take NEET-style timed mocks free for 7 days on YNeet.`,
  };
}

// Question text without line breaks, cut at a word boundary.
export function shorten(text: string, max: number) {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ") > max * 0.6 ? cut.lastIndexOf(" ") : cut.length).replace(/[,;:.]$/, "")}…`;
}

// Search Console (27 Nov–3 Dec 2026): question pages had ~7,300 impressions a week but
// 0.4–0.8% CTR. Google often shows the question and its answer right in the results
// (Q&A / Education Q&A), so a title that is only the question gives no reason to click.
// Keep the question first (that's what people search), then promise what the page adds:
// the worked solution, the PYQ year, and more questions to practise.
const TITLE_MAX = 70;
const MIN_QUESTION = 40; // keep at least this much of the question in the title
function withTail(question: string, tails: string[], min = MIN_QUESTION) {
  const tail = tails.find((t) => TITLE_MAX - t.length >= Math.min(min, question.length)) || tails[tails.length - 1];
  return `${shorten(question, TITLE_MAX - tail.length)}${tail}`;
}

export function questionMeta(q: QuestionPageData) {
  if (q.classNum) {
    const n = q.schoolInfo?.chapterCount;
    return {
      title: withTail(q.question, [
        ` – Answer Explained | Class ${q.classNum} Science`,
        ` | Class ${q.classNum} MCQ, Answer Explained`,
        ` | Class ${q.classNum} MCQ`,
      ], 34),
      description: shorten(
        `${shorten(q.question, 80)}${/[.?!…:)]$/.test(shorten(q.question, 80)) ? "" : " …"} Class ${q.classNum} Science MCQ, answer explained step by step.${n && n > 1 ? ` Then try ${n - 1} more ${q.chapter} MCQs` : " Then try more chapter MCQs"} free, no login.`,
        158,
      ),
    };
  }
  const tails = [
    ...(q.pyqYear ? [` (NEET ${q.pyqYear} PYQ, Solved)`, ` | NEET ${q.pyqYear} PYQ`] : []),
    ` – Solved | NEET ${q.subject}`,
    ` | NEET ${q.subject}`,
  ];
  const more = q.chapterInfo?.total && q.chapterInfo.total > 1 ? `${q.chapterInfo.total - 1} more ${q.chapter} questions` : `more ${q.chapter} questions`;
  const year = q.pyqYear ? `NEET ${q.pyqYear}: ` : "";
  const qd = shorten(q.question, 80);
  return {
    title: withTail(q.question, tails),
    description: shorten(`${year}${qd}${/[.?!…:)]$/.test(qd) ? " " : " … "}Step-by-step solution, plus ${more} to practise free. No login needed.`, 158),
  };
}

export function schoolHubMeta(classNum: number, total: number) {
  return {
    title: `Class ${classNum} Science MCQ Questions with Answers | YNeet`,
    description: `${total} free Class ${classNum} Science MCQs with answers and explanations — Physics, Chemistry and Biology, chapter-wise. No login needed.`,
  };
}
