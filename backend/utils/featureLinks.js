import express from "express";
import mongoose from "mongoose";
import { yneetPost } from "./yneetSync.js";

// Tracked links for feature tips and teacher promos:
//   https://raiseacademy-production.up.railway.app/api/go/<topic>?s=<source>&r=<ref>
// logs one FeatureClick, then redirects to the page with UTM tags, so the weekly
// growth summary can show which message brought clicks and sign-ups.
//   s  se = student email · sw = student WhatsApp · pw = parent WhatsApp
//      te = ClassCoach teacher email · tw = ClassCoach teacher WhatsApp
//      fe/fw = FlyStudies promo to YNeet students (email/WhatsApp) · ce/cw = to ClassCoach teachers
//      cf = text a ClassCoach teacher forwarded to a batch WhatsApp group
//   FlyStudies links can also start at https://www.flystudies.com/go/fs_<topic>?s=..&r=.. (forwards here)
//   r  student id (refer link) or t<teacherId> (sign-ups credited to that teacher)

const KEEP = 400 * 24 * 3600;
const featureClickSchema = new mongoose.Schema({
  topic: { type: String, index: true },
  src: { type: String, default: "" },
  ref: { type: String, default: "" },
  at: { type: Date, default: Date.now, index: { expireAfterSeconds: KEEP } },
});
export const FeatureClick = mongoose.models.FeatureClick || mongoose.model("FeatureClick", featureClickSchema);

const Y = "https://www.yneet.in";
const CC = "https://www.classcoach.in";
const FS = "https://www.flystudies.com";
export const TOPICS = {
  home: `${Y}/`,
  register: `${Y}/register`,
  books: `${Y}/neet-pyq-books`,
  predictor: `${Y}/neet-college-predictor`,
  rank: `${Y}/neet-rank-predictor`,
  compare: `${Y}/neet-compare-colleges`,
  registration: `${Y}/neet-registration`,
  tools: `${Y}/neet-tools`,
  weightage: `${Y}/neet-chapter-wise-weightage`,
  institutes: `${Y}/institutes`,
  widgets: `${Y}/neet-question-widget`,
  wpplugin: "https://wordpress.org/plugins/raise-academy-medical-exam-widgets/",
  partner: `${CC}/yneet`,
  career: `${CC}/career`,
  refer: `${Y}/register`, // replaced by the student's own invite link
  // FlyStudies (weekly study-abroad messages: utils/flystudiesPromo.js here, classcoach lib/flystudiesPromo.js, WA-bot src/ccFlyPromo.js)
  fs_home: `${FS}/`,
  fs_cost: `${FS}/cheapest-countries-to-study-abroad-for-indian-students`,
  fs_compare: `${FS}/compare`,
  fs_docs: `${FS}/answers/study-abroad-document-checklist`,
  fs_sop: `${FS}/answers/free-sop-checker`,
  fs_app: `${FS}/answers/best-study-abroad-app-for-indian-students`,
  fs_blog: `${FS}/blog`,
  fs_timeline: `${FS}/blog/study-abroad-timeline-12-months`,
  fs_consultant: `${FS}/answers/software-for-study-abroad-consultants`,
};
const SRC = { se: ["yneet_tips", "email"], sw: ["yneet_tips", "whatsapp"], pw: ["yneet_parent_tips", "whatsapp"], te: ["classcoach", "email"], tw: ["classcoach", "whatsapp"], fe: ["yneet", "email"], fw: ["yneet", "whatsapp"], ce: ["classcoach", "email"], cw: ["classcoach", "whatsapp"], cf: ["classcoach", "whatsapp_forward"] };

const base = () => (process.env.PUBLIC_API_URL || "https://raiseacademy-production.up.railway.app/api").replace(/\/$/, "");
// Link to put in a message. For WhatsApp URL buttons, the part after /go/ is the button's variable.
export const goUrl = (topic, src, ref = "") => `${base()}/go/${goSuffix(topic, src, ref)}`;
export const goSuffix = (topic, src, ref = "") => `${topic}?s=${src}${ref ? `&r=${encodeURIComponent(ref)}` : ""}`;

function withUtm(url, topic, src, ref) {
  if (!/yneet\.in|classcoach\.in|flystudies\.com/.test(url)) return url;
  const [source, medium] = SRC[src] || ["yneet_tips", "other"];
  const u = new URL(url);
  u.searchParams.set("utm_source", source);
  u.searchParams.set("utm_medium", medium);
  // Teacher links keep utm_campaign=t<id>, which credits sign-ups to that teacher.
  u.searchParams.set("utm_campaign", /^fs_/.test(topic) ? "weekly_flystudies" : /^t\d+$/.test(ref) ? ref : `tip_${topic}`);
  u.searchParams.set("utm_content", topic);
  return u.toString();
}

export const goRoutes = express.Router();
// /api/go/ with no topic (WhatsApp's link checks hit the button's base URL): send to the home page, not a 404.
goRoutes.get("/", (req, res) => res.redirect(302, TOPICS.home));
goRoutes.get("/:topic", async (req, res) => {
  const topic = String(req.params.topic || "").toLowerCase();
  const src = String(req.query.s || "").slice(0, 4);
  const ref = String(req.query.r || "").slice(0, 40);
  let url = TOPICS[topic] || TOPICS.home;
  if (topic === "refer" && /^[a-f0-9]{24}$/i.test(ref)) {
    try {
      const st = (await yneetPost("parent-status", { userIds: [ref] })).students?.[ref];
      if (st?.referralUrl) url = st.referralUrl;
    } catch { /* fall back to sign-up page */ }
  }
  FeatureClick.create({ topic: TOPICS[topic] ? topic : "unknown", src, ref }).catch(() => {});
  res.redirect(302, topic === "refer" ? url : withUtm(url, topic, src, ref));
});
