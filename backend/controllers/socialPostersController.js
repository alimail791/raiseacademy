import SocialPoster from "../models/SocialPoster.js";
import { postersBucket, fbConfigured, getPage, tick } from "../utils/socialPosters.js";
import { igConfigured, getAuth } from "../utils/instagramReels.js";

const keyOk = (req) => process.env.BOOKS_UPLOAD_KEY && req.get("x-upload-key") === process.env.BOOKS_UPLOAD_KEY;
const SITES = ["yneet", "classcoach", "flystudies"];

// PUT /api/social-posters/upload (x-upload-key; body = JPEG; x-poster-meta = base64 JSON
// { site, date, label, audience, caption, publishAt }). One poster per site per day: a re-run
// replaces a not-yet-posted poster and is ignored once it has gone out anywhere.
export const upload = async (req, res, next) => {
  try {
    if (!keyOk(req)) return res.status(401).json({ message: "Bad upload key" });
    if (!Buffer.isBuffer(req.body) || req.body.length < 5000 || req.body[0] !== 0xff || req.body[1] !== 0xd8) return res.status(400).json({ message: "Body must be a JPEG" });
    let m = {};
    try { m = JSON.parse(Buffer.from(req.get("x-poster-meta") || "", "base64").toString("utf8") || "{}"); } catch { /* keep {} */ }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(m.date || "")) || !SITES.includes(m.site)) return res.status(400).json({ message: "Bad date or site" });
    const publishAt = new Date(m.publishAt || Date.now());
    if (isNaN(publishAt)) return res.status(400).json({ message: "Bad publishAt" });
    const key = `${m.date}|${m.site}`;
    const existing = await SocialPoster.findOne({ key });
    const started = existing && [existing.instagram, existing.facebook].some((c) => c.status !== "pending" || c.containerId || c.attempts);
    if (started) return res.json({ ok: true, key, publishAt: existing.publishAt, note: "Already handled; not replaced" });
    const fileId = await new Promise((resolve, reject) => {
      const up = postersBucket().openUploadStream(`${m.date}-${m.site}.jpg`, { contentType: "image/jpeg" });
      up.on("error", reject).on("finish", () => resolve(up.id));
      up.end(req.body);
    });
    if (existing?.fileId) await postersBucket().delete(existing.fileId).catch(() => {});
    const fresh = { status: "pending", containerId: "", postId: "", permalink: "", attempts: 0, error: "" };
    await SocialPoster.updateOne({ key }, {
      $set: {
        site: m.site, date: m.date, label: String(m.label || "").slice(0, 80), audience: String(m.audience || "").slice(0, 60),
        caption: String(m.caption || "").slice(0, 2200), fileId, bytes: req.body.length, publishAt, instagram: fresh, facebook: fresh,
      },
    }, { upsert: true });
    res.json({ ok: true, key, publishAt, note: existing ? "Replaced" : "Queued", instagramConnected: igConfigured(), facebookConnected: fbConfigured() });
  } catch (e) { next(e); }
};

// GET /api/social-posters/image/:id.jpg — public, so Instagram and Facebook can fetch it.
export const image = async (req, res, next) => {
  try {
    const p = await SocialPoster.findById(String(req.params.id || "").replace(/\.jpg$/, "")).catch(() => null);
    if (!p?.fileId) return res.status(404).end();
    const [f] = await postersBucket().find({ _id: p.fileId }).toArray();
    if (!f) return res.status(404).end();
    res.set({ "content-type": "image/jpeg", "content-length": f.length, "cache-control": "public, max-age=3600" });
    postersBucket().openDownloadStream(f._id).on("error", next).pipe(res);
  } catch (e) { next(e); }
};

// GET /api/social-posters/status (x-upload-key) — connected accounts and the last posters.
// ?run=1 posts anything due now.
export const status = async (req, res, next) => {
  try {
    if (!keyOk(req)) return res.status(401).json({ message: "Bad upload key" });
    const out = { instagram: { connected: igConfigured() }, facebook: { connected: fbConfigured() } };
    if (igConfigured()) { try { const a = await getAuth(); out.instagram.username = a.username; } catch (e) { out.instagram.error = e.message; } }
    if (fbConfigured()) { try { const pg = await getPage(); out.facebook.page = pg ? pg.name || pg.id : null; } catch (e) { out.facebook.error = e.message; } }
    if (req.query.run === "1") await tick();
    out.posters = await SocialPoster.find().sort({ publishAt: -1 }).limit(12)
      .select("key label audience publishAt instagram.status instagram.permalink instagram.error facebook.status facebook.permalink facebook.error").lean();
    res.json(out);
  } catch (e) { next(e); }
};
