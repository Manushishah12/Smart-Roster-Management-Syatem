import Process from "../models/Process.js";

export const getProcesses = async (req, res) => {
  try {
    const processes = await Process.find().sort({ name: 1 });

    res.json({
      count: processes.length,
      processes
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch processes.",
      error: error.message
    });
  }
};

export const getProcessById = async (req, res) => {
  try {
    const process = await Process.findById(req.params.id);

    if (!process) {
      return res.status(404).json({
        message: "Process not found."
      });
    }

    res.json(process);
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch process.",
      error: error.message
    });
  }
};

export const createProcess = async (req, res) => {
  try {
    const { name, code, description, status } = req.body;

    if (!name || !code) {
      return res.status(400).json({
        message: "Process name and code are required."
      });
    }

    const existingProcess = await Process.findOne({
      $or: [{ name: name.trim() }, { code: code.trim().toUpperCase() }]
    });

    if (existingProcess) {
      return res.status(409).json({
        message: "Process name or code already exists."
      });
    }

    const process = await Process.create({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      description: description || "",
      status: status || "active"
    });

    res.status(201).json({
      message: "Process created successfully.",
      process
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to create process.",
      error: error.message
    });
  }
};

export const updateProcess = async (req, res) => {
  try {
    const { name, code, description, status } = req.body;

    const existing = await Process.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: "Process not found." });
    }

    const nextName = name !== undefined ? name.trim() : existing.name;
    const nextCode =
      code !== undefined ? code.trim().toUpperCase() : existing.code;

    const duplicate = await Process.findOne({
      _id: { $ne: existing._id },
      $or: [{ name: nextName }, { code: nextCode }]
    });

    if (duplicate) {
      return res.status(409).json({
        message: "Another process with this name or code already exists."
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
      message: "Process updated successfully.",
      process: existing
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to update process.",
      error: error.message
    });
  }
};
