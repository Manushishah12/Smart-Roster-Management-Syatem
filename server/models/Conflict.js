import mongoose from "mongoose";

const conflictSchema = new mongoose.Schema(
  {
    rosterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Roster",
      required: true
    },

    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      default: null
    },

    brandId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Brand",
      default: null
    },

    processId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Process",
      default: null
    },

    date: {
      type: Date,
      required: true
    },

    category: {
      type: String,
      enum: ["hard", "soft"],
      default: "hard"
    },

    type: {
      type: String,
      enum: [
        "coverage_gap",
        "insufficient_staff",
        "leave_conflict",
        "overlapping_assignment",
        "weekly_off_violation",
        "outside_assignment_dates",
        "inactive_entity",
        "invalid_shift",
        "working_day_rule_violation",
        "holiday_policy_violation",
        "unfair_weekly_off",
        "preference_violation",
        "uneven_workload"
      ],
      required: true
    },

    severity: {
      type: String,
      enum: ["low", "medium", "high", "critical"],
      default: "medium"
    },

    message: {
      type: String,
      required: true
    },

    suggestedResolution: {
      type: String,
      default: ""
    },

    suggestedBackupIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Employee"
      }
    ],

    status: {
      type: String,
      enum: ["open", "resolved", "ignored"],
      default: "open"
    },

    resolution: {
      type: String,
      default: ""
    }
  },
  {
    timestamps: true
  }
);

conflictSchema.index({
  rosterId: 1,
  status: 1,
  severity: 1
});

const Conflict = mongoose.model("Conflict", conflictSchema);

export default Conflict;
