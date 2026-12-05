import express from "express";
import {
  getBrands,
  getBrandById,
  createBrand,
  updateBrand
} from "../controllers/brandController.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

router.get("/", getBrands);
router.get("/:id", getBrandById);
router.post("/", createBrand);
router.put("/:id", updateBrand);

export default router;
