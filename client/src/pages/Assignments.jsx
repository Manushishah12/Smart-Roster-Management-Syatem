import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  Search,
  Plus,
  Link2,
  X,
  RefreshCw,
  Pencil,
  Ban,
  CheckCircle2
} from "lucide-react";
import { API_BASE_URL } from "../services/api";

const toDateInput = (value) => {
  if (!value) return "";
  return new Date(value).toISOString().slice(0, 10);
};

const formatDate = (value) => {
  if (!value) return "Ongoing";
  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC"
  });
};

function Assignments({ token }) {
  const [assignments, setAssignments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [brands, setBrands] = useState([]);
  const [processes, setProcesses] = useState([]);

  const [search, setSearch] = useState("");
  const [employeeFilter, setEmployeeFilter] = useState("all");
  const [brandFilter, setBrandFilter] = useState("all");
  const [processFilter, setProcessFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState({
    employeeId: "",
    brandId: "",
    processId: "",
    startDate: new Date().toISOString().slice(0, 10),
    endDate: "",
    status: "active"
  });

  const headers = { Authorization: `Bearer ${token}` };

  const loadData = async () => {
    setLoading(true);
    setError("");

    try {
      const [assignRes, empRes, brandRes, procRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/assignments`, { headers }),
        axios.get(`${API_BASE_URL}/employees`, { headers }),
        axios.get(`${API_BASE_URL}/brands`, { headers }),
        axios.get(`${API_BASE_URL}/processes`, { headers })
      ]);

      setAssignments(assignRes.data.assignments || []);
      setEmployees(empRes.data.employees || []);
      setBrands(brandRes.data.brands || []);
      setProcesses(procRes.data.processes || []);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load assignments.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [token]);

  const activeEmployees = useMemo(
    () => employees.filter((e) => e.status === "active"),
    [employees]
  );
  const activeBrands = useMemo(
    () => brands.filter((b) => b.status === "active"),
    [brands]
  );
  const activeProcesses = useMemo(
    () => processes.filter((p) => p.status === "active"),
    [processes]
  );

  const filteredAssignments = useMemo(() => {
    const term = search.trim().toLowerCase();

    return assignments.filter((item) => {
      const empId = item.employeeId?._id || item.employeeId;
      const brandId = item.brandId?._id || item.brandId;
      const procId = item.processId?._id || item.processId;

      const matchesSearch =
        !term ||
        item.employeeId?.name?.toLowerCase().includes(term) ||
        item.employeeId?.employeeCode?.toLowerCase().includes(term) ||
        item.brandId?.name?.toLowerCase().includes(term) ||
        item.processId?.name?.toLowerCase().includes(term);

      const matchesEmp = employeeFilter === "all" || empId === employeeFilter;
      const matchesBrand = brandFilter === "all" || brandId === brandFilter;
      const matchesProc = processFilter === "all" || procId === processFilter;
      const matchesStatus =
        statusFilter === "all" || item.status === statusFilter;

      return (
        matchesSearch &&
        matchesEmp &&
        matchesBrand &&
        matchesProc &&
        matchesStatus
      );
    });
  }, [
    assignments,
    search,
    employeeFilter,
    brandFilter,
    processFilter,
    statusFilter
  ]);

  const openCreateModal = () => {
    setEditingItem(null);
    setForm({
      employeeId: "",
      brandId: "",
      processId: "",
      startDate: new Date().toISOString().slice(0, 10),
      endDate: "",
      status: "active"
    });
    setError("");
    setMessage("");
    setShowModal(true);
  };

  const openEditModal = (assignment) => {
    setEditingItem(assignment);
    setForm({
      employeeId: assignment.employeeId?._id || assignment.employeeId || "",
      brandId: assignment.brandId?._id || assignment.brandId || "",
      processId: assignment.processId?._id || assignment.processId || "",
      startDate: toDateInput(assignment.startDate),
      endDate: toDateInput(assignment.endDate),
      status: assignment.status || "active"
    });
    setError("");
    setMessage("");
    setShowModal(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const payload = {
        ...form,
        endDate: form.endDate ? form.endDate : null
      };

      if (editingItem) {
        const res = await axios.put(
          `${API_BASE_URL}/assignments/${editingItem._id}`,
          payload,
          { headers }
        );
        setMessage(res.data.message || "Assignment updated successfully.");
      } else {
        const res = await axios.post(`${API_BASE_URL}/assignments`, payload, {
          headers
        });
        setMessage(res.data.message || "Assignment created successfully.");
      }

      setShowModal(false);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save assignment.");
    } finally {
      setSaving(false);
    }
  };

  const deactivateAssignment = async (assignment) => {
    const confirmed = window.confirm(
      `Deactivate assignment for ${assignment.employeeId?.name} (${assignment.brandId?.name} - ${assignment.processId?.name})? Historical roster entries will remain intact.`
    );
    if (!confirmed) return;

    setError("");
    setMessage("");

    try {
      const res = await axios.patch(
        `${API_BASE_URL}/assignments/${assignment._id}/deactivate`,
        {},
        { headers }
      );
      setMessage(res.data.message || "Assignment deactivated.");
      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to deactivate assignment."
      );
    }
  };

  const reactivateAssignment = async (assignment) => {
    setError("");
    setMessage("");

    try {
      const res = await axios.put(
        `${API_BASE_URL}/assignments/${assignment._id}`,
        {
          employeeId: assignment.employeeId?._id || assignment.employeeId,
          brandId: assignment.brandId?._id || assignment.brandId,
          processId: assignment.processId?._id || assignment.processId,
          startDate: toDateInput(assignment.startDate),
          endDate: null,
          status: "active"
        },
        { headers }
      );
      setMessage(res.data.message || "Assignment reactivated.");
      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to reactivate assignment."
      );
    }
  };

  const activeCount = assignments.filter((a) => a.status === "active").length;
  const inactiveCount = assignments.filter(
    (a) => a.status === "inactive"
  ).length;

  return (
    <div className="employees-page">
      <div className="employees-heading">
        <div>
          <p className="eyebrow">RESOURCE ALLOCATION</p>
          <h1>Assignments</h1>
          <p className="muted">
            Manage employee-brand-process allocations, effective dates, and active status.
          </p>
        </div>

        <button className="primary-button" onClick={openCreateModal}>
          <Plus size={17} /> Add assignment
        </button>
      </div>

      <div className="employee-summary">
        <div className="employee-summary-icon">
          <Link2 size={21} />
        </div>
        <div>
          <strong>{assignments.length}</strong>
          <span>Total assignments</span>
        </div>
        <div className="employee-summary-divider" />
        <div>
          <strong>{activeCount}</strong>
          <span>Active</span>
        </div>
        <div className="employee-summary-divider" />
        <div>
          <strong>{inactiveCount}</strong>
          <span>Inactive (archived)</span>
        </div>
      </div>

      {error && <div className="dashboard-error">{error}</div>}
      {message && <div className="roster-message">{message}</div>}

      <div className="employee-table-panel">
        <div className="employee-toolbar">
          <div>
            <h3>All assignments</h3>
            <p>{filteredAssignments.length} assignments found</p>
          </div>

          <div className="employee-filters">
            <div className="employee-search">
              <Search size={16} />
              <input
                placeholder="Search employee, brand, process..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              value={employeeFilter}
              onChange={(e) => setEmployeeFilter(e.target.value)}
            >
              <option value="all">All employees</option>
              {employees.map((emp) => (
                <option key={emp._id} value={emp._id}>
                  {emp.name} ({emp.employeeCode})
                </option>
              ))}
            </select>

            <select
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
            >
              <option value="all">All brands</option>
              {brands.map((brand) => (
                <option key={brand._id} value={brand._id}>
                  {brand.name}
                </option>
              ))}
            </select>

            <select
              value={processFilter}
              onChange={(e) => setProcessFilter(e.target.value)}
            >
              <option value="all">All processes</option>
              {processes.map((proc) => (
                <option key={proc._id} value={proc._id}>
                  {proc.name}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>

            <button
              className="refresh-icon"
              onClick={loadData}
              title="Refresh"
            >
              <RefreshCw size={17} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="employee-empty">Loading assignments...</div>
        ) : (
          <div className="table-scroll">
            <table className="employee-table">
              <thead>
                <tr>
                  <th>EMPLOYEE</th>
                  <th>POD</th>
                  <th>BRAND</th>
                  <th>PROCESS</th>
                  <th>START DATE</th>
                  <th>END DATE</th>
                  <th>STATUS</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {filteredAssignments.map((assignment) => (
                  <tr key={assignment._id}>
                    <td>
                      <div className="employee-name-cell">
                        <div className="employee-avatar">
                          {assignment.employeeId?.name?.charAt(0)?.toUpperCase() || "E"}
                        </div>
                        <div>
                          <strong>{assignment.employeeId?.name || "—"}</strong>
                          <div className="table-subtext">
                            {assignment.employeeId?.employeeCode || ""}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>{assignment.employeeId?.podId?.name || "Unassigned"}</td>
                    <td>{assignment.brandId?.name || "—"}</td>
                    <td>
                      {assignment.processId?.name || "—"}
                      {assignment.processId?.code ? ` (${assignment.processId.code})` : ""}
                    </td>
                    <td>{formatDate(assignment.startDate)}</td>
                    <td>{formatDate(assignment.endDate)}</td>
                    <td>
                      <span className={`employee-status ${assignment.status}`}>
                        {assignment.status}
                      </span>
                    </td>
                    <td>
                      <div className="inline-actions">
                        <button
                          type="button"
                          className="table-action-btn"
                          onClick={() => openEditModal(assignment)}
                          title="Edit assignment"
                        >
                          <Pencil size={14} /> Edit
                        </button>

                        {assignment.status === "active" ? (
                          <button
                            type="button"
                            className="table-action-btn danger"
                            onClick={() => deactivateAssignment(assignment)}
                            title="Deactivate assignment"
                          >
                            <Ban size={14} /> Deactivate
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="table-action-btn success"
                            onClick={() => reactivateAssignment(assignment)}
                            title="Reactivate assignment"
                          >
                            <CheckCircle2 size={14} /> Reactivate
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {filteredAssignments.length === 0 && (
              <div className="employee-empty">No matching assignments found.</div>
            )}
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div
            className="employee-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <h3>{editingItem ? "Edit assignment" : "Add assignment"}</h3>
                <p>
                  {editingItem
                    ? "Update assignment dates, entities, or status."
                    : "Allocate an active employee to an active brand and process."}
                </p>
              </div>
              <button
                className="modal-close"
                type="button"
                onClick={() => setShowModal(false)}
              >
                <X size={19} />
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
                <option value="">Select active employee</option>
                {activeEmployees.map((emp) => (
                  <option key={emp._id} value={emp._id}>
                    {emp.name} ({emp.employeeCode})
                  </option>
                ))}
              </select>

              <label>Brand</label>
              <select
                required
                value={form.brandId}
                onChange={(e) => setForm({ ...form, brandId: e.target.value })}
              >
                <option value="">Select active brand</option>
                {activeBrands.map((brand) => (
                  <option key={brand._id} value={brand._id}>
                    {brand.name} ({brand.code})
                  </option>
                ))}
              </select>

              <label>Process</label>
              <select
                required
                value={form.processId}
                onChange={(e) =>
                  setForm({ ...form, processId: e.target.value })
                }
              >
                <option value="">Select active process</option>
                {activeProcesses.map((proc) => (
                  <option key={proc._id} value={proc._id}>
                    {proc.name} ({proc.code})
                  </option>
                ))}
              </select>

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
                  End Date (optional)
                  <input
                    type="date"
                    min={form.startDate || undefined}
                    value={form.endDate}
                    onChange={(e) =>
                      setForm({ ...form, endDate: e.target.value })
                    }
                  />
                </label>
              </div>

              {editingItem && (
                <>
                  <label>Status</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value })
                    }
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="cancel-button"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editingItem
                    ? "Save changes"
                    : "Create assignment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Assignments;
