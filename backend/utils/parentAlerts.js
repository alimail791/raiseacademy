import Student from "../models/Student.js";
import { yneetPost } from "./yneetSync.js";
import { waConfigured, normalizePhone } from "./parentWhatsApp.js";

// Daily WhatsApp alerts to parents (18:30 IST), for every student whose parent's
// WhatsApp number is saved (Student.parentPhone):
//   • inactive  — the student hasn't practised on YNeet for 3+ days (at most once a
//                 week, and not after 30 quiet days)
//   • plan end  — the trial/plan ends in 1–2 days or ended in the last 2 days: the
//                 parent gets a button to see progress and pay (app.yneet.in/pay/…),
//                 once per plan end date. Not for Class 6–8 (free) or institute seats.
// At most one alert per parent per day. Uses the same WhatsApp number/token as the
// weekly parent report (WA_TOKEN, WA_PHONE_ID_SHARED).
//
// The two templates are submitted to Meta automatically (WhatsApp Business Account
// WA_WABA_ID) and only used once Meta has APPROVED them.

const DAY = 864e5;
const GRAPH = "https://graph.facebook.com/v21.0";
const WABA = () => process.env.WA_WABA_ID || "288659347654071";
const phoneId = () => process.env.WA_PHONE_NUMBER_ID || process.env.WA_PHONE_ID_SHARED;
const PAY_BASE = () => (process.env.YNEET_APP_URL || "https://app.yneet.in").replace(/\/$/, "");
const RUN_AT_UTC_MIN = 13 * 60; // 18:30 IST — after school, when students are home

export const TEMPLATES = {
  // Weekly feature tips (utils/featureTips.js): students every 2nd week, parents every 2nd week.
  studentTip: {
    name: "yneet_weekly_tip",
    language: "en",
    category: "MARKETING",
    components: [
      { type: "BODY", text: "Hi {{1}}, this week's YNeet tip: {{2}}\n\nTap below to open it.", example: { body_text: [["Priya", "the free NEET College Predictor shows colleges for your score, for All-India quota and 10 state quotas."]] } },
      { type: "FOOTER", text: "Reply STOP to stop YNeet messages" },
      { type: "BUTTONS", buttons: [{ type: "URL", text: "Open on YNeet", url: "https://raiseacademy-production.up.railway.app/api/go/{{1}}", example: ["https://raiseacademy-production.up.railway.app/api/go/predictor?s=sw&r=65f1a2b3c4d5e6f708192a3b"] }] },
    ],
  },
  parentTip: {
    name: "yneet_parent_tip",
    language: "en",
    category: "MARKETING",
    components: [
      { type: "BODY", text: "Hello, a free YNeet tool for {{1}}'s NEET plan: {{2}}\n\nTap below to open it.", example: { body_text: [["Priya", "Compare Colleges shows fees and details of medical colleges side by side, to plan your child's counselling choices."]] } },
      { type: "FOOTER", text: "Reply STOP to stop YNeet messages" },
      { type: "BUTTONS", buttons: [{ type: "URL", text: "Open on YNeet", url: "https://raiseacademy-production.up.railway.app/api/go/{{1}}", example: ["https://raiseacademy-production.up.railway.app/api/go/compare?s=pw&r=65f1a2b3c4d5e6f708192a3b"] }] },
    ],
  },
  // Weekly FlyStudies study-abroad message to Class 11/12/Dropper students (utils/flystudiesPromo.js).
  flyPromo: {
    name: "yneet_flystudies_weekly",
    language: "en",
    category: "MARKETING",
    components: [
      { type: "BODY", text: "Hi {{1}}, from the YNeet team: {{2}}\n\nTap below to see it on FlyStudies, our free study-abroad app.", example: { body_text: [["Priya", "planning to study abroad after 12th or for your master's? See which countries cost least, with fees in rupees."]] } },
      { type: "FOOTER", text: "Reply STOP to stop YNeet messages" },
      { type: "BUTTONS", buttons: [{ type: "URL", text: "Open FlyStudies", url: "https://raiseacademy-production.up.railway.app/api/go/{{1}}", example: ["https://raiseacademy-production.up.railway.app/api/go/fs_cost?s=fw&r=65f1a2b3c4d5e6f708192a3b"] }] },
    ],
  },
  // Weekly growth summary to the owner (utils/growthReport.js, OWNER_WHATSAPP).
  ownerSummary: {
    name: "owner_weekly_summary",
    language: "en",
    category: "UTILITY",
    components: [
      { type: "BODY", text: "YNeet weekly summary for {{1}}.\nNew students: {{2}}\nPayments: {{3}}\nParent numbers added: {{4}}\nStudents who practised: {{5}}\nSign-ups from ClassCoach teachers: {{6}}\nThe full report is in your email.", example: { body_text: [["24/11–30/11", "18", "3 (₹1,197)", "9", "42", "2"]] } },
    ],
  },
  // Sent to the STUDENT by utils/parentAsk.js (existing users without a parent's number).
  addParent: {
    name: "yneet_add_parent",
    language: "en",
    category: "MARKETING",
    components: [
      { type: "BODY", text: "Hi {{1}}, add your parent's WhatsApp number to YNeet in 10 seconds. Every week they will get a short free report of your study days, test scores and the chapters to work on. Tap below to add it. No login needed.", example: { body_text: [["Priya"]] } },
      { type: "FOOTER", text: "Not interested? Just ignore this message." },
      { type: "BUTTONS", buttons: [{ type: "URL", text: "Add parent's number", url: "https://app.yneet.in/add-parent/{{1}}", example: ["https://app.yneet.in/add-parent/65f1a2b3c4d5e6f708192a3b.abcdEFGH12345678"] }] },
    ],
  },
  inactive: {
    name: "yneet_parent_inactive",
    language: "en",
    category: "UTILITY",
    components: [
      { type: "BODY", text: "Hello, this is YNeet. {{1}} has not practised on YNeet for the last {{2}} days. A short chapter test today keeps NEET preparation on track. Please remind your child to open YNeet today. Thank you.", example: { body_text: [["Priya", "4"]] } },
    ],
  },
  payment: {
    name: "yneet_parent_plan_ending",
    language: "en",
    category: "UTILITY",
    components: [
      { type: "BODY", text: "Hello, this is YNeet. {{1}}'s YNeet {{2}} ends on {{3}}. In the last 7 days: {{4}} study days and {{5}} tests. To continue without a break, tap below to see the progress and pay safely. No login is needed. Thank you.", example: { body_text: [["Priya", "free trial", "5 Dec", "4", "6"]] } },
      { type: "BUTTONS", buttons: [{ type: "URL", text: "See progress & pay", url: "https://app.yneet.in/pay/{{1}}", example: ["https://app.yneet.in/pay/65f1a2b3c4d5e6f708192a3b.abcdEFGH12345678"] }] },
    ],
  },
};

async function graph(path, { method = "GET", body } = {}) {
  const res = await fetch(`${GRAPH}/${path}`, {
    method,
    headers: { Authorization: `Bearer ${process.env.WA_TOKEN}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.error) throw new Error(j.error?.error_user_msg || j.error?.message || `WhatsApp API ${res.status}`);
  return j;
}

// name → status (APPROVED / PENDING / REJECTED / missing), cached 30 minutes.
let statusCache = { at: 0, map: {} };
export async function templateStatuses(force = false) {
  if (!force && Date.now() - statusCache.at < 30 * 60e3) return statusCache.map;
  const map = {};
  for (const t of Object.values(TEMPLATES)) {
    const j = await graph(`${WABA()}/message_templates?name=${t.name}&fields=name,status,language,rejected_reason`);
    const hit = (j.data || []).find((x) => x.name === t.name && x.language === t.language);
    map[t.name] = hit ? { status: hit.status, reason: hit.rejected_reason || "" } : { status: "missing" };
  }
  statusCache = { at: Date.now(), map };
  return map;
}

// Submit any template Meta doesn't have yet. Safe to call on every start.
export async function ensureParentTemplates() {
  if (!waConfigured()) return null;
  const map = await templateStatuses(true);
  for (const t of Object.values(TEMPLATES)) {
    if (map[t.name]?.status !== "missing") continue;
    try {
      const r = await graph(`${WABA()}/message_templates`, { method: "POST", body: t });
      map[t.name] = { status: r.status || "PENDING" };
      console.log(`Parent alerts: template ${t.name} submitted to Meta (${map[t.name].status})`);
    } catch (e) {
      map[t.name] = { status: "error", reason: e.message };
      console.warn(`Parent alerts: could not submit template ${t.name} — ${e.message}`);
    }
  }
  statusCache = { at: Date.now(), map };
  console.log(`Parent alerts: templates ${Object.entries(map).map(([n, s]) => `${n}=${s.status}${s.reason ? ` (${s.reason})` : ""}`).join(", ")}`);
  return map;
}

// Numbers that replied STOP to the WhatsApp bot (same number) — never message them.
// WA-bot GET /internal/optouts, shared key OPTOUT_SHARE_KEY; cached 30 minutes.
let optCache = { at: 0, set: new Set() };
export async function optedOut(phone) {
  const url = process.env.WA_BOT_URL, key = process.env.OPTOUT_SHARE_KEY;
  if (url && key && Date.now() - optCache.at > 30 * 60e3) {
    try {
      const r = await fetch(`${url.replace(/\/$/, "")}/internal/optouts?product=yneet`, { headers: { "x-optout-key": key }, signal: AbortSignal.timeout(15000) });
      if (r.ok) optCache = { at: Date.now(), set: new Set((await r.json()).phones || []) };
    } catch { /* keep the last list */ }
  }
  return optCache.set.has(normalizePhone(phone));
}

// The number messages are sent FROM (the Raise Academy bot). Meta rejects a template sent to
// itself with "(#100) Invalid parameter", which is what test accounts on this number got.
const OWN_NUMBERS = () => String(process.env.WA_OWN_NUMBERS || "9443424064").split(",").map((n) => normalizePhone(n)).filter(Boolean);
export const isOwnNumber = (phone) => OWN_NUMBERS().includes(normalizePhone(phone));

// Returns null (sends nothing) for numbers that opted out, and for our own number.
export async function send(kind, phone, bodyParams, buttonParam) {
  if (isOwnNumber(phone)) return null;
  if (await optedOut(phone)) return null;
  const t = TEMPLATES[kind];
  const components = [{ type: "body", parameters: bodyParams.map((text) => ({ type: "text", text: String(text).replace(/\s+/g, " ").trim().slice(0, 100) || "—" })) }];
  if (buttonParam) components.push({ type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: buttonParam }] });
  return graph(`${phoneId()}/messages`, {
    method: "POST",
    body: { messaging_product: "whatsapp", to: `91${normalizePhone(phone)}`, type: "template", template: { name: t.name, language: { code: t.language }, components } },
  });
}

const fmt = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

// What (if anything) to send this parent today. Pure, so it can be tested.
export function decide(student, st, now = Date.now()) {
  if (!st) return null;
  const p = st.plan || {};
  const endKey = p.endDate ? new Date(p.endDate).toISOString().slice(0, 10) : "";
  const endMs = p.endDate ? new Date(p.endDate).getTime() : 0;
  const payable = !p.free && !student.instituteId && endKey && student.parentPayWaFor !== endKey;
  if (payable && ((p.active && p.daysLeft <= 2) || (!p.active && now - endMs < 2 * DAY && now >= endMs))) {
    return { kind: "payment", endKey };
  }
  const lastAlert = student.lastInactiveWaSent ? new Date(student.lastInactiveWaSent).getTime() : 0;
  if (st.inactiveDays >= 3 && st.inactiveDays <= 30 && now - lastAlert > 7 * DAY - 3600e3) return { kind: "inactive" };
  return null;
}

export async function sendParentAlerts() {
  if (!waConfigured()) return { skipped: "WhatsApp not configured" };
  const statuses = await templateStatuses().catch((e) => { console.warn(`Parent alerts: template status — ${e.message}`); return statusCache.map; });
  const ok = (kind) => statuses[TEMPLATES[kind].name]?.status === "APPROVED";
  if (!ok("inactive") && !ok("payment")) { console.log("Parent alerts: waiting for Meta to approve the templates — nothing sent."); return { sent: 0, waiting: true }; }

  const students = await Student.find({ parentPhone: { $exists: true, $ne: "" } }).select("fullName parentPhone instituteId lastInactiveWaSent parentPayWaFor").lean();
  let sent = 0, failed = 0;
  for (let i = 0; i < students.length; i += 100) {
    const batch = students.slice(i, i + 100);
    let map = {};
    try { map = (await yneetPost("parent-status", { userIds: batch.map((s) => String(s._id)) })).students || {}; }
    catch (e) { console.warn(`Parent alerts: YNeet status failed — ${e.message}`); continue; }
    for (const s of batch) {
      const st = map[String(s._id)];
      const d = decide(s, st);
      if (!d || !ok(d.kind) || !normalizePhone(s.parentPhone)) continue;
      const name = st.firstName || s.fullName.split(" ")[0];
      try {
        if (d.kind === "payment") {
          const week = await yneetPost("parent-report", { userId: String(s._id) }).catch(() => null);
          const w = week?.stats || {};
          const token = String(st.payUrl || "").split("/pay/")[1];
          if (!token) continue;
          await send("payment", s.parentPhone, [name, st.plan.trial ? "free trial" : "plan", fmt(st.plan.endDate), w.activeDays ?? 0, w.tests ?? 0], token);
          await Student.updateOne({ _id: s._id }, { $set: { parentPayWaFor: d.endKey } });
        } else {
          await send("inactive", s.parentPhone, [name, st.inactiveDays]);
          await Student.updateOne({ _id: s._id }, { $set: { lastInactiveWaSent: new Date() } });
        }
        sent++;
        await new Promise((r) => setTimeout(r, 300));
      } catch (e) {
        failed++;
        console.warn(`Parent alerts: ${d.kind} for ${s.fullName} failed — ${e.message}`);
      }
    }
  }
  console.log(`Parent alerts: ${sent} sent, ${failed} failed, ${students.length} parents checked.`);
  return { sent, failed, checked: students.length };
}

function msUntilNextRun(now = new Date()) {
  const next = new Date(now);
  next.setUTCHours(0, RUN_AT_UTC_MIN, 0, 0);
  if (next <= now) next.setUTCDate(next.getUTCDate() + 1);
  return next - now;
}

export function startParentAlertsJob() {
  if (!waConfigured()) return;
  setTimeout(() => ensureParentTemplates().catch((e) => console.warn(`Parent alerts: templates — ${e.message}`)), 40 * 1000);
  const schedule = () => setTimeout(async () => {
    await sendParentAlerts().catch((e) => console.warn("Parent alerts job failed:", e.message));
    schedule();
  }, msUntilNextRun());
  schedule();
}
