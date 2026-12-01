import express from "express";
import { upload, image, status } from "../controllers/socialPostersController.js";

// Weekly promo posters → YNeet's Instagram + Facebook Page. See utils/socialPosters.js.
const router = express.Router();
router.put("/upload", express.raw({ type: "image/jpeg", limit: "10mb" }), upload);
router.get("/image/:id", image);
router.get("/status", status);
export default router;
