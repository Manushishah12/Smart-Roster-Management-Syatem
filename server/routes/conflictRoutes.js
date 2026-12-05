
import express from "express";
import {
  getConflicts,
  updateConflictStatus
} from "../controllers/conflictController.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

router.get("/", getConflicts);
router.put("/:conflictId/status", updateConflictStatus);

export default router;
