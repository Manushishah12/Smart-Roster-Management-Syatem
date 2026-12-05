
import mongoose from "mongoose";

const rosterSchema = new mongoose.Schema(
  {
    month: {
      type: Number,
      required: true,
      min: 1,
      max: 12
    },

    year: {
      type: Number,
      required: true
    },

    status: {
      type: String,
      enum: ["draft", "validated", "approved", "published"],
      default: "draft"
    },

    generatedAt: {
      type: Date,
      default: Date.now
    },

    generatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      default: null
    },

    version: {
      type: Number,
      default: 1
    }
  },
  {
    timestamps: true
  }
);

rosterSchema.index(
  { month: 1, year: 1, version: 1 },
  { unique: true }
);

const Roster = mongoose.model("Roster", rosterSchema);

export default Roster;
