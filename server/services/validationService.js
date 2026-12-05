import Roster from "../models/Roster.js";
import RosterEntry from "../models/RosterEntry.js";
import Employee from "../models/Employee.js";
import Brand from "../models/Brand.js";
import Process from "../models/Process.js";
import Assignment from "../models/Assignment.js";
import BrandProcessRule from "../models/BrandProcessRule.js";
import Availability from "../models/Availability.js";
import Holiday from "../models/Holiday.js";
import Conflict from "../models/Conflict.js";

export const getDateKey = (date) => new Date(date).toISOString().slice(0, 10);

export const isDateBetween = (date, startDate, endDate) => {
  const current = getDateKey(date);
  if (startDate && current < getDateKey(startDate)) return false;
  if (endDate && current > getDateKey(endDate)) return false;
  return true;
};

export const isRecurringDay = (record, date) => {
  return (
    record.recurringDays?.includes(date.getUTCDay()) &&
    isDateBetween(date, record.effectiveFrom, record.effectiveUntil)
  );
};

export const getEmployeeAvailabilityStatus = (employeeId, date, records) => {
  const empIdStr = employeeId.toString();
  const employeeRecords = records.filter(
    (record) =>
      record.employeeId.toString() === empIdStr && record.status === "approved"
  );

  for (const record of employeeRecords) {
    if (record.type === "weekly_off") {
      const recurring = isRecurringDay(record, date);
      const dateRange =
        record.startDate && isDateBetween(date, record.startDate, record.endDate);

      if (recurring || dateRange) {
        return {
          available: false,
          status: "weekly_off",
          recordType: "weekly_off",
          reason: record.reason || "Scheduled weekly off"
        };
      }
    }

    if (
      ["leave", "comp_off", "unavailable"].includes(record.type) &&
      record.startDate &&
      isDateBetween(date, record.startDate, record.endDate)
    ) {
      return {
        available: false,
        status: record.type === "comp_off" ? "comp_off" : "leave",
        recordType: record.type,
        reason: record.reason || record.type
      };
    }
  }

  return { available: true, status: "working", recordType: null, reason: "" };
};

export const getHolidayForBrand = (date, brandId, holidays) => {
  const dateKey = getDateKey(date);
  return (
    holidays.find((holiday) => {
      if (holiday.status !== "active" || getDateKey(holiday.date) !== dateKey) {
        return false;
      }
      return (
        holiday.scope === "global" ||
        (holiday.scope === "brand" &&
          brandId &&
          holiday.brandId?.toString() === brandId.toString())
      );
    }) || null
  );
};

const parseTimeToMinutes = (timeStr) => {
  if (!timeStr || typeof timeStr !== "string") return null;
  const match = /^(\d{2}):(\d{2})$/.exec(timeStr.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
};

const shiftsOverlap = (entryA, entryB) => {
  const startA = parseTimeToMinutes(entryA.shiftStart);
  const endA = parseTimeToMinutes(entryA.shiftEnd);
  const startB = parseTimeToMinutes(entryB.shiftStart);
  const endB = parseTimeToMinutes(entryB.shiftEnd);
  if (startA === null || endA === null || startB === null || endB === null) {
    return true;
  }
  return startA < endB && startB < endA;
};

const buildConflictSignature = (c) =>
  [
    c.type,
    getDateKey(c.date),
    c.employeeId ? String(c.employeeId) : "",
    c.brandId ? String(c.brandId) : "",
    c.processId ? String(c.processId) : ""
  ].join("|");

export const findEligibleReplacements = async ({
  rosterId,
  brandId,
  processId,
  date,
  excludeEmployeeIds = []
}) => {
  const targetDate = new Date(date);
  const dateKey = getDateKey(targetDate);
  const excludeSet = new Set(excludeEmployeeIds.map(String));

  const [employees, assignments, availabilityRecords, entries] =
    await Promise.all([
      Employee.find({ status: "active" }).populate("podId", "name code").lean(),
      Assignment.find({ status: "active" }).lean(),
      Availability.find({ status: "approved" }).lean(),
      RosterEntry.find({ rosterId }).lean()
    ]);

  const workingOnDate = new Set();
  const offOnDate = new Set();
  const workloadMap = new Map();

  for (const entry of entries) {
    const empId = String(entry.employeeId);
    if (entry.status === "working") {
      workloadMap.set(empId, (workloadMap.get(empId) || 0) + 1);
      if (getDateKey(entry.date) === dateKey) {
        workingOnDate.add(empId);
      }
    } else if (
      ["weekly_off", "leave", "comp_off"].includes(entry.status) &&
      getDateKey(entry.date) === dateKey
    ) {
      offOnDate.add(empId);
    }
  }

  const eligibleAssigned = [];
  const crossAssigned = [];

  for (const emp of employees) {
    const empId = String(emp._id);
    if (excludeSet.has(empId)) continue;
    if (workingOnDate.has(empId)) continue;

    const avail = getEmployeeAvailabilityStatus(
      emp._id,
      targetDate,
      availabilityRecords
    );
    if (!avail.available) continue;

    const hasExactAssignment = assignments.some(
      (a) =>
        String(a.employeeId) === empId &&
        String(a.brandId) === String(brandId) &&
        String(a.processId) === String(processId) &&
        isDateBetween(targetDate, a.startDate, a.endDate)
    );

    const hasBrandOrProcessAssignment = assignments.some(
      (a) =>
        String(a.employeeId) === empId &&
        (String(a.brandId) === String(brandId) ||
          String(a.processId) === String(processId)) &&
        isDateBetween(targetDate, a.startDate, a.endDate)
    );

    const candidate = {
      _id: emp._id,
      name: emp.name,
      employeeCode: emp.employeeCode,
      podName: emp.podId?.name || "Unassigned",
      workloadDays: workloadMap.get(empId) || 0,
      hasRosterWeeklyOffOnDate: offOnDate.has(empId),
      matchType: hasExactAssignment
        ? "assigned"
        : hasBrandOrProcessAssignment
        ? "cross_skill"
        : "pool"
    };

    if (hasExactAssignment && !offOnDate.has(empId)) {
      eligibleAssigned.push(candidate);
    } else if (hasExactAssignment || (hasBrandOrProcessAssignment && !offOnDate.has(empId))) {
      crossAssigned.push(candidate);
    }
  }

  const sortBySuitability = (a, b) =>
    Number(a.hasRosterWeeklyOffOnDate) - Number(b.hasRosterWeeklyOffOnDate) ||
    a.workloadDays - b.workloadDays ||
    a.name.localeCompare(b.name);

  return [
    ...eligibleAssigned.sort(sortBySuitability),
    ...crossAssigned.sort(sortBySuitability)
  ];
};

export const evaluateRosterConflicts = async (roster, { persist = true } = {}) => {
  const rosterId = roster._id;

  const [
    entries,
    employees,
    brands,
    processes,
    assignments,
    rules,
    availabilityRecords,
    holidays,
    existingConflicts
  ] = await Promise.all([
    RosterEntry.find({ rosterId }).lean(),
    Employee.find().lean(),
    Brand.find().lean(),
    Process.find().lean(),
    Assignment.find().lean(),
    BrandProcessRule.find({ status: "active" }).lean(),
    Availability.find({ status: "approved" }).lean(),
    Holiday.find({ status: "active" }).lean(),
    Conflict.find({ rosterId }).lean()
  ]);

  const employeeMap = new Map(employees.map((e) => [String(e._id), e]));
  const brandMap = new Map(brands.map((b) => [String(b._id), b]));
  const processMap = new Map(processes.map((p) => [String(p._id), p]));
  const ruleMap = new Map(
    rules.map((r) => [`${r.brandId}_${r.processId}`, r])
  );

  const ignoredMap = new Map();
  for (const prev of existingConflicts) {
    if (prev.status === "ignored" && prev.category === "soft") {
      ignoredMap.set(buildConflictSignature(prev), prev.resolution || "");
    }
  }

  const detected = [];
  const workingByEmpDate = new Map();
  const workingCountByEmp = new Map();
  const weeklyOffCountByEmp = new Map();
  const workingByEmpWeek = new Map();

  // Precompute entry maps for backup suggestion lookup
  const workingEmpOnDate = new Map();
  const offEmpOnDate = new Map();

  for (const entry of entries) {
    const empId = String(entry.employeeId);
    const dateKey = getDateKey(entry.date);

    if (entry.status === "working") {
      workingCountByEmp.set(empId, (workingCountByEmp.get(empId) || 0) + 1);

      if (!workingEmpOnDate.has(dateKey)) workingEmpOnDate.set(dateKey, new Set());
      workingEmpOnDate.get(dateKey).add(empId);

      const empDateKey = `${empId}_${dateKey}`;
      if (!workingByEmpDate.has(empDateKey)) workingByEmpDate.set(empDateKey, []);
      workingByEmpDate.get(empDateKey).push(entry);

      const d = new Date(entry.date);
      const mondayOffset = (d.getUTCDay() + 6) % 7;
      const weekStart = new Date(d);
      weekStart.setUTCDate(d.getUTCDate() - mondayOffset);
      const weekKey = `${empId}_${getDateKey(weekStart)}`;
      workingByEmpWeek.set(weekKey, (workingByEmpWeek.get(weekKey) || 0) + 1);
    } else if (entry.status === "weekly_off") {
      weeklyOffCountByEmp.set(empId, (weeklyOffCountByEmp.get(empId) || 0) + 1);
      if (!offEmpOnDate.has(dateKey)) offEmpOnDate.set(dateKey, new Set());
      offEmpOnDate.get(dateKey).add(empId);
    } else if (["leave", "comp_off"].includes(entry.status)) {
      if (!offEmpOnDate.has(dateKey)) offEmpOnDate.set(dateKey, new Set());
      offEmpOnDate.get(dateKey).add(empId);
    }
  }

  const getSuggestedBackupsForDate = (brandId, processId, date, excludeIds = []) => {
    const dateKey = getDateKey(date);
    const excludeSet = new Set(excludeIds.map(String));
    const workingSet = workingEmpOnDate.get(dateKey) || new Set();
    const offSet = offEmpOnDate.get(dateKey) || new Set();

    const candidates = [];
    for (const emp of employees) {
      if (emp.status !== "active") continue;
      const empId = String(emp._id);
      if (excludeSet.has(empId) || workingSet.has(empId) || offSet.has(empId)) {
        continue;
      }

      const avail = getEmployeeAvailabilityStatus(
        emp._id,
        date,
        availabilityRecords
      );
      if (!avail.available) continue;

      const hasActiveAssign = assignments.some(
        (a) =>
          String(a.employeeId) === empId &&
          String(a.brandId) === String(brandId) &&
          String(a.processId) === String(processId) &&
          a.status === "active" &&
          isDateBetween(date, a.startDate, a.endDate)
      );
      if (!hasActiveAssign) continue;

      candidates.push({
        emp,
        workload: workingCountByEmp.get(empId) || 0
      });
    }

    candidates.sort(
      (a, b) => a.workload - b.workload || a.emp.name.localeCompare(b.emp.name)
    );
    return candidates.slice(0, 5).map((c) => c.emp);
  };

  // 1. Entry-level checks
  for (const entry of entries) {
    const empId = String(entry.employeeId);
    const emp = employeeMap.get(empId);
    const date = new Date(entry.date);
    const dateKey = getDateKey(date);

    // Inactive employee in roster
    if (!emp || emp.status !== "active") {
      if (entry.status === "working") {
        const backups =
          entry.brandId && entry.processId
            ? getSuggestedBackupsForDate(entry.brandId, entry.processId, date, [empId])
            : [];
        detected.push({
          rosterId,
          employeeId: entry.employeeId,
          brandId: entry.brandId,
          processId: entry.processId,
          date,
          category: "hard",
          type: "inactive_entity",
          severity: "critical",
          message: `Inactive or missing employee (${emp?.name || empId}) is scheduled to work on ${dateKey}.`,
          suggestedResolution: backups.length
            ? `Remove inactive employee and reassign to ${backups.map((b) => b.name).join(", ")}.`
            : "Remove inactive employee and assign an active eligible resource.",
          suggestedBackupIds: backups.map((b) => b._id)
        });
      }
      continue;
    }

    if (entry.status !== "working") continue;

    const brand = entry.brandId ? brandMap.get(String(entry.brandId)) : null;
    const process = entry.processId ? processMap.get(String(entry.processId)) : null;

    // Inactive brand or process
    if (!brand || brand.status !== "active" || !process || process.status !== "active") {
      detected.push({
        rosterId,
        employeeId: entry.employeeId,
        brandId: entry.brandId,
        processId: entry.processId,
        date,
        category: "hard",
        type: "inactive_entity",
        severity: "high",
        message: `${emp.name} is scheduled on an inactive or missing ${
          !brand || brand.status !== "active" ? "brand" : "process"
        } on ${dateKey}.`,
        suggestedResolution:
          "Reassign the employee to an active brand/process or convert this day to weekly off.",
        suggestedBackupIds: []
      });
    }

    // Shift validity check
    const startMin = parseTimeToMinutes(entry.shiftStart);
    const endMin = parseTimeToMinutes(entry.shiftEnd);
    if (startMin === null || endMin === null || startMin >= endMin) {
      detected.push({
        rosterId,
        employeeId: entry.employeeId,
        brandId: entry.brandId,
        processId: entry.processId,
        date,
        category: "hard",
        type: "invalid_shift",
        severity: "high",
        message: `${emp.name} has invalid shift timings (${entry.shiftStart || "missing"} - ${entry.shiftEnd || "missing"}) on ${dateKey}.`,
        suggestedResolution: "Set valid shift start and end times where start is earlier than end.",
        suggestedBackupIds: []
      });
    }

    // Active assignment date-range check
    if (entry.brandId && entry.processId) {
      const hasValidAssignment = assignments.some(
        (a) =>
          String(a.employeeId) === empId &&
          String(a.brandId) === String(entry.brandId) &&
          String(a.processId) === String(entry.processId) &&
          a.status === "active" &&
          isDateBetween(date, a.startDate, a.endDate)
      );

      if (!hasValidAssignment) {
        const backups = getSuggestedBackupsForDate(
          entry.brandId,
          entry.processId,
          date,
          [empId]
        );
        detected.push({
          rosterId,
          employeeId: entry.employeeId,
          brandId: entry.brandId,
          processId: entry.processId,
          date,
          category: "hard",
          type: "outside_assignment_dates",
          severity: "high",
          message: `${emp.name} is scheduled for ${brand?.name || "Brand"} - ${process?.name || "Process"} outside active assignment dates on ${dateKey}.`,
          suggestedResolution: backups.length
            ? `Reassign to ${backups.map((b) => b.name).join(", ")} or extend the employee's assignment dates.`
            : "Update the employee's assignment dates or reassign to an eligible employee.",
          suggestedBackupIds: backups.map((b) => b._id)
        });
      }

      // Brand/Process working-day rule check & holiday policy check
      const rule = ruleMap.get(`${entry.brandId}_${entry.processId}`);
      if (rule) {
        if (!rule.workingDays.includes(date.getUTCDay())) {
          detected.push({
            rosterId,
            employeeId: entry.employeeId,
            brandId: entry.brandId,
            processId: entry.processId,
            date,
            category: "hard",
            type: "working_day_rule_violation",
            severity: "high",
            message: `${emp.name} is scheduled to work for ${brand?.name || "Brand"} - ${process?.name || "Process"} on a non-operating day (${dateKey}).`,
            suggestedResolution:
              "Change entry to weekly off/holiday or update the brand-process operating calendar.",
            suggestedBackupIds: []
          });
        }

        const holiday = getHolidayForBrand(date, entry.brandId, holidays);
        if (holiday && rule.holidayPolicy === "off") {
          detected.push({
            rosterId,
            employeeId: entry.employeeId,
            brandId: entry.brandId,
            processId: entry.processId,
            date,
            category: "hard",
            type: "holiday_policy_violation",
            severity: "high",
            message: `${emp.name} is scheduled to work on holiday "${holiday.name}" (${dateKey}) despite holiday policy set to OFF.`,
            suggestedResolution:
              "Change entry status to holiday or update the rule's holiday policy.",
            suggestedBackupIds: []
          });
        }
      }
    }

    // Approved availability conflicts (leave, unavailable, comp_off, weekly_off)
    const avail = getEmployeeAvailabilityStatus(
      emp._id,
      date,
      availabilityRecords
    );
    if (!avail.available) {
      const backups =
        entry.brandId && entry.processId
          ? getSuggestedBackupsForDate(entry.brandId, entry.processId, date, [empId])
          : [];

      if (avail.recordType === "weekly_off" || avail.recordType === "comp_off") {
        detected.push({
          rosterId,
          employeeId: entry.employeeId,
          brandId: entry.brandId,
          processId: entry.processId,
          date,
          category: "hard",
          type: "weekly_off_violation",
          severity: "high",
          message: `${emp.name} is scheduled to work on an approved ${avail.recordType.replace("_", " ")} (${dateKey}: ${avail.reason}).`,
          suggestedResolution: backups.length
            ? `Mark ${emp.name} as ${avail.status.replace("_", " ")} and reassign shift to ${backups.map((b) => b.name).join(", ")}.`
            : `Mark ${emp.name} as ${avail.status.replace("_", " ")} and assign an eligible backup.`,
          suggestedBackupIds: backups.map((b) => b._id)
        });
      } else {
        detected.push({
          rosterId,
          employeeId: entry.employeeId,
          brandId: entry.brandId,
          processId: entry.processId,
          date,
          category: "hard",
          type: "leave_conflict",
          severity: "critical",
          message: `${emp.name} is scheduled to work during approved ${avail.recordType} on ${dateKey} (${avail.reason}).`,
          suggestedResolution: backups.length
            ? `Update ${emp.name} to leave and reassign to ${backups.map((b) => b.name).join(", ")}.`
            : `Update ${emp.name} to leave and source an eligible replacement.`,
          suggestedBackupIds: backups.map((b) => b._id)
        });
      }
    }

    // Soft constraint: Employee preferences (preferredWeeklyOffDays & preferredShift)
    const prefs = emp.preferences || {};
    if (
      Array.isArray(prefs.preferredWeeklyOffDays) &&
      prefs.preferredWeeklyOffDays.includes(date.getUTCDay())
    ) {
      detected.push({
        rosterId,
        employeeId: entry.employeeId,
        brandId: entry.brandId,
        processId: entry.processId,
        date,
        category: "soft",
        type: "preference_violation",
        severity: "low",
        message: `${emp.name} is working on preferred weekly-off day (${dateKey}).`,
        suggestedResolution:
          "Swap weekly off with another team member if coverage remains satisfied.",
        suggestedBackupIds: []
      });
    }

    if (
      prefs.preferredShiftStart &&
      entry.shiftStart &&
      prefs.preferredShiftStart !== entry.shiftStart
    ) {
      detected.push({
        rosterId,
        employeeId: entry.employeeId,
        brandId: entry.brandId,
        processId: entry.processId,
        date,
        category: "soft",
        type: "preference_violation",
        severity: "low",
        message: `${emp.name} assigned shift (${entry.shiftStart}-${entry.shiftEnd}) differs from preferred start (${prefs.preferredShiftStart}).`,
        suggestedResolution:
          "Adjust shift timing or keep as-is if client SLA requires this shift.",
        suggestedBackupIds: []
      });
    }
  }

  // 2. Overlapping assignments / overlapping shifts on same date
  for (const [, dayEntries] of workingByEmpDate.entries()) {
    if (dayEntries.length <= 1) continue;

    const first = dayEntries[0];
    const emp = employeeMap.get(String(first.employeeId));
    const hasOverlap = dayEntries.some((a, i) =>
      dayEntries.slice(i + 1).some((b) => shiftsOverlap(a, b))
    );

    detected.push({
      rosterId,
      employeeId: first.employeeId,
      brandId: first.brandId,
      processId: first.processId,
      date: first.date,
      category: "hard",
      type: hasOverlap ? "overlapping_assignment" : "overlapping_assignment",
      severity: "high",
      message: `${emp?.name || "Employee"} has ${dayEntries.length} ${
        hasOverlap ? "overlapping" : "multiple"
      } working assignments on ${getDateKey(first.date)}.`,
      suggestedResolution:
        "Keep a single assignment for this date and reassign the remaining task(s).",
      suggestedBackupIds: []
    });
  }

  // 3. Daily coverage gaps & insufficient staffing against active rules
  const daysInMonth = new Date(
    Date.UTC(roster.year, roster.month, 0)
  ).getUTCDate();

  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(Date.UTC(roster.year, roster.month - 1, day));
    const weekday = date.getUTCDay();
    const dateKey = getDateKey(date);

    for (const rule of rules) {
      const brand = brandMap.get(String(rule.brandId));
      const process = processMap.get(String(rule.processId));
      if (!brand || brand.status !== "active" || !process || process.status !== "active") {
        continue;
      }

      if (!rule.workingDays.includes(weekday)) continue;

      const holiday = getHolidayForBrand(date, rule.brandId, holidays);
      if (holiday && rule.holidayPolicy === "off") continue;

      const matchingWorking = entries.filter(
        (entry) =>
          entry.status === "working" &&
          getDateKey(entry.date) === dateKey &&
          String(entry.brandId) === String(rule.brandId) &&
          String(entry.processId) === String(rule.processId)
      );

      // Only count valid active employees who are NOT on leave/off
      const validWorkingCount = matchingWorking.filter((entry) => {
        const emp = employeeMap.get(String(entry.employeeId));
        if (!emp || emp.status !== "active") return false;
        return getEmployeeAvailabilityStatus(
          emp._id,
          date,
          availabilityRecords
        ).available;
      }).length;

      if (validWorkingCount < rule.minimumStaff) {
        const backups = getSuggestedBackupsForDate(
          rule.brandId,
          rule.processId,
          date
        );
        const isCompleteGap = validWorkingCount === 0;

        detected.push({
          rosterId,
          brandId: rule.brandId,
          processId: rule.processId,
          date,
          category: "hard",
          type: isCompleteGap ? "coverage_gap" : "insufficient_staff",
          severity: isCompleteGap ? "critical" : "high",
          message: isCompleteGap
            ? `${brand.name} - ${process.name}: Complete coverage gap on ${dateKey} (0 of ${rule.minimumStaff} required staff available).`
            : `${brand.name} - ${process.name}: Insufficient staffing on ${dateKey} (${validWorkingCount} of ${rule.minimumStaff} required staff available).`,
          suggestedResolution: backups.length
            ? `Reassign eligible backup(s): ${backups.map((b) => b.name).join(", ")}.`
            : "No eligible assigned backup is available on this date. Assign a cross-trained employee or adjust minimum staffing.",
          suggestedBackupIds: backups.map((b) => b._id)
        });
      }
    }
  }

  // 4. Soft constraints: weekly max working days, unfair weekly off distribution, uneven workload
  const firstOfMonth = new Date(Date.UTC(roster.year, roster.month - 1, 1));
  const assignedActiveEmployees = employees.filter(
    (emp) =>
      emp.status === "active" &&
      assignments.some(
        (a) =>
          String(a.employeeId) === String(emp._id) && a.status === "active"
      )
  );

  if (assignedActiveEmployees.length > 1) {
    const workCounts = assignedActiveEmployees.map(
      (e) => workingCountByEmp.get(String(e._id)) || 0
    );
    const avgWork =
      workCounts.reduce((sum, n) => sum + n, 0) / assignedActiveEmployees.length;

    const offCounts = assignedActiveEmployees.map(
      (e) => weeklyOffCountByEmp.get(String(e._id)) || 0
    );
    const avgOff =
      offCounts.reduce((sum, n) => sum + n, 0) / assignedActiveEmployees.length;

    for (const emp of assignedActiveEmployees) {
      const empId = String(emp._id);
      const empWork = workingCountByEmp.get(empId) || 0;
      const empOff = weeklyOffCountByEmp.get(empId) || 0;

      if (Math.abs(empWork - avgWork) > 5) {
        detected.push({
          rosterId,
          employeeId: emp._id,
          date: firstOfMonth,
          category: "soft",
          type: "uneven_workload",
          severity: "low",
          message: `${emp.name} has ${empWork} working days vs team average of ${avgWork.toFixed(1)} days.`,
          suggestedResolution:
            "Rebalance shifts across multi-brand/multi-process employees if feasible.",
          suggestedBackupIds: []
        });
      }

      if (avgOff >= 2 && empOff + 2 <= avgOff) {
        detected.push({
          rosterId,
          employeeId: emp._id,
          date: firstOfMonth,
          category: "soft",
          type: "unfair_weekly_off",
          severity: "medium",
          message: `${emp.name} has only ${empOff} weekly off(s) compared to team average of ${avgOff.toFixed(1)}.`,
          suggestedResolution:
            "Allocate an additional weekly off where coverage permits.",
          suggestedBackupIds: []
        });
      }

      const maxPerWeek = emp.preferences?.maxWorkingDaysPerWeek || 6;
      for (const [weekKey, count] of workingByEmpWeek.entries()) {
        if (weekKey.startsWith(`${empId}_`) && count > maxPerWeek) {
          const weekDateStr = weekKey.split("_")[1];
          detected.push({
            rosterId,
            employeeId: emp._id,
            date: new Date(`${weekDateStr}T00:00:00.000Z`),
            category: "soft",
            type: "preference_violation",
            severity: "medium",
            message: `${emp.name} is scheduled for ${count} days in week of ${weekDateStr} (max preferred: ${maxPerWeek}).`,
            suggestedResolution:
              "Grant a weekly off during that week or approve overtime.",
            suggestedBackupIds: []
          });
        }
      }
    }
  }

  // Preserve ignored status ONLY on soft conflicts that still occur
  const finalConflicts = detected.map((item) => {
    const sig = buildConflictSignature(item);
    if (item.category === "soft" && ignoredMap.has(sig)) {
      return {
        ...item,
        status: "ignored",
        resolution: ignoredMap.get(sig)
      };
    }
    return {
      ...item,
      status: "open",
      resolution: ""
    };
  });

  if (!persist) {
    return {
      roster,
      conflicts: finalConflicts,
      hardConflictsCount: finalConflicts.filter(
        (c) => c.category === "hard" && c.status === "open"
      ).length,
      softConflictsCount: finalConflicts.filter(
        (c) => c.category === "soft" && c.status === "open"
      ).length
    };
  }

  await Conflict.deleteMany({ rosterId });
  if (finalConflicts.length > 0) {
    await Conflict.insertMany(finalConflicts);
  }

  const openHardCount = finalConflicts.filter(
    (c) => c.category === "hard" && c.status === "open"
  ).length;

  roster.status = openHardCount === 0 ? "validated" : "draft";
  await roster.save();

  const savedConflicts = await Conflict.find({ rosterId })
    .populate("employeeId", "name employeeCode")
    .populate("brandId", "name code")
    .populate("processId", "name code")
    .populate("suggestedBackupIds", "name employeeCode")
    .sort({ date: 1 });

  return {
    roster,
    conflicts: savedConflicts,
    hardConflictsCount: openHardCount,
    softConflictsCount: finalConflicts.filter(
      (c) => c.category === "soft" && c.status === "open"
    ).length
  };
};

export const flagPostGenerationAvailabilityImpacts = async (availabilityRecord) => {
  if (availabilityRecord.status !== "approved") {
    return { impactedRosters: [] };
  }

  const empId = availabilityRecord.employeeId?._id || availabilityRecord.employeeId;
  const activeRosters = await Roster.find().sort({ year: -1, month: -1, version: -1 });

  // Group to latest version per (month, year)
  const latestByPeriod = new Map();
  for (const r of activeRosters) {
    const key = `${r.year}-${r.month}`;
    if (!latestByPeriod.has(key)) latestByPeriod.set(key, r);
  }

  const impactedRosters = [];

  for (const roster of latestByPeriod.values()) {
    const workingEntries = await RosterEntry.find({
      rosterId: roster._id,
      employeeId: empId,
      status: "working"
    })
      .populate("brandId", "name code")
      .populate("processId", "name code");

    const matchingEntries = workingEntries.filter((entry) => {
      const d = new Date(entry.date);
      if (availabilityRecord.type === "weekly_off") {
        const recurring = isRecurringDay(availabilityRecord, d);
        const range =
          availabilityRecord.startDate &&
          isDateBetween(d, availabilityRecord.startDate, availabilityRecord.endDate);
        return recurring || range;
      }
      return (
        availabilityRecord.startDate &&
        isDateBetween(d, availabilityRecord.startDate, availabilityRecord.endDate)
      );
    });

    if (matchingEntries.length === 0) continue;

    if (roster.status === "published") {
      // Do not mutate published roster! Report affected details & suggestions
      const details = await Promise.all(
        matchingEntries.map(async (entry) => {
          const backups =
            entry.brandId && entry.processId
              ? await findEligibleReplacements({
                  rosterId: roster._id,
                  brandId: entry.brandId._id,
                  processId: entry.processId._id,
                  date: entry.date,
                  excludeEmployeeIds: [empId]
                })
              : [];
          return {
            entryId: entry._id,
            date: entry.date,
            brand: entry.brandId,
            process: entry.processId,
            suggestedReplacements: backups.slice(0, 5)
          };
        })
      );

      impactedRosters.push({
        rosterId: roster._id,
        month: roster.month,
        year: roster.year,
        version: roster.version,
        status: roster.status,
        requiresRevision: true,
        affectedCount: matchingEntries.length,
        details
      });
    } else {
      // Draft or validated roster: re-evaluate conflicts immediately!
      const validation = await evaluateRosterConflicts(roster);
      impactedRosters.push({
        rosterId: roster._id,
        month: roster.month,
        year: roster.year,
        version: roster.version,
        status: validation.roster.status,
        requiresRevision: false,
        affectedCount: matchingEntries.length,
        hardConflictsCount: validation.hardConflictsCount,
        details: matchingEntries.map((entry) => ({
          entryId: entry._id,
          date: entry.date,
          brand: entry.brandId,
          process: entry.processId
        }))
      });
    }
  }

  return { impactedRosters };
};
