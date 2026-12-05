import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { Search, Plus, Workflow, X, RefreshCw, Pencil } from "lucide-react";
import { API_BASE_URL } from "../services/api";

function Processes({ token }) {
  const [processes, setProcesses] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [editingProcess, setEditingProcess] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [form, setForm] = useState({
    name: "",
    code: "",
    description: "",
    status: "active"
  });

  const headers = { Authorization: `Bearer ${token}` };

  const loadProcesses = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await axios.get(`${API_BASE_URL}/processes`, { headers });
      setProcesses(response.data.processes || []);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load processes.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProcesses();
  }, [token]);

  const filteredProcesses = useMemo(() => {
    return processes.filter((process) => {
      const term = search.toLowerCase();

      const matchesSearch =
        process.name?.toLowerCase().includes(term) ||
        process.code?.toLowerCase().includes(term) ||
        process.description?.toLowerCase().includes(term);

      const matchesStatus =
        statusFilter === "all" || process.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [processes, search, statusFilter]);

  const openAdd = () => {
    setEditingProcess(null);
    setForm({ name: "", code: "", description: "", status: "active" });
    setError("");
    setShowForm(true);
  };

  const openEdit = (process) => {
    setEditingProcess(process);
    setForm({
      name: process.name || "",
      code: process.code || "",
      description: process.description || "",
      status: process.status || "active"
    });
    setError("");
    setShowForm(true);
  };

  const saveProcess = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const payload = {
        ...form,
        code: form.code.trim().toUpperCase()
      };

      if (editingProcess) {
        await axios.put(
          `${API_BASE_URL}/processes/${editingProcess._id}`,
          payload,
          { headers }
        );
        setMessage("Process updated successfully.");
      } else {
        await axios.post(`${API_BASE_URL}/processes`, payload, { headers });
        setMessage("Process created successfully.");
      }

      setShowForm(false);
      await loadProcesses();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save process.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="processes-page">
      <div className="processes-heading">
        <div>
          <p className="eyebrow">OPERATIONS</p>
          <h1>Processes</h1>
          <p className="muted">Manage the processes performed across your brands.</p>
        </div>

        <button className="primary-button" onClick={openAdd}>
          <Plus size={17} />
          Add process
        </button>
      </div>

      <div className="process-summary">
        <div className="process-summary-icon">
          <Workflow size={21} />
        </div>

        <div>
          <strong>{processes.length}</strong>
          <span>Total processes</span>
        </div>

        <div className="process-summary-divider" />

        <div>
          <strong>{processes.filter((item) => item.status === "active").length}</strong>
          <span>Active processes</span>
        </div>

        <div className="process-summary-divider" />

        <div>
          <strong>{processes.filter((item) => item.status === "inactive").length}</strong>
          <span>Inactive processes</span>
        </div>
      </div>

      {error && <div className="dashboard-error">{error}</div>}
      {message && <div className="roster-message">{message}</div>}

      <div className="process-table-panel">
        <div className="process-toolbar">
          <div>
            <h3>All processes</h3>
            <p>{filteredProcesses.length} processes found</p>
          </div>

          <div className="process-filters">
            <div className="process-search">
              <Search size={16} />
              <input
                placeholder="Search processes..."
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
              onClick={loadProcesses}
              title="Refresh"
            >
              <RefreshCw size={17} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="process-empty">Loading processes...</div>
        ) : (
          <div className="table-scroll">
            <table className="process-table">
              <thead>
                <tr>
                  <th>PROCESS</th>
                  <th>PROCESS CODE</th>
                  <th>DESCRIPTION</th>
                  <th>STATUS</th>
                  <th>ACTION</th>
                </tr>
              </thead>

              <tbody>
                {filteredProcesses.map((process) => (
                  <tr key={process._id}>
                    <td>
                      <div className="process-name-cell">
                        <div className="process-avatar">
                          {process.name?.charAt(0)?.toUpperCase()}
                        </div>
                        <strong>{process.name}</strong>
                      </div>
                    </td>

                    <td>{process.code}</td>
                    <td>{process.description || "—"}</td>

                    <td>
                      <span className={`process-status ${process.status}`}>
                        {process.status}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="table-action-btn"
                        onClick={() => openEdit(process)}
                      >
                        <Pencil size={13} /> Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {filteredProcesses.length === 0 && (
              <div className="process-empty">No processes found.</div>
            )}
          </div>
        )}
      </div>

      {showForm && (
        <div className="modal-backdrop" onClick={() => setShowForm(false)}>
          <div
            className="process-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <h3>{editingProcess ? "Edit process" : "Add process"}</h3>
                <p>Enter the process information below.</p>
              </div>

              <button
                className="modal-close"
                type="button"
                onClick={() => setShowForm(false)}
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={saveProcess}>
              <label>Process name</label>
              <input
                required
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
                placeholder="Enter process name"
              />

              <label>Process code</label>
              <input
                required
                value={form.code}
                onChange={(event) =>
                  setForm({ ...form, code: event.target.value.toUpperCase() })
                }
                placeholder="PROCESS_D"
              />

              <label>Description</label>
              <textarea
                value={form.description}
                onChange={(event) =>
                  setForm({ ...form, description: event.target.value })
                }
                placeholder="Enter process description"
                rows={3}
              />

              <label>Status</label>
              <select
                value={form.status}
                onChange={(event) =>
                  setForm({ ...form, status: event.target.value })
                }
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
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
                  {saving
                    ? "Saving..."
                    : editingProcess
                    ? "Save changes"
                    : "Add process"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Processes;
