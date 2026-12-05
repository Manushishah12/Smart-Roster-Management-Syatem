
import mongoose from "mongoose";

const holidaySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    date: {
      type: Date,
      required: true
    },

    scope: {
      type: String,
      enum: ["global", "brand"],
      default: "global"
    },

    brandId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Brand",
      default: null
    },

    description: {
      type: String,
      default: ""
    },

    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active"
    }
  },
  {
    timestamps: true
  }
);

holidaySchema.index({ date: 1, scope: 1, brandId: 1 });

const Holiday = mongoose.model("Holiday", holidaySchema);

export default Holiday;
