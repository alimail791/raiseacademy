import crypto from "crypto";
import express from "express";
import Student from "../models/Student.js";
import { sendEmail } from "./sendEmail.js";
import { waConfigured, normalizePhone } from "./parentWhatsApp.js";
import { send as sendTemplate, templateStatuses, TEMPLATES } from "./parentAlerts.js";
import { goUrl, goSuffix } from "./featureLinks.js";

// Weekly YNeet feature tips — from Saturday 11:00 IST (catching up Sun/Mon if a daily cap was hit):
//   • students: email EVERY week, WhatsApp every 2nd week (even weeks), template yneet_weekly_tip
//   • parents (Student.parentPhone): WhatsApp every 2nd week (odd weeks), template yneet_parent_tip
// One feature per week in rotation (books, College Predictor, Compare Colleges, refer & earn,
// registration guide, Rank Predictor). Links go through /api/go/<topic> so clicks are counted.
// Email has its own unsubscribe (Student.tipsOptOut); WhatsApp skips numbers that replied STOP.

const DAY = 864e5, IST = 5.5 * 3600e3;
const EPOCH = Date.UTC(2026, 11, 5); // Saturday 5 Dec 2026 = week 0
const EMAIL_CAP = Number(process.env.FEATURE_TIPS_EMAIL_CAP || 400); // per day (Resend limits)
const WA_CAP = Number(process.env.FEATURE_TIPS_WA_CAP || 800); // per day (WhatsApp tier limits)
const API = () => (process.env.PUBLIC_API_URL || "https://raiseacademy-production.up.railway.app/api").replace(/\/$/, "");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const realEmail = (e) => e && /@/.test(e) && !/@wa\.yneet\.in$/i.test(e);
export const unsubToken = (id) => crypto.createHmac("sha256", process.env.JWT_SECRET || "yneet").update(`tips:${id}`).digest("hex").slice(0, 24);
const first = (n) => String(n || "").trim().split(/\s+/)[0] || "there";

export const weekIndex = (now = Date.now()) => Math.floor((now + IST - EPOCH) / (7 * DAY));

// Student tips — every claim must be true on www.yneet.in.
export const STUDENT_TIPS = [
  { topic: "predictor", title: "Which MBBS college can your score get?", line: "the free NEET College Predictor shows colleges for your score, for All-India quota and 10 state quotas.", body: ["Enter your expected NEET score or rank", "See likely colleges for All-India quota and 10 state quotas", "Free, takes one minute"], cta: "Open College Predictor" },
  { topic: "books", title: "NEET PYQ books, chapter-wise", line: "chapter-wise NEET PYQ books with solutions, ₹199 per subject or ₹499 for all three, plus free sample booklets.", body: ["Physics, Chemistry and Biology previous-year questions, chapter by chapter", "Solutions at the end of every chapter, instant PDF", "₹199 per subject, ₹499 for all three. Free sample chapters too"], cta: "See the books" },
  { topic: "refer", title: "Get YNeet free: invite friends", line: "every friend who joins with your invite link and confirms WhatsApp gives you 15 days free (2 friends = 1 month).", body: ["Share your own invite link with friends", "Each friend who joins and confirms WhatsApp = 15 days free for you", "Your friends get a 14-day free trial. No limit"], cta: "Get my invite link" },
  { topic: "compare", title: "Compare medical colleges side by side", line: "Compare Colleges shows fees and details of medical colleges side by side, free.", body: ["Pick the colleges you are considering", "See fees and details side by side", "Plan your counselling choices early"], cta: "Compare colleges" },
  { topic: "registration", title: "NEET registration: the complete guide", line: "the free NEET registration guide, step by step, plus a photo and signature resizer for the form.", body: ["Every step of the NEET application form", "Documents you need, ready in advance", "Free photo and signature resizer in the right size"], cta: "Open the guide" },
  { topic: "rank", title: "What rank will your score get?", line: "the free NEET Rank Predictor estimates your All-India rank from your score.", body: ["Enter your expected score", "See your likely All-India rank", "Then check colleges for that rank"], cta: "Predict my rank" },
];
export const PARENT_TIPS = ["predictor", "compare", "books", "rank"];
const PARENT_LINE = {
  predictor: "the free NEET College Predictor shows which MBBS colleges your child's score can get, for All-India quota and 10 state quotas.",
  compare: "Compare Colleges shows fees and details of medical colleges side by side, to plan your child's counselling choices.",
  books: "chapter-wise NEET previous-year question books with solutions, ₹199 per subject or ₹499 for all three.",
  rank: "the free NEET Rank Predictor estimates your child's All-India rank from their score.",
};

export const studentTip = (week) => STUDENT_TIPS[((week % STUDENT_TIPS.length) + STUDENT_TIPS.length) % STUDENT_TIPS.length];
export const parentTip = (week) => PARENT_TIPS[((Math.floor(week / 2) % PARENT_TIPS.length) + PARENT_TIPS.length) % PARENT_TIPS.length];
export const studentWaWeek = (week) => week % 2 === 0;
export const parentWaWeek = (week) => week % 2 !== 0;

function emailHtml(name, tip, id) {
  return `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#14213D;line-height:1.5">
  <p>Hi ${esc(first(name))},</p>
  <h2 style="font-size:20px;margin:8px 0">${esc(tip.title)}</h2>
  <ul style="padding-left:18px">${tip.body.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>
  <p><a href="${goUrl(tip.topic, "se", String(id))}" style="display:inline-block;background:#1e3a8a;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold">${esc(tip.cta)}</a></p>
  <p>Keep practising. One chapter test a day adds up.<br>Team YNeet</p>
  <p style="font-size:12px;color:#888;margin-top:24px">A weekly YNeet tip. <a href="${API()}/tips/unsubscribe?id=${id}&t=${unsubToken(id)}" style="color:#888">Stop these emails</a></p>
</div>`;
}

let running = false;
export async function sendFeatureTips(now = Date.now()) {
  if (running) return { skipped: "running" };
  const ist = new Date(now + IST);
  const dow = ist.getUTCDay(); // Sat 6, Sun 0, Mon 1
  if (!(dow === 6 && ist.getUTCHours() >= 11) && dow !== 0 && dow !== 1) return { skipped: "not tip days" };
  running = true;
  try {
    const week = weekIndex(now);
    if (week < 0) return { skipped: "starts 5 Dec 2026" };
    const tip = studentTip(week);
    const st = waConfigured() ? await templateStatuses().catch(() => ({})) : {};
    const waStudentOk = studentWaWeek(week) && st[TEMPLATES.studentTip.name]?.status === "APPROVED";
    const waParentOk = parentWaWeek(week) && st[TEMPLATES.parentTip.name]?.status === "APPROVED";
    const students = await Student.find({ createdAt: { $lt: new Date(now - 2 * DAY) } })
      .select("fullName email phone parentPhone tipsOptOut tipEmailWeek tipWaWeek parentTipWeek").lean();

    const today = ist.toISOString().slice(0, 10);
    const sentToday = (global.__tipsSent && global.__tipsSent.day === today) ? global.__tipsSent : (global.__tipsSent = { day: today, email: 0, wa: 0 });
    let email = 0, wa = 0, parent = 0, failed = 0;
    for (const s of students) {
      if (realEmail(s.email) && !s.tipsOptOut && s.tipEmailWeek !== week && sentToday.email < EMAIL_CAP) {
        try {
          await sendEmail({ to: s.email, subject: `YNeet tip: ${tip.title}`, html: emailHtml(s.fullName, tip, s._id) });
          await Student.updateOne({ _id: s._id }, { $set: { tipEmailWeek: week } });
          email++; sentToday.email++;
        } catch (e) { failed++; console.warn(`Feature tips: email ${s.email} — ${e.message}`); }
        await new Promise((r) => setTimeout(r, 600));
      }
      if (waStudentOk && normalizePhone(s.phone) && s.tipWaWeek !== week && sentToday.wa < WA_CAP) {
        try {
          await sendTemplate("studentTip", s.phone, [first(s.fullName), tip.line], goSuffix(tip.topic, "sw", String(s._id)));
          await Student.updateOne({ _id: s._id }, { $set: { tipWaWeek: week } });
          wa++; sentToday.wa++;
        } catch (e) {
          failed++; console.warn(`Feature tips: WhatsApp ${s.fullName} — ${e.message}`);
          // One try a week: a rejected number (e.g. Meta "#100 Invalid parameter") isn't retried every 30 minutes.
          await Student.updateOne({ _id: s._id }, { $set: { tipWaWeek: week } }).catch(() => {});
        }
        await new Promise((r) => setTimeout(r, 300));
      }
      if (waParentOk && normalizePhone(s.parentPhone) && s.parentTipWeek !== week && sentToday.wa < WA_CAP) {
        const t = parentTip(week);
        try {
          await sendTemplate("parentTip", s.parentPhone, [first(s.fullName), PARENT_LINE[t]], goSuffix(t, "pw", String(s._id)));
          await Student.updateOne({ _id: s._id }, { $set: { parentTipWeek: week } });
          parent++; sentToday.wa++;
        } catch (e) {
          failed++; console.warn(`Feature tips: parent of ${s.fullName} — ${e.message}`);
          await Student.updateOne({ _id: s._id }, { $set: { parentTipWeek: week } }).catch(() => {}); // one try a week
        }
        await new Promise((r) => setTimeout(r, 300));
      }
    }
    if (email || wa || parent || failed) console.log(`Feature tips week ${week} (${tip.topic}): ${email} email(s), ${wa} student WhatsApp, ${parent} parent WhatsApp, ${failed} failed`);
    return { week, topic: tip.topic, email, wa, parent, failed };
  } finally { running = false; }
}

// GET /api/tips/unsubscribe?id=&t= — "Stop these emails"
export const tipsRoutes = express.Router();
tipsRoutes.get("/unsubscribe", async (req, res) => {
  const id = String(req.query.id || "");
  if (!id || req.query.t !== unsubToken(id)) return res.status(400).send("This link is not valid.");
  await Student.updateOne({ _id: id }, { $set: { tipsOptOut: true } }).catch(() => {});
  res.send(`<p style="font-family:Arial,sans-serif;padding:24px">Done. You won't get YNeet tip or FlyStudies emails any more.</p>`);
});

export function startFeatureTipsJob() {
  if (process.env.FEATURE_TIPS_OFF === "1") return console.log("Feature tips: switched off (FEATURE_TIPS_OFF=1)");
  const run = () => sendFeatureTips().catch((e) => console.warn("Feature tips failed:", e.message));
  setTimeout(run, 3 * 60e3);
  setInterval(run, 30 * 60e3);
}
