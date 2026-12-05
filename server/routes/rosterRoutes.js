import express from "express";
import {
  generateRoster,
  getMonthlyRoster,
  getAllRosters,
  validateRoster,
  publishRoster,
  createRosterRevision,
  createRosterEntry,
  updateRosterEntry,
  getReplacementSuggestions,
  reassignRosterWork
} from "../controllers/rosterController.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

router.post("/generate", generateRoster);
router.get("/all", getAllRosters);
router.get("/", getMonthlyRoster);
router.post("/:rosterId/entries", createRosterEntry);
router.put("/entries/:entryId", updateRosterEntry);
router.post("/:rosterId/validate", validateRoster);
router.post("/:rosterId/publish", publishRoster);
router.post("/:rosterId/revision", createRosterRevision);
router.get("/:rosterId/replacements", getReplacementSuggestions);
router.post("/:rosterId/reassign", reassignRosterWork);

export default router;
