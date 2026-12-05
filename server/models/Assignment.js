import mongoose from "mongoose";

const assignmentSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true
    },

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

    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active"
    },

    startDate: {
      type: Date,
      required: true
    },

    endDate: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

// Prevent duplicate ACTIVE employee-brand-process assignments while preserving
// inactive historical records for reactivation or reassignment.
assignmentSchema.index(
  {
    employeeId: 1,
    brandId: 1,
    processId: 1
  },
  {
    unique: true,
    name: "unique_active_assignment",
    partialFilterExpression: { status: "active" }
  }
);

assignmentSchema.index({ employeeId: 1, status: 1 });
assignmentSchema.index({ brandId: 1, processId: 1, status: 1 });

const Assignment = mongoose.model("Assignment", assignmentSchema);

export const ensureAssignmentIndexes = async () => {
  try {
    const indexes = await Assignment.collection.indexes();
    const legacyIndex = indexes.find(
      (idx) =>
        idx.name === "employeeId_1_brandId_1_processId_1" &&
        !idx.partialFilterExpression
    );

    if (legacyIndex) {
      await Assignment.collection.dropIndex("employeeId_1_brandId_1_processId_1");
    }

    await Assignment.createIndexes();
  } catch (error) {
    // Ignore NamespaceNotFound on fresh empty databases before first insert
    if (error.codeName !== "NamespaceNotFound") {
      console.warn("Assignment index sync warning:", error.message);
    }
  }
};

export default Assignment;
