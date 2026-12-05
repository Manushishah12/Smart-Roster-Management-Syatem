
import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  Search,
  Plus,
  Users,
  X,
  RefreshCw,
  ArrowLeft,
  Briefcase,
  User,
  Building2,
  Pencil,
  UserX
} from "lucide-react";

import { API_BASE_URL } from "../services/api";

const API = API_BASE_URL;

function Employees({ token }) {
  const [employees, setEmployees] = useState([]);
  const [pods, setPods] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [employeeAssignments, setEmployeeAssignments] = useState([]);

  const emptyForm = {
    employeeCode: "",
    name: "",
    email: "",
    phone: "",
    podId: "",
    role: "employee"
  };

  const [form, setForm] = useState(emptyForm);

  const [editForm, setEditForm] = useState({
    name: "",
    email: "",
    phone: "",
    podId: "",
    role: "employee",
    status: "active"
  });

  const headers = { Authorization: `Bearer ${token}` };

  const loadEmployees = async () => {
    setLoading(true);
    setError("");

    try {
      const [employeeResponse, podResponse] = await Promise.all([
        axios.get(`${API}/employees`, { headers }),
        axios.get(`${API}/pods`, { headers })
      ]);

      setEmployees(employeeResponse.data.employees || []);
      setPods(podResponse.data.pods || []);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load employees.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEmployees();
  }, [token]);

  const filteredEmployees = useMemo(() => {
    return employees.filter((employee) => {
      const term = search.toLowerCase();

      const matchesSearch =
        employee.name?.toLowerCase().includes(term) ||
        employee.employeeCode?.toLowerCase().includes(term) ||
        employee.email?.toLowerCase().includes(term);

      const matchesStatus =
        statusFilter === "all" || employee.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [employees, search, statusFilter]);

  const openEmployee = async (employee) => {
    setSelectedEmployee(employee);
    setEmployeeAssignments([]);
    setError("");

    try {
      const response = await axios.get(`${API}/assignments`, { headers });
      const assignments = response.data.assignments || [];

      setEmployeeAssignments(
        assignments.filter(
          (item) =>
            (item.employeeId?._id || item.employeeId)?.toString() ===
            employee._id.toString()
        )
      );
    } catch (err) {
      setEmployeeAssignments([]);
    }
  };

  const openEditForm = () => {
    const employeePodId =
      selectedEmployee.podId?._id || selectedEmployee.podId || "";

    setEditForm({
      name: selectedEmployee.name || "",
      email: selectedEmployee.email || "",
      phone: selectedEmployee.phone || "",
      podId: employeePodId,
      role: selectedEmployee.role || "employee",
      status: selectedEmployee.status || "active"
    });

    setError("");
    setShowEditForm(true);
  };

  const updateEmployee = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      const response = await axios.put(
        `${API}/employees/${selectedEmployee._id}`,
        {
          ...editForm,
          podId: editForm.podId || null
        },
        { headers }
      );

      const updatedEmployee = response.data.employee;

      setSelectedEmployee(updatedEmployee);
      setEmployees((previous) =>
        previous.map((employee) =>
          employee._id === updatedEmployee._id
            ? updatedEmployee
            : employee
        )
      );

      setShowEditForm(false);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to update employee."
      );
    } finally {
      setSaving(false);
    }
  };

  const deactivateEmployee = async () => {
    const confirmed = window.confirm(
      `Are you sure you want to deactivate ${selectedEmployee.name}?`
    );

    if (!confirmed) return;

    setSaving(true);
    setError("");

    try {
      const response = await axios.delete(
        `${API}/employees/${selectedEmployee._id}`,
        { headers }
      );

      const updatedEmployee = response.data.employee;

      setSelectedEmployee(updatedEmployee);

      setEmployees((previous) =>
        previous.map((employee) =>
          employee._id === updatedEmployee._id
            ? updatedEmployee
            : employee
        )
      );
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to deactivate employee."
      );
    } finally {
      setSaving(false);
    }
  };

  const addEmployee = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      await axios.post(
        `${API}/employees`,
        {
          ...form,
          podId: form.podId || null
        },
        { headers }
      );

      setShowForm(false);
      setForm(emptyForm);

      await loadEmployees();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to add employee.");
    } finally {
      setSaving(false);
    }
  };

  if (selectedEmployee) {
    const employeePod = pods.find(
      (pod) =>
        pod._id ===
        (selectedEmployee.podId?._id || selectedEmployee.podId)
    );

    return (
      <div className="employees-page">
        <button
          className="secondary-button"
          onClick={() => {
            setSelectedEmployee(null);
            setShowEditForm(false);
            setError("");
          }}
        >
          <ArrowLeft size={17} /> Back to employees
        </button>

        <div className="employee-profile-heading">
          <div className="employee-profile-avatar">
            {selectedEmployee.name?.charAt(0)?.toUpperCase()}
          </div>

          <div>
            <p className="eyebrow">EMPLOYEE PROFILE</p>
            <h1>{selectedEmployee.name}</h1>
            <p className="muted">{selectedEmployee.employeeCode}</p>
          </div>

          <span className={`employee-status ${selectedEmployee.status}`}>
            {selectedEmployee.status}
          </span>

          <button className="primary-button" onClick={openEditForm}>
            <Pencil size={16} /> Edit employee
          </button>

          {selectedEmployee.status === "active" && (
            <button
              className="cancel-button"
              onClick={deactivateEmployee}
              disabled={saving}
              style={{
                backgroundColor: "#fee2e2",
                color: "#b91c1c",
                border: "1px solid #fecaca"
              }}
            >
              <UserX size={16} />
              {saving ? "Deactivating..." : "Deactivate"}
            </button>
          )}
        </div>

        {error && <div className="dashboard-error">{error}</div>}

        <div className="employee-profile-grid">
          <div className="settings-section">
            <div className="settings-section-heading">
              <User size={19} />
              <div>
                <h3>Personal information</h3>
                <p>Employee contact and account details</p>
              </div>
            </div>

            <div className="settings-fields">
              <div className="settings-field">
                <label>Full name</label>
                <div>{selectedEmployee.name}</div>
              </div>

              <div className="settings-field">
                <label>Employee ID</label>
                <div>{selectedEmployee.employeeCode}</div>
              </div>

              <div className="settings-field">
                <label>Email address</label>
                <div>{selectedEmployee.email}</div>
              </div>

              <div className="settings-field">
                <label>Phone number</label>
                <div>{selectedEmployee.phone || "Not provided"}</div>
              </div>
            </div>
          </div>

          <div className="settings-section">
            <div className="settings-section-heading">
              <Briefcase size={19} />
              <div>
                <h3>Work information</h3>
                <p>Employee's operational details</p>
              </div>
            </div>

            <div className="settings-fields">
              <div className="settings-field">
                <label>Role</label>
                <div>{selectedEmployee.role?.replace("_", " ")}</div>
              </div>

              <div className="settings-field">
                <label>Pod</label>
                <div>
                  {employeePod?.name ||
                    selectedEmployee.podId?.name ||
                    "Unassigned"}
                </div>
              </div>

              <div className="settings-field">
                <label>Account status</label>
                <div>{selectedEmployee.status}</div>
              </div>
            </div>
          </div>
        </div>

        <div className="settings-section">
          <div className="settings-section-heading">
            <Building2 size={19} />
            <div>
              <h3>Brand and process assignments</h3>
              <p>Assignments associated with this employee</p>
            </div>
          </div>

          {employeeAssignments.length > 0 ? (
            <div className="table-scroll">
              <table className="employee-table">
                <thead>
                  <tr>
                    <th>BRAND</th>
                    <th>PROCESS</th>
                    <th>STATUS</th>
                    <th>START DATE</th>
                  </tr>
                </thead>
                <tbody>
                  {employeeAssignments.map((assignment) => (
                    <tr key={assignment._id}>
                      <td>{assignment.brandId?.name || "—"}</td>
                      <td>{assignment.processId?.name || "—"}</td>
                      <td>
                        <span className={`employee-status ${assignment.status}`}>
                          {assignment.status}
                        </span>
                      </td>
                      <td>
                        {assignment.startDate
                          ? new Date(assignment.startDate).toLocaleDateString("en-IN")
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="employee-empty">
              No assignments found for this employee.
            </div>
          )}
        </div>

        {showEditForm && (
          <div
            className="modal-backdrop"
            onClick={() => setShowEditForm(false)}
          >
            <div
              className="employee-modal"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="modal-heading">
                <div>
                  <h3>Edit employee</h3>
                  <p>Update employee information.</p>
                </div>
                <button
                  className="modal-close"
                  type="button"
                  onClick={() => setShowEditForm(false)}
                >
                  <X size={19} />
                </button>
              </div>

              <form onSubmit={updateEmployee}>
                <label>Employee ID</label>
                <input value={selectedEmployee.employeeCode} disabled />

                <label>Full name</label>
                <input
                  required
                  value={editForm.name}
                  onChange={(event) =>
                    setEditForm({ ...editForm, name: event.target.value })
                  }
                />

                <label>Email address</label>
                <input
                  required
                  type="email"
                  value={editForm.email}
                  onChange={(event) =>
                    setEditForm({ ...editForm, email: event.target.value })
                  }
                />

                <label>Phone number</label>
                <input
                  value={editForm.phone}
                  onChange={(event) =>
                    setEditForm({ ...editForm, phone: event.target.value })
                  }
                />

                <label>Pod</label>
                <select
                  value={editForm.podId}
                  onChange={(event) =>
                    setEditForm({ ...editForm, podId: event.target.value })
                  }
                >
                  <option value="">Unassigned</option>
                  {pods.map((pod) => (
                    <option key={pod._id} value={pod._id}>
                      {pod.name}
                    </option>
                  ))}
                </select>

                <label>Role</label>
                <select
                  value={editForm.role}
                  onChange={(event) =>
                    setEditForm({ ...editForm, role: event.target.value })
                  }
                >
                  <option value="employee">Employee</option>
                  <option value="pod_lead">Pod Lead</option>
                </select>

                <label>Account status</label>
                <select
                  value={editForm.status}
                  onChange={(event) =>
                    setEditForm({ ...editForm, status: event.target.value })
                  }
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>

                <div className="modal-actions">
                  <button
                    type="button"
                    className="cancel-button"
                    onClick={() => setShowEditForm(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="primary-button"
                    disabled={saving}
                  >
                    {saving ? "Saving..." : "Save changes"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="employees-page">
      <div className="employees-heading">
        <div>
          <p className="eyebrow">WORKFORCE</p>
          <h1>Employees</h1>
          <p className="muted">
            Manage your workforce and employee information.
          </p>
        </div>
        <button className="primary-button" onClick={() => setShowForm(true)}>
          <Plus size={17} /> Add employee
        </button>
      </div>

      <div className="employee-summary">
        <div className="employee-summary-icon">
          <Users size={21} />
        </div>
        <div>
          <strong>{employees.length}</strong>
          <span>Total employees</span>
        </div>
        <div className="employee-summary-divider" />
        <div>
          <strong>
            {employees.filter((item) => item.status === "active").length}
          </strong>
          <span>Active employees</span>
        </div>
        <div className="employee-summary-divider" />
        <div>
          <strong>{pods.length}</strong>
          <span>Pods</span>
        </div>
      </div>

      {error && <div className="dashboard-error">{error}</div>}

      <div className="employee-table-panel">
        <div className="employee-toolbar">
          <div>
            <h3>All employees</h3>
            <p>{filteredEmployees.length} employees found</p>
          </div>

          <div className="employee-filters">
            <div className="employee-search">
              <Search size={16} />
              <input
                placeholder="Search employees..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>

            <button
              className="refresh-icon"
              onClick={loadEmployees}
              title="Refresh"
            >
              <RefreshCw size={17} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="employee-empty">Loading employees...</div>
        ) : (
          <div className="table-scroll">
            <table className="employee-table">
              <thead>
                <tr>
                  <th>EMPLOYEE</th>
                  <th>EMPLOYEE ID</th>
                  <th>EMAIL</th>
                  <th>POD</th>
                  <th>ROLE</th>
                  <th>STATUS</th>
                </tr>
              </thead>
              <tbody>
                {filteredEmployees.map((employee) => (
                  <tr
                    key={employee._id}
                    className="employee-clickable-row"
                    onClick={() => openEmployee(employee)}
                  >
                    <td>
                      <div className="employee-name-cell">
                        <div className="employee-avatar">
                          {employee.name?.charAt(0)?.toUpperCase()}
                        </div>
                        <strong>{employee.name}</strong>
                      </div>
                    </td>
                    <td>{employee.employeeCode}</td>
                    <td>{employee.email}</td>
                    <td>{employee.podId?.name || "Unassigned"}</td>
                    <td>
                      <span className="role-label">
                        {employee.role?.replace("_", " ")}
                      </span>
                    </td>
                    <td>
                      <span className={`employee-status ${employee.status}`}>
                        {employee.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {filteredEmployees.length === 0 && (
              <div className="employee-empty">No employees found.</div>
            )}
          </div>
        )}
      </div>

      {showForm && (
        <div className="modal-backdrop" onClick={() => setShowForm(false)}>
          <div
            className="employee-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <h3>Add employee</h3>
                <p>Enter the employee's details below.</p>
              </div>
              <button
                className="modal-close"
                onClick={() => setShowForm(false)}
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={addEmployee}>
              <label>Employee ID</label>
              <input
                required
                value={form.employeeCode}
                onChange={(event) =>
                  setForm({ ...form, employeeCode: event.target.value })
                }
                placeholder="EMP032"
              />

              <label>Full name</label>
              <input
                required
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
                placeholder="Enter full name"
              />

              <label>Email address</label>
              <input
                required
                type="email"
                value={form.email}
                onChange={(event) =>
                  setForm({ ...form, email: event.target.value })
                }
                placeholder="employee@example.com"
              />

              <label>Phone number</label>
              <input
                value={form.phone}
                onChange={(event) =>
                  setForm({ ...form, phone: event.target.value })
                }
                placeholder="Phone number"
              />

              <label>Pod</label>
              <select
                value={form.podId}
                onChange={(event) =>
                  setForm({ ...form, podId: event.target.value })
                }
              >
                <option value="">Unassigned</option>
                {pods.map((pod) => (
                  <option key={pod._id} value={pod._id}>
                    {pod.name}
                  </option>
                ))}
              </select>

              <label>Role</label>
              <select
                value={form.role}
                onChange={(event) =>
                  setForm({ ...form, role: event.target.value })
                }
              >
                <option value="employee">Employee</option>
                <option value="pod_lead">Pod Lead</option>
              </select>

              <div className="modal-actions">
                <button
                  type="button"
                  className="cancel-button"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={saving}
                >
                  {saving ? "Saving..." : "Add employee"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Employees;
