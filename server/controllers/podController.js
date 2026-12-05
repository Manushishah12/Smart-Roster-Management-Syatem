import Pod from "../models/Pod.js";
import Employee from "../models/Employee.js";

export const getPods = async (req, res) => {
  try {
    const pods = await Pod.find()
      .populate("leadId", "name employeeCode email role")
      .sort({ name: 1 });

    res.json({
      count: pods.length,
      pods
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch pods.",
      error: error.message
    });
  }
};

export const getPodById = async (req, res) => {
  try {
    const pod = await Pod.findById(req.params.id).populate(
      "leadId",
      "name employeeCode email role"
    );

    if (!pod) {
      return res.status(404).json({
        message: "Pod not found."
      });
    }

    const employees = await Employee.find({
      podId: pod._id
    }).sort({ name: 1 });

    res.json({
      pod,
      employees
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch pod.",
      error: error.message
    });
  }
};

export const createPod = async (req, res) => {
  try {
    const { name, code, leadId, description, status } = req.body;

    if (!name || !code) {
      return res.status(400).json({
        message: "Pod name and code are required."
      });
    }

    const existing = await Pod.findOne({
      $or: [{ name: name.trim() }, { code: code.trim().toUpperCase() }]
    });

    if (existing) {
      return res.status(409).json({
        message: "A pod with this name or code already exists."
      });
    }

    const created = await Pod.create({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      leadId: leadId || null,
      description: description || "",
      status: status || "active"
    });

    const pod = await Pod.findById(created._id).populate(
      "leadId",
      "name employeeCode email role"
    );

    res.status(201).json({
      message: "Pod created successfully.",
      pod
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to create pod.",
      error: error.message
    });
  }
};

export const updatePod = async (req, res) => {
  try {
    const { name, code, leadId, description, status } = req.body;

    const existing = await Pod.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: "Pod not found." });
    }

    const nextName = name !== undefined ? name.trim() : existing.name;
    const nextCode =
      code !== undefined ? code.trim().toUpperCase() : existing.code;

    const duplicate = await Pod.findOne({
      _id: { $ne: existing._id },
      $or: [{ name: nextName }, { code: nextCode }]
    });

    if (duplicate) {
      return res.status(409).json({
        message: "Another pod with this name or code already exists."
      });
    }

    existing.name = nextName;
    existing.code = nextCode;
    if (leadId !== undefined) existing.leadId = leadId || null;
    if (description !== undefined) existing.description = description;
    if (status && ["active", "inactive"].includes(status)) {
      existing.status = status;
    }

    await existing.save();

    const pod = await Pod.findById(existing._id).populate(
      "leadId",
      "name employeeCode email role"
    );

    res.json({
      message: "Pod updated successfully.",
      pod
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to update pod.",
      error: error.message
    });
  }
};
