import mongoose from "mongoose";
import dotenv from "dotenv";
import connectDB from "../config/db.js";
import Employee from "../models/Employee.js";
import Pod from "../models/Pod.js";
import Brand from "../models/Brand.js";
import Process from "../models/Process.js";
import Assignment from "../models/Assignment.js";
import BrandProcessRule from "../models/BrandProcessRule.js";
import Holiday from "../models/Holiday.js";
import Availability from "../models/Availability.js";

dotenv.config();

const seedData = async () => {
  try {
    await connectDB();

    await Promise.all([
      Employee.deleteMany({}),
      Pod.deleteMany({}),
      Brand.deleteMany({}),
      Process.deleteMany({}),
      Assignment.deleteMany({}),
      BrandProcessRule.deleteMany({}),
      Holiday.deleteMany({}),
      Availability.deleteMany({})
    ]);

    const pods = await Pod.insertMany([
      { name: "Alpha Pod", code: "ALPHA", description: "Enterprise & 24x7 D2C Brands" },
      { name: "Beta Pod", code: "BETA", description: "Growth & Lifestyle D2C Brands" },
      { name: "Gamma Pod", code: "GAMMA", description: "Wellness & Beauty D2C Brands" },
      { name: "Delta Pod", code: "DELTA", description: "Electronics & Shared Operations" }
    ]);

    // 10 brands: 8 (80%) single-dedicated-resource brands, 2 (20%) multi-resource (2-3 employees) brands
    const brands = await Brand.insertMany([
      { name: "Lumina Skin", code: "LUMINA", description: "Single-resource skincare brand (365-day CS)" },
      { name: "Velvet Brew", code: "VELVET", description: "Single-resource specialty coffee brand" },
      { name: "Kinetix Gear", code: "KINETIX", description: "Single-resource fitness accessories" },
      { name: "Aura Home", code: "AURA", description: "Single-resource home decor" },
      { name: "Zest Organics", code: "ZEST", description: "Single-resource organic pantry" },
      { name: "Nori Botanicals", code: "NORI", description: "Single-resource haircare" },
      { name: "Solstice Wear", code: "SOLSTICE", description: "Single-resource apparel" },
      { name: "Pebble Pets", code: "PEBBLE", description: "Single-resource pet nutrition" },
      { name: "Apex Audio", code: "APEX", description: "Multi-resource flagship electronics (3 employees)" },
      { name: "Nova Athletics", code: "NOVA", description: "Multi-resource sportswear brand (3 employees)" }
    ]);

    const processes = await Process.insertMany([
      { name: "Customer Support", code: "CS", description: "Omnichannel ticket & chat support" },
      { name: "Abandoned Cart Conversions", code: "ACC", description: "Checkout recovery & outbound follow-up" },
      { name: "Non-Delivery Report", code: "NDR", description: "Logistics exception & RTO mitigation" },
      { name: "Retention & QA", code: "RET", description: "Subscription retention & quality checks" }
    ]);

    const employeeNames = [
      "Aarav Sharma", "Vivaan Mehta", "Aditya Nair", "Vihaan Patel",
      "Arjun Rao", "Sai Krishnan", "Reyansh Joshi", "Ayaan Khan",
      "Krishna Iyer", "Ishaan Verma", "Ananya Gupta", "Diya Reddy",
      "Aadhya Singh", "Saanvi Kulkarni", "Myra Kapoor", "Ira Menon",
      "Anika Deshmukh", "Riya Chatterjee", "Kiara Malhotra", "Sara Bose",
      "Kabir Malhotra", "Rohan Das", "Rahul Bansal", "Karan Bhatia",
      "Devika Sengupta", "Priya Nambiar", "Neha Saxena", "Meera Pillai",
      "Ishita Agarwal", "Tara Choudhary", "Siddharth Jain", "Vikram Tiwari"
    ];

    const employees = await Employee.insertMany(
      employeeNames.map((name, index) => ({
        employeeCode: `EMP${String(index + 1).padStart(3, "0")}`,
        name,
        email: `emp${index + 1}@rosterflow.com`,
        podId: pods[index % pods.length]._id,
        role: index < 4 ? "pod_lead" : "employee",
        preferences: {
          preferredWeeklyOffDays: [index % 7],
          preferredShiftStart: index % 5 === 0 ? "10:00" : "09:00",
          preferredShiftEnd: index % 5 === 0 ? "19:00" : "18:00",
          maxWorkingDaysPerWeek: 6
        }
      }))
    );

    await Promise.all(
      pods.map((pod, index) =>
        Pod.findByIdAndUpdate(pod._id, {
          leadId: employees[index]._id
        })
      )
    );

    const assignmentData = [];
    const start = new Date("2026-01-01T00:00:00.000Z");

    // 80% (8 brands: indices 0..7) each have 1 dedicated primary employee handling all their processes
    for (let b = 0; b < 8; b++) {
      const dedicatedEmp = employees[b + 4];
      processes.slice(0, 2).forEach((proc) => {
        assignmentData.push({
          employeeId: dedicatedEmp._id,
          brandId: brands[b]._id,
          processId: proc._id,
          startDate: start
        });
      });

      // Cross-trained backup employees (from pool) supporting multiple brands
      const backupEmp = employees[20 + (b % 6)];
      assignmentData.push({
        employeeId: backupEmp._id,
        brandId: brands[b]._id,
        processId: processes[0]._id,
        startDate: start
      });
    }

    // Remaining 20% (Apex Audio [8] & Nova Athletics [9]) have 3 employees each:
    // Apex Audio: 3 employees handling separate & overlapping processes
    assignmentData.push(
      { employeeId: employees[12]._id, brandId: brands[8]._id, processId: processes[0]._id, startDate: start },
      { employeeId: employees[13]._id, brandId: brands[8]._id, processId: processes[0]._id, startDate: start }, // shared CS
      { employeeId: employees[13]._id, brandId: brands[8]._id, processId: processes[1]._id, startDate: start },
      { employeeId: employees[14]._id, brandId: brands[8]._id, processId: processes[2]._id, startDate: start },
      { employeeId: employees[15]._id, brandId: brands[8]._id, processId: processes[3]._id, startDate: start }
    );

    // Nova Athletics: 3 employees across CS, ACC, NDR + multi-brand floaters
    assignmentData.push(
      { employeeId: employees[16]._id, brandId: brands[9]._id, processId: processes[0]._id, startDate: start },
      { employeeId: employees[17]._id, brandId: brands[9]._id, processId: processes[1]._id, startDate: start },
      { employeeId: employees[18]._id, brandId: brands[9]._id, processId: processes[2]._id, startDate: start },
      { employeeId: employees[19]._id, brandId: brands[9]._id, processId: processes[0]._id, startDate: start }
    );

    await Assignment.insertMany(assignmentData);

    // Varied operating calendars across brands & processes
    const ruleData = [];
    for (let b = 0; b < brands.length; b++) {
      // CS operates 365 days for half the brands, Mon-Sat excl holidays for others
      ruleData.push({
        brandId: brands[b]._id,
        processId: processes[0]._id,
        workingDays: b % 2 === 0 ? [1, 2, 3, 4, 5, 6, 0] : [1, 2, 3, 4, 5, 6],
        holidayPolicy: b % 2 === 0 ? "working" : "off",
        minimumStaff: b >= 8 ? 2 : 1,
        requiredShift: { start: "09:00", end: "18:00" }
      });

      // ACC operates Mon-Fri or Mon-Sat with holidays off
      ruleData.push({
        brandId: brands[b]._id,
        processId: processes[1]._id,
        workingDays: b % 3 === 0 ? [1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6],
        holidayPolicy: "off",
        minimumStaff: 1,
        requiredShift: { start: "10:00", end: "19:00" }
      });
    }

    // NDR & Retention for multi-resource brands
    ruleData.push(
      {
        brandId: brands[8]._id,
        processId: processes[2]._id,
        workingDays: [1, 2, 3, 4, 5, 6],
        holidayPolicy: "off",
        minimumStaff: 1,
        requiredShift: { start: "09:00", end: "18:00" }
      },
      {
        brandId: brands[9]._id,
        processId: processes[2]._id,
        workingDays: [1, 2, 3, 4, 5, 6],
        holidayPolicy: "off",
        minimumStaff: 1,
        requiredShift: { start: "09:00", end: "18:00" }
      }
    );

    await BrandProcessRule.insertMany(ruleData);

    await Holiday.insertMany([
      {
        name: "Republic Day",
        date: new Date("2026-01-26T00:00:00.000Z"),
        scope: "global",
        description: "National public holiday"
      },
      {
        name: "Christmas Day",
        date: new Date("2026-12-25T00:00:00.000Z"),
        scope: "global",
        description: "Year-end public holiday"
      }
    ]);

    await Availability.insertMany([
      {
        employeeId: employees[4]._id,
        type: "leave",
        startDate: new Date("2026-12-14T00:00:00.000Z"),
        endDate: new Date("2026-12-15T00:00:00.000Z"),
        status: "approved",
        reason: "Planned family leave"
      },
      {
        employeeId: employees[12]._id,
        type: "leave",
        startDate: new Date("2026-12-18T00:00:00.000Z"),
        endDate: new Date("2026-12-18T00:00:00.000Z"),
        status: "pending",
        reason: "Personal appointment"
      }
    ]);

    console.log("RosterFlow realistic sample data created successfully!");
    console.log(`Employees: ${employees.length}`);
    console.log(`Pods: ${pods.length}`);
    console.log(`Brands: ${brands.length}`);
    console.log(`Processes: ${processes.length}`);
    console.log(`Assignments: ${assignmentData.length}`);
    console.log(`Scheduling rules: ${ruleData.length}`);

    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error("Seeding failed:", error.message);
    await mongoose.connection.close();
    process.exit(1);
  }
};

seedData();
