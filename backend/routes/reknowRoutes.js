// ReKnow API (reknow.yneet.in): Discovery Replays, Redefine It scoring,
// Teach the Junior, Knowledge Mirror, Mistake Museum (YNeet mistakes) and Duels.
// Students log in with their Raise Academy / YNeet account (same token).
import express from "express";
import crypto from "crypto";
import rateLimit from "express-rate-limit";
import { protect } from "../middleware/auth.js";
import Student from "../models/Student.js";
import { ReknowProfile, ReknowAttempt, ReknowCache, ReknowDuel } from "../models/Reknow.js";
import { CONCEPTS, BANDS, bandForClass, conceptById, dailyConcept, todayKey } from "../utils/reknow/concepts.js";
import { scoreExplanation, newAngle, juniorReply, mistakeAngle } from "../utils/reknow/ai.js";
import { yneetPost } from "../utils/yneetSync.js";

const router = express.Router();
router.use(protect);

// AI calls cost money: per student, generous for honest use.
const aiLimit = rateLimit({ windowMs: 60 * 60 * 1000, max: 60, keyGenerator: (req) => String(req.user._id), message: { message: "That's a lot of practice! Take a short break and try again in a while." } });

const LANGS = ["en", "ta", "hi"];
const pickLang = (v, fallback) => (LANGS.includes(v) ? v : fallback || "en");
const firstName = (s) => String(s?.fullName || "").trim().split(/\s+/)[0] || "Student";
const shortName = (s) => {
  const parts = String(s?.fullName || "").trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0] || "Student";
};
const status = (score) => (score == null ? "notyet" : score >= 70 ? "understood" : score >= 40 ? "memorised" : "notyet");

// Monday of this IST week.
const weekKey = () => {
  const d = new Date(Date.now() + 5.5 * 3600e3);
  const dow = (d.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - dow)).toISOString().slice(0, 10);
};

const getProfile = (studentId) =>
  ReknowProfile.findOneAndUpdate({ student: studentId }, { $setOnInsert: { student: studentId } }, { upsert: true, new: true, setDefaultsOnInsert: true });

// Counts a day of practice towards the streak.
const touchStreak = (p) => {
  const today = todayKey();
  if (p.lastActiveDay === today) return;
  const yesterday = new Date(Date.parse(today) - 864e5).toISOString().slice(0, 10);
  p.streak = p.lastActiveDay === yesterday ? (p.streak || 0) + 1 : 1;
  p.lastActiveDay = today;
};
const liveStreak = (p) => {
  const today = todayKey();
  const yesterday = new Date(Date.parse(today) - 864e5).toISOString().slice(0, 10);
  return p.lastActiveDay === today || p.lastActiveDay === yesterday ? p.streak || 0 : 0;
};

const conceptCard = (c, p) => {
  const best = p.best.get(c.id);
  return { id: c.id, title: c.title, hook: c.hook, subject: c.subject, band: c.band, bandLabel: BANDS[c.band].label, best: best ?? null, status: status(best) };
};

// Recent YNeet mistakes (null if YNeet can't be reached).
async function loadMistakes(studentId) {
  try {
    const d = await yneetPost("recent-mistakes", { userId: String(studentId), limit: 20 });
    return d.mistakes || [];
  } catch (e) {
    console.warn("ReKnow mistakes:", e.message);
    return null;
  }
}

// ── Home ──────────────────────────────────────────────────────────────────
router.get("/home", async (req, res, next) => {
  try {
    const p = await getProfile(req.user._id);
    const band = bandForClass(req.user.currentClass);
    const today = dailyConcept(band);
    const scores = [...p.best.values()];
    const counts = { understood: 0, memorised: 0, notyet: 0 };
    for (const c of CONCEPTS.filter((x) => x.band === band)) counts[status(p.best.get(c.id))]++;
    const mistakes = await loadMistakes(req.user._id);
    res.json({
      user: { firstName: firstName(req.user), currentClass: req.user.currentClass || null, band, bandLabel: BANDS[band].label, hasParent: !!req.user.parentPhone },
      lang: p.lang,
      streak: liveStreak(p),
      score: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
      today: conceptCard(today, p),
      mirror: counts,
      mistakesOpen: mistakes ? mistakes.filter((m) => !p.mistakesDone.includes(String(m.questionId))).length : null,
    });
  } catch (e) { next(e); }
});

router.put("/settings", async (req, res, next) => {
  try {
    const p = await getProfile(req.user._id);
    p.lang = pickLang(req.body?.lang, p.lang);
    await p.save();
    res.json({ lang: p.lang });
  } catch (e) { next(e); }
});

// ── Concepts & Knowledge Mirror ───────────────────────────────────────────
router.get("/concepts", async (req, res, next) => {
  try {
    const p = await getProfile(req.user._id);
    res.json({ myBand: bandForClass(req.user.currentClass), bands: BANDS, concepts: CONCEPTS.map((c) => conceptCard(c, p)) });
  } catch (e) { next(e); }
});

router.get("/concepts/:id", async (req, res, next) => {
  try {
    const c = conceptById(req.params.id);
    if (!c) return res.status(404).json({ message: "Concept not found" });
    const p = await getProfile(req.user._id);
    const { keyIdeas, ...pub } = c;
    res.json({ ...pub, bandLabel: BANDS[c.band].label, best: p.best.get(c.id) ?? null });
  } catch (e) { next(e); }
});

// Replay finished (counts towards the streak even before Redefine).
router.post("/concepts/:id/replayed", async (req, res, next) => {
  try {
    const c = conceptById(req.params.id);
    if (!c) return res.status(404).json({ message: "Concept not found" });
    const p = await getProfile(req.user._id);
    p.replays.set(c.id, (p.replays.get(c.id) || 0) + 1);
    touchStreak(p);
    await p.save();
    res.json({ streak: p.streak });
  } catch (e) { next(e); }
});

// Redefine It: score the student's own explanation.
router.post("/concepts/:id/redefine", aiLimit, async (req, res, next) => {
  try {
    const c = conceptById(req.params.id);
    if (!c) return res.status(404).json({ message: "Concept not found" });
    const text = String(req.body?.text || "").trim();
    if (text.split(/\s+/).length < 8) return res.status(400).json({ message: "Write at least a couple of sentences in your own words." });
    const p = await getProfile(req.user._id);
    const lang = pickLang(req.body?.lang, p.lang);
    const result = await scoreExplanation(c, text, lang);
    await ReknowAttempt.create({ student: req.user._id, concept: c.id, band: c.band, score: result.score, text: text.slice(0, 3000), week: weekKey() });
    const prev = p.best.get(c.id);
    if (prev == null || result.score > prev) p.best.set(c.id, result.score);
    touchStreak(p);
    await p.save();
    res.json({ ...result, best: p.best.get(c.id), improved: prev != null && result.score > prev, streak: p.streak });
  } catch (e) { next(e); }
});

// Re-explain from a new angle (cached per concept, language and angle).
router.post("/concepts/:id/angle", aiLimit, async (req, res, next) => {
  try {
    const c = conceptById(req.params.id);
    if (!c) return res.status(404).json({ message: "Concept not found" });
    const p = await getProfile(req.user._id);
    const lang = pickLang(req.body?.lang, p.lang);
    const n = Math.abs(parseInt(req.body?.n, 10) || 0) % 3;
    const key = `angle:${c.id}:${lang}:${n}`;
    const hit = await ReknowCache.findOne({ key });
    if (hit) return res.json(hit.data);
    const out = await newAngle(c, lang, n);
    if (out.ai) await ReknowCache.updateOne({ key }, { $set: { data: out } }, { upsert: true });
    res.json(out);
  } catch (e) { next(e); }
});

// Teach the Junior: the junior's next line.
router.post("/concepts/:id/junior", aiLimit, async (req, res, next) => {
  try {
    const c = conceptById(req.params.id);
    if (!c) return res.status(404).json({ message: "Concept not found" });
    const p = await getProfile(req.user._id);
    const lang = pickLang(req.body?.lang, p.lang);
    const history = Array.isArray(req.body?.history) ? req.body.history : [];
    if (!history.some((h) => h.role === "student")) return res.json({ reply: c.juniorDoubt, satisfied: false });
    res.json(await juniorReply(c, [{ role: "junior", text: c.juniorDoubt }, ...history], lang));
  } catch (e) { next(e); }
});

// ── Mistake Museum (wrong answers from YNeet tests) ───────────────────────
router.get("/mistakes", async (req, res, next) => {
  try {
    const p = await getProfile(req.user._id);
    const list = await loadMistakes(req.user._id);
    if (list === null) return res.json({ available: false, mistakes: [] });
    res.json({
      available: true,
      mistakes: list.map((m) => ({ ...m, done: p.mistakesDone.includes(String(m.questionId)) })),
    });
  } catch (e) { next(e); }
});

router.post("/mistakes/:qid/angle", aiLimit, async (req, res, next) => {
  try {
    const qid = String(req.params.qid);
    const list = (await loadMistakes(req.user._id)) || [];
    const m = list.find((x) => String(x.questionId) === qid);
    if (!m) return res.status(404).json({ message: "Question not found in your mistakes" });
    const p = await getProfile(req.user._id);
    const lang = pickLang(req.body?.lang, p.lang);
    const key = `mistake:${qid}:${lang}`;
    const hit = await ReknowCache.findOne({ key });
    if (hit) return res.json(hit.data);
    const out = await mistakeAngle(m.question, lang);
    if (out.ai) await ReknowCache.updateOne({ key }, { $set: { data: out } }, { upsert: true });
    res.json(out);
  } catch (e) { next(e); }
});

router.post("/mistakes/:qid/done", async (req, res, next) => {
  try {
    const p = await getProfile(req.user._id);
    const qid = String(req.params.qid).slice(0, 64);
    if (!p.mistakesDone.includes(qid)) p.mistakesDone.push(qid);
    if (p.mistakesDone.length > 2000) p.mistakesDone = p.mistakesDone.slice(-2000);
    touchStreak(p);
    await p.save();
    res.json({ ok: true, streak: p.streak });
  } catch (e) { next(e); }
});

// ── Duels & leaderboard ───────────────────────────────────────────────────
router.post("/duels", async (req, res, next) => {
  try {
    const c = conceptById(req.body?.concept);
    if (!c) return res.status(404).json({ message: "Concept not found" });
    const code = crypto.randomBytes(4).toString("hex");
    await ReknowDuel.create({ code, concept: c.id, creator: req.user._id });
    res.json({ code });
  } catch (e) { next(e); }
});

const duelView = async (d, me) => {
  const c = conceptById(d.concept);
  const [creator, opponent, cp, op] = await Promise.all([
    Student.findById(d.creator).select("fullName"),
    d.opponent ? Student.findById(d.opponent).select("fullName") : null,
    ReknowProfile.findOne({ student: d.creator }),
    d.opponent ? ReknowProfile.findOne({ student: d.opponent }) : null,
  ]);
  return {
    code: d.code,
    concept: c ? { id: c.id, title: c.title, hook: c.hook } : null,
    creator: { name: shortName(creator), score: cp?.best.get(d.concept) ?? null, isMe: String(d.creator) === String(me) },
    opponent: d.opponent ? { name: shortName(opponent), score: op?.best.get(d.concept) ?? null, isMe: String(d.opponent) === String(me) } : null,
  };
};

router.get("/duels", async (req, res, next) => {
  try {
    const list = await ReknowDuel.find({ $or: [{ creator: req.user._id }, { opponent: req.user._id }] }).sort({ createdAt: -1 }).limit(10);
    res.json({ duels: await Promise.all(list.map((d) => duelView(d, req.user._id))) });
  } catch (e) { next(e); }
});

router.get("/duels/:code", async (req, res, next) => {
  try {
    const d = await ReknowDuel.findOne({ code: String(req.params.code) });
    if (!d) return res.status(404).json({ message: "Duel not found" });
    res.json(await duelView(d, req.user._id));
  } catch (e) { next(e); }
});

router.post("/duels/:code/join", async (req, res, next) => {
  try {
    const d = await ReknowDuel.findOne({ code: String(req.params.code) });
    if (!d) return res.status(404).json({ message: "Duel not found" });
    const mine = String(d.creator) === String(req.user._id);
    if (!mine && !d.opponent) { d.opponent = req.user._id; await d.save(); }
    else if (!mine && String(d.opponent) !== String(req.user._id)) return res.status(409).json({ message: "Someone has already accepted this duel." });
    res.json(await duelView(d, req.user._id));
  } catch (e) { next(e); }
});

// This week's best average ReKnow Score in the student's class band (top 10 + me).
router.get("/leaderboard", async (req, res, next) => {
  try {
    const band = bandForClass(req.user.currentClass);
    const rows = await ReknowAttempt.aggregate([
      { $match: { week: weekKey(), band } },
      { $group: { _id: { s: "$student", c: "$concept" }, best: { $max: "$score" } } },
      { $group: { _id: "$_id.s", avg: { $avg: "$best" }, concepts: { $sum: 1 } } },
      { $sort: { avg: -1, concepts: -1 } },
      { $limit: 50 },
    ]);
    const students = await Student.find({ _id: { $in: rows.map((r) => r._id) } }).select("fullName");
    const name = new Map(students.map((s) => [String(s._id), shortName(s)]));
    const all = rows.map((r, i) => ({ rank: i + 1, name: name.get(String(r._id)) || "Student", score: Math.round(r.avg), concepts: r.concepts, isMe: String(r._id) === String(req.user._id) }));
    res.json({ bandLabel: BANDS[band].label, rows: all.slice(0, 10), me: all.find((r) => r.isMe && r.rank > 10) || null });
  } catch (e) { next(e); }
});

export default router;
