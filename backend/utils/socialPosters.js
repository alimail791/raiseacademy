import mongoose from "mongoose";
import SocialPoster from "../models/SocialPoster.js";
import { ig, getAuth, igConfigured } from "./instagramReels.js";

// Posts the weekly promo posters (poster-bot in the YNeet repo) at their time to:
//   • Instagram — the same account as the daily Reels (IG_ACCESS_TOKEN)
//   • Facebook Page — FB_PAGE_ID + FB_PAGE_TOKEN, or, with an "EAA…" IG_ACCESS_TOKEN,
//     found automatically: the Page linked to that Instagram account (or FB_PAGE_ID).
// Each channel is tried up to 3 times; one failing doesn't stop the other.

const FB_GRAPH = "https://graph.facebook.com/v21.0";
const TICK_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 3;
const LATE_MS = 3 * 3600 * 1000; // first seen this long after its time → skip rather than post late

export const postersBucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: "posters" });
const publicBase = () => (process.env.PUBLIC_API_URL || "https://raiseacademy-production.up.railway.app/api").replace(/\/$/, "");
export const imageUrl = (p) => `${publicBase()}/social-posters/image/${p._id}.jpg`;

let page = null; // { id, name, token } cached for the process
export async function getPage() {
  if (page) return page;
  if (process.env.FB_PAGE_TOKEN && process.env.FB_PAGE_ID) {
    page = { id: process.env.FB_PAGE_ID, name: "", token: process.env.FB_PAGE_TOKEN };
    try { page.name = (await ig(`${FB_GRAPH}/${page.id}?fields=name`, { token: page.token })).name || ""; } catch { /* optional */ }
    return page;
  }
  const auth = igConfigured() ? await getAuth() : null;
  if (!auth || !/^EAA/.test(auth.token)) return null; // an Instagram Login token can't reach Facebook Pages
  const r = await ig(`${FB_GRAPH}/me/accounts?fields=id,name,access_token,instagram_business_account&limit=50`, { token: auth.token });
  const list = r.data || [];
  const hit = list.find((p) => process.env.FB_PAGE_ID && p.id === process.env.FB_PAGE_ID)
    || list.find((p) => p.instagram_business_account?.id === auth.userId)
    || (list.length === 1 ? list[0] : null);
  if (!hit?.access_token) throw new Error(`No Facebook Page found for this token (${list.length} Page(s) visible); set FB_PAGE_ID`);
  page = { id: hit.id, name: hit.name, token: hit.access_token };
  return page;
}
export const fbConfigured = () => !!(process.env.FB_PAGE_TOKEN && process.env.FB_PAGE_ID) || /^EAA/.test(process.env.IG_ACCESS_TOKEN || "");

async function stepInstagram(p, auth) {
  const c = p.instagram;
  if (!c.containerId) {
    c.containerId = (await ig(`/${auth.userId}/media`, { method: "POST", token: auth.token, body: { image_url: imageUrl(p), caption: p.caption } })).id;
    c.status = "posting"; await p.save();
  }
  const s = await ig(`/${c.containerId}?fields=status_code`, { token: auth.token });
  if (s.status_code && s.status_code === "IN_PROGRESS") return;
  if (s.status_code && s.status_code !== "FINISHED") throw new Error(`Processing ${s.status_code}`);
  const r = await ig(`/${auth.userId}/media_publish`, { method: "POST", token: auth.token, body: { creation_id: c.containerId } });
  c.postId = r.id; c.status = "posted"; c.postedAt = new Date(); c.error = "";
  try { c.permalink = (await ig(`/${r.id}?fields=permalink`, { token: auth.token })).permalink || ""; } catch { /* optional */ }
  await p.save();
  console.log(`Posters: Instagram posted ${p.key} ${c.permalink}`);
}

async function stepFacebook(p, pg) {
  const c = p.facebook;
  const r = await ig(`${FB_GRAPH}/${pg.id}/photos`, { method: "POST", token: pg.token, body: { url: imageUrl(p), caption: p.caption, published: true } });
  c.postId = r.post_id || r.id; c.status = "posted"; c.postedAt = new Date(); c.error = "";
  c.permalink = c.postId ? `https://www.facebook.com/${c.postId}` : "";
  await p.save();
  console.log(`Posters: Facebook posted ${p.key} ${c.permalink}`);
}

async function run(p, ch, fn) {
  const c = p[ch];
  try { await fn(); }
  catch (e) {
    c.attempts += 1; c.error = e.message.slice(0, 300); c.containerId = "";
    c.status = c.attempts >= MAX_ATTEMPTS ? "failed" : "pending";
    await p.save();
    console.warn(`Posters: ${ch} ${p.key} attempt ${c.attempts} failed — ${e.message}`);
  }
}

let running = false;
export async function tick() {
  if (running) return;
  running = true;
  try {
    const now = Date.now();
    const due = await SocialPoster.find({
      publishAt: { $lte: new Date(now) },
      $or: [{ "instagram.status": { $in: ["pending", "posting"] } }, { "facebook.status": { $in: ["pending", "posting"] } }],
    }).sort({ publishAt: 1 }).limit(5);
    for (const p of due) {
      const late = now - p.publishAt > LATE_MS;
      for (const ch of ["instagram", "facebook"]) {
        const c = p[ch];
        if (c.status === "pending" && !c.containerId && !c.attempts && late) { c.status = "skipped"; c.error = "Too late when first seen"; }
      }
      if (p.isModified()) await p.save();

      if (["pending", "posting"].includes(p.instagram.status)) {
        if (!igConfigured()) { p.instagram.status = "skipped"; p.instagram.error = "Instagram not connected"; await p.save(); }
        else await run(p, "instagram", async () => stepInstagram(p, await getAuth()));
      }
      if (p.facebook.status === "pending") {
        if (!fbConfigured()) { p.facebook.status = "skipped"; p.facebook.error = "Facebook Page not connected"; await p.save(); }
        else await run(p, "facebook", async () => {
          const pg = await getPage();
          if (!pg) throw new Error("Facebook Page not connected");
          await stepFacebook(p, pg);
        });
      }
    }
    // Images are only needed until both channels are done with them.
    const old = await SocialPoster.find({
      fileId: { $ne: null }, updatedAt: { $lt: new Date(now - 3 * 864e5) },
      "instagram.status": { $nin: ["pending", "posting"] }, "facebook.status": { $nin: ["pending", "posting"] },
    }).limit(20);
    for (const p of old) { await postersBucket().delete(p.fileId).catch(() => {}); p.fileId = undefined; await p.save(); }
  } catch (e) {
    console.warn(`Posters: ${e.message}`);
  } finally { running = false; }
}

export function startSocialPostersJob() {
  if (fbConfigured()) setTimeout(() => getPage()
    .then((pg) => console.log(pg ? `Posters: Facebook Page connected — ${pg.name || pg.id}` : "Posters: Facebook Page NOT connected"))
    .catch((e) => console.warn(`Posters: Facebook Page NOT connected — ${e.message}`)), 20 * 1000);
  else console.log("Posters: Facebook Page not set up (set FB_PAGE_ID + FB_PAGE_TOKEN, or use an EAA… IG_ACCESS_TOKEN)");
  setTimeout(tick, 45 * 1000);
  setInterval(tick, TICK_MS);
}
