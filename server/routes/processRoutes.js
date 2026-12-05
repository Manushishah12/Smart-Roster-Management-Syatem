import express from "express";
import {
  getProcesses,
  getProcessById,
  createProcess,
  updateProcess
} from "../controllers/processController.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

router.get("/", getProcesses);
router.get("/:id", getProcessById);
router.post("/", createProcess);
router.put("/:id", updateProcess);

export default router;
