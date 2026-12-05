import { useEffect, useState } from "react";
import axios from "axios";
import {
  Plus,
  Search,
  CalendarDays,
  CheckCircle,
  XCircle,
  AlertTriangle,
  GitBranch
} from "lucide-react";
import { API_BASE_URL } from "../services/api";

const API = API_BASE_URL;

const WEEKDAYS = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 0, label: "Sun" }
];

function Availability({ token, onNavigate }) {
  const [records, setRecords] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [impactedRosters, setImpactedRosters] = useState([]);
  const [form, setForm] = useState({
    employeeId: "",
    type: "leave",
    mode: "dates",
    startDate: "",
    endDate: "",
    recurringDays: [],
    status: "approved",
    reason: ""
  });

  const headers = {
    Authorization: `Bearer ${token}`
  };

  const fetchData = async () => {
    setError("");

    try {
      const [availabilityResponse, employeeResponse] = await Promise.all([
        axios.get(`${API}/availability`, { headers }),
        axios.get(`${API}/employees`, { headers })
      ]);

      setRecords(availabilityResponse.data.availability || []);
      setEmployees(employeeResponse.data.employees || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load availability.");
    }
  };

  useEffect(() => {
    fetchData();
  }, [token]);

  const toggleRecurringDay = (day) => {
    const exists = form.recurringDays.includes(day);
    setForm({
      ...form,
      recurringDays: exists
        ? form.recurringDays.filter((d) => d !== day)
        : [...form.recurringDays, day]
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setImpactedRosters([]);

    try {
      const payload = {
        employeeId: form.employeeId,
        type: form.type,
        status: form.status,
        reason: form.reason,
        startDate: form.mode === "dates" ? form.startDate : null,
        endDate: form.mode === "dates" ? form.endDate : null,
        recurringDays: form.mode === "recurring" ? form.recurringDays : []
      };

      const res = await axios.post(`${API}/availability`, payload, { headers });

      setMessage("Availability record created successfully.");
      setImpactedRosters(res.data.impactedRosters || []);
      setForm({
        employeeId: "",
        type: "leave",
        mode: "dates",
        startDate: "",
        endDate: "",
        recurringDays: [],
        status: "approved",
        reason: ""
      });
      setShowForm(false);
      fetchData();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to create record.");
    }
  };

  const updateStatus = async (id, status) => {
    setError("");
    setMessage("");
    setImpactedRosters([]);

    try {
      const res = await axios.put(
        `${API}/availability/${id}`,
        { status },
        { headers }
      );

      setMessage(`Request ${status} successfully.`);
      setImpactedRosters(res.data.impactedRosters || []);
      fetchData();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          `Request failed. HTTP status: ${err.response?.status || "No response"}`
      );
    }
  };

  const createRevisionFromImpact = async (rosterId) => {
    setError("");
    try {
      const res = await axios.post(
        `${API}/rosters/${rosterId}/revision`,
        {},
        { headers }
      );
      setMessage(res.data.message);
      setImpactedRosters([]);
      if (onNavigate) onNavigate("Conflicts & Coverage");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to create draft revision.");
    }
  };

  const filteredRecords = records.filter((record) => {
    const name =
      typeof record.employeeId === "object"
        ? record.employeeId?.name || ""
        : "";

    return (
      name.toLowerCase().includes(search.toLowerCase()) &&
      (typeFilter === "all" || record.type === typeFilter) &&
      (statusFilter === "all" || record.status === statusFilter)
    );
  });

  const pendingCount = records.filter(
    (record) => record.status === "pending"
  ).length;

  const approvedCount = records.filter(
    (record) => record.status === "approved"
  ).length;

  const formatDate = (date, recurringDays = []) => {
    if (!date) {
      if (recurringDays?.length) {
        return WEEKDAYS.filter((w) => recurringDays.includes(w.value))
          .map((w) => w.label)
          .join(", ");
      }
      return "Recurring";
    }
    return new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC"
    });
  };

  return (
    <section className="availability-page">
      <div className="availability-heading">
        <div>
          <h1>Availability & Leaves</h1>
          <p className="muted">
            Manage employee leave requests, weekly offs, comp-offs, and post-generation roster impact.
          </p>
        </div>

        <button
          className="primary-button"
          onClick={() => setShowForm(true)}
        >
          <Plus size={16} />
          Add Record
        </button>
      </div>

      {error && <div className="dashboard-error">{error}</div>}
      {message && <div className="roster-message">{message}</div>}

      {impactedRosters.length > 0 && (
        <div className="impact-alert-card">
          <div className="impact-alert-header">
            <AlertTriangle size={18} />
            <strong>
              Post-Generation Roster Impact Detected ({impactedRosters.length} roster
              {impactedRosters.length > 1 ? "s" : ""} affected)
            </strong>
          </div>
          {impactedRosters.map((item) => {
            const periodName = new Date(item.year, item.month - 1).toLocaleString(
              "en",
              { month: "long", year: "numeric" }
            );
            return (
              <div className="impact-alert-row" key={item.rosterId}>
                <div>
                  <strong>
                    {periodName} · Version {item.version} ({item.status})
                  </strong>
                  <p>
                    {item.affectedCount} scheduled working shift(s) impacted:{" "}
                    {item.details
                      ?.map(
                        (d) =>
                          `${d.brand?.name || "Brand"} - ${d.process?.name || "Process"} (${new Date(
                            d.date
                          )
                            .toISOString()
                            .slice(0, 10)})`
                      )
                      .join("; ")}
                  </p>
                </div>

                <div className="inline-actions">
                  {item.requiresRevision ? (
                    <button
                      type="button"
                      className="primary-button"
                      onClick={() => createRevisionFromImpact(item.rosterId)}
                    >
                      <GitBranch size={15} /> Create Draft Revision & Flag
                    </button>
                  ) : (
                    onNavigate && (
                      <button
                        type="button"
                        className="primary-button"
                        onClick={() => onNavigate("Conflicts & Coverage")}
                      >
                        Review Conflicts & Reassign
                      </button>
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="availability-stats">
        <div className="availability-stat">
          <CalendarDays size={20} />
          <div>
            <strong>{records.length}</strong>
            <span>Total Records</span>
          </div>
        </div>

        <div className="availability-stat pending">
          <CalendarDays size={20} />
          <div>
            <strong>{pendingCount}</strong>
            <span>Pending Requests</span>
          </div>
        </div>

        <div className="availability-stat approved">
          <CheckCircle size={20} />
          <div>
            <strong>{approvedCount}</strong>
            <span>Approved Records</span>
          </div>
        </div>
      </div>

      <div className="availability-panel">
        <div className="availability-toolbar">
          <div>
            <h3>Availability Records</h3>
            <p>Review and manage employee requests.</p>
          </div>

          <div className="availability-filters">
            <div className="availability-search">
              <Search size={16} />
              <input
                placeholder="Search employee..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="all">All Types</option>
              <option value="leave">Leave</option>
              <option value="comp_off">Comp Off</option>
              <option value="weekly_off">Weekly Off</option>
              <option value="unavailable">Unavailable</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
        </div>

        <div className="table-scroll">
          <table className="availability-table">
            <thead>
              <tr>
                <th>EMPLOYEE</th>
                <th>TYPE</th>
                <th>START DATE</th>
                <th>END DATE</th>
                <th>REASON</th>
                <th>STATUS</th>
                <th>ACTIONS</th>
              </tr>
            </thead>

            <tbody>
              {filteredRecords.map((record) => {
                const employee =
                  typeof record.employeeId === "object"
                    ? record.employeeId?.name
                    : "Employee";

                return (
                  <tr key={record._id}>
                    <td>
                      <strong>{employee || "Employee"}</strong>
                    </td>
                    <td>
                      <span className="availability-type">
                        {record.type?.replace("_", " ")}
                      </span>
                    </td>
                    <td>{formatDate(record.startDate, record.recurringDays)}</td>
                    <td>{formatDate(record.endDate, record.recurringDays)}</td>
                    <td>{record.reason || "—"}</td>
                    <td>
                      <span className={`availability-status ${record.status}`}>
                        {record.status}
                      </span>
                    </td>
                    <td>
                      {record.status === "pending" ? (
                        <div className="availability-actions">
                          <button
                            title="Approve"
                            onClick={() => updateStatus(record._id, "approved")}
                          >
                            <CheckCircle size={17} />
                          </button>
                          <button
                            title="Reject"
                            onClick={() => updateStatus(record._id, "rejected")}
                          >
                            <XCircle size={17} />
                          </button>
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {filteredRecords.length === 0 && (
            <div className="availability-empty">
              No availability records found.
            </div>
          )}
        </div>
      </div>

      {showForm && (
        <div className="modal-backdrop" onClick={() => setShowForm(false)}>
          <div
            className="availability-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <h3>Add Availability Record</h3>
                <p>Create a leave or availability entry.</p>
              </div>

              <button
                className="modal-close"
                type="button"
                onClick={() => setShowForm(false)}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <label>Employee</label>
              <select
                required
                value={form.employeeId}
                onChange={(e) =>
                  setForm({ ...form, employeeId: e.target.value })
                }
              >
                <option value="">Select employee</option>
                {employees.map((employee) => (
                  <option key={employee._id} value={employee._id}>
                    {employee.name} ({employee.employeeCode})
                  </option>
                ))}
              </select>

              <div className="roster-shift-fields">
                <label>
                  Record Type
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                  >
                    <option value="leave">Leave</option>
                    <option value="comp_off">Comp Off</option>
                    <option value="weekly_off">Weekly Off</option>
                    <option value="unavailable">Unavailable</option>
                  </select>
                </label>

                <label>
                  Approval Status
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value })
                    }
                  >
                    <option value="approved">Approved</option>
                    <option value="pending">Pending</option>
                  </select>
                </label>
              </div>

              {form.type === "weekly_off" && (
                <>
                  <label>Schedule Type</label>
                  <select
                    value={form.mode}
                    onChange={(e) => setForm({ ...form, mode: e.target.value })}
                  >
                    <option value="dates">Specific Date Range</option>
                    <option value="recurring">Recurring Weekly Day(s)</option>
                  </select>
                </>
              )}

              {form.mode === "recurring" && form.type === "weekly_off" ? (
                <>
                  <label>Recurring Weekly Off Days</label>
                  <div className="weekday-checkboxes">
                    {WEEKDAYS.map((day) => (
                      <button
                        type="button"
                        key={day.value}
                        className={`weekday-chip ${
                          form.recurringDays.includes(day.value)
                            ? "selected"
                            : ""
                        }`}
                        onClick={() => toggleRecurringDay(day.value)}
                      >
                        {day.label}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <div className="roster-shift-fields">
                  <label>
                    Start Date
                    <input
                      type="date"
                      required
                      value={form.startDate}
                      onChange={(e) =>
                        setForm({ ...form, startDate: e.target.value })
                      }
                    />
                  </label>

                  <label>
                    End Date
                    <input
                      type="date"
                      required
                      min={form.startDate || undefined}
                      value={form.endDate}
                      onChange={(e) =>
                        setForm({ ...form, endDate: e.target.value })
                      }
                    />
                  </label>
                </div>
              )}

              <label>Reason</label>
              <textarea
                rows={3}
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                placeholder="Enter reason"
              />

              <div className="modal-actions">
                <button
                  type="button"
                  className="cancel-button"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>

                <button type="submit" className="primary-button">
                  Save Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

export default Availability;
