import express from "express";
import {
  meta, cutoffPages, runPredict, sendOtp, verifyOtp, addAlertByToken, reportOrder, reportVerify, getReport, reportRedeem, instituteOrder, instituteVerify,
  adminImport, adminSummary, adminDelete, adminLeads, adminCounselling, adminCounsellingUpdate,
} from "../controllers/predictorController.js";
import { searchColleges, compareColleges } from "../controllers/compareController.js";
import { protect, adminOnly } from "../middleware/auth.js";

const router = express.Router();

// Public — NEET College Predictor (www.yneet.in/neet-college-predictor)
router.get("/meta", meta);
router.get("/cutoff-pages", cutoffPages); // public cutoff pages (www.yneet.in/neet-cutoff/<state>)
router.post("/predict", runPredict);
router.post("/otp/send", sendOtp);
router.post("/otp/verify", verifyOtp);
router.post("/alerts", addAlertByToken);
router.post("/report/order", reportOrder);
router.post("/report/verify", reportVerify);
router.get("/report", getReport);
router.post("/report/redeem", reportRedeem); // institute seat code
router.post("/institute/order", instituteOrder); // counselling for a whole batch
router.post("/institute/verify", instituteVerify);
router.get("/colleges", searchColleges); // Compare Colleges search
router.get("/compare", compareColleges); // Compare Colleges (up to 3)

// Admin — cutoff data + leads
router.post("/admin/import", protect, adminOnly, adminImport);
router.get("/admin/summary", protect, adminOnly, adminSummary);
router.delete("/admin/data", protect, adminOnly, adminDelete);
router.get("/admin/leads", protect, adminOnly, adminLeads);
router.get("/admin/counselling", protect, adminOnly, adminCounselling);
router.post("/admin/counselling/:kind/:id", protect, adminOnly, adminCounsellingUpdate);

export default router;
