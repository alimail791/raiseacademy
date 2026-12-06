import Student from "../models/Student.js";
import { sendEmail } from "./sendEmail.js";
import { waConfigured, normalizePhone } from "./parentWhatsApp.js";
import { send as sendTemplate, templateStatuses, TEMPLATES } from "./parentAlerts.js";
import { goSuffix } from "./featureLinks.js";
import { unsubToken } from "./featureTips.js";

// Weekly FlyStudies (www.flystudies.com, study abroad) message to YNeet students in
// Class 11, 12 and Dropper — every WEDNESDAY (Saturday is the YNeet tip day):
//   • email from 11:00 IST   • WhatsApp from 18:00 IST (template yneet_flystudies_weekly)
// Thursday is a catch-up day if a daily cap was hit. One topic a week in rotation.
// Email: same "Stop these emails" as the YNeet tips (Student.tipsOptOut).
// WhatsApp: skips numbers that replied STOP to the bot. Off with FLY_PROMO_OFF=1;
// WhatsApp only with FLY_PROMO_WA_OFF=1 unset (marketing templates cost money per message).
// ClassCoach teachers get their FlyStudies message on TUESDAY (classcoach + WA-bot repos).

const DAY = 864e5, IST = 5.5 * 3600e3;
const EPOCH = Date.UTC(2026, 11, 9); // Wednesday 9 Dec 2026 = week 0
const EMAIL_CAP = Number(process.env.FLY_PROMO_EMAIL_CAP || 400);
const WA_CAP = Number(process.env.FLY_PROMO_WA_CAP || 800);
const API = () => (process.env.PUBLIC_API_URL || "https://raiseacademy-production.up.railway.app/api").replace(/\/$/, "");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// flystudies.com/go/<topic> forwards to /api/go/<topic>, so clicks are still counted.
const FS_GO = () => (process.env.FLYSTUDIES_GO_URL || "https://www.flystudies.com/go").replace(/\/$/, "");
const realEmail = (e) => e && /@/.test(e) && !/@wa\.yneet\.in$/i.test(e);
const first = (n) => String(n || "").trim().split(/\s+/)[0] || "there";
export const CLASSES = ["11", "12", "Dropper"];

export const weekIndex = (now = Date.now()) => Math.floor((now + IST - EPOCH) / (7 * DAY));

// Every claim must be true on www.flystudies.com. `line` (WhatsApp) ≤ 100 characters.
export const ITEMS = [
  { topic: "fs_app", title: "Thinking of studying abroad one day?", line: "thinking of studying abroad after 12th or for a master's? FlyStudies plans it all, free.",
    body: ["Courses abroad with your chance and full cost in rupees", "SOP, documents and visa, checked by AI for mistakes", "Free to start, for students and parents"], cta: "Explore FlyStudies" },
  { topic: "fs_cost", title: "Which country is cheapest to study abroad?", line: "see which countries cost least to study abroad, ranked by real first-year cost in rupees.",
    body: ["Germany, Canada, Ireland, USA, Australia, UK compared", "Tuition plus living costs for the visa, in rupees", "Cheapest course we list in each country"], cta: "See the cost list" },
  { topic: "fs_compare", title: "UK vs Canada vs Germany: which is right?", line: "compare study-abroad countries side by side: cost, course length, visa funds, work rights.",
    body: ["Typical first-year cost in rupees", "Course length, IELTS and visa funds", "Post-study work options compared"], cta: "Compare countries" },
  { topic: "fs_timeline", title: "Study abroad: the 12-month plan", line: "a month-by-month plan to study abroad, from English test to boarding the flight.",
    body: ["When to take IELTS or PTE", "When to apply, compare offers and arrange funds", "Visa and pre-departure checklist"], cta: "Read the plan" },
  { topic: "fs_docs", title: "Documents you need to study abroad", line: "the full study-abroad document checklist, and the name-mismatch mistake that delays visas.",
    body: ["Every document universities and visas ask for", "Why your name must match your passport everywhere", "FlyStudies checks your documents for mistakes, free"], cta: "See the checklist" },
  { topic: "fs_sop", title: "Free SOP checker for study abroad", line: "a free SOP checker: finds copy-paste lines and missing parts in your Statement of Purpose.",
    body: ["Checks why course, university, country and career", "Flags lines like \"since my childhood\"", "Drafts from your own story, never invented facts"], cta: "Check an SOP free" },
  { topic: "fs_blog", title: "Study abroad advice, every week", line: "a new study-abroad guide every week: loans, scholarships, visa interviews and more.",
    body: ["Education loans and scholarships explained", "Visa interview questions and how to prepare", "Written for Indian students and parents"], cta: "Read the blog" },
  { topic: "fs_app", title: "Parents: follow every step abroad", line: "planning to go abroad later? FlyStudies gives parents their own view of every step.",
    body: ["Stage-by-stage progress for parents", "Deadline reminders on WhatsApp", "Offers compared on net cost after scholarships"], cta: "Explore FlyStudies" },
];
export const itemFor = (week) => ITEMS[((week % ITEMS.length) + ITEMS.length) % ITEMS.length];

function emailHtml(name, it, id) {
  return `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#0F1B2D;line-height:1.5">
  <p>Hi ${esc(first(name))},</p>
  <p style="color:#555">Focus on NEET first. When you or your family start thinking about studying abroad, this will save you time and money.</p>
  <h2 style="font-size:20px;margin:8px 0">${esc(it.title)}</h2>
  <ul style="padding-left:18px">${it.body.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>
  <p><a href="${FS_GO()}/${goSuffix(it.topic, "fe", String(id))}" style="display:inline-block;background:#F59E0B;color:#0F1B2D;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold">${esc(it.cta)}</a></p>
  <p>FlyStudies is our free study-abroad platform, from the team behind YNeet.<br>Team YNeet</p>
  <p style="font-size:12px;color:#888;margin-top:24px">A weekly note from YNeet. <a href="${API()}/tips/unsubscribe?id=${id}&t=${unsubToken(id)}" style="color:#888">Stop these emails</a></p>
</div>`;
}

let running = false;
export async function sendFlystudiesPromo(now = Date.now()) {
  if (running) return { skipped: "running" };
  const ist = new Date(now + IST);
  const dow = ist.getUTCDay(), hr = ist.getUTCHours(); // Wed 3, Thu 4
  const emailTime = (dow === 3 && hr >= 11) || dow === 4;
  const waTime = (dow === 3 && hr >= 18) || (dow === 4 && hr >= 10 && hr < 21);
  if (!emailTime && !waTime) return { skipped: "not Wednesday/Thursday" };
  const week = weekIndex(now);
  if (week < 0) return { skipped: "starts 9 Dec 2026" };
  running = true;
  try {
    const it = itemFor(week);
    let waOk = false;
    if (waTime && process.env.FLY_PROMO_WA_OFF !== "1" && waConfigured()) {
      const st = await templateStatuses().catch(() => ({}));
      waOk = st[TEMPLATES.flyPromo.name]?.status === "APPROVED";
    }
    const students = await Student.find({ currentClass: { $in: CLASSES }, createdAt: { $lt: new Date(now - 2 * DAY) } })
      .select("fullName email phone tipsOptOut fsEmailWeek fsWaWeek").lean();
    const today = ist.toISOString().slice(0, 10);
    const sent = global.__flySent?.day === today ? global.__flySent : (global.__flySent = { day: today, email: 0, wa: 0 });
    let email = 0, wa = 0, failed = 0;
    for (const s of students) {
      if (emailTime && realEmail(s.email) && !s.tipsOptOut && s.fsEmailWeek !== week && sent.email < EMAIL_CAP) {
        try {
          await sendEmail({ to: s.email, subject: `${it.title} | from YNeet`, html: emailHtml(s.fullName, it, s._id) });
          await Student.updateOne({ _id: s._id }, { $set: { fsEmailWeek: week } });
          email++; sent.email++;
        } catch (e) { failed++; console.warn(`FlyStudies promo: email ${s.email} — ${e.message}`); }
        await new Promise((r) => setTimeout(r, 600));
      }
      if (waOk && normalizePhone(s.phone) && s.fsWaWeek !== week && sent.wa < WA_CAP) {
        try {
          const r = await sendTemplate("flyPromo", s.phone, [first(s.fullName), it.line], goSuffix(it.topic, "fw", String(s._id)));
          await Student.updateOne({ _id: s._id }, { $set: { fsWaWeek: week } }); // also for opted-out numbers (r === null): never retried
          if (r) { wa++; sent.wa++; }
        } catch (e) {
          failed++; console.warn(`FlyStudies promo: WhatsApp ${s.fullName} — ${e.message}`);
          await Student.updateOne({ _id: s._id }, { $set: { fsWaWeek: week } }).catch(() => {}); // one try a week
        }
        await new Promise((r) => setTimeout(r, 300));
      }
    }
    if (email || wa || failed) console.log(`FlyStudies promo week ${week} (${it.topic}): ${email} email(s), ${wa} WhatsApp, ${failed} failed`);
    return { week, topic: it.topic, email, wa, failed, waReady: waOk };
  } finally { running = false; }
}

export function startFlystudiesPromoJob() {
  if (process.env.FLY_PROMO_OFF === "1") return console.log("FlyStudies promo: switched off (FLY_PROMO_OFF=1)");
  const run = () => sendFlystudiesPromo().catch((e) => console.warn("FlyStudies promo failed:", e.message));
  setTimeout(run, 4 * 60e3);
  setInterval(run, 30 * 60e3);
}
