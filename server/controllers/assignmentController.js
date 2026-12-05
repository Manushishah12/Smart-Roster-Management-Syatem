import Assignment from "../models/Assignment.js";
import Employee from "../models/Employee.js";
import Brand from "../models/Brand.js";
import Process from "../models/Process.js";

const parseDateOnly = (value) => {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(
    Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate())
  );
};

const populateAssignment = (query) =>
  query
    .populate({
      path: "employeeId",
      select: "name employeeCode status role podId",
      populate: { path: "podId", select: "name code" }
    })
    .populate("brandId", "name code status")
    .populate("processId", "name code status");

export const getAssignments = async (req, res) => {
  try {
    const { employeeId, brandId, processId, status, search } = req.query;

    const filter = {};
    if (employeeId) filter.employeeId = employeeId;
    if (brandId) filter.brandId = brandId;
    if (processId) filter.processId = processId;
    if (status && status !== "all") filter.status = status;

    let assignments = await populateAssignment(
      Assignment.find(filter).sort({ createdAt: -1 })
    );

    if (search && search.trim()) {
      const term = search.trim().toLowerCase();
      assignments = assignments.filter((item) => {
        const empName = item.employeeId?.name?.toLowerCase() || "";
        const empCode = item.employeeId?.employeeCode?.toLowerCase() || "";
        const brandName = item.brandId?.name?.toLowerCase() || "";
        const brandCode = item.brandId?.code?.toLowerCase() || "";
        const procName = item.processId?.name?.toLowerCase() || "";
        const procCode = item.processId?.code?.toLowerCase() || "";

        return (
          empName.includes(term) ||
          empCode.includes(term) ||
          brandName.includes(term) ||
          brandCode.includes(term) ||
          procName.includes(term) ||
          procCode.includes(term)
        );
      });
    }

    res.json({
      count: assignments.length,
      assignments
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch assignments.",
      error: error.message
    });
  }
};

export const createAssignment = async (req, res) => {
  try {
    const {
      employeeId,
      brandId,
      processId,
      startDate,
      endDate,
      status = "active"
    } = req.body;

    if (!employeeId || !brandId || !processId) {
      return res.status(400).json({
        message: "Employee, brand and process are required."
      });
    }

    if (!["active", "inactive"].includes(status)) {
      return res.status(400).json({
        message: "Status must be active or inactive."
      });
    }

    const parsedStart = startDate ? parseDateOnly(startDate) : parseDateOnly(new Date());
    if (!parsedStart) {
      return res.status(400).json({
        message: "Please provide a valid start date."
      });
    }

    const parsedEnd = endDate ? parseDateOnly(endDate) : null;
    if (endDate && !parsedEnd) {
      return res.status(400).json({
        message: "Please provide a valid end date."
      });
    }

    if (parsedEnd && parsedEnd < parsedStart) {
      return res.status(400).json({
        message: "End date cannot be earlier than start date."
      });
    }

    const [employee, brand, process] = await Promise.all([
      Employee.findById(employeeId),
      Brand.findById(brandId),
      Process.findById(processId)
    ]);

    if (!employee || !brand || !process) {
      return res.status(404).json({
        message: "Employee, brand or process not found."
      });
    }

    if (status === "active") {
      if (employee.status !== "active") {
        return res.status(400).json({
          message: `Cannot assign inactive employee (${employee.name}).`
        });
      }
      if (brand.status !== "active") {
        return res.status(400).json({
          message: `Cannot assign to inactive brand (${brand.name}).`
        });
      }
      if (process.status !== "active") {
        return res.status(400).json({
          message: `Cannot assign to inactive process (${process.name}).`
        });
      }

      const duplicateActive = await Assignment.findOne({
        employeeId,
        brandId,
        processId,
        status: "active"
      });

      if (duplicateActive) {
        return res.status(409).json({
          message: "This employee already has an active assignment for this brand and process."
        });
      }
    }

    const created = await Assignment.create({
      employeeId,
      brandId,
      processId,
      startDate: parsedStart,
      endDate: parsedEnd,
      status
    });

    const assignment = await populateAssignment(Assignment.findById(created._id));

    res.status(201).json({
      message: "Assignment created successfully.",
      assignment
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "This employee already has an active assignment for this brand and process."
      });
    }

    res.status(500).json({
      message: "Failed to create assignment.",
      error: error.message
    });
  }
};

export const updateAssignment = async (req, res) => {
  try {
    const { id } = req.params;
    const { employeeId, brandId, processId, startDate, endDate, status } = req.body;

    const existing = await Assignment.findById(id);
    if (!existing) {
      return res.status(404).json({
        message: "Assignment not found."
      });
    }

    const nextEmployeeId = employeeId || existing.employeeId;
    const nextBrandId = brandId || existing.brandId;
    const nextProcessId = processId || existing.processId;
    const nextStatus = status || existing.status;

    if (!["active", "inactive"].includes(nextStatus)) {
      return res.status(400).json({
        message: "Status must be active or inactive."
      });
    }

    const nextStart =
      startDate !== undefined ? parseDateOnly(startDate) : existing.startDate;
    if (!nextStart) {
      return res.status(400).json({
        message: "Please provide a valid start date."
      });
    }

    let nextEnd = existing.endDate;
    if (endDate !== undefined) {
      if (endDate === null || endDate === "") {
        nextEnd = null;
      } else {
        nextEnd = parseDateOnly(endDate);
        if (!nextEnd) {
          return res.status(400).json({
            message: "Please provide a valid end date."
          });
        }
      }
    }

    if (nextEnd && nextEnd < nextStart) {
      return res.status(400).json({
        message: "End date cannot be earlier than start date."
      });
    }

    const [employee, brand, process] = await Promise.all([
      Employee.findById(nextEmployeeId),
      Brand.findById(nextBrandId),
      Process.findById(nextProcessId)
    ]);

    if (!employee || !brand || !process) {
      return res.status(404).json({
        message: "Employee, brand or process not found."
      });
    }

    if (nextStatus === "active") {
      if (employee.status !== "active") {
        return res.status(400).json({
          message: `Cannot activate assignment for inactive employee (${employee.name}).`
        });
      }
      if (brand.status !== "active") {
        return res.status(400).json({
          message: `Cannot activate assignment for inactive brand (${brand.name}).`
        });
      }
      if (process.status !== "active") {
        return res.status(400).json({
          message: `Cannot activate assignment for inactive process (${process.name}).`
        });
      }

      const duplicateActive = await Assignment.findOne({
        _id: { $ne: existing._id },
        employeeId: nextEmployeeId,
        brandId: nextBrandId,
        processId: nextProcessId,
        status: "active"
      });

      if (duplicateActive) {
        return res.status(409).json({
          message: "Another active assignment already exists for this employee, brand and process."
        });
      }
    }

    existing.employeeId = nextEmployeeId;
    existing.brandId = nextBrandId;
    existing.processId = nextProcessId;
    existing.startDate = nextStart;
    existing.endDate = nextEnd;
    existing.status = nextStatus;

    await existing.save();

    const assignment = await populateAssignment(Assignment.findById(existing._id));

    res.json({
      message: "Assignment updated successfully.",
      assignment
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "Another active assignment already exists for this employee, brand and process."
      });
    }

    res.status(500).json({
      message: "Failed to update assignment.",
      error: error.message
    });
  }
};

export const deactivateAssignment = async (req, res) => {
  try {
    const { id } = req.params;
    const assignment = await Assignment.findById(id);

    if (!assignment) {
      return res.status(404).json({
        message: "Assignment not found."
      });
    }

    assignment.status = "inactive";
    if (!assignment.endDate) {
      assignment.endDate = parseDateOnly(new Date());
    }
    await assignment.save();

    const populated = await populateAssignment(Assignment.findById(assignment._id));

    res.json({
      message: "Assignment deactivated successfully. Historical roster records are preserved.",
      assignment: populated
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to deactivate assignment.",
      error: error.message
    });
  }
};
