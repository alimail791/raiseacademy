import crypto from "crypto";
import bcrypt from "bcryptjs";
import CollegeCutoff from "../models/CollegeCutoff.js";
import PredictorLead from "../models/PredictorLead.js";
import CounsellingInstitute from "../models/CounsellingInstitute.js";
import { buildCutoffRows } from "../utils/cutoffImport.js";
import { summariseQuota } from "../utils/cutoffPages.js";
import { swrCache } from "../utils/swrCache.js";
import { sendWhatsAppOtp } from "../utils/whatsappOtp.js";
import { normalizePhone, waConfigured } from "../utils/parentWhatsApp.js";
import { yneetPost } from "../utils/yneetSync.js";
import { sendEmail } from "../utils/sendEmail.js";

// ───────── NEET College Predictor ─────────
// Free: results after the student confirms a WhatsApp number (the lead).
// Paid (₹299): full choice-filling report.

export const QUOTAS = {
  AIQ: "All India Quota (MCC)",
  TN: "Tamil Nadu", AP: "Andhra Pradesh", TS: "Telangana", KL: "Kerala", KA: "Karnataka",
  UP: "Uttar Pradesh", MH: "Maharashtra", BR: "Bihar", RJ: "Rajasthan", DL: "Delhi", PB: "Punjab", GJ: "Gujarat", MP: "Madhya Pradesh", JH: "Jharkhand", WB: "West Bengal",
};
export const REPORT_PRICE = Number(process.env.PREDICTOR_REPORT_PRICE || 299);

// NEET counselling plans. Each higher plan includes everything below it; a student
// who already bought a plan pays only the difference to upgrade.
export const PLANS = {
  report: { name: "Choice-filling report", price: REPORT_PRICE, rank: 1,
    includes: ["Every college you can get, in the right choice-filling order", "AIQ and your home state, with closing ranks and seat types", "Printable PDF"] },
  mcc: { name: "Report + MCC round support", price: Number(process.env.COUNSELLING_MCC_PRICE || 1999), rank: 2,
    includes: ["Everything in the report", "WhatsApp support through every MCC (All India Quota) round", "Help with registration, choice filling, upgrades and reporting"] },
  full: { name: "Complete counselling", price: Number(process.env.COUNSELLING_FULL_PRICE || 4999), rank: 3,
    includes: ["Everything in MCC support", "WhatsApp support through your home-state rounds too", "Priority replies, documents checklist and round-by-round updates"] },
};
const planRank = (p) => PLANS[p]?.rank || 0;
const currentPlan = (lead) => lead.plan || (lead.paid ? "report" : "");
export const INSTITUTE_SEAT_PRICE = Number(process.env.COUNSELLING_INSTITUTE_SEAT_PRICE || 199);
export const INSTITUTE_MIN_SEATS = Number(process.env.COUNSELLING_INSTITUTE_MIN_SEATS || 10);
const plansForClient = () => Object.entries(PLANS).map(([key, p]) => ({ key, name: p.name, price: p.price, includes: p.includes }));
const waLink = (phone, text) => `https://wa.me/91${phone}?text=${encodeURIComponent(text)}`;
const FREE_LIMIT = 40; // colleges shown on the free results page
const ADMIN_ALERT_EMAIL = process.env.ADMIN_ALERT_EMAIL || "alimail791@gmail.com";
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// Chance bands, by student rank ÷ last year's closing rank (or marks above the lowest mark).
const SAFE = 0.85, REACH = 1.15;
const SAFE_MARKS = 10, REACH_MARKS = 5;
export const ELIGIBILITY = {
  TN_GOVT_SCHOOL: "Tamil Nadu government school student (7.5% quota)",
  KA_KANNADA: "Karnataka: studied Class 1–10 in Kannada medium",
  KA_RURAL: "Karnataka: studied Class 1–10 in a rural area",
  KA_KK: "Karnataka: Kalyana-Karnataka (Hyderabad-Karnataka, Article 371J) candidate",
  AP_AU: "Andhra Pradesh: Andhra University (AU) local area",
  AP_SVU: "Andhra Pradesh: Sri Venkateswara University (SVU) local area",
  FEMALE: "Female candidate (women-only seats)",
  MH_HILLY: "Maharashtra: Hilly Area candidate",
  RJ_TSP: "Rajasthan: Scheduled Area (TSP) resident",
  PB_BACKWARD: "Punjab: Backward Area candidate",
  PB_BORDER: "Punjab: Border Area candidate",
  GJ_AMD_LOCAL: "Gujarat: Ahmedabad Municipal Corporation area (local quota)",
  GJ_SURAT_LOCAL: "Gujarat: Surat Municipal Corporation area (local quota)",
  MP_GOVT_SCHOOL: "Madhya Pradesh: government school student (govt-school reservation)",
  JH_PTG: "Jharkhand: Primitive Tribal Group (PVTG) candidate",
};
// Seats can need several groups at once ("KA_KK+KA_RURAL"): allow every combination
// of the groups the student ticked, joined in sorted order.
const eligibleGroups = (list = []) => {
  const xs = [...new Set(list)].sort();
  const out = [null, ""];
  for (let mask = 1; mask < 1 << xs.length; mask++) out.push(xs.filter((_, i) => mask & (1 << i)).join("+"));
  return out;
};
const bandOfScore = (score, lowest, laterLowest, strayOnly) => {
  if (strayOnly) return score >= lowest ? "reach" : null;
  if (score >= lowest + SAFE_MARKS) return "safe";
  if (score >= lowest) return "likely";
  if (score >= lowest - REACH_MARKS || (laterLowest && score >= laterLowest)) return "reach";
  return null;
};
// Seats filled only in a stray round, or that went past the regular closing rank in the
// stray round, can still be "reach" up to the stray-round closing rank.
const bandOf = (rank, closing, stray, strayOnly) => {
  if (strayOnly) return rank <= closing ? "reach" : null;
  if (rank <= closing * SAFE) return "safe";
  if (rank <= closing) return "likely";
  if (rank <= Math.max(closing * REACH, stray || 0)) return "reach";
  return null;
};

// Latest year + latest imported round per quota (cached briefly).
let datasetCache = { at: 0, value: null };
export async function latestDatasets(force = false) {
  if (!force && datasetCache.value && Date.now() - datasetCache.at < 5 * 60 * 1000) return datasetCache.value;
  const agg = await CollegeCutoff.aggregate([
    { $group: { _id: { quota: "$quota", year: "$year", round: "$round" }, rows: { $sum: 1 }, openRows: { $sum: { $cond: ["$openToAll", 1, 0] } }, courses: { $addToSet: "$course" }, categories: { $addToSet: "$category" }, rankType: { $first: "$rankType" } } },
    { $sort: { "_id.year": -1, "_id.round": -1 } },
  ]);
  const out = {};
  for (const g of agg) {
    const q = g._id.quota;
    if (out[q]) {
      // An older year can fill in categories the latest year doesn't have yet (e.g. a
      // state whose new data covers only open seats). Those rows keep their own year.
      const missing = g.categories.filter((c) => !out[q].ownCategories.includes(c) && !(out[q].fallback?.categories || []).includes(c));
      if (missing.length && g._id.year < out[q].year && !out[q].fallback) {
        out[q].fallback = { year: g._id.year, round: g._id.round, categories: missing.sort() };
        out[q].categories = [...new Set([...out[q].categories, ...missing])].sort();
      }
      continue;
    }
    out[q] = { ownCategories: g.categories, quota: q, name: QUOTAS[q] || q, year: g._id.year, round: g._id.round, rows: g.rows, openRows: g.openRows, courses: g.courses.sort(), categories: g.categories.sort(), rankType: g.rankType };
  }
  datasetCache = { at: Date.now(), value: out };
  return out;
}
// New cutoff data: rebuild the dataset now and the public cutoff pages in the background.
const clearCache = () => { datasetCache = { at: 0, value: null }; cutoffPagesCache.invalidate(); };

// GET /api/predictor/cutoff-pages — every live quota's cutoff summary for the
// public /neet-cutoff/<state> pages on www.yneet.in (fetched at website build time).
// Building this takes ~6s, so it is served from a stale-while-revalidate cache
// (warmed at startup) instead of making a visitor wait for the rebuild.
export const cutoffPagesCache = swrCache(async () => {
  const sets = await latestDatasets();
  const codes = Object.keys(QUOTAS).filter((code) => sets[code]);
  const summaries = await Promise.all(codes.map(async (code) => {
    const d = sets[code];
    const rows = await CollegeCutoff.find({ quota: code, year: d.year, round: d.round }).lean();
    return summariseQuota({ quota: code, name: QUOTAS[code], year: d.year, round: d.round, rankType: d.rankType }, rows);
  }));
  return summaries.filter(Boolean);
}, 60 * 60 * 1000);

export const cutoffPages = async (req, res, next) => {
  try {
    const states = await cutoffPagesCache.get();
    res.set("Cache-Control", "public, max-age=1800");
    // ?state=<slug>: just that quota (the cutoff widget on other websites).
    const one = String(req.query.state || "").toLowerCase();
    res.json({ states: one ? states.filter((c) => c.slug === one) : states });
  } catch (e) { next(e); }
};

// GET /api/predictor/meta
export const meta = async (req, res, next) => {
  try {
    const sets = await latestDatasets();
    res.json({
      quotas: Object.entries(QUOTAS).map(([code, name]) => ({ code, name, live: !!sets[code], ...(sets[code] && { year: sets[code].year, round: sets[code].round, rankType: sets[code].rankType, categories: sets[code].categories, courses: sets[code].courses }) })),
      reportPrice: REPORT_PRICE,
      plans: plansForClient(),
      institute: { pricePerSeat: INSTITUTE_SEAT_PRICE, minSeats: INSTITUTE_MIN_SEATS },
    });
  } catch (e) { next(e); }
};

const cleanInput = (b = {}) => {
  const course = String(b.course || "MBBS").toUpperCase() === "BDS" ? "BDS" : "MBBS";
  const category = String(b.category || "OPEN").toUpperCase().replace(/[^A-Z-]/g, "") || "OPEN";
  const stateCategory = String(b.stateCategory || "").toUpperCase().replace(/[^A-Z-]/g, "");
  const homeState = QUOTAS[String(b.homeState || "").toUpperCase()] ? String(b.homeState).toUpperCase() : "";
  const air = parseInt(b.air, 10);
  const stateRank = parseInt(b.stateRank, 10);
  const score = parseInt(b.score, 10);
  const elig = Array.isArray(b.eligibility) ? b.eligibility.filter((e) => ELIGIBILITY[e]) : [];
  return {
    course, category, stateCategory, homeState, eligibility: elig,
    air: air > 0 ? air : undefined,
    stateRank: stateRank > 0 ? stateRank : undefined,
    score: score > 0 && score <= 720 ? score : undefined,
  };
};

// Most competitive first: rank-based quotas by closing rank (low = hard), mark-based by
// lowest mark (high = hard); rank-based quotas listed before mark-based ones.
const harderFirst = (a, b) => {
  const sa = a.rankType === "SCORE", sb = b.rankType === "SCORE";
  if (sa !== sb) return sa ? 1 : -1;
  return sa ? b.closingRank - a.closingRank : a.closingRank - b.closingRank;
};

// Which seats to list first: 0 = home-state quota and AIQ merit seats (govt + private
// merit), 1 = other states' merit seats open to all (deemed, private open), 2 = paid
// management / NRI / institutional seats (lakhs a year; only for families who can pay).
const MGMT = /management|\bnri\b|institutional|\bmgmt\b|paid seat/i;
export const seatTier = (r, homeState) => {
  if (MGMT.test(r.seatType || "")) return 2;
  if (r.quota === homeState) return 0;
  if (r.quota === "AIQ" && !/deemed/i.test(r.collegeType || "")) return 0;
  return 1;
};

// Core matching. Returns every matching college bucket, best colleges first.
export async function predict(input) {
  const sets = await latestDatasets();
  const notes = [];
  const used = [];
  const or = [];
  for (const s of Object.values(sets)) {
    if (!s.courses.includes(input.course)) continue;
    const home = s.quota === input.homeState;
    if (!home && !s.openRows) continue; // nothing in this quota for out-of-state students
    if (s.rankType === "STATE" && !home) continue; // other states' rank lists: the student has no rank there
    const myRank = s.rankType === "SCORE" ? input.score : s.rankType === "STATE" ? input.stateRank : input.air;
    if (!myRank) {
      if (s.rankType === "SCORE") notes.push(home ? `Add your NEET score to see ${s.name} colleges.` : `Add your NEET score to also see ${s.name} management-quota colleges.`);
      else if (s.rankType === "STATE") notes.push(`Add your ${s.quota === "KL" ? "KEAM" : `${s.name} state merit`} rank to see ${s.name} colleges.`);
      else notes.push(`Add your NEET All India Rank to see ${s.name} colleges.`);
      continue;
    }
    const cat = s.quota === "AIQ" ? input.category : (input.stateCategory || input.category);
    if (home && s.quota !== "AIQ" && !s.categories.includes(cat)) notes.push(`Choose your ${s.name} community/category to include reserved seats.`);
    const cats = [...new Set(["OPEN", cat])];
    const reachOr = s.rankType === "SCORE"
      ? [{ closingRank: { $lte: myRank + REACH_MARKS } }, { strayClosingRank: { $lte: myRank } }]
      : [{ closingRank: { $gte: Math.floor(myRank / REACH) } }, { strayClosingRank: { $gte: myRank } }];
    const clause = { quota: s.quota, year: s.year, round: s.round, course: input.course, category: { $in: cats }, eligibility: { $in: eligibleGroups(input.eligibility) }, $or: reachOr };
    if (!home) clause.openToAll = true;
    or.push(clause);
    used.push({ quota: s.quota, name: s.name, year: s.year, round: s.round, rankType: s.rankType, home });
    if (home && s.fallback?.categories.includes(cat)) {
      or.push({ ...clause, year: s.fallback.year, round: s.fallback.round, category: cat });
      used.push({ quota: s.quota, name: `${s.name} ${cat}`, year: s.fallback.year, round: s.fallback.round, rankType: s.rankType, home });
    }
  }
  if (!or.length) return { results: [], used, notes };

  const rows = await CollegeCutoff.find({ $or: or }).lean();
  // Keep the best bucket per college + quota + seat type (a reserved-category student
  // may qualify through both OPEN and their own category — show whichever is easier).
  const best = new Map();
  for (const r of rows) {
    const myRank = r.rankType === "SCORE" ? input.score : r.rankType === "STATE" ? input.stateRank : input.air;
    const band = r.rankType === "SCORE" ? bandOfScore(myRank, r.closingRank, r.strayClosingRank, r.strayOnly) : bandOf(myRank, r.closingRank, r.strayClosingRank, r.strayOnly);
    if (!band) continue;
    const key = [r.quota, r.college.toLowerCase(), r.seatType.toLowerCase(), r.eligibility || ""].join("|");
    const prev = best.get(key);
    const order0 = { safe: 2, likely: 1, reach: 0 };
    const easier = (a, b) => (a.rankType === "SCORE" ? a.closingRank < b.closingRank : a.closingRank > b.closingRank);
    if (!prev || order0[band] > order0[prev.band] || (band === prev.band && easier(r, prev))) best.set(key, { ...r, band, myRank });
  }
  const results = [...best.values()]
    .sort((a, b) => seatTier(a, input.homeState) - seatTier(b, input.homeState) || harderFirst(a, b))
    .map((r) => ({
      college: r.college, collegeState: r.collegeState, collegeType: r.collegeType, course: r.course,
      quota: r.quota, quotaName: QUOTAS[r.quota] || r.quota, seatType: r.seatType, category: r.category,
      closingRank: r.closingRank, openingRank: r.openingRank, strayClosingRank: r.strayClosingRank, strayOnly: !!r.strayOnly, rankType: r.rankType, eligibility: r.eligibility || "", seats: r.seats, annualFee: r.annualFee,
      year: r.year, round: r.round, band: r.band,
    }));
  return { results, used, notes };
}

const counts = (results) => results.reduce((c, r) => ({ ...c, [r.band]: (c[r.band] || 0) + 1 }), { safe: 0, likely: 0, reach: 0 });

export const leadByToken = async (token) => (token ? PredictorLead.findOne({ token: String(token), verified: true }) : null);

// POST /api/predictor/predict { air, stateRank?, score?, category, stateCategory?, homeState, course, token? }
export const runPredict = async (req, res, next) => {
  try {
    const input = cleanInput(req.body);
    if (!input.air && !input.stateRank && !input.score) return res.status(400).json({ message: "Enter your NEET All India Rank or NEET score" });
    const { results, used, notes } = await predict(input);
    const lead = await leadByToken(req.body?.token);
    if (lead) {
      Object.assign(lead, { air: input.air, stateRank: input.stateRank, score: input.score, category: input.category, stateCategory: input.stateCategory, homeState: input.homeState, course: input.course, eligibility: input.eligibility });
      lead.searches = (lead.searches || 0) + 1;
      await lead.save();
    }
    const paidSeats = results.filter((r) => seatTier(r, input.homeState) === 2).length;
    const base = { counts: counts(results), total: results.length, paidSeats, used, notes, reportPrice: REPORT_PRICE };
    if (!lead) {
      // Teaser: numbers only, plus the single best match as a hook.
      return res.json({ ...base, locked: true, preview: results.slice(0, 1).map((r) => ({ college: r.college, quotaName: r.quotaName, band: r.band })) });
    }
    res.json({ ...base, locked: false, paid: lead.paid, plan: currentPlan(lead), plans: plansForClient(), results: results.slice(0, FREE_LIMIT), more: Math.max(0, results.length - FREE_LIMIT) });
  } catch (e) { next(e); }
};

// ───────── WhatsApp number (lead) ─────────

// Free tools (photo resizer, registration guide) reuse this same lead + OTP flow
// and tag the lead with the alert the student asked for.
const ALERTS = new Set(["neet-registration", "pyq-booklets"]);
const addAlert = (lead, alert) => {
  const a = String(alert || "");
  if (ALERTS.has(a) && !lead.alerts?.includes(a)) lead.alerts = [...(lead.alerts || []), a];
};

// POST /api/predictor/otp/send { phone, name? }
export const sendOtp = async (req, res, next) => {
  try {
    const phone = normalizePhone(req.body?.phone);
    if (!phone) return res.status(400).json({ message: "Enter a valid 10-digit WhatsApp number" });
    const name = String(req.body?.name || "").trim().slice(0, 80);
    const utm = String(req.body?.utm || "").slice(0, 120);
    let lead = await PredictorLead.findOne({ phone });
    if (!lead) lead = new PredictorLead({ phone, name, utm });
    else if (name) lead.name = name;
    addAlert(lead, req.body?.alert);

    // No WhatsApp sender configured (e.g. local dev): accept the number without a code.
    if (!waConfigured()) {
      lead.verified = true;
      lead.token = lead.token || crypto.randomBytes(24).toString("hex");
      await lead.save();
      return res.json({ verified: true, token: lead.token, paid: lead.paid });
    }
    if (lead.otpExpires && lead.otpExpires.getTime() - 9 * 60 * 1000 > Date.now() - 30 * 1000) {
      return res.status(429).json({ message: "Please wait 30 seconds before asking for another code" });
    }
    const code = crypto.randomInt(100000, 999999).toString();
    lead.otpHash = await bcrypt.hash(code, 8);
    lead.otpExpires = new Date(Date.now() + 10 * 60 * 1000);
    lead.otpAttempts = 0;
    await lead.save();
    await sendWhatsAppOtp(phone, code);
    res.json({ sent: true });
  } catch (e) { next(e); }
};

// POST /api/predictor/otp/verify { phone, code }
export const verifyOtp = async (req, res, next) => {
  try {
    const phone = normalizePhone(req.body?.phone);
    const code = String(req.body?.code || "").trim();
    const lead = phone && (await PredictorLead.findOne({ phone }));
    if (!lead?.otpHash) return res.status(400).json({ message: "Ask for a code first" });
    if (lead.otpExpires < new Date()) return res.status(400).json({ message: "Code expired — ask for a new one" });
    if (lead.otpAttempts >= 5) return res.status(429).json({ message: "Too many tries — ask for a new code" });
    if (!(await bcrypt.compare(code, lead.otpHash))) {
      lead.otpAttempts += 1;
      await lead.save();
      return res.status(400).json({ message: "Wrong code" });
    }
    lead.verified = true;
    lead.verifiedAt = new Date();
    lead.otpHash = undefined;
    lead.token = lead.token || crypto.randomBytes(24).toString("hex");
    addAlert(lead, req.body?.alert);
    await lead.save();
    res.json({ verified: true, token: lead.token, paid: lead.paid });
  } catch (e) { next(e); }
};

// POST /api/predictor/alerts { token, alert } — a number already confirmed
// (e.g. via the College Predictor) signs up for another alert without a new OTP.
export const addAlertByToken = async (req, res, next) => {
  try {
    const lead = await leadByToken(req.body?.token);
    if (!lead) return res.status(401).json({ message: "Confirm your WhatsApp number first" });
    addAlert(lead, req.body?.alert);
    await lead.save();
    res.json({ ok: true, phone: lead.phone.replace(/^(\d{2})\d{5}/, "$1•••••") });
  } catch (e) { next(e); }
};

// ───────── Counselling plans (₹299 report / ₹1,999 MCC support / ₹4,999 complete) ─────────

// POST /api/predictor/report/order { token, plan? = "report" }
export const reportOrder = async (req, res, next) => {
  try {
    const lead = await leadByToken(req.body?.token);
    if (!lead) return res.status(401).json({ message: "Confirm your WhatsApp number first" });
    const plan = PLANS[req.body?.plan] ? req.body.plan : "report";
    const have = currentPlan(lead);
    if (planRank(have) >= planRank(plan)) return res.json({ paid: true, plan: have });
    const amount = PLANS[plan].price - (PLANS[have]?.price || 0); // upgrade: pay the difference
    const order = await yneetPost("razorpay/order", { amount: amount * 100, receipt: `pred_${Date.now()}`, notes: { kind: plan === "report" ? "predictor_report" : `counselling_${plan}`, phone: lead.phone } });
    Object.assign(lead, { orderId: order.orderId, orderPlan: plan, amount });
    await lead.save();
    res.json({ orderId: order.orderId, amount: order.amount, keyId: order.keyId, plan, rupees: amount, prefill: { name: lead.name, contact: lead.phone } });
  } catch (e) { next(e); }
};

// POST /api/predictor/report/verify { token, orderId, paymentId, signature }
export const reportVerify = async (req, res, next) => {
  try {
    const { token, orderId, paymentId, signature } = req.body || {};
    const lead = await leadByToken(token);
    if (!lead || !orderId || lead.orderId !== orderId) return res.status(400).json({ message: "Payment not found" });
    const plan = PLANS[lead.orderPlan] ? lead.orderPlan : "report";
    if (planRank(currentPlan(lead)) >= planRank(plan)) return res.json({ paid: true, plan: currentPlan(lead) });
    const r = await yneetPost("razorpay/verify", { orderId, paymentId, signature });
    if (r.valid !== true) return res.status(400).json({ message: "Payment could not be verified" });
    Object.assign(lead, { paid: true, plan, orderPlan: "", paymentId, paidAt: lead.paidAt || new Date() });
    lead.counselling.payments.push({ plan, orderId, paymentId, amount: lead.amount, paidAt: new Date() });
    if (plan !== "report" && !lead.counselling.status) lead.counselling.status = "new";
    await lead.save();
    const support = plan !== "report";
    const hello = `Hi ${lead.name || ""}, welcome to YNeet NEET counselling (${PLANS[plan].name}). I'll guide you through ${plan === "full" ? "the MCC and your state" : "the MCC"} counselling rounds. Please save this number.`;
    sendEmail({
      to: ADMIN_ALERT_EMAIL,
      subject: support ? `NEW COUNSELLING CLIENT (₹${PLANS[plan].price} ${PLANS[plan].name}) — ${lead.phone}` : `₹${REPORT_PRICE} College Predictor report bought — ${lead.phone}`,
      html: `<p>${support ? "<b>New counselling client — please send a WhatsApp welcome today.</b>" : "New paid College Predictor report."}</p><p>Plan: ${esc(PLANS[plan].name)} (paid ₹${esc(lead.amount)})<br>Name: ${esc(lead.name)}<br>WhatsApp: ${esc(lead.phone)}<br>AIR: ${esc(lead.air)} · State rank: ${esc(lead.stateRank || "-")} · Score: ${esc(lead.score || "-")}<br>Category: ${esc(lead.category)} · Home state: ${esc(QUOTAS[lead.homeState] || lead.homeState)} · ${esc(lead.course)}<br>Payment: ${esc(paymentId)}</p>${support ? `<p><a href="${waLink(lead.phone, hello)}">Open WhatsApp with a welcome message</a></p>` : ""}`,
    }).catch(() => {});
    res.json({ paid: true, plan });
  } catch (e) { next(e); }
};

// POST /api/predictor/report/redeem { token, code } — institute seat unlocks the report
export const reportRedeem = async (req, res, next) => {
  try {
    const lead = await leadByToken(req.body?.token);
    if (!lead) return res.status(401).json({ message: "Confirm your WhatsApp number first" });
    if (lead.paid) return res.json({ paid: true, plan: currentPlan(lead) });
    const code = String(req.body?.code || "").trim().toUpperCase();
    const inst = code && (await CounsellingInstitute.findOne({ code, paid: true }));
    if (!inst) return res.status(404).json({ message: "That institute code isn't valid. Check it with your institute." });
    if (!inst.redeemed.some((r) => r.phone === lead.phone)) {
      const upd = await CounsellingInstitute.updateOne(
        { _id: inst._id, $expr: { $lt: [{ $size: "$redeemed" }, "$seats"] } },
        { $push: { redeemed: { phone: lead.phone, at: new Date() } } }
      );
      if (!upd.modifiedCount) return res.status(409).json({ message: "All seats for this code are used. Ask your institute to add more." });
    }
    Object.assign(lead, { paid: true, plan: "report", instituteCode: code, paidAt: new Date() });
    await lead.save();
    res.json({ paid: true, plan: "report", institute: inst.name });
  } catch (e) { next(e); }
};

// ───────── Institute counselling (seats for a whole batch) ─────────

const seatCode = () => "RA-" + Array.from(crypto.randomBytes(6), (b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("");

// POST /api/predictor/institute/order { name, contactName, phone, email, city, seats }
export const instituteOrder = async (req, res, next) => {
  try {
    const b = req.body || {};
    const name = String(b.name || "").trim().slice(0, 120);
    const phone = normalizePhone(b.phone);
    const seats = parseInt(b.seats, 10);
    const email = String(b.email || "").trim().toLowerCase().slice(0, 120);
    if (name.length < 3) return res.status(400).json({ message: "Enter your institute's name" });
    if (!phone) return res.status(400).json({ message: "Enter a valid 10-digit WhatsApp number" });
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ message: "Check the email address" });
    if (!(seats >= INSTITUTE_MIN_SEATS && seats <= 2000)) return res.status(400).json({ message: `Choose between ${INSTITUTE_MIN_SEATS} and 2000 students` });
    const amount = seats * INSTITUTE_SEAT_PRICE;
    const order = await yneetPost("razorpay/order", { amount: amount * 100, receipt: `cinst_${Date.now()}`, notes: { kind: "counselling_institute", phone, seats: String(seats) } });
    const inst = await CounsellingInstitute.create({
      name, contactName: String(b.contactName || "").trim().slice(0, 80), phone, email, city: String(b.city || "").trim().slice(0, 80),
      seats, pricePerSeat: INSTITUTE_SEAT_PRICE, amount, orderId: order.orderId,
    });
    res.json({ id: inst._id, orderId: order.orderId, amount: order.amount, keyId: order.keyId, rupees: amount, prefill: { name: inst.contactName || name, contact: phone, email } });
  } catch (e) { next(e); }
};

// POST /api/predictor/institute/verify { id, orderId, paymentId, signature }
export const instituteVerify = async (req, res, next) => {
  try {
    const { id, orderId, paymentId, signature } = req.body || {};
    const inst = id && /^[a-f0-9]{24}$/.test(String(id)) ? await CounsellingInstitute.findById(id) : null;
    if (!inst || inst.orderId !== orderId) return res.status(400).json({ message: "Payment not found" });
    if (inst.paid) return res.json({ paid: true, code: inst.code, seats: inst.seats });
    const r = await yneetPost("razorpay/verify", { orderId, paymentId, signature });
    if (r.valid !== true) return res.status(400).json({ message: "Payment could not be verified" });
    Object.assign(inst, { paid: true, paidAt: new Date(), paymentId, code: seatCode() });
    await inst.save();
    const howTo = `<p>Your students open <a href="https://www.yneet.in/neet-college-predictor">www.yneet.in/neet-college-predictor</a>, enter their NEET rank, confirm their WhatsApp number and type the code <b>${esc(inst.code)}</b> to unlock their full choice-filling report.</p>`;
    if (inst.email) sendEmail({ to: inst.email, subject: `Your YNeet NEET counselling code: ${inst.code}`, html: `<p>Thank you, ${esc(inst.contactName || inst.name)}.</p><p>Code: <b>${esc(inst.code)}</b> · Seats: ${inst.seats}</p>${howTo}<p>We'll also support your coordinator on WhatsApp through the MCC and state counselling rounds.</p>` }).catch(() => {});
    sendEmail({
      to: ADMIN_ALERT_EMAIL, subject: `NEW INSTITUTE COUNSELLING: ${inst.name} — ${inst.seats} seats, ₹${inst.amount}`,
      html: `<p><b>New institute counselling order — welcome the coordinator on WhatsApp today.</b></p><p>${esc(inst.name)}${inst.city ? `, ${esc(inst.city)}` : ""}<br>Contact: ${esc(inst.contactName)} · ${esc(inst.phone)} · ${esc(inst.email)}<br>Seats: ${inst.seats} · Paid ₹${inst.amount} · Code ${esc(inst.code)}<br>Payment: ${esc(paymentId)}</p><p><a href="${waLink(inst.phone, `Hi ${inst.contactName || ""}, thank you for choosing YNeet NEET counselling for ${inst.name}. Your students' code is ${inst.code}. I'll support you here through the MCC and state rounds.`)}">Open WhatsApp with a welcome message</a></p>`,
    }).catch(() => {});
    res.json({ paid: true, code: inst.code, seats: inst.seats });
  } catch (e) { next(e); }
};

// GET /api/predictor/report?token=… — full list + choice-filling order (paid only)
export const getReport = async (req, res, next) => {
  try {
    const lead = await leadByToken(req.query.token);
    if (!lead) return res.status(401).json({ message: "Confirm your WhatsApp number first" });
    if (!lead.paid) return res.status(402).json({ message: "Report not purchased", price: REPORT_PRICE });
    const input = cleanInput(lead.toObject());
    const { results, used, notes } = await predict(input);
    // Choice-filling order: most desirable first. Reach colleges at the top (they cost
    // nothing to fill), then likely, then safe as the safety net — each by closing rank.
    const rankBand = { reach: 0, likely: 1, safe: 2 };
    const choiceOrder = [...results].sort((a, b) => rankBand[a.band] - rankBand[b.band] || harderFirst(a, b));
    const byQuota = {};
    for (const r of choiceOrder) (byQuota[r.quota] ||= { quota: r.quota, name: r.quotaName, items: [] }).items.push(r);
    res.json({
      student: { name: lead.name, phone: lead.phone, air: lead.air, stateRank: lead.stateRank, score: lead.score, category: lead.category, stateCategory: lead.stateCategory, homeState: lead.homeState, homeStateName: QUOTAS[lead.homeState] || "", course: lead.course, eligibility: lead.eligibility },
      counts: counts(results), total: results.length, used, notes,
      sections: Object.values(byQuota),
      generatedAt: new Date().toISOString(),
      plan: currentPlan(lead),
    });
  } catch (e) { next(e); }
};

// ───────── Admin ─────────

// POST /api/predictor/admin/import { csv, quota, year, round, rankType?, course?, openToAllDefault?, replace?, dryRun?, source? }
export const adminImport = async (req, res, next) => {
  try {
    const b = req.body || {};
    const quota = String(b.quota || "").toUpperCase();
    if (!QUOTAS[quota]) return res.status(400).json({ message: `Quota must be one of ${Object.keys(QUOTAS).join(", ")}` });
    const year = parseInt(b.year, 10), round = parseInt(b.round, 10) || 1;
    if (!(year >= 2015 && year <= 2100)) return res.status(400).json({ message: "Enter the counselling year" });
    if (!b.csv) return res.status(400).json({ message: "Attach a CSV file" });
    const rankType = ["STATE", "AIR", "SCORE"].includes(b.rankType) ? b.rankType : undefined;
    const course = b.course ? String(b.course).toUpperCase() : undefined;
    const { mode, rows, skipped, missing } = buildCutoffRows(b.csv, { quota, year, round, rankType, course, openToAllDefault: !!b.openToAllDefault, source: String(b.source || "").slice(0, 200) });
    if (missing?.length) return res.status(400).json({ message: `Could not find these columns: ${missing.join(", ")}` });
    if (!rows.length) return res.status(400).json({ message: "No usable rows found in the file" });

    const sample = rows.slice(0, 8);
    const summary = { mode, rows: rows.length, skipped, colleges: new Set(rows.map((r) => r.college.toLowerCase())).size, categories: [...new Set(rows.map((r) => r.category))].sort(), courses: [...new Set(rows.map((r) => r.course))].sort(), seatTypes: [...new Set(rows.map((r) => r.seatType).filter(Boolean))].sort().slice(0, 30), sample };
    if (b.dryRun) return res.json({ dryRun: true, ...summary });

    let removed = 0;
    if (b.replace !== false) removed = (await CollegeCutoff.deleteMany({ quota, year, round, course: { $in: summary.courses } })).deletedCount;
    await CollegeCutoff.insertMany(rows, { ordered: false });
    clearCache();
    res.json({ imported: rows.length, removed, ...summary });
  } catch (e) { next(e); }
};

// GET /api/predictor/admin/summary
export const adminSummary = async (req, res, next) => {
  try {
    const sets = await CollegeCutoff.aggregate([
      { $group: { _id: { quota: "$quota", year: "$year", round: "$round", course: "$course" }, rows: { $sum: 1 }, updatedAt: { $max: "$updatedAt" } } },
      { $sort: { "_id.quota": 1, "_id.year": -1, "_id.round": -1 } },
    ]);
    const [leads, verified, paid, paidLeads, insts] = await Promise.all([
      PredictorLead.countDocuments(), PredictorLead.countDocuments({ verified: true }), PredictorLead.countDocuments({ paid: true }),
      PredictorLead.find({ paid: true }, "instituteCode counselling.payments").lean(),
      CounsellingInstitute.find({ paid: true }, "amount").lean(),
    ]);
    // Older reports have no payment list: count them at the report price. Institute-code reports are paid by the institute.
    const studentRevenue = paidLeads.reduce((t, l) => t + (l.counselling?.payments?.length ? l.counselling.payments.reduce((x, p) => x + (p.amount || 0), 0) : l.instituteCode ? 0 : REPORT_PRICE), 0);
    const instituteRevenue = insts.reduce((t, i) => t + (i.amount || 0), 0);
    res.json({
      quotas: QUOTAS,
      datasets: sets.map((s) => ({ ...s._id, name: QUOTAS[s._id.quota] || s._id.quota, rows: s.rows, updatedAt: s.updatedAt })),
      leads: { total: leads, verified, paid, revenue: studentRevenue + instituteRevenue },
    });
  } catch (e) { next(e); }
};

// DELETE /api/predictor/admin/data { quota, year, round?, course? }
export const adminDelete = async (req, res, next) => {
  try {
    const { quota, year, round, course } = req.body || {};
    if (!quota || !year) return res.status(400).json({ message: "quota and year are required" });
    const q = { quota: String(quota).toUpperCase(), year: parseInt(year, 10) };
    if (round) q.round = parseInt(round, 10);
    if (course) q.course = String(course).toUpperCase();
    const r = await CollegeCutoff.deleteMany(q);
    clearCache();
    res.json({ removed: r.deletedCount });
  } catch (e) { next(e); }
};

// GET /api/predictor/admin/counselling — support clients + institutes
export const adminCounselling = async (req, res, next) => {
  try {
    const [students, institutes] = await Promise.all([
      PredictorLead.find({ plan: { $in: ["mcc", "full"] } }, "name phone air stateRank score category homeState course plan paidAt counselling").sort({ paidAt: -1 }).limit(1000).lean(),
      CounsellingInstitute.find({ paid: true }).sort({ paidAt: -1 }).limit(500).lean(),
    ]);
    const plansCount = await PredictorLead.aggregate([{ $match: { paid: true } }, { $group: { _id: { $ifNull: ["$plan", "report"] }, n: { $sum: 1 } } }]);
    res.json({
      plans: plansForClient(),
      counts: Object.fromEntries(plansCount.map((p) => [p._id || "report", p.n])),
      students: students.map((s) => ({ ...s, homeStateName: QUOTAS[s.homeState] || s.homeState, wa: waLink(s.phone, `Hi ${s.name || ""}, this is YNeet NEET counselling. `) })),
      institutes: institutes.map((i) => ({ ...i, used: i.redeemed.length, wa: waLink(i.phone, `Hi ${i.contactName || ""}, this is YNeet NEET counselling. `) })),
    });
  } catch (e) { next(e); }
};

// POST /api/predictor/admin/counselling/:kind/:id { status?, note? } — kind = student | institute
export const adminCounsellingUpdate = async (req, res, next) => {
  try {
    const { kind, id } = req.params;
    if (!/^[a-f0-9]{24}$/.test(id)) return res.status(400).json({ message: "Bad id" });
    const status = ["new", "active", "done"].includes(req.body?.status) ? req.body.status : null;
    const note = String(req.body?.note || "").trim().slice(0, 1000);
    const Model = kind === "institute" ? CounsellingInstitute : PredictorLead;
    const prefix = kind === "institute" ? "" : "counselling.";
    const update = {};
    if (status) update.$set = { [`${prefix}status`]: status };
    if (note) update.$push = { [`${prefix}notes`]: { at: new Date(), text: note } };
    if (!status && !note) return res.status(400).json({ message: "Nothing to update" });
    const r = await Model.updateOne({ _id: id }, update);
    if (!r.matchedCount) return res.status(404).json({ message: "Not found" });
    res.json({ ok: true });
  } catch (e) { next(e); }
};

// GET /api/predictor/admin/leads?format=csv
export const adminLeads = async (req, res, next) => {
  try {
    const leads = await PredictorLead.find({}, "-otpHash -token").sort({ createdAt: -1 }).limit(5000).lean();
    if (req.query.format === "csv") {
      const cols = ["createdAt", "name", "phone", "verified", "air", "stateRank", "score", "category", "homeState", "course", "searches", "paid", "plan", "paidAt", "utm", "alerts"];
      const cell = (v) => `"${String(Array.isArray(v) ? v.join(" ") : v ?? "").replace(/"/g, '""')}"`;
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", "attachment; filename=predictor-leads.csv");
      return res.send([cols.join(","), ...leads.map((l) => cols.map((c) => cell(l[c] instanceof Date ? l[c].toISOString() : l[c])).join(","))].join("\n"));
    }
    res.json({ leads });
  } catch (e) { next(e); }
};

// ───────── Bundled data ─────────
// On start-up, load the official cutoff files shipped in data/predictor/ for any
// quota + year that has no rows yet. Admin uploads always win (never overwritten).
const BUNDLED = [
  { file: "mcc_aiq_2026.csv", quota: "AIQ", year: 2026, round: 3, rankType: "AIR", source: "MCC 2026 allotments (rounds 1–3, stray)" },
  { file: "mcc_delhi_du_ip_2026.csv", quota: "DL", year: 2026, round: 3, rankType: "AIR", source: "MCC 2026 DU/IP University quota" },
  { file: "tn_2026.csv", quota: "TN", year: 2026, round: 2, rankType: "SCORE", source: "Tamil Nadu 2026 GQ / MQ / 7.5% allotments" },
  { file: "ka_2026.csv", quota: "KA", year: 2026, round: 2, rankType: "AIR", source: "KEA 2026 MBBS round 2 final allotment" },
  { file: "kl_2026.csv", quota: "KL", year: 2026, round: 3, rankType: "STATE", source: "KEAM 2026 MBBS/BDS phase 2 + 3 allotments" },
  { file: "mh_2026.csv", quota: "MH", year: 2026, round: 3, rankType: "AIR", source: "Maharashtra CET Cell 2026 MBBS/BDS CAP rounds 2 + 3" },
  { file: "br_2026.csv", quota: "BR", year: 2026, round: 3, rankType: "AIR", source: "BCECEB UGMAC 2026 round 2 allotment + official round 3 closing ranks" },
  { file: "rj_2026.csv", quota: "RJ", year: 2026, round: 3, rankType: "AIR", source: "Rajasthan NEET UG counselling 2026 rounds 2 + 3" },
  { file: "ts_2026.csv", quota: "TS", year: 2026, round: 2, rankType: "AIR", source: "KNRUHS 2026 MBBS CQ + MBBS/BDS MQ phase 2" },
  { file: "pb_2026.csv", quota: "PB", year: 2026, round: 3, rankType: "AIR", source: "BFUHS Punjab 2026 MBBS/BDS rounds 2 + 3" },
  { file: "gj_2026.csv", quota: "GJ", year: 2026, round: 4, rankType: "AIR", source: "ACPUGMEC Gujarat 2026 final institutewise admitted list" },
  { file: "mp_2026.csv", quota: "MP", year: 2026, round: 3, rankType: "AIR", source: "DME MP 2026 MBBS/BDS rounds 1–2 + mop-up" },
  { file: "jh_2026.csv", quota: "JH", year: 2026, round: 2, rankType: "STATE", source: "JCECEB 2026 MBBS/BDS state quota rounds 1–2 (CML rank)" },
  { file: "wb_2026.csv", quota: "WB", year: 2026, round: 4, rankType: "AIR", source: "WBMCC 2026 MBBS/BDS rounds 1–3 (retained seats) + online stray round" },
  { file: "ap_2026.csv", quota: "AP", year: 2026, round: 3, rankType: "AIR", source: "Dr NTR UHS 2026 MBBS CQ + MQ, BDS MQ (phase III)" },
  { file: "up_2026.csv", quota: "UP", year: 2026, round: 3, rankType: "AIR", source: "DGME UP 2026 MBBS rounds 1–3, open seats (published closing ranks)" },
  { file: "up_2025.csv", quota: "UP", year: 2025, round: 2, rankType: "AIR", source: "DGME UP 2025 govt MBBS rounds 1 + 2 category lists (used for EWS/OBC/SC/ST until 2026 lists are loaded)" },
];
export async function seedBundledCutoffs() {
  const { readFile } = await import("fs/promises");
  for (const b of BUNDLED) {
    try {
      if (await CollegeCutoff.exists({ quota: b.quota, year: b.year })) continue;
      const csv = await readFile(new URL(`../data/predictor/${b.file}`, import.meta.url), "utf8");
      const { rows } = buildCutoffRows(csv, b);
      if (rows.length) await CollegeCutoff.insertMany(rows, { ordered: false });
      console.log(`College Predictor: loaded ${rows.length} ${b.quota} ${b.year} cutoffs from ${b.file}`);
    } catch (e) {
      console.warn(`College Predictor: could not load ${b.file}:`, e.message);
    }
  }
  clearCache();
}
