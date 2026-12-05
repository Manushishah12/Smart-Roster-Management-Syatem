import Brand from "../models/Brand.js";
import Assignment from "../models/Assignment.js";
import BrandProcessRule from "../models/BrandProcessRule.js";

export const getBrands = async (req, res) => {
  try {
    const brands = await Brand.find().sort({ name: 1 });

    res.json({
      count: brands.length,
      brands
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch brands.",
      error: error.message
    });
  }
};

export const getBrandById = async (req, res) => {
  try {
    const brand = await Brand.findById(req.params.id);

    if (!brand) {
      return res.status(404).json({
        message: "Brand not found."
      });
    }

    const [rules, assignments] = await Promise.all([
      BrandProcessRule.find({ brandId: brand._id }).populate(
        "processId",
        "name code status"
      ),
      Assignment.find({ brandId: brand._id })
        .populate("employeeId", "name employeeCode status")
        .populate("processId", "name code")
    ]);

    res.json({
      brand,
      rules,
      processes: rules.map((r) => r.processId).filter(Boolean),
      assignments
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch brand.",
      error: error.message
    });
  }
};

export const createBrand = async (req, res) => {
  try {
    const { name, code, description, status } = req.body;

    if (!name || !code) {
      return res.status(400).json({
        message: "Brand name and code are required."
      });
    }

    const existingBrand = await Brand.findOne({
      $or: [{ name: name.trim() }, { code: code.trim().toUpperCase() }]
    });

    if (existingBrand) {
      return res.status(409).json({
        message: "A brand with this name or code already exists."
      });
    }

    const brand = await Brand.create({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      description: description || "",
      status: status || "active"
    });

    res.status(201).json({
      message: "Brand created successfully.",
      brand
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to create brand.",
      error: error.message
    });
  }
};

export const updateBrand = async (req, res) => {
  try {
    const { name, code, description, status } = req.body;

    const existing = await Brand.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: "Brand not found." });
    }

    const nextName = name !== undefined ? name.trim() : existing.name;
    const nextCode =
      code !== undefined ? code.trim().toUpperCase() : existing.code;

    const duplicate = await Brand.findOne({
      _id: { $ne: existing._id },
      $or: [{ name: nextName }, { code: nextCode }]
    });

    if (duplicate) {
      return res.status(409).json({
        message: "Another brand with this name or code already exists."
      });
    }

    existing.name = nextName;
    existing.code = nextCode;
    if (description !== undefined) existing.description = description;
    if (status && ["active", "inactive"].includes(status)) {
      existing.status = status;
    }

    await existing.save();

    res.json({
      message: "Brand updated successfully.",
      brand: existing
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to update brand.",
      error: error.message
    });
  }
};
