
import express from "express";
import {
  getHolidays,
  createHoliday,
  deleteHoliday
} from "../controllers/holidayController.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

router.get("/", getHolidays);
router.post("/", createHoliday);
router.delete("/:id", deleteHoliday);

export default router;
