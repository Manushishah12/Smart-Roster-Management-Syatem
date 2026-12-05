import Conflict from "../models/Conflict.js";
import Roster from "../models/Roster.js";
import { evaluateRosterConflicts } from "../services/validationService.js";

export const getConflicts = async (req, res) => {
  try {
    const { rosterId, status, severity, category } = req.query;

    const filter = {};

    if (rosterId) filter.rosterId = rosterId;
    if (status) filter.status = status;
    if (severity) filter.severity = severity;
    if (category) filter.category = category;

    const conflicts = await Conflict.find(filter)
      .populate("employeeId", "name employeeCode")
      .populate("brandId", "name code")
      .populate("processId", "name code")
      .populate("suggestedBackupIds", "name employeeCode")
      .populate("rosterId", "month year version status")
      .sort({ date: 1 });

    res.json({
      count: conflicts.length,
      conflicts
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch conflicts.",
      error: error.message
    });
  }
};

export const updateConflictStatus = async (req, res) => {
  try {
    const { conflictId } = req.params;
    const { status, resolution } = req.body;

    if (!["open", "resolved", "ignored"].includes(status)) {
      return res.status(400).json({
        message: "Invalid conflict status."
      });
    }

    const conflict = await Conflict.findById(conflictId);

    if (!conflict) {
      return res.status(404).json({
        message: "Conflict not found."
      });
    }

    const roster = await Roster.findById(conflict.rosterId);
    if (!roster) {
      return res.status(404).json({ message: "Parent roster not found." });
    }

    if (roster.status === "published") {
      return res.status(403).json({
        message: "Conflicts on a published roster are locked. Create a new draft revision to modify it."
      });
    }

    const isHard = conflict.category !== "soft";

    if (status === "ignored" && isHard) {
      return res.status(400).json({
        message: "Hard scheduling constraints cannot be ignored. Resolve the underlying schedule issue or update rules."
      });
    }

    if (status === "resolved" && isHard) {
      // Re-evaluate live state without deleting existing conflict IDs
      const evaluation = await evaluateRosterConflicts(roster, { persist: false });
      const stillExists = evaluation.conflicts.some(
        (c) =>
          c.type === conflict.type &&
          new Date(c.date).toISOString().slice(0, 10) ===
            new Date(conflict.date).toISOString().slice(0, 10) &&
          String(c.employeeId?._id || c.employeeId || "") ===
            String(conflict.employeeId || "") &&
          String(c.brandId?._id || c.brandId || "") ===
            String(conflict.brandId || "") &&
          String(c.processId?._id || c.processId || "") ===
            String(conflict.processId || "")
      );

      if (stillExists) {
        return res.status(400).json({
          message:
            "This hard conflict still exists in the roster. Fix the roster entry or reassign an eligible employee before resolving."
        });
      }

      return res.json({
        message: "Underlying issue is fixed and conflict has been cleared on revalidation.",
        conflict
      });
    }

    conflict.status = status;
    conflict.resolution = resolution || "";
    await conflict.save();

    res.json({
      message: `Conflict marked as ${status}.`,
      conflict
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to update conflict.",
      error: error.message
    });
  }
};
