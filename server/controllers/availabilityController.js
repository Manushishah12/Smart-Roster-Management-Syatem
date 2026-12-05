import Availability from "../models/Availability.js";
import Employee from "../models/Employee.js";
import { flagPostGenerationAvailabilityImpacts } from "../services/validationService.js";

export const getAvailability = async (req, res) => {
  try {
    const availability = await Availability.find()
      .populate("employeeId", "name employeeCode")
      .sort({ startDate: 1 });

    res.json({
      count: availability.length,
      availability
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch availability records.",
      error: error.message
    });
  }
};

export const createAvailability = async (req, res) => {
  try {
    const {
      employeeId,
      type,
      startDate,
      endDate,
      recurringDays,
      effectiveFrom,
      effectiveUntil,
      reason,
      status
    } = req.body;

    if (!employeeId || !type) {
      return res.status(400).json({
        message: "Employee and type are required."
      });
    }

    if (!startDate && !recurringDays?.length) {
      return res.status(400).json({
        message: "Provide a start date or recurring days."
      });
    }

    if (startDate && endDate && new Date(endDate) < new Date(startDate)) {
      return res.status(400).json({
        message: "End date cannot be earlier than start date."
      });
    }

    const employee = await Employee.findById(employeeId);

    if (!employee) {
      return res.status(404).json({
        message: "Employee not found."
      });
    }

    const record = await Availability.create({
      employeeId,
      type,
      startDate: startDate || null,
      endDate: endDate || startDate || null,
      recurringDays: recurringDays || [],
      effectiveFrom: effectiveFrom || null,
      effectiveUntil: effectiveUntil || null,
      reason,
      status: status || "pending"
    });

    await record.populate("employeeId", "name employeeCode");

    let impact = { impactedRosters: [] };
    if (record.status === "approved") {
      impact = await flagPostGenerationAvailabilityImpacts(record);
    }

    res.status(201).json({
      message: "Availability record created successfully.",
      record,
      impactedRosters: impact.impactedRosters
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to create availability record.",
      error: error.message
    });
  }
};

export const updateAvailability = async (req, res) => {
  try {
    const { status } = req.body;

    if (!["approved", "rejected"].includes(status)) {
      return res.status(400).json({
        message: "Status must be approved or rejected."
      });
    }

    const record = await Availability.findById(req.params.id);

    if (!record) {
      return res.status(404).json({
        message: "Availability record not found."
      });
    }

    if (record.status !== "pending") {
      return res.status(400).json({
        message: "Only pending requests can be updated."
      });
    }

    record.status = status;
    await record.save();

    await record.populate("employeeId", "name employeeCode");

    let impact = { impactedRosters: [] };
    if (status === "approved") {
      impact = await flagPostGenerationAvailabilityImpacts(record);
    }

    res.json({
      message: `Availability request ${status} successfully.`,
      record,
      impactedRosters: impact.impactedRosters
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to update availability status.",
      error: error.message
    });
  }
};
