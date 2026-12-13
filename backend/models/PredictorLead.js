import mongoose from "mongoose";

// A student (or parent) who used the NEET College Predictor.
// The WhatsApp number is the lead; `token` is what the browser keeps to see full results.
const predictorLeadSchema = new mongoose.Schema(
  {
    phone: { type: String, required: true, index: true }, // 10 digits
    name: { type: String, trim: true, default: "" },
    verified: { type: Boolean, default: false },
    verifiedAt: { type: Date }, // last WhatsApp code confirmed (one-tap YNeet sign-up window)
    otpHash: { type: String },
    otpExpires: { type: Date },
    otpAttempts: { type: Number, default: 0 },
    token: { type: String, index: true, sparse: true },

    // Latest search
    air: { type: Number },
    stateRank: { type: Number },
    score: { type: Number },
    category: { type: String, default: "OPEN" },
    stateCategory: { type: String, default: "" },
    homeState: { type: String, default: "" },
    course: { type: String, default: "MBBS" },
    eligibility: { type: [String], default: [] },
    searches: { type: Number, default: 0 },

    // ₹299 choice-filling report
    paid: { type: Boolean, default: false },
    orderId: { type: String, index: true, sparse: true },
    paymentId: { type: String },
    paidAt: { type: Date },
    amount: { type: Number },

    // Counselling plan bought: "report" (₹299), "mcc" (report + WhatsApp support
    // through MCC rounds) or "full" (MCC + home-state rounds, priority replies).
    // `paid` stays true for every plan (they all include the report).
    plan: { type: String, enum: ["", "report", "mcc", "full"], default: "" },
    orderPlan: { type: String, default: "" }, // plan being paid for right now
    instituteCode: { type: String, default: "" }, // report unlocked with an institute's seat code
    counselling: {
      status: { type: String, enum: ["", "new", "active", "done"], default: "" },
      notes: { type: [{ at: Date, text: String }], default: [] },
      payments: { type: [{ plan: String, orderId: String, paymentId: String, amount: Number, paidAt: Date }], default: [] },
    },

    utm: { type: String, default: "" },

    // WhatsApp alerts this number signed up for from free tools, e.g.
    // "neet-registration" (photo resizer / registration guide). Use these to
    // send "NEET registration is open" type messages only to people who asked.
    alerts: { type: [String], default: [] },

    // NEET PYQ books bought (subjects: "physics", "chemistry", "biology") and
    // the order being paid for right now. See controllers/booksController.js.
    books: { type: [String], default: [] },
    bookOrder: { orderId: String, items: [String], amount: Number },
    bookPayments: { type: [{ orderId: String, paymentId: String, items: [String], amount: Number, paidAt: Date }], default: [] },
  },
  { timestamps: true }
);

export default mongoose.model("PredictorLead", predictorLeadSchema);
