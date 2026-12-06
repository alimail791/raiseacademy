// Career aptitude test (after Class 10 and Class 12) — ported from ClassCoach.
//
// Student side (no login):
//   GET  /api/career/test              questions (no answers), streams, languages
//   GET  /api/career/batch/:code       an institute's test, for the join page
//   POST /api/career/start             name + WhatsApp (+ code) → token
//   POST /api/career/submit/:token     answers → scored report
//   GET  /api/career/report/:token     the report (shareable with parents)
// Institute panel (institute login):
//   /api/career/institute/...          create tests, share link/QR, results, CSV
import express from "express";
import crypto from "crypto";
import CareerBatch from "../models/CareerBatch.js";
import CareerAttempt from "../models/CareerAttempt.js";
import PredictorLead from "../models/PredictorLead.js";
import { protectInstitute } from "../controllers/instituteController.js";
import { publicSections } from "../utils/career/items.js";
import { buildResult } from "../utils/career/scoring.js";
import { CLASS12_STREAMS, STREAMS, CLUSTERS } from "../utils/career/catalog.js";
import { LANGUAGES, generateAiReport } from "../utils/career/report.js";

const router = express.Router();

const newCode = () => crypto.randomBytes(4).toString("hex").slice(0, 6).toUpperCase();
const newToken = () => crypto.randomBytes(18).toString("base64url");
const str = (v, n) => String(v ?? "").trim().slice(0, n);
const phone10 = (v) => String(v || "").replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "").slice(-10);
const publicAi = () => process.env.CAREER_PUBLIC_AI === "1";

function optionName(level, key) {
  const o = (level === "10" ? STREAMS : CLUSTERS).find((x) => x.key === key);
  return o ? o.name : key || "";
}

// ---------------------------------------------------------------- student

router.get("/test", (req, res) => {
  res.set("Cache-Control", "public, max-age=3600");
  res.json({ sections: publicSections(), streams: CLASS12_STREAMS, languages: LANGUAGES });
});

router.get("/batch/:code", async (req, res, next) => {
  try {
    const b = await CareerBatch.findOne({ code: str(req.params.code, 12).toUpperCase() }).populate("institute", "name");
    if (!b) return res.status(404).json({ message: "That test code was not found. Check it with your teacher." });
    res.json({ code: b.code, title: b.title, school: b.school, level: b.level, language: b.language, open: b.open, conductor: b.school || b.institute?.name || "" });
  } catch (err) { next(err); }
});

router.post("/start", async (req, res, next) => {
  try {
    const b = req.body || {};
    let batch = null;
    if (b.code) {
      batch = await CareerBatch.findOne({ code: str(b.code, 12).toUpperCase() });
      if (!batch) return res.status(404).json({ message: "That test code was not found." });
      if (!batch.open) return res.status(400).json({ message: "This test is closed. Ask your teacher to open it." });
    }
    const level = batch ? batch.level : b.level === "12" ? "12" : "10";
    const f = {
      studentName: str(b.studentName, 80),
      phone: phone10(b.phone),
      section: str(b.section, 40),
      rollNo: str(b.rollNo, 20),
      currentStream: CLASS12_STREAMS[b.currentStream] ? b.currentStream : "",
      aspiration: str(b.aspiration, 120),
      parentPhone: phone10(b.parentPhone),
      language: LANGUAGES.includes(b.language) ? b.language : batch?.language || "English",
    };
    if (!f.studentName) return res.status(400).json({ message: "Please enter your name." });
    if (!batch && f.phone.length !== 10) return res.status(400).json({ message: "Please enter your 10-digit WhatsApp number." });
    if (level === "12" && !f.currentStream) return res.status(400).json({ message: "Please choose your Class 12 stream." });

    const a = await CareerAttempt.create({
      ...f, level, token: newToken(), utm: str(b.utm, 120),
      source: batch ? "institute" : "public", batch: batch?._id, institute: batch?.institute,
    });
    // Free-tool lead (same store as the College Predictor), tagged so career-test
    // students can be messaged separately later.
    if (f.phone.length === 10) {
      PredictorLead.updateOne(
        { phone: f.phone },
        { $setOnInsert: { name: f.studentName, utm: a.utm }, $addToSet: { alerts: "career-test" } },
        { upsert: true }
      ).catch(() => {});
    }
    res.json({ token: a.token });
  } catch (err) { next(err); }
});

router.post("/submit/:token", async (req, res, next) => {
  try {
    const a = await CareerAttempt.findOne({ token: str(req.params.token, 40) });
    if (!a) return res.status(404).json({ message: "This test link is not valid." });
    if (a.status === "done") return res.json({ token: a.token });
    const answers = {};
    Object.entries(req.body?.answers || {}).forEach(([k, v]) => {
      if (/^[aip]_[a-zA-Z]+_\d+$/.test(k)) answers[k] = String(v).slice(0, 2);
    });
    const result = buildResult(a.level, { current_stream: a.currentStream, aspiration: a.aspiration }, answers);
    Object.assign(a, {
      answers, result, status: "done", submittedAt: new Date(),
      topKey: result.top[0]?.key || null, needsCounselling: !!result.needsCounselling,
    });
    const ai = a.source === "institute" || publicAi();
    if (ai) a.aiStatus = "pending";
    await a.save();
    if (ai) generateAiReport(a._id);
    res.json({ token: a.token });
  } catch (err) { next(err); }
});

router.get("/report/:token", async (req, res, next) => {
  try {
    const a = await CareerAttempt.findOne({ token: str(req.params.token, 40) }).populate("batch", "title school").populate("institute", "name");
    if (!a) return res.status(404).json({ message: "This report link is not valid." });
    res.json({
      token: a.token, status: a.status, level: a.level, source: a.source,
      studentName: a.studentName, language: a.language, submittedAt: a.submittedAt,
      conductor: a.batch?.school || a.institute?.name || "",
      result: a.status === "done" ? a.result : null,
      aiStatus: a.aiStatus, ai: a.aiStatus === "ready" ? a.ai : null,
    });
  } catch (err) { next(err); }
});

// ---------------------------------------------------------------- institute

const inst = express.Router();
inst.use(protectInstitute);

function summaryOf(batch, done) {
  const counts = {};
  done.forEach((a) => (counts[a.topKey] = (counts[a.topKey] || 0) + 1));
  const split = Object.entries(counts)
    .map(([key, n]) => ({ key, name: optionName(batch.level, key), n, pct: Math.round((n / done.length) * 100) }))
    .sort((x, y) => y.n - x.n);
  const avg = (pick) => {
    if (!done.length) return [];
    const first = pick(done[0].result);
    return first.map((x, i) => ({ label: x.label, pct: Math.round(done.reduce((s, r) => s + pick(r.result)[i].pct, 0) / done.length) }));
  };
  return {
    total: done.length, split,
    counselling: done.filter((a) => a.needsCounselling).length,
    aptitudeAvg: avg((r) => r.aptitude),
    interestAvg: avg((r) => r.interests.slice().sort((x, y) => x.key.localeCompare(y.key))),
  };
}

const own = (req) => CareerBatch.findOne({ _id: req.params.id, institute: req.institute._id });

inst.get("/", async (req, res, next) => {
  try {
    const batches = await CareerBatch.find({ institute: req.institute._id }).sort({ createdAt: -1 }).lean();
    const counts = await CareerAttempt.aggregate([
      { $match: { institute: req.institute._id } },
      { $group: { _id: { b: "$batch", s: "$status" }, n: { $sum: 1 } } },
    ]);
    const n = (b, s) => counts.find((c) => String(c._id.b) === String(b) && c._id.s === s)?.n || 0;
    res.json({
      languages: LANGUAGES,
      batches: batches.map((b) => ({ id: b._id, title: b.title, school: b.school, level: b.level, language: b.language, code: b.code, open: b.open, createdAt: b.createdAt, done: n(b._id, "done"), started: n(b._id, "in_progress") })),
    });
  } catch (err) { next(err); }
});

inst.post("/", async (req, res, next) => {
  try {
    const title = str(req.body?.title, 120);
    if (!title) return res.status(400).json({ message: 'Give the test a name, e.g. "Class 10 A — 2026".' });
    let code = newCode();
    while (await CareerBatch.exists({ code })) code = newCode();
    const b = await CareerBatch.create({
      institute: req.institute._id, title, code,
      school: str(req.body.school, 160),
      level: req.body.level === "12" ? "12" : "10",
      language: LANGUAGES.includes(req.body.language) ? req.body.language : "English",
    });
    res.json({ id: b._id });
  } catch (err) { next(err); }
});

inst.get("/:id", async (req, res, next) => {
  try {
    const b = await own(req);
    if (!b) return res.status(404).json({ message: "Not found" });
    const attempts = await CareerAttempt.find({ batch: b._id }).sort({ submittedAt: -1, createdAt: -1 }).lean();
    const done = attempts.filter((a) => a.status === "done");
    res.json({
      batch: { id: b._id, title: b.title, school: b.school, level: b.level, language: b.language, code: b.code, open: b.open },
      summary: summaryOf(b, done),
      attempts: attempts.map((a) => ({
        id: a._id, token: a.token, studentName: a.studentName, section: a.section, rollNo: a.rollNo,
        currentStream: CLASS12_STREAMS[a.currentStream] || "", aspiration: a.aspiration, parentPhone: a.parentPhone,
        status: a.status, submittedAt: a.submittedAt, aiStatus: a.aiStatus,
        top: (a.result?.top || []).map((t) => ({ name: t.name, fit: t.fit })),
        interestCode: a.result?.interestCode || "",
        needsCounselling: a.needsCounselling, counselReasons: a.result?.counselReasons || [],
      })),
    });
  } catch (err) { next(err); }
});

inst.post("/:id/toggle", async (req, res, next) => {
  try {
    const b = await own(req);
    if (!b) return res.status(404).json({ message: "Not found" });
    b.open = !b.open;
    await b.save();
    res.json({ open: b.open });
  } catch (err) { next(err); }
});

inst.post("/attempts/:aid/retry-ai", async (req, res, next) => {
  try {
    const a = await CareerAttempt.findOne({ _id: req.params.aid, institute: req.institute._id });
    if (!a) return res.status(404).json({ message: "Not found" });
    if (a.status === "done") { a.aiStatus = "pending"; await a.save(); generateAiReport(a._id); }
    res.json({ ok: true });
  } catch (err) { next(err); }
});

inst.get("/:id/export.csv", async (req, res, next) => {
  try {
    const b = await own(req);
    if (!b) return res.status(404).json({ message: "Not found" });
    const site = process.env.CLIENT_URL || "https://www.yneet.in";
    const attempts = await CareerAttempt.find({ batch: b._id }).sort({ section: 1, rollNo: 1, studentName: 1 }).lean();
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const head = ["Name", "Section", "Roll no", "Class 12 stream", "Own goal", "Status", "Top 1", "Fit 1", "Top 2", "Top 3", "Interest code", "Needs counselling", "Reasons", "Parent phone", "Report link"];
    const lines = attempts.map((a) => {
      const r = a.result;
      return [
        a.studentName, a.section, a.rollNo, CLASS12_STREAMS[a.currentStream] || "", a.aspiration, a.status,
        r?.top[0]?.name || "", r?.top[0]?.fit ?? "", r?.top[1]?.name || "", r?.top[2]?.name || "", r?.interestCode || "",
        a.needsCounselling ? "Yes" : "", (r?.counselReasons || []).join("; "), a.parentPhone,
        a.status === "done" ? `${site}/career-test/report/${a.token}` : "",
      ].map(esc).join(",");
    });
    res.set("Content-Type", "text/csv; charset=utf-8");
    res.set("Content-Disposition", `attachment; filename="career-${b.code}.csv"`);
    res.send("﻿" + [head.map(esc).join(",")].concat(lines).join("\n"));
  } catch (err) { next(err); }
});

router.use("/institute", inst);

export default router;
