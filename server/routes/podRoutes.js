import express from "express";
import {
  getPods,
  getPodById,
  createPod,
  updatePod
} from "../controllers/podController.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

router.get("/", getPods);
router.get("/:id", getPodById);
router.post("/", createPod);
router.put("/:id", updatePod);

export default router;
