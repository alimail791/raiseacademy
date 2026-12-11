// ReKnow (reknow.yneet.in) data. Students are Raise Academy students (the same
// login as YNeet), so everything is keyed by Student _id.
import mongoose from "mongoose";

const profileSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, unique: true },
    lang: { type: String, enum: ["en", "ta", "hi"], default: "en" },
    // Best ReKnow Score per concept id, and how many replays were finished.
    best: { type: Map, of: Number, default: {} },
    replays: { type: Map, of: Number, default: {} },
    // YNeet question ids rediscovered in the Mistake Museum.
    mistakesDone: { type: [String], default: [] },
    streak: { type: Number, default: 0 },
    lastActiveDay: { type: String }, // YYYY-MM-DD, IST
  },
  { timestamps: true }
);

const attemptSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    concept: { type: String, required: true },
    band: { type: String },
    score: { type: Number, required: true },
    text: { type: String },
    week: { type: String, index: true }, // Monday of the IST week, YYYY-MM-DD
  },
  { timestamps: true }
);
attemptSchema.index({ week: 1, band: 1 });

// Cached AI texts (new angles per concept/language, mistake explanations).
const cacheSchema = new mongoose.Schema(
  { key: { type: String, required: true, unique: true }, data: { type: mongoose.Schema.Types.Mixed } },
  { timestamps: true }
);

const duelSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true },
    concept: { type: String, required: true },
    creator: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
    opponent: { type: mongoose.Schema.Types.ObjectId, ref: "Student" },
  },
  { timestamps: true }
);

export const ReknowProfile = mongoose.model("ReknowProfile", profileSchema);
export const ReknowAttempt = mongoose.model("ReknowAttempt", attemptSchema);
export const ReknowCache = mongoose.model("ReknowCache", cacheSchema);
export const ReknowDuel = mongoose.model("ReknowDuel", duelSchema);
