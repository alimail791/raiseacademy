import Student from "../models/Student.js";
import SocialPoster from "../models/SocialPoster.js";
import InstaReel from "../models/InstaReel.js";
import { SiteVisit, SignupAttempt } from "../models/Traffic.js";
import { getSetting, setSetting } from "../models/AppSetting.js";
import { yneetPost } from "./yneetSync.js";
import { sendEmail } from "./sendEmail.js";
import { waConfigured, normalizePhone } from "./parentWhatsApp.js";
import { send as sendTemplate, templateStatuses, TEMPLATES } from "./parentAlerts.js";
import { relabelChannel } from "./signupSource.js";
import PredictorLead from "../models/PredictorLead.js";
import WidgetSite from "../models/WidgetSite.js";
import { FeatureClick } from "./featureLinks.js";
import { weekIndex as tipWeekIndex, studentTip } from "./featureTips.js";

// Weekly growth summary — every Monday 9:00 IST, for the last full week (Mon–Sun),
// compared with the week before. Sent by email to ADMIN_EMAIL (or GROWTH_REPORT_EMAIL),
// and a short version on WhatsApp to OWNER_WHATSAPP (template owner_weekly_summary,
// submitted to Meta with the other templates, used once APPROVED).
// Shows which automations actually bring sign-ups, parents and payments.

const DAY = 864e5;
const IST = 5.5 * 3600e3;
const SNAP_KEY = "growthReportSnapshot";
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const inr = (n) => `₹${Math.round(n || 0).toLocaleString("en-IN")}`;
const fmt = (d) => new Date(d.getTime() + IST).toISOString().slice(5, 10).split("-").reverse().join("/");

// Monday 00:00 IST of the week containing `now`, as a UTC Date.
export function weekStart(now = new Date()) {
  const ist = new Date(now.getTime() + IST);
  const sinceMon = (ist.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() - sinceMon) - IST);
}

const teacherOf = (landing = "") => {
  const s = String(landing);
  if (!/utm_source=classcoach/i.test(s)) return null;
  return (s.match(/utm_campaign=t(\d+)/i) || [])[1] || "unknown";
};

async function studentNumbers(from, to) {
  const range = { $gte: from, $lt: to };
  const [signups, visitors, started, completed, parentAsks, inactiveAlerts, posters, reels] = await Promise.all([
    Student.find({ createdAt: range }).select("signup currentClass").lean(),
    SiteVisit.countDocuments({ createdAt: range }),
    SignupAttempt.countDocuments({ createdAt: range }),
    SignupAttempt.countDocuments({ completedAt: range }),
    Student.countDocuments({ parentAskLast: range }),
    Student.countDocuments({ lastInactiveWaSent: range }),
    SocialPoster.countDocuments({ "instagram.postedAt": range }),
    InstaReel.countDocuments({ postedAt: range, status: "posted" }),
  ]);
  const byChannel = {};
  const byTeacher = {};
  for (const s of signups) {
    const ch = relabelChannel(s.signup?.channel) || "Unknown";
    byChannel[ch] = (byChannel[ch] || 0) + 1;
    const t = teacherOf(s.signup?.landing);
    if (t) byTeacher[t] = (byTeacher[t] || 0) + 1;
  }
  return { signups: signups.length, byChannel, byTeacher, visitors, started, completed, parentAsks, inactiveAlerts, posters, reels };
}

// Feature tips, teacher promos, PYQ book sales, predictor use and widget spread.
async function featureNumbers(from, to) {
  const range = { $gte: from, $lt: to };
  const tipWeek = tipWeekIndex(from.getTime() + 5 * DAY + 12 * 3600e3); // that week's Saturday
  const [clicks, books, predictorLeads, newSites, sitesTotal, tipEmails, tipWa, parentTips] = await Promise.all([
    FeatureClick.aggregate([{ $match: { at: range } }, { $group: { _id: { topic: "$topic", src: "$src" }, n: { $sum: 1 } } }]),
    PredictorLead.aggregate([{ $unwind: "$bookPayments" }, { $match: { "bookPayments.paidAt": range } }, { $group: { _id: null, n: { $sum: 1 }, revenue: { $sum: "$bookPayments.amount" } } }]),
    PredictorLead.countDocuments({ createdAt: range }),
    WidgetSite.find({ firstSeen: range }).select("host widget").lean(),
    WidgetSite.distinct("host"),
    Student.countDocuments({ tipEmailWeek: tipWeek }),
    Student.countDocuments({ tipWaWeek: tipWeek }),
    Student.countDocuments({ parentTipWeek: tipWeek }),
  ]);
  const who = (src) => (["se", "sw"].includes(src) ? "students" : src === "pw" ? "parents" : ["te", "tw"].includes(src) ? "teachers" : "other");
  const byTopic = {};
  for (const c of clicks) {
    const t = (byTopic[c._id.topic] ||= { students: 0, parents: 0, teachers: 0, other: 0 });
    t[who(c._id.src)] += c.n;
  }
  const b = books[0] || {};
  return {
    tipWeek, tipTopic: tipWeek >= 0 ? studentTip(tipWeek).topic : null,
    tipsSent: { email: tipEmails, wa: tipWa, parents: parentTips },
    byTopic, clicks: clicks.reduce((a, c) => a + c.n, 0),
    bookSales: b.n || 0, bookRevenue: b.revenue || 0, predictorLeads,
    newSites: [...new Set(newSites.map((x) => x.host))], sitesTotal: sitesTotal.length,
  };
}

export async function buildGrowthReport(now = new Date()) {
  const end = weekStart(now), start = new Date(end - 7 * DAY), prevStart = new Date(start - 7 * DAY);
  const [cur, prev] = await Promise.all([studentNumbers(start, end), studentNumbers(prevStart, start)]);
  const [ycur, yprev] = await Promise.all([
    yneetPost("growth", { from: start.toISOString(), to: end.toISOString() }).catch((e) => ({ error: e.message })),
    yneetPost("growth", { from: prevStart.toISOString(), to: start.toISOString() }).catch((e) => ({ error: e.message })),
  ]);
  const parentsNow = await Student.countDocuments({ parentPhone: { $exists: true, $nin: ["", null] } });
  const snap = await getSetting(SNAP_KEY, {});
  const parentsAdded = snap.parents != null ? parentsNow - snap.parents : null;
  const teacherLinked = Object.values(cur.byTeacher).reduce((a, b) => a + b, 0);
  const [feat, featPrev] = await Promise.all([featureNumbers(start, end), featureNumbers(prevStart, start)]).catch(() => [null, null]);
  return { start, end, cur, prev, ycur, yprev, parentsNow, parentsAdded, teacherLinked, snapAt: snap.at, feat, featPrev };
}

const delta = (a, b) => (b == null || a == null ? "" : a === b ? " (same)" : ` (${a > b ? "▲" : "▼"} ${Math.abs(a - b)} vs last week)`);

export function reportHtml(r) {
  const p = r.ycur?.payments || {}, pp = r.yprev?.payments || {};
  const row = (label, val, hint = "") => `<tr><td style="padding:6px 10px;border-bottom:1px solid #eee">${label}</td><td style="padding:6px 10px;border-bottom:1px solid #eee;font-weight:bold">${val}</td><td style="padding:6px 10px;border-bottom:1px solid #eee;color:#888;font-size:12px">${hint}</td></tr>`;
  const table = (title, rows) => `<h3 style="margin:22px 0 6px">${title}</h3><table style="border-collapse:collapse;width:100%;font-size:14px">${rows.join("")}</table>`;
  const top = (obj, n = 8) => Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, n);
  const channels = top(r.cur.byChannel).map(([c, n]) => row(esc(c), n));
  const teachers = top(r.cur.byTeacher, 10).map(([t, n]) => row(t === "unknown" ? "ClassCoach (teacher not known)" : `ClassCoach teacher #${esc(t)}`, n));
  const conv = r.cur.started ? `${Math.round((r.cur.completed / r.cur.started) * 100)}% finish` : "";
  return `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;color:#14213D">
  <h2 style="margin-bottom:2px">📊 YNeet weekly growth</h2>
  <div style="color:#666">${fmt(r.start)} – ${fmt(new Date(r.end - DAY))} (Mon–Sun)</div>
  ${table("Headline", [
    row("New students", r.cur.signups, delta(r.cur.signups, r.prev.signups)),
    row("Payments", `${p.count ?? "?"} · ${inr(p.revenue)}`, delta(p.count, pp.count)),
    row("Paid by a parent (parent link)", p.byParent ?? "?", ""),
    row("Parent WhatsApp numbers added", r.parentsAdded ?? "first week — counting starts now", `${r.parentsNow} parents in total`),
    row("Students who practised", r.ycur?.activeStudents ?? "?", delta(r.ycur?.activeStudents, r.yprev?.activeStudents)),
    row("Tests taken", r.ycur?.tests ?? "?", delta(r.ycur?.tests, r.yprev?.tests)),
  ])}
  ${table("Sign-up funnel", [
    row("New website visitors", r.cur.visitors, delta(r.cur.visitors, r.prev.visitors)),
    row("Started signing up", r.cur.started, conv),
    row("Finished signing up", r.cur.completed, ""),
    row("Free trials started", r.ycur?.trials ?? "?", delta(r.ycur?.trials, r.yprev?.trials)),
  ])}
  ${table("Where new students came from", channels.length ? channels : [row("No sign-ups this week", "")])}
  ${table("From ClassCoach teachers' links", [row("Sign-ups via teacher links", r.teacherLinked, delta(r.teacherLinked, Object.values(r.prev.byTeacher).reduce((a, b) => a + b, 0))), ...teachers])}
  ${table("Automations this week", [
    row("Instagram promo posters posted", r.cur.posters),
    row("ClassCoach Reels posted", r.cur.reels),
    row("“Add your parent” asks sent", r.cur.parentAsks),
    row("“Hasn't practised” alerts to parents", r.cur.inactiveAlerts),
    row("Plan lengths bought", Object.entries(p.byMonths || {}).map(([m, n]) => `${m} mo × ${n}`).join(", ") || "—"),
  ])}
  ${r.feat ? table("Feature tips, teacher promos & tools", [
    row("Tip this week (students)", r.feat.tipTopic || "—", `${r.feat.tipsSent.email} emails · ${r.feat.tipsSent.wa} WhatsApp · ${r.feat.tipsSent.parents} parents`),
    row("Clicks on tip & promo links", r.feat.clicks, delta(r.feat.clicks, r.featPrev?.clicks)),
    ...Object.entries(r.feat.byTopic).sort((a, b) => (b[1].students + b[1].parents + b[1].teachers) - (a[1].students + a[1].parents + a[1].teachers)).slice(0, 10)
      .map(([t, c]) => row(`&nbsp;&nbsp;↳ ${esc(t)}`, c.students + c.parents + c.teachers + c.other, `students ${c.students} · parents ${c.parents} · teachers ${c.teachers}`)),
    row("PYQ book sales", `${r.feat.bookSales} · ${inr(r.feat.bookRevenue)}`, delta(r.feat.bookSales, r.featPrev?.bookSales)),
    row("College Predictor leads", r.feat.predictorLeads, delta(r.feat.predictorLeads, r.featPrev?.predictorLeads)),
    row("New websites showing YNeet widgets", r.feat.newSites.length, `${r.feat.sitesTotal} sites in total${r.feat.newSites.length ? ": " + esc(r.feat.newSites.slice(0, 6).join(", ")) : ""}`),
  ]) : ""}
  ${r.ycur?.error || p.error ? `<p style="color:#b45309;font-size:12px">Note: some YNeet numbers could not be read (${esc(r.ycur?.error || p.error)}).</p>` : ""}
  <p style="color:#888;font-size:12px;margin-top:24px">Sent every Monday 9 AM by the Raise Academy backend (utils/growthReport.js).</p>
</div>`;
}

export async function sendGrowthReport(now = new Date(), { force = false } = {}) {
  const r = await buildGrowthReport(now);
  const weekKey = r.start.toISOString().slice(0, 10);
  const meta = await getSetting(SNAP_KEY, {});
  if (!force && meta.lastWeek === weekKey) return { skipped: "already sent" };
  const to = process.env.GROWTH_REPORT_EMAIL || process.env.ADMIN_EMAIL;
  const p = r.ycur?.payments || {};
  if (to) {
    await sendEmail({ to, subject: `YNeet weekly growth ${fmt(r.start)}–${fmt(new Date(r.end - DAY))}: ${r.cur.signups} sign-ups, ${p.count ?? "?"} payments`, html: reportHtml(r) })
      .catch((e) => console.warn(`Growth report: email failed — ${e.message}`));
  }
  const owner = normalizePhone(process.env.OWNER_WHATSAPP || "");
  if (owner && waConfigured()) {
    const st = await templateStatuses().catch(() => ({}));
    if (st[TEMPLATES.ownerSummary.name]?.status === "APPROVED") {
      await sendTemplate("ownerSummary", owner, [
        `${fmt(r.start)}–${fmt(new Date(r.end - DAY))}`, r.cur.signups, `${p.count ?? 0} (${inr(p.revenue)})`,
        r.parentsAdded ?? 0, r.ycur?.activeStudents ?? 0, r.teacherLinked,
      ]).catch((e) => console.warn(`Growth report: WhatsApp failed — ${e.message}`));
    }
  }
  await setSetting(SNAP_KEY, { parents: r.parentsNow, at: new Date(), lastWeek: weekKey });
  console.log(`Growth report: week ${weekKey} sent (${r.cur.signups} sign-ups, ${p.count ?? "?"} payments) to ${to || "no email"}${owner ? " + WhatsApp" : ""}`);
  return { sent: true, week: weekKey };
}

// Checks every 30 min; sends once on Monday from 9:00 IST.
export function startGrowthReportJob() {
  const run = async () => {
    const now = new Date();
    const ist = new Date(now.getTime() + IST);
    if (ist.getUTCDay() !== 1 || ist.getUTCHours() < 9) return;
    await sendGrowthReport(now).catch((e) => console.warn("Growth report failed:", e.message));
  };
  setTimeout(run, 2 * 60e3);
  setInterval(run, 30 * 60e3);
}
