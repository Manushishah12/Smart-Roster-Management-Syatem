import Roster from "../models/Roster.js";
import RosterEntry from "../models/RosterEntry.js";
import Employee from "../models/Employee.js";
import Assignment from "../models/Assignment.js";
import BrandProcessRule from "../models/BrandProcessRule.js";
import Availability from "../models/Availability.js";
import Holiday from "../models/Holiday.js";
import {
  getDateKey,
  isDateBetween,
  getEmployeeAvailabilityStatus,
  getHolidayForBrand,
  evaluateRosterConflicts
} from "./validationService.js";

const getMonthDates = (year, month) => {
  const totalDays = new Date(Date.UTC(year, month, 0)).getUTCDate();

  return Array.from({ length: totalDays }, (_, index) =>
    new Date(Date.UTC(year, month - 1, index + 1))
  );
};

const isAssignmentActive = (assignment, date) => {
  return (
    assignment.status === "active" &&
    isDateBetween(date, assignment.startDate, assignment.endDate)
  );
};

const isWorkingDay = (date, workingDays) =>
  workingDays.includes(date.getUTCDay());

const getEligibleEmployees = (
  rule,
  date,
  employees,
  assignments,
  availabilityRecords,
  assignedEmployeeIds,
  weeklyOffs
) => {
  const brandId = rule.brandId._id.toString();
  const processId = rule.processId._id.toString();

  return employees.filter((employee) => {
    const employeeId = employee._id.toString();

    if (employee.status !== "active" || assignedEmployeeIds.has(employeeId)) {
      return false;
    }

    const hasAssignment = assignments.some(
      (assignment) =>
        assignment.employeeId.toString() === employeeId &&
        assignment.brandId.toString() === brandId &&
        assignment.processId.toString() === processId &&
        isAssignmentActive(assignment, date)
    );

    if (!hasAssignment) return false;
    if (weeklyOffs.has(`${employeeId}_${getDateKey(date)}`)) return false;

    return getEmployeeAvailabilityStatus(
      employee._id,
      date,
      availabilityRecords
    ).available;
  });
};

const selectBestEmployee = (candidates, workload, rule, date) => {
  const weekday = date.getUTCDay();
  const shiftStart = rule?.requiredShift?.start;

  return (
    [...candidates].sort((a, b) => {
      const workloadA = workload.get(a._id.toString()) || 0;
      const workloadB = workload.get(b._id.toString()) || 0;

      // Soft preference tie-breakers
      const prefOffPenaltyA = a.preferences?.preferredWeeklyOffDays?.includes(weekday) ? 1 : 0;
      const prefOffPenaltyB = b.preferences?.preferredWeeklyOffDays?.includes(weekday) ? 1 : 0;

      const shiftMatchA =
        a.preferences?.preferredShiftStart && shiftStart && a.preferences.preferredShiftStart !== shiftStart
          ? 1
          : 0;
      const shiftMatchB =
        b.preferences?.preferredShiftStart && shiftStart && b.preferences.preferredShiftStart !== shiftStart
          ? 1
          : 0;

      return (
        workloadA - workloadB ||
        prefOffPenaltyA - prefOffPenaltyB ||
        shiftMatchA - shiftMatchB ||
        a.name.localeCompare(b.name)
      );
    })[0] || null
  );
};

const loadRosterData = async () => {
  const [employees, assignments, rules, availabilityRecords, holidays] =
    await Promise.all([
      Employee.find({ status: "active" }),
      Assignment.find({ status: "active" }),
      BrandProcessRule.find({ status: "active" })
        .populate("brandId", "name status")
        .populate("processId", "name code status"),
      Availability.find({ status: "approved" }),
      Holiday.find({ status: "active" })
    ]);

  return {
    employees,
    assignments,
    rules: rules.filter(
      (rule) =>
        rule.brandId?.status === "active" &&
        rule.processId?.status === "active"
    ),
    availabilityRecords,
    holidays
  };
};

const allocateWeeklyOffs = (
  dates,
  employees,
  assignments,
  rules,
  availabilityRecords,
  holidays
) => {
  const weeklyOffs = new Set();
  const weeks = new Map();

  for (const date of dates) {
    const mondayOffset = (date.getUTCDay() + 6) % 7;
    const weekStart = new Date(date);
    weekStart.setUTCDate(date.getUTCDate() - mondayOffset);
    const key = getDateKey(weekStart);

    if (!weeks.has(key)) weeks.set(key, []);
    weeks.get(key).push(date);
  }

  for (const employee of employees) {
    const employeeId = employee._id.toString();

    const employeeAssignments = assignments.filter(
      (assignment) =>
        assignment.employeeId.toString() === employeeId &&
        assignment.status === "active"
    );

    if (employeeAssignments.length === 0) continue;

    for (const weekDates of weeks.values()) {
      if (weekDates.length !== 7) continue;

      const alreadyHasWeeklyOff = weekDates.some(
        (date) =>
          getEmployeeAvailabilityStatus(
            employee._id,
            date,
            availabilityRecords
          ).status === "weekly_off"
      );

      if (alreadyHasWeeklyOff) continue;

      const candidates = weekDates.filter(
        (date) =>
          getEmployeeAvailabilityStatus(
            employee._id,
            date,
            availabilityRecords
          ).available
      );

      if (candidates.length === 0) continue;

      let bestDate = candidates[0];
      let bestScore = -Infinity;

      for (const date of candidates) {
        let score = 0;

        // Reward preferred weekly off days as a soft preference
        if (employee.preferences?.preferredWeeklyOffDays?.includes(date.getUTCDay())) {
          score += 0.5;
        }

        for (const assignment of employeeAssignments) {
          if (!isAssignmentActive(assignment, date)) continue;

          const rule = rules.find(
            (item) =>
              item.brandId._id.toString() === assignment.brandId.toString() &&
              item.processId._id.toString() === assignment.processId.toString()
          );

          if (!rule || !isWorkingDay(date, rule.workingDays)) continue;

          const holiday = getHolidayForBrand(
            date,
            assignment.brandId,
            holidays
          );

          if (holiday && rule.holidayPolicy === "off") continue;

          const availableCount = employees.filter((candidate) => {
            const candidateId = candidate._id.toString();

            const hasAssignment = assignments.some(
              (item) =>
                item.employeeId.toString() === candidateId &&
                item.brandId.toString() === assignment.brandId.toString() &&
                item.processId.toString() === assignment.processId.toString() &&
                isAssignmentActive(item, date)
            );

            return (
              hasAssignment &&
              getEmployeeAvailabilityStatus(
                candidate._id,
                date,
                availabilityRecords
              ).available &&
              !weeklyOffs.has(`${candidateId}_${getDateKey(date)}`)
            );
          }).length;

          score += availableCount - rule.minimumStaff;
        }

        if (score > bestScore) {
          bestScore = score;
          bestDate = date;
        }
      }

      weeklyOffs.add(`${employeeId}_${getDateKey(bestDate)}`);
    }
  }

  return weeklyOffs;
};

export const generateMonthlyRoster = async (month, year, adminId) => {
  if (
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12 ||
    !Number.isInteger(year) ||
    year < 2020
  ) {
    throw new Error("Please provide a valid month and year.");
  }

  const {
    employees,
    assignments,
    rules,
    availabilityRecords,
    holidays
  } = await loadRosterData();

  const dates = getMonthDates(year, month);

  const latestRoster = await Roster.findOne({ month, year }).sort({
    version: -1
  });

  const roster = await Roster.create({
    month,
    year,
    status: "draft",
    generatedBy: adminId || null,
    version: latestRoster ? latestRoster.version + 1 : 1
  });

  const weeklyOffs = allocateWeeklyOffs(
    dates,
    employees,
    assignments,
    rules,
    availabilityRecords,
    holidays
  );

  const workload = new Map();
  const rosterEntries = [];

  for (const date of dates) {
    const assignedEmployeeIds = new Set();

    const operatingRules = rules
      .filter((rule) => {
        const holiday = getHolidayForBrand(
          date,
          rule.brandId._id,
          holidays
        );

        return (
          isWorkingDay(date, rule.workingDays) &&
          (!holiday || rule.holidayPolicy === "working")
        );
      })
      .map((rule) => ({
        rule,
        candidateCount: getEligibleEmployees(
          rule,
          date,
          employees,
          assignments,
          availabilityRecords,
          assignedEmployeeIds,
          weeklyOffs
        ).length
      }))
      .sort((a, b) => a.candidateCount - b.candidateCount);

    for (const item of operatingRules) {
      const rule = item.rule;
      let assignedCount = 0;

      while (assignedCount < rule.minimumStaff) {
        const candidates = getEligibleEmployees(
          rule,
          date,
          employees,
          assignments,
          availabilityRecords,
          assignedEmployeeIds,
          weeklyOffs
        );

        const employee = selectBestEmployee(candidates, workload, rule, date);

        if (!employee) break;

        const employeeId = employee._id.toString();
        assignedEmployeeIds.add(employeeId);
        workload.set(employeeId, (workload.get(employeeId) || 0) + 1);

        rosterEntries.push({
          rosterId: roster._id,
          employeeId: employee._id,
          brandId: rule.brandId._id,
          processId: rule.processId._id,
          date,
          status: "working",
          shiftStart: rule.requiredShift.start,
          shiftEnd: rule.requiredShift.end
        });

        assignedCount++;
      }
    }

    for (const employee of employees) {
      const employeeId = employee._id.toString();

      if (assignedEmployeeIds.has(employeeId)) continue;

      const availability = getEmployeeAvailabilityStatus(
        employee._id,
        date,
        availabilityRecords
      );

      let status = null;
      let reason = "";

      if (!availability.available) {
        status = availability.status;
        reason = availability.reason;
      } else if (weeklyOffs.has(`${employeeId}_${getDateKey(date)}`)) {
        status = "weekly_off";
        reason = "Automatically allocated weekly off";
      } else {
        const globalHoliday = holidays.find(
          (holiday) =>
            holiday.scope === "global" &&
            getDateKey(holiday.date) === getDateKey(date)
        );

        if (globalHoliday) {
          status = "holiday";
          reason = globalHoliday.name;
        }
      }

      if (status) {
        rosterEntries.push({
          rosterId: roster._id,
          employeeId: employee._id,
          date,
          status,
          reason
        });
      }
    }
  }

  if (rosterEntries.length) {
    await RosterEntry.insertMany(rosterEntries);
  }

  const evaluation = await evaluateRosterConflicts(roster);
  // Newly generated rosters remain in draft until reviewed & explicitly validated
  roster.status = "draft";
  await roster.save();

  return {
    roster,
    entriesCreated: rosterEntries.length,
    conflictsCreated: evaluation.conflicts.length
  };
};
