import mongoose from "mongoose";

// A coaching institute / school that bought a bulk YNeet pack (e.g. 20 students
// for one year). Created by the Raise Academy admin after offline payment. The
// institute logs in to /institute with its own email + password (separate from
// student accounts) and assigns its seats to students.
const instituteSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    contactName: { type: String, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    city: { type: String, trim: true },
    // Default board for students the institute adds (Student.board is required).
    board: { type: String, enum: ["CBSE", "Tamil Nadu State Board"], default: "CBSE" },
    password: { type: String, required: true, select: false },

    seats: { type: Number, required: true, min: 1 },
    amountPaid: { type: Number, default: 0 }, // rupees
    paymentRef: { type: String, trim: true }, // UTR / cheque no. / note
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    status: { type: String, enum: ["active", "suspended"], default: "active" },
    // "yearly" = offline pack set up by admin; "monthly" = paid online via Razorpay
    // and renewed by the institute from its panel; "pilot" = free trial through 2 Sunday mocks for
    // up to 30 students, which becomes "monthly" when the institute buys a plan.
    billing: { type: String, enum: ["yearly", "monthly", "pilot"], default: "yearly" },
    // Renewal reminder emails already sent for the current endDate (monthly plans).
    reminderSentFor: { type: Date },
    pilotReminders: { type: [String], default: [] }, // "<endDate>:d2" / ":d1" pilot reminders already sent
    expiredNoticeFor: { type: Date },
    notes: { type: String, trim: true },

    // Refer & earn: each institute shares /institutes?ref=CODE. When a new
    // institute buys its first plan through it, the referrer earns one credit
    // = 40% off its next purchase (credits stack; one used per purchase).
    referralCode: { type: String, unique: true, sparse: true, uppercase: true, trim: true },
    referredBy: { type: mongoose.Schema.Types.ObjectId, ref: "Institute" },
    referralCredits: { type: Number, default: 0, min: 0 },

    // YNeet sales partner who introduced this institute (www.yneet.in/partner).
    // Earns 20% of the first payment and 10% of every later one.
    salesPartner: { type: mongoose.Schema.Types.ObjectId, ref: "SalesPartner" },

    // Sunday ("YYYY-MM-DD") whose All-India NEET Mock report was last emailed,
    // so the Monday report never goes out twice (utils/allIndiaInstitutes.js).
    allIndiaReportFor: { type: String },
  },
  { timestamps: true }
);

instituteSchema.methods.isLive = function () {
  return this.status === "active" && this.endDate && this.endDate > new Date();
};

export default mongoose.model("Institute", instituteSchema);
