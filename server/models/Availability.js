
import mongoose from "mongoose";

const availabilitySchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true
    },

    type: {
      type: String,
      enum: [
        "leave",
        "comp_off",
        "weekly_off",
        "unavailable"
      ],
      required: true
    },

    startDate: {
      type: Date,
      default: null
    },

    endDate: {
      type: Date,
      default: null
    },

    recurringDays: {
      type: [Number],
      default: []
    },

    effectiveFrom: {
      type: Date,
      default: null
    },

    effectiveUntil: {
      type: Date,
      default: null
    },

    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "approved"
    },

    reason: {
      type: String,
      default: ""
    }
  },
  {
    timestamps: true
  }
);

availabilitySchema.index({
  employeeId: 1,
  startDate: 1,
  endDate: 1
});

const Availability = mongoose.model(
  "Availability",
  availabilitySchema
);

export default Availability;
