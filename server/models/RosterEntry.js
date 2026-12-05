
import mongoose from "mongoose";

const rosterEntrySchema = new mongoose.Schema(
  {
    rosterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Roster",
      required: true
    },

    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true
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

    status: {
      type: String,
      enum: [
        "working",
        "weekly_off",
        "leave",
        "holiday",
        "comp_off"
      ],
      required: true
    },

    shiftStart: {
      type: String,
      default: null
    },

    shiftEnd: {
      type: String,
      default: null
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

rosterEntrySchema.index({
  rosterId: 1,
  date: 1,
  employeeId: 1
});

const RosterEntry = mongoose.model(
  "RosterEntry",
  rosterEntrySchema
);

export default RosterEntry;
