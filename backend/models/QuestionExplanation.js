import mongoose from "mongoose";

// A detailed, AI-drafted explanation for one public question page
// (www.yneet.in/neet-question/<slug> or /class-<n>-questions/<slug>).
// Kept here, not in the YNeet question bank: the app keeps its short
// explanations, and only approved ones show on the website (prerender).
const questionExplanationSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true },
    path: { type: String, required: true, trim: true }, // /neet-question/<slug> or /class-<n>-questions/<slug>
    classNum: { type: Number, default: null }, // set for Class 6–10 pages
    batch: { type: String, trim: true, default: "" },
    // Snapshot of the question the explanation was written for (for review).
    questionText: { type: String, default: "" },
    options: { type: [String], default: [] },
    answer: { type: Number, default: 0 }, // 1-based
    subject: { type: String, default: "" },
    chapter: { type: String, default: "" },
    // The explanation itself.
    correct: { type: String, default: "" }, // why the right option is right
    wrong: { type: [{ letter: String, why: String }], default: [] }, // why each other option is wrong
    concept: { type: String, default: "" }, // the idea behind the question
    tip: { type: String, default: "" }, // a short exam tip or memory aid
    // The model disagreed with the answer key: shown in the admin, never published.
    answerDoubt: { type: String, default: "" },
    status: { type: String, enum: ["pending", "draft", "approved", "rejected", "flagged", "failed"], default: "pending", index: true },
    error: { type: String, default: "" },
    model: { type: String, default: "" },
    tokensIn: { type: Number, default: 0 },
    tokensOut: { type: Number, default: 0 },
    approvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export default mongoose.model("QuestionExplanation", questionExplanationSchema);
