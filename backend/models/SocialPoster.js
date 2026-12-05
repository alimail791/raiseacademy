import mongoose from "mongoose";

// Weekly promo posters (YNeet on Friday, ClassCoach on Sunday, 7 PM IST) for YNeet's
// Instagram and Facebook Page. The YNeet repo's poster-bot uploads them here;
// utils/socialPosters.js posts each one at its time.
const channel = () => ({
  status: { type: String, enum: ["pending", "posting", "posted", "failed", "skipped"], default: "pending" },
  containerId: { type: String, default: "" },
  postId: { type: String, default: "" },
  permalink: { type: String, default: "" },
  attempts: { type: Number, default: 0 },
  error: { type: String, default: "" },
  postedAt: { type: Date },
});

const socialPosterSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true }, // "<date>|<site>"
    site: { type: String, default: "" }, // yneet | classcoach | flystudies
    date: { type: String, default: "" },
    label: { type: String, default: "" },
    audience: { type: String, default: "" },
    caption: { type: String, default: "" },
    fileId: { type: mongoose.Schema.Types.ObjectId }, // GridFS bucket "posters"
    bytes: { type: Number, default: 0 },
    publishAt: { type: Date },
    instagram: channel(),
    facebook: channel(),
  },
  { timestamps: true }
);

export default mongoose.model("SocialPoster", socialPosterSchema);
