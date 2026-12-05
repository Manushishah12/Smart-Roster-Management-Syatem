
import Employee from "../models/Employee.js";
import Pod from "../models/Pod.js";

export const getEmployees = async (req, res) => {
  try {
    const employees = await Employee.find()
      .populate("podId", "name")
      .sort({ name: 1 });

    res.json({
      count: employees.length,
      employees
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch employees.",
      error: error.message
    });
  }
};

export const getEmployeeById = async (req, res) => {
  try {
    const employee = await Employee.findById(req.params.id)
      .populate("podId", "name");

    if (!employee) {
      return res.status(404).json({
        message: "Employee not found."
      });
    }

    res.json(employee);
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch employee.",
      error: error.message
    });
  }
};

export const createEmployee = async (req, res) => {
  try {
    const {
      employeeCode,
      name,
      email,
      phone,
      podId,
      role,
      status
    } = req.body;

    if (!employeeCode || !name || !email) {
      return res.status(400).json({
        message: "Employee code, name and email are required."
      });
    }

    const existingEmployee = await Employee.findOne({
      $or: [
        { employeeCode: employeeCode.toUpperCase() },
        { email: email.toLowerCase() }
      ]
    });

    if (existingEmployee) {
      return res.status(409).json({
        message: "Employee code or email already exists."
      });
    }

    const employee = await Employee.create({
      employeeCode,
      name,
      email,
      phone,
      podId: podId || null,
      role,
      status
    });

    res.status(201).json({
      message: "Employee created successfully.",
      employee
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to create employee.",
      error: error.message
    });
  }
};

export const updateEmployee = async (req, res) => {
  try {
    const employee = await Employee.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,
        runValidators: true
      }
    ).populate("podId", "name");

    if (!employee) {
      return res.status(404).json({
        message: "Employee not found."
      });
    }

    res.json({
      message: "Employee updated successfully.",
      employee
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to update employee.",
      error: error.message
    });
  }
};

export const deleteEmployee = async (req, res) => {
  try {
    const employee = await Employee.findByIdAndUpdate(
      req.params.id,
      { status: "inactive" },
      {
        new: true,
        runValidators: true
      }
    ).populate("podId", "name");

    if (!employee) {
      return res.status(404).json({
        message: "Employee not found."
      });
    }

    res.json({
      message: "Employee deactivated successfully.",
      employee
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to deactivate employee.",
      error: error.message
    });
  }
};
