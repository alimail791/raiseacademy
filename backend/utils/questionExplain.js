// Detailed explanations for the public question pages (www.yneet.in), drafted
// by Claude and approved by the admin before they show.
//
// Why: Search Console (Dec 2026) listed hundreds of question pages as
// "Crawled - currently not indexed". Their own text is a question, four
// options and a one-line explanation, so Google sees little worth indexing.
// A fuller explanation (why the answer is right, why each other option is
// wrong, the concept, a tip) gives each page real, unique content.
//
// Flow: the admin queues pages (a saved batch or pasted URLs) → this runs in
// the background, a few at a time → each becomes a "draft" (or "flagged" if
// the model thinks the answer key is wrong) → the admin approves → the website
// build (frontend/scripts/prerender.mjs) reads /api/question-explanations/export
// and shows approved ones on their pages.
//
// Needs ANTHROPIC_API_KEY. EXPLAIN_MODEL overrides the model.
import QuestionExplanation from "../models/QuestionExplanation.js";

const SITE = "https://www.yneet.in";
const MODEL = () => process.env.EXPLAIN_MODEL || "claude-sonnet-5-5";
const CONCURRENCY = 3;
const LETTERS = ["A", "B", "C", "D", "E"];

// /neet-question/<slug> or /class-<n>-questions/<slug> (full URL or path) → { path, slug, classNum }.
export function parsePagePath(input) {
  const p = String(input || "").trim().replace(/^https?:\/\/[^/]+/i, "").replace(/[?#].*$/, "").replace(/\/$/, "");
  let m = p.match(/^\/neet-question\/([a-z0-9-]+)$/i);
  if (m) return { path: p, slug: m[1], classNum: null };
  m = p.match(/^\/class-(6|7|8|9|10)-questions\/([a-z0-9-]+)$/i);
  if (m) return { path: p, slug: m[2], classNum: Number(m[1]) };
  return null;
}

// The question as the live page has it: prerendered pages embed their data as
// window.__PRACTICE_DATA__. Pages built after the last deploy fall back to the YNeet API.
async function loadQuestion({ path, slug, classNum }) {
  try {
    const res = await fetch(`${SITE}${path}`, { signal: AbortSignal.timeout(20000) });
    if (res.ok) {
      const html = await res.text();
      const m = html.match(/window\.__PRACTICE_DATA__=([\s\S]*?)<\/script>/);
      const q = m && JSON.parse(m[1]).question;
      if (q?.question && q.slug === slug) return q;
    }
  } catch { /* try the API */ }
  const base = (process.env.YNEET_PUBLIC_API_URL || process.env.YNEET_API_URL || "").replace(/\/$/, "");
  if (!base) throw new Error("Couldn't read the page and YNEET_API_URL isn't set");
  const res = await fetch(`${base}/public/${classNum ? "school-questions" : "questions"}/${encodeURIComponent(slug)}`, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`Question not found (HTTP ${res.status})`);
  const q = (await res.json()).question;
  if (!q?.question) throw new Error("Question not found");
  return q;
}

const strip = (s) => String(s || "").replace(/<[^>]+>/g, " ").replace(/\s+\n/g, "\n").trim();

export function buildPrompt(q, classNum) {
  const level = classNum ? `a Class ${classNum} CBSE/NCERT Science student` : "a NEET UG aspirant (Class 11, 12 or dropper)";
  const opts = q.options.map((o, i) => `(${LETTERS[i]}) ${strip(o)}`).join("\n");
  return `You are an expert ${classNum ? "school Science" : "NEET"} teacher writing the explanation for a free practice question page on YNeet (www.yneet.in). The reader is ${level}.

Subject: ${q.subject || ""}
Chapter: ${q.chapter || ""}${q.topic ? `\nTopic: ${q.topic}` : ""}${q.pyqYear ? `\nAsked in: NEET ${q.pyqYear}` : ""}

Question:
${strip(q.question)}

Options:
${opts}

Answer key: (${LETTERS[q.answer - 1]})
Existing short explanation: ${strip(q.explanation) || "(none)"}

First check the answer key yourself. If you are confident it is wrong, or the question cannot be answered as written (missing figure, missing data, two correct options), say so in "answerDoubt" and leave the other fields empty.

Otherwise write, in simple, correct English that follows NCERT:
- "correct": why (${LETTERS[q.answer - 1]}) is right, step by step. Show any calculation with numbers and units. 2–5 sentences.
- "wrong": for every other option, one or two sentences on why it is wrong (or which common mistake leads to it).
- "concept": the underlying concept or rule a student should remember, in 2–4 sentences. Must be useful even to someone who did not see this question.
- "tip": one short exam tip, shortcut or memory aid (one sentence), or "" if there is no genuinely useful one.

Rules: no markdown, no headings, no emojis. Plain text; use ^ and _ only where unavoidable (e.g. 10^-3, H2O is fine). Do not mention YNeet, NCERT page numbers or that you are an AI. Do not invent facts or data that are not standard textbook knowledge.

Reply with JSON only, exactly this shape:
{"answerDoubt": "", "correct": "", "wrong": [{"letter": "A", "why": ""}], "concept": "", "tip": ""}`;
}

async function callClaude(prompt) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY is not set");
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: MODEL(), max_tokens: 4000, messages: [{ role: "user", content: prompt }] }),
    signal: AbortSignal.timeout(120000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Claude API ${res.status}: ${data?.error?.message || "error"}`);
  const text = (data.content || []).filter((c) => c.type === "text").map((c) => c.text).join("");
  return { text, cutOff: data.stop_reason === "max_tokens", tokensIn: data.usage?.input_tokens || 0, tokensOut: data.usage?.output_tokens || 0 };
}

export function parseReply(text, q) {
  const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  const r = JSON.parse(json);
  const clean = (s, max) => String(s || "").replace(/\*\*|__|#+ /g, "").trim().slice(0, max);
  if (clean(r.answerDoubt, 1000)) return { answerDoubt: clean(r.answerDoubt, 1000) };
  const others = q.options.map((_, i) => LETTERS[i]).filter((_, i) => i !== q.answer - 1);
  const wrong = others.map((letter) => ({ letter, why: clean((r.wrong || []).find((w) => String(w.letter).toUpperCase().replace(/[()]/g, "") === letter)?.why, 600) }));
  const out = { correct: clean(r.correct, 1500), wrong, concept: clean(r.concept, 1000), tip: clean(r.tip, 300) };
  if (!out.correct || !out.concept || wrong.some((w) => !w.why)) throw new Error("Incomplete reply from the model");
  return out;
}

async function processOne(doc) {
  try {
    const q = await loadQuestion(doc);
    if (!Array.isArray(q.options) || q.options.length < 2 || !(q.answer >= 1 && q.answer <= q.options.length)) throw new Error("Question has no usable options/answer");
    // A long chemistry question can produce a reply that is cut off or has an
    // unescaped quote, so one bad reply gets a second try with a stricter note.
    const prompt = buildPrompt(q, doc.classNum);
    let r, tokensIn = 0, tokensOut = 0, lastErr;
    for (const extra of ["", "\n\nYour previous reply was not valid JSON. Keep each field short (under 80 words), use no double quotes inside the text (use single quotes), and reply with the JSON object only."]) {
      const c = await callClaude(prompt + extra);
      tokensIn += c.tokensIn; tokensOut += c.tokensOut;
      try {
        if (c.cutOff) throw new Error("Reply was cut off (too long)");
        r = parseReply(c.text, q);
        break;
      } catch (e) { lastErr = e; }
    }
    if (!r) { doc.tokensIn += tokensIn; doc.tokensOut += tokensOut; throw lastErr; }
    Object.assign(doc, {
      questionText: strip(q.question).slice(0, 2000), options: q.options.map(strip), answer: q.answer,
      subject: q.subject || "", chapter: q.chapter || "",
      correct: r.correct || "", wrong: r.wrong || [], concept: r.concept || "", tip: r.tip || "",
      answerDoubt: r.answerDoubt || "", status: r.answerDoubt ? "flagged" : "draft", error: "",
      model: MODEL(), tokensIn: doc.tokensIn + tokensIn, tokensOut: doc.tokensOut + tokensOut,
    });
  } catch (err) {
    doc.status = "failed";
    doc.error = String(err.message || err).slice(0, 500);
  }
  await doc.save();
}

let running = false;
// Works through every "pending" page, CONCURRENCY at a time. Safe to call often:
// only one run at a time, and a restart just leaves the rest pending for the next run.
export async function runPendingExplanations() {
  if (running) return;
  running = true;
  try {
    for (;;) {
      const docs = await QuestionExplanation.find({ status: "pending" }).sort({ createdAt: 1 }).limit(CONCURRENCY);
      if (!docs.length) break;
      await Promise.all(docs.map(processOne));
      // Stop early if the key is missing or out of credit, rather than failing every page.
      const fatal = docs.find((d) => /ANTHROPIC_API_KEY|Claude API (401|403)|credit balance/i.test(d.error));
      if (fatal) { console.error("[explain] stopped:", fatal.error); break; }
    }
  } finally {
    running = false;
  }
}
export const explanationsRunning = () => running;

// Queue pages. Pages already drafted or approved are left alone; failed and
// rejected ones are queued again (redo = true also re-queues drafts and flagged).
export async function queuePages(inputs, batch = "", redo = false) {
  const pages = [];
  const seen = new Set();
  for (const i of inputs) {
    const p = parsePagePath(i);
    if (p && !seen.has(p.slug)) { seen.add(p.slug); pages.push(p); }
  }
  const existing = new Map((await QuestionExplanation.find({ slug: { $in: pages.map((p) => p.slug) } }, { slug: 1, status: 1 })).map((d) => [d.slug, d.status]));
  const requeue = redo ? ["failed", "rejected", "draft", "flagged"] : ["failed", "rejected"];
  let queued = 0, skipped = 0;
  for (const p of pages) {
    const st = existing.get(p.slug);
    if (!st) {
      await QuestionExplanation.create({ ...p, batch, status: "pending" });
      queued++;
    } else if (requeue.includes(st)) {
      await QuestionExplanation.updateOne({ slug: p.slug }, { $set: { status: "pending", error: "", answerDoubt: "", ...(batch && { batch }) } });
      queued++;
    } else skipped++;
  }
  runPendingExplanations().catch((e) => console.error("[explain] run failed:", e.message));
  return { queued, skipped, invalid: inputs.length - pages.length };
}

export function startQuestionExplainJob() {
  // Finish anything left pending by a restart.
  setTimeout(() => runPendingExplanations().catch((e) => console.error("[explain] run failed:", e.message)), 60 * 1000).unref();
}
