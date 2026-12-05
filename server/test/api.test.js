import assert from "node:assert/strict";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import app from "../server.js";
import Admin from "../models/Admin.js";
import Employee from "../models/Employee.js";
import { ensureAssignmentIndexes } from "../models/Assignment.js";

dotenv.config();

const TEST_DB_NAME = "rosterflow_verify_test";

const apiRequest = async (baseUrl, path, { method = "GET", token, body } = {}) => {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
};

const runTests = async () => {
  await mongoose.connect(process.env.MONGO_URI, { dbName: TEST_DB_NAME });
  await mongoose.connection.dropDatabase();
  await ensureAssignmentIndexes();

  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const passed = [];
  const check = (name) => {
    passed.push(name);
    console.log(`PASS: ${name}`);
  };

  try {
    // 1. Health & Auth
    const health = await apiRequest(baseUrl, "/api/health");
    assert.equal(health.status, 200);
    assert.equal(health.data.database, "connected");
    check("Health endpoint");

    const hashedPassword = await bcrypt.hash("TestPass123!", 10);
    await Admin.create({
      name: "Test Admin",
      email: "testadmin@rosterflow.local",
      password: hashedPassword,
      role: "admin",
      status: "active"
    });

    const loginRes = await apiRequest(baseUrl, "/api/auth/login", {
      method: "POST",
      body: { email: "testadmin@rosterflow.local", password: "TestPass123!" }
    });
    assert.equal(loginRes.status, 200);
    assert.ok(loginRes.data.token);
    const token = loginRes.data.token;

    const meRes = await apiRequest(baseUrl, "/api/auth/me", { token });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.data.admin.email, "testadmin@rosterflow.local");
    check("Admin login and /auth/me");

    // 2. Pods, Employees, Brands, Processes
    const podRes = await apiRequest(baseUrl, "/api/pods", {
      method: "POST",
      token,
      body: { name: "Alpha Pod", code: "ALPHA", description: "Primary pod" }
    });
    assert.equal(podRes.status, 201);
    const podId = podRes.data.pod._id;

    const emp1Res = await apiRequest(baseUrl, "/api/employees", {
      method: "POST",
      token,
      body: {
        employeeCode: "EMP101",
        name: "Aarav Test",
        email: "aarav.test@rosterflow.local",
        podId,
        role: "pod_lead"
      }
    });
    assert.equal(emp1Res.status, 201);
    const emp1 = emp1Res.data.employee;

    const podUpdateRes = await apiRequest(baseUrl, `/api/pods/${podId}`, {
      method: "PUT",
      token,
      body: { leadId: emp1._id }
    });
    assert.equal(podUpdateRes.status, 200);
    assert.equal(podUpdateRes.data.pod.leadId._id, emp1._id);
    check("Pod creation and Pod Lead assignment");

    const emp2Res = await apiRequest(baseUrl, "/api/employees", {
      method: "POST",
      token,
      body: {
        employeeCode: "EMP102",
        name: "Diya Backup",
        email: "diya.test@rosterflow.local",
        podId
      }
    });
    const emp3Res = await apiRequest(baseUrl, "/api/employees", {
      method: "POST",
      token,
      body: {
        employeeCode: "EMP103",
        name: "Rohan Third",
        email: "rohan.test@rosterflow.local",
        podId
      }
    });
    const emp4Res = await apiRequest(baseUrl, "/api/employees", {
      method: "POST",
      token,
      body: {
        employeeCode: "EMP104",
        name: "Neha Inactive",
        email: "neha.test@rosterflow.local",
        podId
      }
    });
    const emp2 = emp2Res.data.employee;
    const emp3 = emp3Res.data.employee;
    const emp4 = emp4Res.data.employee;

    const deactivateEmpRes = await apiRequest(baseUrl, `/api/employees/${emp4._id}`, {
      method: "DELETE",
      token
    });
    assert.equal(deactivateEmpRes.status, 200);
    assert.equal(deactivateEmpRes.data.employee.status, "inactive");
    check("Employee CRUD and soft deactivation");

    const brandSoloRes = await apiRequest(baseUrl, "/api/brands", {
      method: "POST",
      token,
      body: { name: "Solo Brand", code: "SOLO" }
    });
    const brandMultiRes = await apiRequest(baseUrl, "/api/brands", {
      method: "POST",
      token,
      body: { name: "Trio Brand", code: "TRIO" }
    });
    assert.equal(brandSoloRes.status, 201);
    assert.equal(brandMultiRes.status, 201);
    const brandSolo = brandSoloRes.data.brand;
    const brandMulti = brandMultiRes.data.brand;

    const procCsRes = await apiRequest(baseUrl, "/api/processes", {
      method: "POST",
      token,
      body: { name: "Customer Support", code: "CS" }
    });
    assert.equal(procCsRes.status, 201);
    const procCs = procCsRes.data.process;
    check("Brand & Process CRUD");

    // 3. BrandProcessRules & Holidays
    const ruleSoloRes = await apiRequest(baseUrl, "/api/brand-process-rules", {
      method: "POST",
      token,
      body: {
        brandId: brandSolo._id,
        processId: procCs._id,
        workingDays: [1, 2, 3, 4, 5, 6],
        holidayPolicy: "off",
        minimumStaff: 1,
        requiredShift: { start: "09:00", end: "18:00" }
      }
    });
    assert.equal(ruleSoloRes.status, 201);

    const ruleMultiRes = await apiRequest(baseUrl, "/api/brand-process-rules", {
      method: "POST",
      token,
      body: {
        brandId: brandMulti._id,
        processId: procCs._id,
        workingDays: [1, 2, 3, 4, 5],
        holidayPolicy: "off",
        minimumStaff: 2,
        requiredShift: { start: "10:00", end: "19:00" }
      }
    });
    assert.equal(ruleMultiRes.status, 201);
    const ruleMulti = ruleMultiRes.data.rule;

    const holRes = await apiRequest(baseUrl, "/api/holidays", {
      method: "POST",
      token,
      body: { name: "Test Holiday", date: "2026-10-02" }
    });
    assert.equal(holRes.status, 201);
    check("BrandProcessRule & Holiday creation");

    // 4. Assignment Management & Partial Unique Index
    const inactiveAssignAttempt = await apiRequest(baseUrl, "/api/assignments", {
      method: "POST",
      token,
      body: {
        employeeId: emp4._id,
        brandId: brandSolo._id,
        processId: procCs._id,
        startDate: "2026-10-01"
      }
    });
    assert.equal(inactiveAssignAttempt.status, 400);

    const badDateAssign = await apiRequest(baseUrl, "/api/assignments", {
      method: "POST",
      token,
      body: {
        employeeId: emp1._id,
        brandId: brandSolo._id,
        processId: procCs._id,
        startDate: "2026-10-15",
        endDate: "2026-10-01"
      }
    });
    assert.equal(badDateAssign.status, 400);

    const assign1Res = await apiRequest(baseUrl, "/api/assignments", {
      method: "POST",
      token,
      body: {
        employeeId: emp1._id,
        brandId: brandSolo._id,
        processId: procCs._id,
        startDate: "2026-10-01"
      }
    });
    assert.equal(assign1Res.status, 201);
    const assign1 = assign1Res.data.assignment;

    const dupAssignRes = await apiRequest(baseUrl, "/api/assignments", {
      method: "POST",
      token,
      body: {
        employeeId: emp1._id,
        brandId: brandSolo._id,
        processId: procCs._id,
        startDate: "2026-10-01"
      }
    });
    assert.equal(dupAssignRes.status, 409);

    // Deactivate & recreate same triple -> must succeed (partial index!)
    const deactAssignRes = await apiRequest(
      baseUrl,
      `/api/assignments/${assign1._id}/deactivate`,
      { method: "PATCH", token }
    );
    assert.equal(deactAssignRes.status, 200);
    assert.equal(deactAssignRes.data.assignment.status, "inactive");

    const recreateAssignRes = await apiRequest(baseUrl, "/api/assignments", {
      method: "POST",
      token,
      body: {
        employeeId: emp1._id,
        brandId: brandSolo._id,
        processId: procCs._id,
        startDate: "2026-10-01"
      }
    });
    assert.equal(recreateAssignRes.status, 201);

    // Assign emp2 as backup to Solo Brand AND assign emp2, emp3, plus a 4th active employee to Trio Brand
    const emp5Res = await apiRequest(baseUrl, "/api/employees", {
      method: "POST",
      token,
      body: {
        employeeCode: "EMP105",
        name: "Kabir Fourth",
        email: "kabir.test@rosterflow.local",
        podId
      }
    });
    const emp5 = emp5Res.data.employee;

    for (const payload of [
      { employeeId: emp2._id, brandId: brandSolo._id, processId: procCs._id, startDate: "2026-10-01" },
      { employeeId: emp2._id, brandId: brandMulti._id, processId: procCs._id, startDate: "2026-10-01" },
      { employeeId: emp3._id, brandId: brandMulti._id, processId: procCs._id, startDate: "2026-10-01" },
      { employeeId: emp5._id, brandId: brandMulti._id, processId: procCs._id, startDate: "2026-10-01" }
    ]) {
      const r = await apiRequest(baseUrl, "/api/assignments", {
        method: "POST",
        token,
        body: payload
      });
      assert.equal(r.status, 201);
    }

    const filteredAssignRes = await apiRequest(
      baseUrl,
      `/api/assignments?brandId=${brandSolo._id}&status=active`,
      { token }
    );
    assert.equal(filteredAssignRes.status, 200);
    assert.equal(filteredAssignRes.data.assignments.length, 2);
    check("Assignment CRUD, filtering, active validation, and partial unique index");

    // 5. Generate Roster for Oct 2026
    const genRes = await apiRequest(baseUrl, "/api/rosters/generate", {
      method: "POST",
      token,
      body: { month: 10, year: 2026 }
    });
    assert.equal(genRes.status, 201);
    const rosterV1 = genRes.data.roster;
    assert.equal(rosterV1.version, 1);
    assert.equal(rosterV1.status, "draft");

    const fetchRosterRes = await apiRequest(
      baseUrl,
      "/api/rosters?month=10&year=2026",
      { token }
    );
    assert.equal(fetchRosterRes.status, 200);
    assert.ok(fetchRosterRes.data.entries.length > 0);
    assert.ok(fetchRosterRes.data.pods.length === 1);
    assert.ok(fetchRosterRes.data.rules.length === 2);
    check("Monthly roster generation & 5-view data payload");

    // 6. Post-generation approved leave on emp1 (Solo Brand) -> detect conflict & suggest replacement
    const emp1WorkingEntry = fetchRosterRes.data.entries.find(
      (e) =>
        e.status === "working" &&
        e.employeeId?._id === emp1._id &&
        e.brandId?._id === brandSolo._id
    );
    assert.ok(emp1WorkingEntry, "emp1 should have at least one working shift on Solo Brand");
    const leaveDate = new Date(emp1WorkingEntry.date).toISOString().slice(0, 10);

    const leaveRes = await apiRequest(baseUrl, "/api/availability", {
      method: "POST",
      token,
      body: {
        employeeId: emp1._id,
        type: "leave",
        startDate: leaveDate,
        endDate: leaveDate,
        status: "approved",
        reason: "Post-generation emergency leave"
      }
    });
    assert.equal(leaveRes.status, 201);
    assert.ok(leaveRes.data.impactedRosters.length === 1);
    assert.equal(leaveRes.data.impactedRosters[0].affectedCount, 1);

    const conflictsAfterLeave = await apiRequest(
      baseUrl,
      `/api/conflicts?rosterId=${rosterV1._id}`,
      { token }
    );
    const leaveConflict = conflictsAfterLeave.data.conflicts.find(
      (c) => c.type === "leave_conflict" && c.status === "open"
    );
    assert.ok(leaveConflict, "Leave conflict must be flagged");

    // Verify hard conflict cannot be blindly marked resolved or ignored
    const badResolve = await apiRequest(
      baseUrl,
      `/api/conflicts/${leaveConflict._id}/status`,
      { method: "PUT", token, body: { status: "resolved" } }
    );
    assert.equal(badResolve.status, 400);

    const badIgnore = await apiRequest(
      baseUrl,
      `/api/conflicts/${leaveConflict._id}/status`,
      { method: "PUT", token, body: { status: "ignored" } }
    );
    assert.equal(badIgnore.status, 400);
    check("Post-generation leave detection & hard conflict resolve/ignore protection");

    // Find eligible replacements and reassign if a non-working backup exists, or test manual edit + validation
    const repRes = await apiRequest(
      baseUrl,
      `/api/rosters/${rosterV1._id}/replacements?brandId=${brandSolo._id}&processId=${procCs._id}&date=${leaveDate}&excludeEmployeeId=${emp1._id}`,
      { token }
    );
    assert.equal(repRes.status, 200);

    // Update emp1's entry to leave -> leaves Solo Brand with coverage gap on leaveDate if no one else assigned
    const editToLeave = await apiRequest(
      baseUrl,
      `/api/rosters/entries/${emp1WorkingEntry._id}`,
      {
        method: "PUT",
        token,
        body: {
          employeeId: emp1._id,
          status: "leave",
          reason: "Approved leave"
        }
      }
    );
    assert.equal(editToLeave.status, 200);

    // Check Trio Brand 3-employee test: bump minimumStaff to 3 and put 1 of the 3 employees on leave
    const bumpRule = await apiRequest(
      baseUrl,
      `/api/brand-process-rules/${ruleMulti._id}`,
      {
        method: "PUT",
        token,
        body: { minimumStaff: 3 }
      }
    );
    assert.equal(bumpRule.status, 200);

    const validateInsufficient = await apiRequest(
      baseUrl,
      `/api/rosters/${rosterV1._id}/validate`,
      { method: "POST", token }
    );
    assert.equal(validateInsufficient.status, 200);
    assert.equal(validateInsufficient.data.status, "draft");
    assert.ok(validateInsufficient.data.hardConflictsCount > 0);

    const publishBlocked = await apiRequest(
      baseUrl,
      `/api/rosters/${rosterV1._id}/publish`,
      { method: "POST", token }
    );
    assert.equal(publishBlocked.status, 400);
    check("3-employee brand insufficient staffing detection & publish blocking");

    // 7. Create clean valid scenario (minStaff=1, resolve all gaps) -> Validate -> Publish -> Test Protection -> Revision
    await apiRequest(baseUrl, `/api/brand-process-rules/${ruleMulti._id}`, {
      method: "PUT",
      token,
      body: { minimumStaff: 1 }
    });
    // Ensure leaveDate on brandSolo is covered by reassigning emp2 if needed, or checking emp2's entry on leaveDate
    const v1Refreshed = await apiRequest(baseUrl, "/api/rosters?month=10&year=2026", { token });
    const emp2EntryOnLeaveDate = v1Refreshed.data.entries.find(
      (e) =>
        e.employeeId?._id === emp2._id &&
        new Date(e.date).toISOString().slice(0, 10) === leaveDate
    );
    if (emp2EntryOnLeaveDate) {
      await apiRequest(baseUrl, `/api/rosters/entries/${emp2EntryOnLeaveDate._id}`, {
        method: "PUT",
        token,
        body: {
          employeeId: emp2._id,
          brandId: brandSolo._id,
          processId: procCs._id,
          status: "working",
          shiftStart: "09:00",
          shiftEnd: "18:00",
          reason: "Covering Solo Brand leave"
        }
      });
    } else {
      await apiRequest(baseUrl, `/api/rosters/${rosterV1._id}/entries`, {
        method: "POST",
        token,
        body: {
          employeeId: emp2._id,
          brandId: brandSolo._id,
          processId: procCs._id,
          date: leaveDate,
          status: "working",
          shiftStart: "09:00",
          shiftEnd: "18:00",
          reason: "Covering Solo Brand leave"
        }
      });
    }

    const valClean = await apiRequest(baseUrl, `/api/rosters/${rosterV1._id}/validate`, {
      method: "POST",
      token
    });
    assert.equal(valClean.status, 200);
    assert.equal(valClean.data.hardConflictsCount, 0);
    assert.equal(valClean.data.status, "validated");

    const pubRes = await apiRequest(baseUrl, `/api/rosters/${rosterV1._id}/publish`, {
      method: "POST",
      token
    });
    assert.equal(pubRes.status, 200);
    assert.equal(pubRes.data.roster.status, "published");

    // Backend published protection checks
    const editPublishedBlocked = await apiRequest(
      baseUrl,
      `/api/rosters/entries/${emp1WorkingEntry._id}`,
      {
        method: "PUT",
        token,
        body: { employeeId: emp1._id, status: "weekly_off" }
      }
    );
    assert.equal(editPublishedBlocked.status, 403);

    const validatePublishedBlocked = await apiRequest(
      baseUrl,
      `/api/rosters/${rosterV1._id}/validate`,
      { method: "POST", token }
    );
    assert.equal(validatePublishedBlocked.status, 403);

    // Create draft revision v2 while preserving v1
    const revRes = await apiRequest(
      baseUrl,
      `/api/rosters/${rosterV1._id}/revision`,
      { method: "POST", token }
    );
    assert.equal(revRes.status, 201);
    assert.equal(revRes.data.roster.version, 2);
    assert.equal(revRes.data.roster.status, "draft");

    const v1Check = await apiRequest(
      baseUrl,
      "/api/rosters?month=10&year=2026&version=1",
      { token }
    );
    assert.equal(v1Check.data.roster.status, "published");
    assert.equal(v1Check.data.roster.version, 1);
    check("Validation, publishing, backend publish protection, and versioned revision");

    console.log(`\nALL ${passed.length} INTEGRATION TEST SUITES PASSED!`);
  } finally {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    server.close();
  }
};

runTests().catch((err) => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
