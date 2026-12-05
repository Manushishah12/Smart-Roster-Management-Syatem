
import mongoose from "mongoose";

const brandProcessRuleSchema = new mongoose.Schema(
  {
    brandId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Brand",
      required: true
    },

    processId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Process",
      required: true
    },

    workingDays: {
      type: [Number],
      required: true,
      default: [1, 2, 3, 4, 5, 6, 0]
    },

    holidayPolicy: {
      type: String,
      enum: ["working", "off"],
      default: "off"
    },

    minimumStaff: {
      type: Number,
      required: true,
      min: 1,
      default: 1
    },

    requiredShift: {
      start: {
        type: String,
        default: "09:00"
      },
      end: {
        type: String,
        default: "18:00"
      }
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

brandProcessRuleSchema.index(
  { brandId: 1, processId: 1 },
  { unique: true }
);

const BrandProcessRule = mongoose.model(
  "BrandProcessRule",
  brandProcessRuleSchema
);

export default BrandProcessRule;
