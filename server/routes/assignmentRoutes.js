import express from "express";
import {
  getAssignments,
  createAssignment,
  updateAssignment,
  deactivateAssignment
} from "../controllers/assignmentController.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

router.get("/", getAssignments);
router.post("/", createAssignment);
router.put("/:id", updateAssignment);
router.patch("/:id/deactivate", deactivateAssignment);
router.delete("/:id", deactivateAssignment);

export default router;
