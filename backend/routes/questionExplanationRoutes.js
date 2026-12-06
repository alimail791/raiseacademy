// /api/question-explanations: detailed explanations for the public question
// pages (see utils/questionExplain.js). Export is public (read by the website
// build); everything else is admin-only.
import express from "express";
import QuestionExplanation from "../models/QuestionExplanation.js";
import { protect, adminOnly } from "../middleware/auth.js";
import { queuePages, explanationsRunning, runPendingExplanations } from "../utils/questionExplain.js";
import { rebuildWebsite } from "../utils/blogSchedule.js";
import gscBatch from "../data/explainBatchGsc20261206.js";

const router = express.Router();

// Saved batches the admin can queue with one tap.
const BATCHES = {
  "gsc-2026-12-06": { label: "Search Console: crawled, not indexed (6 Dec 2026)", pages: gscBatch },
};

// Sonnet 5.5 list prices, USD per million tokens (for the cost shown in the admin).
const PRICE_IN = 2, PRICE_OUT = 10;

router.get("/export", async (_req, res, next) => {
  try {
    const items = await QuestionExplanation.find({ status: "approved" }, { _id: 0, slug: 1, classNum: 1, correct: 1, wrong: 1, concept: 1, tip: 1 }).lean();
    res.json({ items: items.map((i) => ({ ...i, wrong: (i.wrong || []).map(({ letter, why }) => ({ letter, why })) })) });
  } catch (err) { next(err); }
});

router.get("/", protect, adminOnly, async (req, res, next) => {
  try {
    const status = String(req.query.status || "draft");
    const [items, byStatus, tokens] = await Promise.all([
      QuestionExplanation.find(status === "all" ? {} : { status }).sort({ updatedAt: -1 }).limit(300).lean(),
      QuestionExplanation.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
      QuestionExplanation.aggregate([{ $group: { _id: null, i: { $sum: "$tokensIn" }, o: { $sum: "$tokensOut" } } }]),
    ]);
    const t = tokens[0] || { i: 0, o: 0 };
    res.json({
      items,
      counts: Object.fromEntries(byStatus.map((s) => [s._id, s.n])),
      running: explanationsRunning(),
      costUsd: Math.round(((t.i * PRICE_IN + t.o * PRICE_OUT) / 1e6) * 100) / 100,
      batches: Object.entries(BATCHES).map(([id, b]) => ({ id, label: b.label, size: b.pages.length })),
      keySet: !!process.env.ANTHROPIC_API_KEY,
    });
  } catch (err) { next(err); }
});

// Body: { batch: "<id>" } or { urls: ["https://www.yneet.in/neet-question/…", …] }, optional redo.
router.post("/queue", protect, adminOnly, async (req, res, next) => {
  try {
    if (!process.env.ANTHROPIC_API_KEY) return res.status(400).json({ message: "ANTHROPIC_API_KEY isn't set on the backend service." });
    const b = req.body.batch && BATCHES[req.body.batch];
    const urls = b ? b.pages : Array.isArray(req.body.urls) ? req.body.urls.slice(0, 2000) : [];
    if (!urls.length) return res.status(400).json({ message: "No pages to queue." });
    res.json(await queuePages(urls, b ? req.body.batch : "manual", !!req.body.redo));
  } catch (err) { next(err); }
});

// Retry: nudge the runner (e.g. after topping up credit).
router.post("/run", protect, adminOnly, async (_req, res) => {
  await QuestionExplanation.updateMany({ status: "failed" }, { $set: { status: "pending", error: "" } });
  runPendingExplanations().catch((e) => console.error("[explain] run failed:", e.message));
  res.json({ ok: true });
});

router.post("/approve-all", protect, adminOnly, async (_req, res, next) => {
  try {
    const r = await QuestionExplanation.updateMany({ status: "draft" }, { $set: { status: "approved", approvedAt: new Date() } });
    res.json({ approved: r.modifiedCount });
  } catch (err) { next(err); }
});

// Rebuild www.yneet.in so approved explanations ship on their pages now.
router.post("/publish", protect, adminOnly, async (_req, res) => {
  const ok = await rebuildWebsite();
  res.json({ ok, message: ok ? "Website rebuild started. Pages update in about 10–15 minutes." : "Couldn't start a rebuild (FRONTEND_DEPLOY_TOKEN missing?). Approved explanations go live on the next deploy." });
});

// Edit / approve / reject one. Body: any of status, correct, wrong, concept, tip.
router.patch("/:id", protect, adminOnly, async (req, res, next) => {
  try {
    const doc = await QuestionExplanation.findById(req.params.id);
    if (!doc) return res.status(404).json({ message: "Not found" });
    const { status, correct, wrong, concept, tip } = req.body;
    if (typeof correct === "string") doc.correct = correct.trim();
    if (typeof concept === "string") doc.concept = concept.trim();
    if (typeof tip === "string") doc.tip = tip.trim();
    if (Array.isArray(wrong)) doc.wrong = wrong.map((w) => ({ letter: String(w.letter || ""), why: String(w.why || "").trim() }));
    if (status) {
      if (!["draft", "approved", "rejected"].includes(status)) return res.status(400).json({ message: "Bad status" });
      if (status === "approved" && (!doc.correct || !doc.concept)) return res.status(400).json({ message: "Write the explanation before approving." });
      doc.status = status;
      doc.approvedAt = status === "approved" ? new Date() : null;
      if (status === "approved") doc.answerDoubt = "";
    }
    await doc.save();
    res.json({ item: doc });
  } catch (err) { next(err); }
});

export default router;
