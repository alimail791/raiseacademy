import mongoose from "mongoose";

// One career test an institute runs (e.g. "Class 10 A — 2026"). Students join
// with the code / link / QR, no login. See routes/careerRoutes.js.
const careerBatchSchema = new mongoose.Schema(
  {
    institute: { type: mongoose.Schema.Types.ObjectId, ref: "Institute", required: true, index: true },
    title: { type: String, required: true, trim: true },
    school: { type: String, trim: true, default: "" },
    level: { type: String, enum: ["10", "12"], default: "10" },
    language: { type: String, default: "English" },
    code: { type: String, required: true, unique: true },
    open: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model("CareerBatch", careerBatchSchema);
