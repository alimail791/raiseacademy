import mongoose from "mongoose";

// A coaching centre / school that bought NEET counselling for its batch.
// Each seat unlocks one student's choice-filling report (students redeem `code`
// on the College Predictor), and the institute's coordinator gets WhatsApp
// support through the MCC and state rounds.
const counsellingInstituteSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    contactName: { type: String, trim: true, default: "" },
    phone: { type: String, required: true }, // coordinator's WhatsApp, 10 digits
    email: { type: String, trim: true, lowercase: true, default: "" },
    city: { type: String, trim: true, default: "" },
    seats: { type: Number, required: true },
    pricePerSeat: { type: Number },
    amount: { type: Number }, // rupees
    orderId: { type: String, index: true, sparse: true },
    paymentId: { type: String },
    paid: { type: Boolean, default: false },
    paidAt: { type: Date },
    code: { type: String, unique: true, sparse: true }, // e.g. RA-7KQ2M9
    redeemed: { type: [{ phone: String, at: Date }], default: [] },
    status: { type: String, enum: ["new", "active", "done"], default: "new" },
    notes: { type: [{ at: Date, text: String }], default: [] },
  },
  { timestamps: true }
);

export default mongoose.model("CounsellingInstitute", counsellingInstituteSchema);
