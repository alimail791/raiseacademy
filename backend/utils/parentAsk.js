import crypto from "crypto";
import express from "express";
import Student from "../models/Student.js";
import { yneetPost } from "./yneetSync.js";
import { sendEmail } from "./sendEmail.js";
import { waConfigured, normalizePhone } from "./parentWhatsApp.js";
import { send as sendTemplate, templateStatuses, TEMPLATES } from "./parentAlerts.js";

// "Add your parent's WhatsApp" — for EXISTING YNeet students who haven't saved one.
// Daily at 17:00 IST, each such student gets an email (real addresses only) and a
// WhatsApp message (template yneet_add_parent, once Meta approves it) with a one-tap
// link: app.yneet.in/add-parent/<token> — no login needed.
// At most 3 asks per student: now, after 7 days, after 14 more days; stops as soon
// as a parent's number is saved, or the student clicks "don't email me about this".
// Up to DAILY_CAP students a day, oldest accounts first.

const DAY = 864e5;
const GAPS = [0, 7 * DAY, 14 * DAY]; // wait before ask #1, #2, #3
const DAILY_CAP = Number(process.env.PARENT_ASK_DAILY_CAP || 300);
const RUN_AT_UTC_MIN = 11 * 60 + 30; // 17:00 IST
const API = () => (process.env.PUBLIC_API_URL || "https://raiseacademy-production.up.railway.app/api").replace(/\/$/, "");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const realEmail = (e) => e && /@/.test(e) && !/@wa\.yneet\.in$/i.test(e);
const unsubToken = (id) => crypto.createHmac("sha256", process.env.JWT_SECRET || "yneet").update(`parent-ask:${id}`).digest("hex").slice(0, 24);

export function due(s, now = Date.now()) {
  if (s.parentPhone || s.parentAskOptOut) return false;
  const n = s.parentAskCount || 0;
  if (n >= GAPS.length) return false;
  const last = s.parentAskLast ? new Date(s.parentAskLast).getTime() : 0;
  return now - last >= GAPS[n] - 3600e3;
}

function emailHtml(first, url, id) {
  return `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#14213D;line-height:1.5">
  <p>Hi ${esc(first)},</p>
  <p>Add your parent's WhatsApp number to YNeet. Every week they'll get a short, free report: your study days, test scores and the chapters to work on.</p>
  <p>It takes 10 seconds and you don't need to log in:</p>
  <p><a href="${url}" style="display:inline-block;background:#1e3a8a;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold">Add my parent's WhatsApp</a></p>
  <p>Parents who see the weekly report help their child stay regular, and that's what moves NEET scores.</p>
  <p>Team YNeet</p>
  <p style="font-size:12px;color:#888;margin-top:24px"><a href="${API()}/parent-ask/unsubscribe?id=${id}&t=${unsubToken(id)}" style="color:#888">Don't email me about this</a></p>
</div>`;
}

export async function sendParentAsks(now = Date.now()) {
  const statuses = waConfigured() ? await templateStatuses().catch(() => ({})) : {};
  const waOk = statuses[TEMPLATES.addParent.name]?.status === "APPROVED";
  const candidates = (await Student.find({
    $or: [{ parentPhone: { $exists: false } }, { parentPhone: "" }, { parentPhone: null }],
    parentAskOptOut: { $ne: true },
    $and: [{ $or: [{ parentAskCount: { $exists: false } }, { parentAskCount: { $lt: GAPS.length } }] }],
  }).select("fullName email phone parentPhone parentAskCount parentAskLast parentAskOptOut createdAt").sort({ createdAt: 1 }).lean())
    .filter((s) => due(s, now)).slice(0, DAILY_CAP);

  let emails = 0, whatsapps = 0, failed = 0, noAccount = 0;
  for (let i = 0; i < candidates.length; i += 100) {
    const batch = candidates.slice(i, i + 100);
    let map = {};
    try { map = (await yneetPost("parent-status", { userIds: batch.map((s) => String(s._id)) })).students || {}; }
    catch (e) { console.warn(`Parent ask: YNeet status failed — ${e.message}`); continue; }
    for (const s of batch) {
      const st = map[String(s._id)];
      if (!st?.addParentUrl) { noAccount++; continue; } // never opened YNeet
      const first = st.firstName || String(s.fullName || "").split(" ")[0] || "there";
      let sentAny = false;
      if (realEmail(s.email)) {
        try { await sendEmail({ to: s.email, subject: `${first}, add your parent's WhatsApp for your weekly YNeet report`, html: emailHtml(first, st.addParentUrl, s._id) }); emails++; sentAny = true; }
        catch (e) { failed++; console.warn(`Parent ask: email to ${s.email} failed — ${e.message}`); }
        await new Promise((r) => setTimeout(r, 600)); // Resend rate limit
      }
      if (waOk && normalizePhone(s.phone)) {
        try { await sendTemplate("addParent", s.phone, [first], st.addParentUrl.split("/add-parent/")[1]); whatsapps++; sentAny = true; }
        catch (e) { failed++; console.warn(`Parent ask: WhatsApp to ${s.fullName} failed — ${e.message}`); }
        await new Promise((r) => setTimeout(r, 300));
      }
      // Count the ask even if only one channel worked; if neither did, try again tomorrow.
      if (sentAny) await Student.updateOne({ _id: s._id }, { $set: { parentAskLast: new Date(now) }, $inc: { parentAskCount: 1 } });
    }
  }
  console.log(`Parent ask: ${emails} email(s), ${whatsapps} WhatsApp(s), ${failed} failed, ${noAccount} without a YNeet account, ${candidates.length} due${waOk ? "" : " (WhatsApp template not approved yet — email only)"}.`);
  return { emails, whatsapps, failed, due: candidates.length };
}

// GET /api/parent-ask/unsubscribe?id=&t= — "Don't email me about this"
export const parentAskRoutes = express.Router();
parentAskRoutes.get("/unsubscribe", async (req, res) => {
  const id = String(req.query.id || "");
  if (!id || req.query.t !== unsubToken(id)) return res.status(400).send("This link is not valid.");
  await Student.updateOne({ _id: id }, { $set: { parentAskOptOut: true } }).catch(() => {});
  res.send(`<p style="font-family:Arial,sans-serif;padding:24px">Done — we won't email you about adding a parent's number again.</p>`);
});

function msUntilNextRun(now = new Date()) {
  const next = new Date(now);
  next.setUTCHours(0, RUN_AT_UTC_MIN, 0, 0);
  if (next <= now) next.setUTCDate(next.getUTCDate() + 1);
  return next - now;
}

export function startParentAskJob() {
  if (process.env.PARENT_ASK_OFF === "1") return console.log("Parent ask: switched off (PARENT_ASK_OFF=1)");
  const schedule = () => setTimeout(async () => {
    await sendParentAsks().catch((e) => console.warn("Parent ask job failed:", e.message));
    schedule();
  }, msUntilNextRun());
  schedule();
}
