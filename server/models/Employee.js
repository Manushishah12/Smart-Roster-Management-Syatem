
import mongoose from "mongoose";
// const Employee = mongoose.model("Employee", employeeSchema);

const employeeSchema = new mongoose.Schema(
  {
    employeeCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true
    },

    name: {
      type: String,
      required: true,
      trim: true
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },

    phone: {
      type: String,
      default: ""
    },

    podId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Pod",
      default: null
    },

    role: {
      type: String,
      enum: ["employee", "pod_lead"],
      default: "employee"
    },

    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active"
    },

    preferences: {
      preferredWeeklyOffDays: {
        type: [Number],
        default: []
      },
      preferredShiftStart: {
        type: String,
        default: ""
      },
      preferredShiftEnd: {
        type: String,
        default: ""
      },
      maxWorkingDaysPerWeek: {
        type: Number,
        default: 6,
        min: 1,
        max: 7
      }
    }
  },
  {
    timestamps: true
  }
);

const Employee = mongoose.models.Employee || mongoose.model("Employee", employeeSchema);

export default Employee;

