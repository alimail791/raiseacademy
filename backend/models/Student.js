import mongoose from "mongoose";

const studentSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    // Optional: the public sign-up form no longer asks for gender or place (fewer
    // fields = more completed sign-ups). Institutes may still record gender.
    gender: { type: String, enum: ["Male", "Female", "Other"] },
    phone: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    place: { type: String, trim: true },
    password: { type: String, required: true, select: false },

    board: { type: String, enum: ["CBSE", "Tamil Nadu State Board"], required: true },
    course: {
      type: String,
      enum: ["NEET Foundation", "NEET Coaching"],
      required: true,
    },

    // Both NEET Foundation (classes 6-10) and NEET Coaching (11, 12, Dropper) use this
    // single field — the Register form just shows a different option subset per course.
    currentClass: {
      type: String,
      enum: ["6", "7", "8", "9", "10", "11", "12", "Dropper"],
    },
    neetExamYear: { type: Number },
    // When the student last moved up a class (self-service, once per ~5 months).
    classChangedAt: { type: Date },

    // YNeet (NEET prep add-on) subscription mirror — source of truth lives in YNeet's DB,
    // this is just a light flag so Raise Academy UI can show subscription state without an extra call.
    yneetSubscribed: { type: Boolean, default: false },

    // Single-active-session enforcement: a fresh random value generated on every login.
    // A token is only honored if its embedded `sid` claim matches this current value —
    // logging in on a new device immediately invalidates every other device's token.
    currentSessionId: { type: String },

    // The YNeet referral code captured from ?ref= on the registration link, if any.
    // Read once by YNeet's SSO bridge on this student's first-ever login there,
    // to credit whoever referred them.
    referredByCode: { type: String },

    // Set when an institute has assigned one of its bulk-pack seats to this student.
    // YNeet grants access until the institute's endDate while this is set.
    instituteId: { type: mongoose.Schema.Types.ObjectId, ref: "Institute", index: true },

    // Parent contact for weekly progress reports (set by the student's institute).
    // parentEmail is synced to YNeet's weekly email; parentPhone gets the weekly
    // WhatsApp report (utils/parentWhatsApp.js).
    parentEmail: { type: String, lowercase: true, trim: true },
    parentPhone: { type: String, trim: true },
    lastParentWaSent: { type: Date },
    // utils/parentAlerts.js: last "hasn't practised" WhatsApp, and the plan end date
    // the parent was already sent a payment reminder for (YYYY-MM-DD).
    lastInactiveWaSent: { type: Date },
    parentPayWaFor: { type: String },
    // utils/parentAsk.js: "add your parent's WhatsApp" asks to existing students
    parentAskCount: { type: Number },
    parentAskLast: { type: Date },
    parentAskOptOut: { type: Boolean },
    // utils/featureTips.js: last tip week sent per channel, and email unsubscribe
    tipEmailWeek: { type: Number },
    tipWaWeek: { type: Number },
    parentTipWeek: { type: Number },
    tipsOptOut: { type: Boolean },
    // utils/flystudiesPromo.js: last FlyStudies week sent per channel
    fsEmailWeek: { type: Number },
    fsWaWeek: { type: Number },

    // Set when the student proved this WhatsApp number with an OTP (WhatsApp sign-up/login).
    // YNeet reads it via /auth/me and skips its own 3-day verification step.
    phoneVerifiedAt: { type: Date },
    isEmailVerified: { type: Boolean, default: true }, // verified via OTP before creation
    // Where this sign-up came from (utils/signupSource.js). Accounts made before
    // 19 Nov 2026 have none.
    signup: {
      method: { type: String }, // email | google | whatsapp | institute
      channel: { type: String, index: true }, // e.g. "Google search", "YouTube", "Widgets on partner sites"
      place: { type: String }, // which button/form, e.g. "question_page_gate"
      page: { type: String }, // page they signed up on
      landing: { type: String }, // first page of their first visit
      referrer: { type: String }, // site that sent that first visit
      utmSource: { type: String },
      utmMedium: { type: String },
      utmCampaign: { type: String },
      inApp: { type: Boolean },
    },
    role: { type: String, enum: ["student", "admin"], default: "student" },

    progress: { type: Number, default: 0 }, // 0-100, simple course progress %
  },
  { timestamps: true }
);

export default mongoose.model("Student", studentSchema);
