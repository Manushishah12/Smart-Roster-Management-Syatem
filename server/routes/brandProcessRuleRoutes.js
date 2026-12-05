
import express from "express";
import {
  getBrandProcessRules,
  createBrandProcessRule,
  updateBrandProcessRule
} from "../controllers/brandProcessRuleController.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

router.get("/", getBrandProcessRules);
router.post("/", createBrandProcessRule);
router.put("/:id", updateBrandProcessRule);

export default router;
