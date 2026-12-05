import Roster from "../models/Roster.js";
import RosterEntry from "../models/RosterEntry.js";
import Conflict from "../models/Conflict.js";
import { generateMonthlyRoster } from "../services/rosterService.js";
import BrandProcessRule from "../models/BrandProcessRule.js";
import Holiday from "../models/Holiday.js";
import Employee from "../models/Employee.js";
import Pod from "../models/Pod.js";
import Assignment from "../models/Assignment.js";
import Availability from "../models/Availability.js";
import Brand from "../models/Brand.js";
import Process from "../models/Process.js";
import {
  evaluateRosterConflicts,
  findEligibleReplacements,
  getDateKey
} from "../services/validationService.js";

const parseTimeToMinutes = (timeStr) => {
  if (!timeStr || typeof timeStr !== "string") return null;
  const match = /^(\d{2}):(\d{2})$/.exec(timeStr.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
};

export const generateRoster = async (req, res) => {
  try {
    const month = Number(req.body.month);
    const year = Number(req.body.year);

    if (!Number.isInteger(month) || !Number.isInteger(year)) {
      return res.status(400).json({
        message: "Valid month and year are required."
      });
    }

    const result = await generateMonthlyRoster(
      month,
      year,
      req.admin._id
    );

    res.status(201).json({
      message: "Monthly roster generated successfully.",
      roster: result.roster,
      entriesCreated: result.entriesCreated,
      conflictsCreated: result.conflictsCreated
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to generate monthly roster.",
      error: error.message
    });
  }
};

export const getAllRosters = async (req, res) => {
  try {
    const rosters = await Roster.find({})
      .select("_id month year status version generatedAt createdAt")
      .sort({ year: -1, month: -1, version: -1 });

    res.json({
      count: rosters.length,
      rosters
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch rosters.",
      error: error.message
    });
  }
};

export const getMonthlyRoster = async (req, res) => {
  try {
    const month = Number(req.query.month);
    const year = Number(req.query.year);
    const requestedVersion = req.query.version ? Number(req.query.version) : null;

    if (!Number.isInteger(month) || !Number.isInteger(year)) {
      return res.status(400).json({
        message: "Valid month and year are required."
      });
    }

    const versions = await Roster.find({ month, year })
      .select("_id month year status version generatedAt createdAt")
      .sort({ version: -1 });

    if (versions.length === 0) {
      return res.status(404).json({
        message: "Roster not found for this month."
      });
    }

    const roster = requestedVersion
      ? versions.find((r) => r.version === requestedVersion) || versions[0]
      : versions[0];

    const [entries, conflicts, rules, pods, holidays] = await Promise.all([
      RosterEntry.find({ rosterId: roster._id })
        .populate({
          path: "employeeId",
          select: "name employeeCode role status podId",
          populate: {
            path: "podId",
            select: "name code leadId",
            populate: { path: "leadId", select: "name employeeCode" }
          }
        })
        .populate("brandId", "name code status")
        .populate("processId", "name code status")
        .sort({ date: 1 }),
      Conflict.find({ rosterId: roster._id })
        .populate("employeeId", "name employeeCode")
        .populate("brandId", "name code")
        .populate("processId", "name code")
        .populate("suggestedBackupIds", "name employeeCode")
        .sort({ date: 1 }),
      BrandProcessRule.find({ status: "active" })
        .populate("brandId", "name code status")
        .populate("processId", "name code status"),
      Pod.find({ status: "active" })
        .populate("leadId", "name employeeCode")
        .sort({ name: 1 }),
      Holiday.find({ status: "active" })
    ]);

    res.json({
      roster,
      versions,
      entriesCount: entries.length,
      conflictsCount: conflicts.length,
      openConflictsCount: conflicts.filter((c) => c.status === "open").length,
      entries,
      conflicts,
      rules: rules.filter(
        (r) => r.brandId?.status === "active" && r.processId?.status === "active"
      ),
      pods,
      holidays
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch monthly roster.",
      error: error.message
    });
  }
};

export const validateRoster = async (req, res) => {
  try {
    const { rosterId } = req.params;

    const roster = await Roster.findById(rosterId);

    if (!roster) {
      return res.status(404).json({
        message: "Roster not found."
      });
    }

    if (roster.status === "published") {
      return res.status(403).json({
        message: "Published rosters are locked and cannot be revalidated. Create a new draft revision instead."
      });
    }

    const evaluation = await evaluateRosterConflicts(roster);

    res.json({
      message:
        evaluation.hardConflictsCount === 0
          ? evaluation.softConflictsCount === 0
            ? "Roster validation successful. No conflicts found."
            : `Roster validated (${evaluation.softConflictsCount} soft preference/fairness warning(s) noted).`
          : `Roster validation found ${evaluation.hardConflictsCount} hard conflict(s) that must be resolved before publishing.`,
      status: evaluation.roster.status,
      conflictsCount: evaluation.conflicts.length,
      hardConflictsCount: evaluation.hardConflictsCount,
      softConflictsCount: evaluation.softConflictsCount,
      conflicts: evaluation.conflicts
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to validate roster.",
      error: error.message
    });
  }
};

export const publishRoster = async (req, res) => {
  try {
    const { rosterId } = req.params;

    const roster = await Roster.findById(rosterId);

    if (!roster) {
      return res.status(404).json({
        message: "Roster not found."
      });
    }

    if (roster.status === "published") {
      return res.status(400).json({
        message: "Roster is already published."
      });
    }

    if (roster.status !== "validated") {
      return res.status(400).json({
        message: "Only validated rosters can be published."
      });
    }

    // Re-verify live state before locking as published
    const evaluation = await evaluateRosterConflicts(roster);
    if (evaluation.hardConflictsCount > 0) {
      return res.status(400).json({
        message: `Cannot publish: ${evaluation.hardConflictsCount} hard conflict(s) detected against current availability/rules.`,
        conflictsCount: evaluation.conflicts.length
      });
    }

    roster.status = "published";
    await roster.save();

    res.json({
      message: "Roster published successfully.",
      roster
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to publish roster.",
      error: error.message
    });
  }
};

export const createRosterRevision = async (req, res) => {
  try {
    const { rosterId } = req.params;
    const sourceRoster = await Roster.findById(rosterId);

    if (!sourceRoster) {
      return res.status(404).json({ message: "Source roster not found." });
    }

    const latestForMonth = await Roster.findOne({
      month: sourceRoster.month,
      year: sourceRoster.year
    }).sort({ version: -1 });

    const nextVersion = latestForMonth ? latestForMonth.version + 1 : 1;

    const newRoster = await Roster.create({
      month: sourceRoster.month,
      year: sourceRoster.year,
      status: "draft",
      generatedBy: req.admin?._id || null,
      version: nextVersion
    });

    const sourceEntries = await RosterEntry.find({
      rosterId: sourceRoster._id
    }).lean();

    if (sourceEntries.length > 0) {
      await RosterEntry.insertMany(
        sourceEntries.map((entry) => ({
          rosterId: newRoster._id,
          employeeId: entry.employeeId,
          brandId: entry.brandId,
          processId: entry.processId,
          date: entry.date,
          status: entry.status,
          shiftStart: entry.shiftStart,
          shiftEnd: entry.shiftEnd,
          reason: entry.reason
        }))
      );
    }

    const evaluation = await evaluateRosterConflicts(newRoster);
    newRoster.status = "draft";
    await newRoster.save();

    res.status(201).json({
      message: `Created draft revision v${nextVersion} from v${sourceRoster.version}. Original version preserved.`,
      roster: newRoster,
      conflictsCount: evaluation.conflicts.length,
      hardConflictsCount: evaluation.hardConflictsCount
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to create roster revision.",
      error: error.message
    });
  }
};

export const createRosterEntry = async (req, res) => {
  try {
    const { rosterId } = req.params;
    const { employeeId, brandId, processId, date, status, shiftStart, shiftEnd, reason } = req.body;

    const roster = await Roster.findById(rosterId);
    if (!roster) {
      return res.status(404).json({ message: "Roster not found." });
    }

    if (roster.status === "published") {
      return res.status(403).json({
        message: "Published rosters are protected and cannot be modified. Create a new draft revision instead."
      });
    }

    if (!employeeId || !date || !status) {
      return res.status(400).json({
        message: "Employee, date and status are required."
      });
    }

    const entryDate = new Date(`${getDateKey(date)}T00:00:00.000Z`);
    if (
      entryDate.getUTCFullYear() !== roster.year ||
      entryDate.getUTCMonth() + 1 !== roster.month
    ) {
      return res.status(400).json({
        message: "Entry date must belong to the roster's month and year."
      });
    }

    const employee = await Employee.findOne({ _id: employeeId, status: "active" });
    if (!employee) {
      return res.status(400).json({ message: "Employee does not exist or is inactive." });
    }

    if (status === "working") {
      if (!brandId || !processId) {
        return res.status(400).json({
          message: "Brand and process are required for working entries."
        });
      }

      const [brand, process, assignment] = await Promise.all([
        Brand.findOne({ _id: brandId, status: "active" }),
        Process.findOne({ _id: processId, status: "active" }),
        Assignment.findOne({
          employeeId,
          brandId,
          processId,
          status: "active",
          startDate: { $lte: entryDate },
          $or: [{ endDate: null }, { endDate: { $gte: entryDate } }]
        })
      ]);

      if (!brand || !process || !assignment) {
        return res.status(400).json({
          message: "Employee is not actively assigned to this brand and process on this date."
        });
      }

      const startMin = parseTimeToMinutes(shiftStart);
      const endMin = parseTimeToMinutes(shiftEnd);
      if (startMin === null || endMin === null || startMin >= endMin) {
        return res.status(400).json({
          message: "Valid shift start and end times are required (start must be earlier than end)."
        });
      }

      const existingWorking = await RosterEntry.findOne({
        rosterId,
        employeeId,
        status: "working",
        date: entryDate
      });

      if (existingWorking) {
        return res.status(400).json({
          message: "Employee already has a working assignment on this date."
        });
      }
    }

    const created = await RosterEntry.create({
      rosterId,
      employeeId,
      brandId: status === "working" ? brandId : null,
      processId: status === "working" ? processId : null,
      date: entryDate,
      status,
      shiftStart: status === "working" ? shiftStart : null,
      shiftEnd: status === "working" ? shiftEnd : null,
      reason: reason || ""
    });

    await evaluateRosterConflicts(roster);
    roster.status = "draft";
    await roster.save();

    const entry = await RosterEntry.findById(created._id)
      .populate("employeeId", "name employeeCode")
      .populate("brandId", "name code")
      .populate("processId", "name code");

    res.status(201).json({
      message: "Roster entry created successfully. Please validate the roster.",
      entry,
      rosterStatus: roster.status
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to create roster entry.",
      error: error.message
    });
  }
};

export const updateRosterEntry = async (req, res) => {
  try {
    const { entryId } = req.params;
    const {
      employeeId,
      status,
      brandId,
      processId,
      shiftStart,
      shiftEnd,
      reason
    } = req.body;

    const entry = await RosterEntry.findById(entryId);

    if (!entry) {
      return res.status(404).json({
        message: "Roster entry not found."
      });
    }

    const roster = await Roster.findById(entry.rosterId);

    if (!roster) {
      return res.status(404).json({
        message: "Roster not found."
      });
    }

    if (roster.status === "published") {
      return res.status(403).json({
        message: "Published rosters are protected and cannot be edited. Create a new draft revision instead."
      });
    }

    const allowedStatuses = [
      "working",
      "weekly_off",
      "leave",
      "holiday",
      "comp_off"
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: "Invalid roster entry status."
      });
    }

    const selectedEmployeeId = employeeId || entry.employeeId;

    const employee = await Employee.findOne({
      _id: selectedEmployeeId,
      status: "active"
    });

    if (!employee) {
      return res.status(400).json({
        message: "Employee does not exist or is inactive."
      });
    }

    if (status === "working") {
      if (!brandId || !processId) {
        return res.status(400).json({
          message: "Brand and process are required for working assignments."
        });
      }

      const [brand, process, assignment] = await Promise.all([
        Brand.findOne({ _id: brandId, status: "active" }),
        Process.findOne({ _id: processId, status: "active" }),
        Assignment.findOne({
          employeeId: selectedEmployeeId,
          brandId,
          processId,
          status: "active",
          startDate: { $lte: entry.date },
          $or: [
            { endDate: null },
            { endDate: { $gte: entry.date } }
          ]
        })
      ]);

      if (!brand || !process || !assignment) {
        return res.status(400).json({
          message: "Employee is not actively assigned to this brand and process on this date."
        });
      }

      const startMin = parseTimeToMinutes(shiftStart);
      const endMin = parseTimeToMinutes(shiftEnd);
      if (startMin === null || endMin === null || startMin >= endMin) {
        return res.status(400).json({
          message: "Valid shift start and end times are required (start must be earlier than end)."
        });
      }

      const dateStart = new Date(entry.date);
      dateStart.setUTCHours(0, 0, 0, 0);

      const dateEnd = new Date(dateStart);
      dateEnd.setUTCDate(dateEnd.getUTCDate() + 1);

      const availabilityRecords = await Availability.find({
        employeeId: selectedEmployeeId,
        status: "approved"
      });

      const unavailable = availabilityRecords.some((item) => {
        const dateMatches =
          item.startDate &&
          item.endDate &&
          new Date(item.startDate) < dateEnd &&
          new Date(item.endDate) >= dateStart;

        const recurringMatches =
          item.recurringDays.includes(entry.date.getUTCDay()) &&
          (!item.effectiveFrom || item.effectiveFrom < dateEnd) &&
          (!item.effectiveUntil || item.effectiveUntil >= dateStart);

        return dateMatches || recurringMatches;
      });

      if (unavailable) {
        return res.status(400).json({
          message: "Employee has an approved availability restriction on this date."
        });
      }

      const overlappingEntry = await RosterEntry.findOne({
        _id: { $ne: entry._id },
        rosterId: entry.rosterId,
        employeeId: selectedEmployeeId,
        status: "working",
        date: {
          $gte: dateStart,
          $lt: dateEnd
        }
      });

      if (overlappingEntry) {
        return res.status(400).json({
          message: "Employee already has another working assignment on this date."
        });
      }

      entry.brandId = brandId;
      entry.processId = processId;
      entry.shiftStart = shiftStart || null;
      entry.shiftEnd = shiftEnd || null;
    } else {
      entry.brandId = null;
      entry.processId = null;
      entry.shiftStart = null;
      entry.shiftEnd = null;
    }

    entry.employeeId = selectedEmployeeId;
    entry.status = status;
    entry.reason = reason || "";

    await entry.save();

    const evaluation = await evaluateRosterConflicts(roster);
    roster.status = "draft";
    await roster.save();

    const updatedEntry = await RosterEntry.findById(entry._id)
      .populate("employeeId", "name employeeCode")
      .populate("brandId", "name code")
      .populate("processId", "name code");

    res.json({
      message: "Roster entry updated successfully. Please validate the roster again.",
      entry: updatedEntry,
      rosterStatus: roster.status,
      conflictsCount: evaluation.conflicts.length,
      hardConflictsCount: evaluation.hardConflictsCount
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to update roster entry.",
      error: error.message
    });
  }
};

export const getReplacementSuggestions = async (req, res) => {
  try {
    const { rosterId } = req.params;
    const { brandId, processId, date, excludeEmployeeId } = req.query;

    if (!brandId || !processId || !date) {
      return res.status(400).json({
        message: "brandId, processId and date are required."
      });
    }

    const roster = await Roster.findById(rosterId);
    if (!roster) {
      return res.status(404).json({ message: "Roster not found." });
    }

    const suggestions = await findEligibleReplacements({
      rosterId,
      brandId,
      processId,
      date,
      excludeEmployeeIds: excludeEmployeeId ? [excludeEmployeeId] : []
    });

    res.json({
      count: suggestions.length,
      suggestions
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to find replacement employees.",
      error: error.message
    });
  }
};

export const reassignRosterWork = async (req, res) => {
  try {
    const { rosterId } = req.params;
    const {
      conflictId,
      unavailableEmployeeId,
      replacementEmployeeId,
      brandId,
      processId,
      date,
      unavailableStatus = "leave",
      allowCrossSkill = false,
      reason
    } = req.body;

    const roster = await Roster.findById(rosterId);
    if (!roster) {
      return res.status(404).json({ message: "Roster not found." });
    }

    if (roster.status === "published") {
      return res.status(403).json({
        message: "Published rosters are protected. Create a new draft revision before reassigning."
      });
    }

    if (!replacementEmployeeId || !brandId || !processId || !date) {
      return res.status(400).json({
        message: "Replacement employee, brand, process and date are required."
      });
    }

    const targetDate = new Date(`${getDateKey(date)}T00:00:00.000Z`);
    const dateEnd = new Date(targetDate);
    dateEnd.setUTCDate(dateEnd.getUTCDate() + 1);

    const [replacement, rule, assignment] = await Promise.all([
      Employee.findOne({ _id: replacementEmployeeId, status: "active" }),
      BrandProcessRule.findOne({ brandId, processId, status: "active" }),
      Assignment.findOne({
        employeeId: replacementEmployeeId,
        brandId,
        processId,
        status: "active",
        startDate: { $lte: targetDate },
        $or: [{ endDate: null }, { endDate: { $gte: targetDate } }]
      })
    ]);

    if (!replacement) {
      return res.status(400).json({ message: "Replacement employee not found or inactive." });
    }

    if (!assignment) {
      if (!allowCrossSkill) {
        return res.status(400).json({
          message: `${replacement.name} does not have an active assignment for this brand and process on ${getDateKey(targetDate)}.`
        });
      }

      const [brandDoc, processDoc] = await Promise.all([
        Brand.findOne({ _id: brandId, status: "active" }),
        Process.findOne({ _id: processId, status: "active" })
      ]);

      if (!brandDoc || !processDoc) {
        return res.status(400).json({
          message: "Brand or process is not active."
        });
      }

      const existingActiveSameTriple = await Assignment.findOne({
        employeeId: replacementEmployeeId,
        brandId,
        processId,
        status: "active"
      });

      if (existingActiveSameTriple) {
        if (existingActiveSameTriple.startDate > targetDate) {
          existingActiveSameTriple.startDate = targetDate;
        }
        if (
          existingActiveSameTriple.endDate &&
          existingActiveSameTriple.endDate < targetDate
        ) {
          existingActiveSameTriple.endDate = targetDate;
        }
        await existingActiveSameTriple.save();
      } else {
        await Assignment.create({
          employeeId: replacementEmployeeId,
          brandId,
          processId,
          status: "active",
          startDate: targetDate,
          endDate: targetDate
        });
      }
    }

    const existingWorking = await RosterEntry.findOne({
      rosterId,
      employeeId: replacementEmployeeId,
      status: "working",
      date: { $gte: targetDate, $lt: dateEnd }
    });

    if (existingWorking) {
      return res.status(400).json({
        message: `${replacement.name} is already working on another assignment on ${getDateKey(targetDate)}.`
      });
    }

    // If an unavailable employee was scheduled on this date, convert their entry to leave/off
    if (unavailableEmployeeId) {
      await RosterEntry.updateMany(
        {
          rosterId,
          employeeId: unavailableEmployeeId,
          status: "working",
          date: { $gte: targetDate, $lt: dateEnd }
        },
        {
          $set: {
            status: ["leave", "weekly_off", "comp_off", "holiday"].includes(unavailableStatus)
              ? unavailableStatus
              : "leave",
            brandId: null,
            processId: null,
            shiftStart: null,
            shiftEnd: null,
            reason: reason || "Reassigned due to unavailability"
          }
        }
      );
    }

    const shiftStart = rule?.requiredShift?.start || "09:00";
    const shiftEnd = rule?.requiredShift?.end || "18:00";

    const existingReplacementEntry = await RosterEntry.findOne({
      rosterId,
      employeeId: replacementEmployeeId,
      date: { $gte: targetDate, $lt: dateEnd }
    });

    if (existingReplacementEntry) {
      existingReplacementEntry.status = "working";
      existingReplacementEntry.brandId = brandId;
      existingReplacementEntry.processId = processId;
      existingReplacementEntry.shiftStart = shiftStart;
      existingReplacementEntry.shiftEnd = shiftEnd;
      existingReplacementEntry.reason = reason || "Reassigned as coverage replacement";
      await existingReplacementEntry.save();
    } else {
      await RosterEntry.create({
        rosterId,
        employeeId: replacementEmployeeId,
        brandId,
        processId,
        date: targetDate,
        status: "working",
        shiftStart,
        shiftEnd,
        reason: reason || "Reassigned as coverage replacement"
      });
    }

    if (conflictId) {
      await Conflict.findByIdAndUpdate(conflictId, {
        status: "resolved",
        resolution: `Reassigned to ${replacement.name}`
      });
    }

    const evaluation = await evaluateRosterConflicts(roster);

    res.json({
      message: `Work reassigned to ${replacement.name}. Roster revalidated (${evaluation.hardConflictsCount} hard conflict(s) remaining).`,
      roster: evaluation.roster,
      conflictsCount: evaluation.conflicts.length,
      hardConflictsCount: evaluation.hardConflictsCount,
      conflicts: evaluation.conflicts
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to reassign roster work.",
      error: error.message
    });
  }
};
