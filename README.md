# RosterFlow – Smart Roster Management System

A full-stack workforce and monthly roster management system built for D2C customer experience and operations teams managing multiple brands, processes, and pods.

---

## 1. Project Overview

RosterFlow helps operations managers plan, generate, validate, edit, and publish monthly employee rosters across multiple client brands and operational processes. Rather than digitizing a static spreadsheet, it separates **client operating calendars** (`BrandProcessRule`) from **individual employee schedules and availability** (`Availability`, `RosterEntry`), automatically allocates weekly offs while protecting minimum staffing, detects hard and soft constraint violations, and supports controlled manual intervention and versioned revisions.

---

## 2. Problem Statement

Operations agencies supporting D2C brands manage teams of 30+ employees grouped into pods across processes such as Customer Support (CS), Abandoned Cart Conversions (ACC), Non-Delivery Report management (NDR), and Retention/QA:

- ~80% of brands rely on a single dedicated employee handling all processes for that brand; the remaining ~20% have 2–3 employees splitting or sharing processes.
- Different brands/processes have distinct operating rules (365-day operations including Sundays and holidays, 6-day operations excluding holidays, weekday-only operations, and distinct minimum staffing counts).
- Weekly offs, planned leaves, comp-offs, and public holidays directly impact client coverage—especially on single-resource brands.
- Availability changes after roster generation require immediate conflict detection, eligible backup suggestions, and version-safe manual reassignment without rebuilding the entire month from scratch.

---

## 3. Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite, React Router DOM, Axios, Recharts, Lucide React, CSS |
| Backend | Node.js, Express.js (v5), JWT (`jsonwebtoken`), `bcryptjs`, CORS, dotenv |
| Database | MongoDB Atlas / MongoDB with Mongoose ODM |
| Deployment | Vercel (Frontend), Render (Backend), MongoDB Atlas (Database) |

---

## 4. Key Features

- **JWT-Protected Admin Portal**: Secure login and authenticated `/api/*` endpoints.
- **Workforce & Pod Management**: Full CRUD + soft deactivation for employees, operational pods with designated pod leads, brands, and processes.
- **Assignment Management**: Full CRUD, search/filtering by employee/brand/process/status, start/end date ranges, active-entity validation, duplicate-active prevention, and partial unique indexing so historical inactive assignments never block reactivation.
- **Configurable Brand-Process Rules**: Per-brand/process working-day calendars (`Mon–Sun`), holiday policy (`working` vs `off`), minimum daily staffing, and required shift timings.
- **Availability, Leaves & Holidays**: Approval workflow for leaves, comp-offs, recurring/date-range weekly offs, and unavailability, plus global and brand-specific holidays.
- **Automated Monthly Roster Generation**: Constraint-aware weekly-off allocation and workload-balanced shift assignment respecting operating calendars, holidays, active assignments, and employee preferences.
- **All 5 Roster Views**: Company-wide calendar, Pod-wise matrix (with pod leads), Brand-wise coverage matrix, Process-wise shift table, and Individual Employee calendar—all preserving month, year, version, and filters when switching views.
- **Hard & Soft Conflict Detection**: Distinguishes hard constraints (coverage gaps, insufficient staff, leave conflicts, weekly-off/comp-off violations, outside assignment dates, inactive entities, invalid/overlapping shifts, working-day & holiday rule violations) from soft constraints (employee preferences, unfair weekly offs, uneven workload), with eligible backup suggestions.
- **Post-Generation Availability Impact & Reassignment**: Approving leave after roster generation automatically flags impacted draft/validated rosters (or alerts for published rosters to branch a revision), suggests eligible replacement employees, and lets managers reassign and revalidate in place.
- **Publishing Protection & Version History**: Published rosters are locked on the backend (`403 Forbidden` on edits/validation/conflict mutation). Managers create incremented draft revisions (`v1`, `v2`, ...) while preserving historical versions.
- **Live Dashboard, Reports & CSV Export**: Month-scoped KPIs, Recharts workload/distribution/brand-staffing charts, conflict severity breakdown, and full monthly CSV export.

---

## 5. Folder Structure

```text
smart/
├── client/
│   ├── public/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Assignments.jsx
│   │   │   ├── Availability.jsx
│   │   │   ├── Brands.jsx
│   │   │   ├── Conflicts.jsx
│   │   │   ├── Employees.jsx
│   │   │   ├── Holidays.jsx
│   │   │   ├── MonthlyRoster.jsx
│   │   │   ├── Pods.jsx
│   │   │   ├── Processes.jsx
│   │   │   ├── Reports.jsx
│   │   │   └── Settings.jsx
│   │   ├── services/
│   │   │   └── api.js
│   │   ├── App.jsx
│   │   ├── App.css
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── vercel.json
│   └── package.json
├── server/
│   ├── config/db.js
│   ├── controllers/
│   ├── middleware/authMiddleware.js
│   ├── models/
│   ├── routes/
│   ├── seed/
│   │   ├── createAdmin.js
│   │   ├── resetAdmin.js
│   │   └── seedData.js
│   ├── services/
│   │   ├── rosterService.js
│   │   └── validationService.js
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── APPROACH.md
└── README.md
```

---

## 6. Architecture

RosterFlow uses a **decoupled RESTful client-server architecture**:

- **React + Vite SPA** handles routing via `react-router-dom`, stores JWT tokens in `localStorage`, and communicates with the backend via centralized `VITE_API_URL` configuration (`src/services/api.js`).
- **Express.js API** enforces JWT authentication (`middleware/authMiddleware.js`), validates business rules in controllers, delegates generation to `services/rosterService.js`, and delegates constraint/impact evaluation to `services/validationService.js`.
- **MongoDB + Mongoose** stores normalized collections with referenced `ObjectId`s and compound indexes (including partial unique indexing on active assignments and unique `(month, year, version)` indexing on rosters).

---

## 7. Database Entities & Relationships

- **`Admin`**: Authenticated managers/admins (`name`, `email`, `password` bcrypt hash, `role`, `status`).
- **`Pod`**: Operational team (`name`, `code`, `leadId -> Employee`, `status`).
- **`Employee`**: Workforce member (`employeeCode`, `name`, `email`, `podId -> Pod`, `role`, `status`, `preferences`).
- **`Brand` & `Process`**: Client accounts and operational workflows (`name`, `code`, `status`).
- **`Assignment`**: Many-to-many-to-many bridge linking `employeeId -> Employee`, `brandId -> Brand`, `processId -> Process`, `startDate`, `endDate`, `status`. Indexed uniquely on `{ employeeId, brandId, processId }` with `partialFilterExpression: { status: "active" }`.
- **`BrandProcessRule`**: Operating contract per `(brandId, processId)` defining `workingDays`, `holidayPolicy` (`working` | `off`), `minimumStaff`, and `requiredShift` (`start`, `end`).
- **`Availability`**: Employee-level `leave`, `comp_off`, `weekly_off`, or `unavailable` records (date ranges or recurring weekdays) with `pending` / `approved` / `rejected` status.
- **`Holiday`**: `global` or `brand`-scoped holidays (`date`, `scope`, `brandId`).
- **`Roster` & `RosterEntry`**: Versioned monthly schedule header (`month`, `year`, `version`, `status`: `draft` | `validated` | `published`) and daily employee entries (`working`, `weekly_off`, `leave`, `holiday`, `comp_off`, `brandId`, `processId`, `shiftStart`, `shiftEnd`).
- **`Conflict`**: Validation findings linked to `rosterId`, categorized as `hard` or `soft`, with `severity`, `suggestedResolution`, `suggestedBackupIds`, and `status` (`open` | `resolved` | `ignored`).

---

## 8. Roster-Generation Algorithm

Implemented in `server/services/rosterService.js`:

1. **Data Loading**: Loads active employees, active assignments, active brand-process rules (with active brands & processes), approved availability records, and active holidays.
2. **Version Creation**: Creates a new `Roster` document in `draft` status with `version = latestVersion + 1` for `(month, year)`.
3. **Weekly-Off Pre-Allocation (`allocateWeeklyOffs`)**: Groups month dates into 7-day weeks. For each assigned employee without an already-approved weekly off that week, scores candidate days by spare staffing capacity (`availableCount - minimumStaff`) across the employee's active assignments plus a soft bonus for `preferences.preferredWeeklyOffDays`.
4. **Scarcity-First Daily Scheduling**: For each day of the month, filters active rules operating on that weekday and not closed for a holiday (`holidayPolicy === "off"`). Sorts rules in **ascending order of eligible available candidate count** so constrained single-resource brands are staffed before flexible multi-resource processes.
5. **Workload & Preference-Balanced Selection (`selectBestEmployee`)**: Picks the eligible employee with the lowest cumulative working days so far, using preferred weekly-off avoidance and preferred shift matching as tie-breakers.
6. **Non-Working Entries & Unified Validation**: Writes `leave`, `comp_off`, `weekly_off`, and `holiday` entries for unscheduled employees, bulk-inserts `RosterEntry` records, and runs `evaluateRosterConflicts` to record all hard/soft conflicts and eligible backup suggestions while keeping the new roster in `draft` for review.

---

## 9. Scheduling Constraints & Validation

Implemented in `server/services/validationService.js`:

- **Hard Constraints** (block validation/publishing until resolved):
  - `coverage_gap`: 0 available working employees on a required operating day (`critical`).
  - `insufficient_staff`: `0 < validWorkingCount < minimumStaff` (`high`).
  - `leave_conflict`: Employee scheduled `working` during approved `leave` or `unavailable` (`critical`).
  - `weekly_off_violation`: Employee scheduled `working` on approved `weekly_off` or `comp_off` (`high`).
  - `overlapping_assignment`: Employee has multiple/overlapping `working` entries on the same date (`high`).
  - `outside_assignment_dates`: Scheduled `working` without an active `Assignment` covering that date (`high`).
  - `inactive_entity`: Inactive employee, brand, or process in a `working` entry (`critical`/`high`).
  - `invalid_shift`: Missing, malformed, or `shiftStart >= shiftEnd` timings (`high`).
  - `working_day_rule_violation`: Scheduled `working` on a non-operating weekday for that rule (`high`).
  - `holiday_policy_violation`: Scheduled `working` on an applicable holiday when `holidayPolicy === "off"` (`high`).
- **Soft Constraints** (tracked as warnings; can be acknowledged/ignored):
  - `preference_violation`: Working on `preferredWeeklyOffDays`, non-preferred shift start, or exceeding `maxWorkingDaysPerWeek`.
  - `unfair_weekly_off`: Weekly-off count significantly below team average.
  - `uneven_workload`: Working-day count deviating by more than 5 days from team average.

Revalidation recomputes all conflicts from live database state and blocks resolving a hard conflict unless the underlying issue is genuinely fixed.

---

## 10. API Overview

| Prefix | Endpoints | Purpose |
| --- | --- | --- |
| `/api/auth` | `POST /login`, `POST /register`, `GET /me` | Admin authentication |
| `/api/employees` | `GET /`, `GET /:id`, `POST /`, `PUT /:id`, `DELETE /:id` | Employee CRUD & soft deactivation |
| `/api/assignments` | `GET /`, `POST /`, `PUT /:id`, `PATCH /:id/deactivate`, `DELETE /:id` | Assignment management & filtering |
| `/api/brands` | `GET /`, `GET /:id`, `POST /`, `PUT /:id` | Brand management |
| `/api/processes` | `GET /`, `GET /:id`, `POST /`, `PUT /:id` | Process management |
| `/api/pods` | `GET /`, `GET /:id`, `POST /`, `PUT /:id` | Pod & pod-lead management |
| `/api/brand-process-rules` | `GET /`, `POST /`, `PUT /:id` | Operating days, holiday policy, min staff, shifts |
| `/api/availability` | `GET /`, `POST /`, `PUT /:id` | Leave/comp-off/weekly-off requests & impact scan |
| `/api/holidays` | `GET /`, `POST /`, `DELETE /:id` | Global & brand holidays |
| `/api/rosters` | `POST /generate`, `GET /all`, `GET /`, `POST /:rosterId/entries`, `PUT /entries/:entryId`, `POST /:rosterId/validate`, `POST /:rosterId/publish`, `POST /:rosterId/revision`, `GET /:rosterId/replacements`, `POST /:rosterId/reassign` | Roster generation, editing, validation, publishing, revisions, replacements |
| `/api/conflicts` | `GET /`, `PUT /:conflictId/status` | Conflict inspection & verified status updates |
| `/api/health` | `GET /api/health` | Service & DB health check |

---

## 11. Installation & Running Locally

```bash
# 1. Install backend dependencies
cd server
npm install

# 2. Configure server/.env from server/.env.example
# 3. Install frontend dependencies
cd ../client
npm install

# 4. Configure client/.env from client/.env.example
```

### Environment Variables

- **Backend (`server/.env`)**: `PORT`, `NODE_ENV`, `MONGO_URI`, `JWT_SECRET`, `CORS_ORIGIN`, and (for admin seeding only) `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.
- **Frontend (`client/.env`)**: `VITE_API_URL` (e.g., `http://localhost:5000/api` locally, or your Render API URL + `/api` in production).

### Seeding Sample Data & Admin (Fresh DB Only)

```bash
cd server
npm run create-admin
npm run seed
```

### Running Backend & Frontend

```bash
# Terminal 1 - Backend
cd server
npm run dev

# Terminal 2 - Frontend
cd client
npm run dev
```

---

## 12. Testing Instructions

```bash
# Build frontend to verify compilation
cd client
npm run build
npm run lint

# Run backend API integration tests (uses a separate test database or clean records)
cd ../server
node test/api.test.js
```

---

## 13. Deployment Instructions (Vercel + Render + MongoDB Atlas)

1. **MongoDB Atlas**: Create a cluster, database user, and network access rule; copy the `mongodb+srv://...` connection string.
2. **Backend on Render**:
   - Create a **Web Service** pointing to `server/` (Root Directory: `server`).
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Set Environment Variables: `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET`, `CORS_ORIGIN=https://<your-vercel-domain>.vercel.app`.
3. **Frontend on Vercel**:
   - Import the repository with Root Directory `client`.
   - Framework Preset: `Vite` (`npm run build`, output `dist`).
   - `client/vercel.json` is included so React Router routes work on page refresh.
   - Set Environment Variable: `VITE_API_URL=https://<your-render-service>.onrender.com/api`.

---

## 14. Assessment Questions & Answers

### 1. How did you model employees, brands, processes, pods and assignments?
Each core entity is modeled as an independent MongoDB collection via Mongoose: `Pod` references an `Employee` via `leadId`; `Employee` stores `podId -> Pod`, `role` (`employee` | `pod_lead`), `status`, and optional `preferences`; `Brand` and `Process` are normalized master collections; `BrandProcessRule` models the operational contract for each `(brandId, processId)` pair (`workingDays`, `holidayPolicy`, `minimumStaff`, `requiredShift`); and `Assignment` models the time-bounded many-to-many-to-many relationship `(employeeId, brandId, processId, startDate, endDate, status)` with a partial unique index on `status: "active"` so historical inactive assignments remain intact without blocking future reactivations.

### 2. How does roster generation work and how are constraints validated?
`generateMonthlyRoster` first loads active workforce/rules/assignments/availability/holidays, creates a new versioned `draft` `Roster`, and pre-allocates 1 weekly off per 7-day week (`allocateWeeklyOffs`) on the day with maximum spare capacity (`availableCount - minimumStaff`) and preference alignment. It then iterates day by day, sorting active operating rules in ascending order of eligible available candidates (scarcity-first) and picking the least-worked eligible employee (`selectBestEmployee`). Finally, `evaluateRosterConflicts` checks every generated entry and every required operating rule against all 10 hard constraints and 3 soft constraints, persisting categorized `Conflict` documents and eligible backup suggestions.

### 3. How does the system handle brands with one resource versus multiple resources?
Both use the exact same `BrandProcessRule` and `Assignment` primitives without special-cased code paths. During generation, rules are ordered daily by `candidateCount` ascending: a single-resource brand (`candidateCount = 1`) is scheduled first before multi-resource brands can claim cross-trained employees, and `allocateWeeklyOffs` avoids assigning a weekly off on a working day if doing so drops available staff below `minimumStaff`. When a single-resource brand's sole employee takes leave or a required weekly off, `evaluateRosterConflicts` flags a `critical` `coverage_gap` (`0/1`) and searches for any cross-assigned backups; when a multi-resource brand has 3 employees and 1 is unavailable, it checks whether the remaining 2 still satisfy `minimumStaff` (`insufficient_staff` only if `< minimumStaff`).

### 4. What happens if an employee supporting multiple processes becomes unavailable?
Because `Availability` records are attached to `employeeId`, an approved leave/unavailability blocks that employee across all brands and processes they support. When `availabilityController` creates or approves an availability record, `flagPostGenerationAvailabilityImpacts` scans the latest roster per month for any `working` entries belonging to that employee: on `draft`/`validated` rosters it automatically re-evaluates conflicts (flagging `leave_conflict` plus any resulting `coverage_gap` or `insufficient_staff` for every affected brand/process/date) and downgrades `validated` rosters back to `draft`; on `published` rosters it leaves the published version immutable and surfaces an impact alert prompting the manager to branch a new draft revision (`POST /api/rosters/:rosterId/revision`).

### 5. How does the system handle conflicting requirements or insufficient staffing?
It never silently drops requirements or marks an invalid roster as valid. When `minimumStaff` cannot be met on any operating day (or an employee is scheduled against an approved leave, weekly off, holiday policy, or expired assignment), `evaluateRosterConflicts` records a `hard` conflict (`coverage_gap`, `insufficient_staff`, etc.) with `suggestedBackupIds` and `suggestedResolution`. Hard conflicts cannot be ignored and force `roster.status = "draft"`, blocking `publishRoster`. Soft constraints (`preference_violation`, `unfair_weekly_off`, `uneven_workload`) are categorized as `soft` so managers can either adjust the schedule or explicitly acknowledge (`ignore`) them.

### 6. Which decisions are automated and which remain under human control?
- **Automated**: Weekly-off slot optimization, scarcity-first daily shift assignment, workload balancing, continuous hard/soft constraint evaluation, eligible backup ranking, post-leave impact scanning, and published-roster immutability enforcement.
- **Human-controlled**: Approving/rejecting leave requests, configuring brand-process calendars and minimum staffing rules, managing employee-brand-process assignments, manually editing or reassigning shifts when conflicts arise, acknowledging soft preference warnings, creating revisions from published rosters, and final validation/publishing sign-off.

### 7. How would you scale the application to twice the current workforce and number of brands?
At 2x scale (~60–70 employees, ~20 brands, ~2,000 entries/month), MongoDB queries and the in-memory greedy scheduler remain fast (<100ms), so the immediate improvements would be: (1) adding server-side pagination and date-range/pod query filtering on `GET /api/rosters` and `GET /api/assignments` instead of transferring all entries at once; (2) adding compound indexes on `RosterEntry ({ rosterId, brandId, processId, date })` and `Availability ({ status, startDate, endDate })`; (3) replacing the greedy daily pass with a min-cost max-flow or integer programming solver (e.g., HiGHS/OR-Tools microservice) if multi-shift and cross-pod skill constraints grow denser; and (4) offloading CSV/report aggregation to MongoDB aggregation pipelines.

### 8. If you had one additional week, what would you improve and why?
1. **True Automated Swap & Multi-Day Lookahead Solver**: Currently, if Employee A has only 1 backup who is already assigned elsewhere on that day, a 2-step swap (moving the backup's shift to a third employee) requires manual editing. Adding a 2-opt swap / CP-SAT pass would resolve cascading conflicts automatically.
2. **Audit Log & Diff View Between Versions**: Tracking who changed each `RosterEntry` (with before/after diffs between `v1` and `v2`) improves operational accountability.
3. **Employee Self-Service Portal & Notifications**: Allowing employees to view their individual roster and submit leave requests directly, with email/Slack alerts when a published roster revision changes their shifts.
### 15. Demo Access (Evaluator Login)

The application is accessible using the following demo administrator credentials:

Application URL: https://smart-roster-management-syatem.vercel.app

Email: Manushishah90@gmail.com

Password: Mpstme@2023

Role: Administrator
