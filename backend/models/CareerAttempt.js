import mongoose from "mongoose";

// One student's career test. source "public" = the free test on
// www.yneet.in/career-test; "institute" = joined an institute's test by code.
// `token` is the secret link to the test and report (no login).
const careerAttemptSchema = new mongoose.Schema(
  {
    source: { type: String, enum: ["public", "institute"], default: "public", index: true },
    batch: { type: mongoose.Schema.Types.ObjectId, ref: "CareerBatch", index: true },
    institute: { type: mongoose.Schema.Types.ObjectId, ref: "Institute" },
    token: { type: String, required: true, unique: true },
    level: { type: String, enum: ["10", "12"], default: "10" },
    studentName: { type: String, trim: true, required: true },
    phone: { type: String, default: "" }, // student's WhatsApp (public test)
    section: { type: String, default: "" },
    rollNo: { type: String, default: "" },
    currentStream: { type: String, default: "" }, // Class 12 stream code (catalog.js)
    aspiration: { type: String, default: "" },
    parentPhone: { type: String, default: "" },
    language: { type: String, default: "English" },
    utm: { type: String, default: "" },

    status: { type: String, enum: ["in_progress", "done"], default: "in_progress" },
    answers: { type: Object },
    result: { type: Object },
    topKey: { type: String },
    needsCounselling: { type: Boolean, default: false },
    submittedAt: { type: Date },

    // AI write-up (institute tests; public too when CAREER_PUBLIC_AI=1)
    aiStatus: { type: String, enum: ["none", "pending", "ready", "failed"], default: "none" },
    ai: { type: Object },
  },
  { timestamps: true }
);

export default mongoose.model("CareerAttempt", careerAttemptSchema);
