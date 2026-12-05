
import BrandProcessRule from "../models/BrandProcessRule.js";
import Brand from "../models/Brand.js";
import Process from "../models/Process.js";

export const getBrandProcessRules = async (req, res) => {
  try {
    const rules = await BrandProcessRule.find()
      .populate("brandId", "name")
      .populate("processId", "name code")
      .sort({ createdAt: 1 });

    res.json({
      count: rules.length,
      rules
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch brand process rules.",
      error: error.message
    });
  }
};

export const createBrandProcessRule = async (req, res) => {
  try {
    const {
      brandId,
      processId,
      workingDays,
      holidayPolicy,
      minimumStaff,
      requiredShift,
      status
    } = req.body;

    if (!brandId || !processId) {
      return res.status(400).json({
        message: "Brand and process are required."
      });
    }

    const [brand, process] = await Promise.all([
      Brand.findById(brandId),
      Process.findById(processId)
    ]);

    if (!brand || !process) {
      return res.status(404).json({
        message: "Brand or process not found."
      });
    }

    const existingRule = await BrandProcessRule.findOne({
      brandId,
      processId
    });

    if (existingRule) {
      return res.status(409).json({
        message: "A rule already exists for this brand and process."
      });
    }

    const created = await BrandProcessRule.create({
      brandId,
      processId,
      workingDays,
      holidayPolicy,
      minimumStaff,
      requiredShift,
      status
    });

    const rule = await BrandProcessRule.findById(created._id)
      .populate("brandId", "name code")
      .populate("processId", "name code");

    res.status(201).json({
      message: "Brand process rule created successfully.",
      rule
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to create brand process rule.",
      error: error.message
    });
  }
};

export const updateBrandProcessRule = async (req, res) => {
  try {
    const rule = await BrandProcessRule.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,
        runValidators: true
      }
    )
      .populate("brandId", "name")
      .populate("processId", "name code");

    if (!rule) {
      return res.status(404).json({
        message: "Brand process rule not found."
      });
    }

    res.json({
      message: "Brand process rule updated successfully.",
      rule
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to update brand process rule.",
      error: error.message
    });
  }
};
