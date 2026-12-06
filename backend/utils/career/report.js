// AI write-up for career reports (lib/career/report.js in ClassCoach, ported).
// Runs in the background after a student submits; the report page shows the
// rule-based result straight away and swaps this in when it is ready.
// Needs ANTHROPIC_API_KEY. CAREER_MODEL overrides the model.
import CareerAttempt from "../../models/CareerAttempt.js";

export const LANGUAGES = ["English", "Hindi", "Tamil", "Telugu", "Kannada", "Malayalam", "Marathi", "Bengali", "Gujarati"];
const MODEL = () => process.env.CAREER_MODEL || process.env.EXPLAIN_MODEL || "claude-sonnet-5-5";

async function complete(prompt, maxTokens) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY is not set");
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: MODEL(), max_tokens: maxTokens, messages: [{ role: "user", content: prompt }] }),
    signal: AbortSignal.timeout(180000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Claude API ${res.status}: ${data?.error?.message || "error"}`);
  return (data.content || []).filter((c) => c.type === "text").map((c) => c.text).join("");
}

function prompt(attempt, result) {
  const lines = (arr) => arr.map((x) => `- ${x.label}: ${x.pct}/100`).join('\n');
  const options = result.top
    .map((t, i) => `${i + 1}. ${t.name} — fit ${t.fit}/100 (${t.band}). ${result.level === '10' ? `Leads to: ${t.leadsTo}` : `Degrees: ${t.degrees}`}. Exams: ${t.exams.join(', ')}`)
    .join('\n');
  const blocked = result.blocked.length
    ? `\nStrong fits that need a different Class 12 subject combination (mention honestly, not as a top pick):\n${result.blocked.map((b) => `- ${b.name} (fit ${b.fit}); needs ${b.needs}`).join('\n')}`
    : '';

  return `You are an experienced Indian school career counsellor working with YNeet writing a personal report for a student and their parents, based on a career aptitude test.

Student: ${attempt.studentName}
Stage: ${result.levelLabel}${result.currentStreamLabel ? `\nCurrent Class 12 stream: ${result.currentStreamLabel}` : ''}
Student's own goal: ${result.aspiration || '(not given)'}${result.aspirationMatch === false ? ' — the test results point elsewhere' : ''}

Aptitude (share of questions correct):
${lines(result.aptitude)}

Interests (RIASEC, higher = stronger interest), code ${result.interestCode}:
${lines(result.interests)}

Work style:
${lines(result.traits)}

Top recommended ${result.level === '10' ? 'streams' : 'fields'} (already decided by the scoring — explain them, do not change the order):
${options}${blocked}

Write the whole report in ${attempt.language}. Use simple words a Class ${result.level} student and their parents understand. Keep exam names, degree names and stream names in English (e.g. NEET-UG, B.Tech, PCB).

Rules:
- Be encouraging and honest. Never call any field "impossible" or the student "weak"; describe areas to build instead.
- Only mention exams, degrees and fields listed above. Do not invent colleges, cut-offs, salaries or statistics.
- This is guidance, not a final decision; do not diagnose anything medical or psychological.
- If the student's own goal differs from the test, respect it: explain what it would take, and suggest talking to a counsellor.

Respond with ONLY a JSON object (no prose, no markdown fences) of this exact shape:
{
  "summary": "3-4 sentence overview of who this student is and what suits them",
  "strengths": ["3 short strengths drawn from the scores"],
  "toDevelop": ["2-3 short areas to build, framed positively"],
  "recommendations": [
    {"name": "exact name of a recommended ${result.level === '10' ? 'stream' : 'field'} from the list", "why": "2 sentences linking it to this student's scores", "nextSteps": ["2-3 concrete next steps, e.g. which exam to prepare for and when"]}
  ],
  "aboutGoal": "1-2 sentences on the student's own goal, or empty string if none was given",
  "parentNote": "3-4 sentence note addressed to the parents: what the results mean and how they can support",
  "studyTips": ["3 short, practical tips suited to this student's work style"]
}
Give exactly ${result.top.length} recommendations, in the same order as the list above.`;
}

function clean(raw) {
  const o = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
  const arr = (v, n) => (Array.isArray(v) ? v.slice(0, n).map((x) => String(x).slice(0, 400)) : []);
  return {
    summary: String(o.summary || '').slice(0, 1500),
    strengths: arr(o.strengths, 5),
    toDevelop: arr(o.toDevelop, 4),
    recommendations: (Array.isArray(o.recommendations) ? o.recommendations : []).slice(0, 3).map((r) => ({
      name: String((r && r.name) || '').slice(0, 120),
      why: String((r && r.why) || '').slice(0, 800),
      nextSteps: arr(r && r.nextSteps, 4)
    })),
    aboutGoal: String(o.aboutGoal || '').slice(0, 800),
    parentNote: String(o.parentNote || '').slice(0, 1500),
    studyTips: arr(o.studyTips, 4)
  };
}

const running = new Set();

// Safe to call repeatedly; one run per attempt at a time.
export async function generateAiReport(id) {
  const key = String(id);
  if (running.has(key)) return;
  running.add(key);
  try {
    const a = await CareerAttempt.findById(id);
    if (!a || a.status !== "done" || !a.result) return;
    a.aiStatus = "pending";
    await a.save();
    const raw = await complete(prompt(a, a.result), a.language === "English" ? 2200 : 4000);
    a.ai = clean(raw);
    a.aiStatus = "ready";
    await a.save();
  } catch (err) {
    console.error(`Career AI report ${key} failed:`, err.message);
    await CareerAttempt.updateOne({ _id: id }, { aiStatus: "failed" }).catch(() => {});
  } finally {
    running.delete(key);
  }
}

// Reports left "pending" by a restart.
export async function resumePendingCareerReports() {
  const list = await CareerAttempt.find({ aiStatus: "pending" }).select("_id").limit(50).catch(() => []);
  for (const a of list) await generateAiReport(a._id);
}
