# RosterFlow – Approach Note

## 1. Architecture & Technology Choices
RosterFlow is built on a decoupled **React + Vite** frontend and **Node.js + Express + MongoDB (Mongoose)** backend secured with JWT authentication. Separating the UI from a stateless REST API keeps scheduling and validation logic authoritative on the server, preventing client-side state tampering (such as bypassing published-roster locks) and enabling straightforward deployment across **Vercel** (frontend), **Render** (backend), and **MongoDB Atlas** (database).

## 2. Database Design
The schema separates **organizational structure** (`Pod`, `Employee`, `Brand`, `Process`), **client SLAs** (`BrandProcessRule`), **resource eligibility** (`Assignment`), **employee unavailability** (`Availability`, `Holiday`), and **versioned schedules** (`Roster`, `RosterEntry`, `Conflict`).
- `Assignment` uses a partial unique index (`{ employeeId, brandId, processId }` where `status: "active"`) so soft-deactivated historical assignments are preserved for past rosters without blocking future reassignments or reactivations.
- `Roster` uses a unique compound index on `(month, year, version)`, allowing immutable published snapshots alongside draft revisions.

## 3. Scheduling Algorithm
Roster generation (`server/services/rosterService.js`) runs in two deterministic phases:
1. **Capacity-Aware Weekly Off Allocation**: Splits the month into 7-day weeks and assigns each employee's weekly off to the day with the highest spare staffing margin (`availableCount - minimumStaff`), using employee `preferredWeeklyOffDays` as a soft tie-breaker.
2. **Scarcity-First Daily Assignment**: On each date, active operating rules (respecting `workingDays` and `Holiday` + `holidayPolicy`) are sorted by ascending count of eligible available candidates. Single-resource brands are therefore staffed before flexible multi-resource processes, and ties among candidates are broken by lowest cumulative working days and shift preferences.

## 4. Hard vs. Soft Constraints & Conflict Detection
`server/services/validationService.js` implements a unified constraint evaluator invoked on generation, manual edits, post-generation leave approvals, and explicit validation:
- **Hard constraints** (`coverage_gap`, `insufficient_staff`, `leave_conflict`, `weekly_off_violation`, `overlapping_assignment`, `outside_assignment_dates`, `inactive_entity`, `invalid_shift`, `working_day_rule_violation`, `holiday_policy_violation`) represent SLA or policy violations. They cannot be ignored, cannot be marked resolved unless revalidation confirms the fix, and block publishing.
- **Soft constraints** (`preference_violation`, `unfair_weekly_off`, `uneven_workload`) surface fairness and preference trade-offs as warnings that managers can accept (`ignore`) with a note.

## 5. Manual Intervention & Post-Generation Changes
When an employee's leave or unavailability is approved after roster generation, `flagPostGenerationAvailabilityImpacts` scans the latest roster per month for affected `working` entries:
- On `draft`/`validated` rosters, it immediately re-evaluates conflicts, downgrades `validated` rosters back to `draft`, and ranks eligible replacement employees (`findEligibleReplacements`).
- On `published` rosters, it keeps the published version untouched and prompts the manager to branch a new `draft` revision (`POST /api/rosters/:rosterId/revision`).
Managers can reassign work directly from the Conflicts view or edit/add entries in any of the 5 Monthly Roster views (Company, Pod, Brand, Process, Individual Employee), followed by revalidation.

## 6. Version Management & Protection
All mutating endpoints (`PUT /entries/:entryId`, `POST /:rosterId/entries`, `POST /:rosterId/validate`, `POST /:rosterId/reassign`, `PUT /conflicts/:conflictId/status`) enforce `roster.status !== "published"` at the Express controller level (`403 Forbidden`), complementing UI locks. Modifying a published schedule requires creating a new incremented draft version (`version + 1`), preserving full audit history.

## 7. Limitations & Future Improvements
- **Greedy Daily Assignment**: The current generator optimizes day-by-day without multi-day backtracking swaps; adding a constraint solver (CP-SAT / min-cost flow) would automatically resolve multi-hop backup swaps.
- **Single Shift Per Day**: Validation flags multiple working shifts per employee per day; supporting split shifts across non-overlapping time windows would require rule-level compatibility flags.
- **Audit Trail**: Adding an `AuditLog` collection for entry-level diffs across roster versions would further strengthen enterprise traceability.
