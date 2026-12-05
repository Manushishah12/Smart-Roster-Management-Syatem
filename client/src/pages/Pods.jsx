import { useEffect, useState } from "react";
import axios from "axios";
import { Plus, Search, Users, X, Pencil } from "lucide-react";
import { API_BASE_URL } from "../services/api";

function Pods({ token }) {
  const [pods, setPods] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingPod, setEditingPod] = useState(null);
  const [form, setForm] = useState({
    name: "",
    code: "",
    leadId: "",
    description: "",
    status: "active"
  });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const headers = { Authorization: `Bearer ${token}` };

  const fetchPods = async () => {
    try {
      const [podRes, empRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/pods`, { headers }),
        axios.get(`${API_BASE_URL}/employees`, { headers })
      ]);
      setPods(podRes.data.pods || []);
      setEmployees(
        (empRes.data.employees || []).filter((e) => e.status === "active")
      );
    } catch {
      setError("Failed to load pods.");
    }
  };

  useEffect(() => {
    fetchPods();
  }, [token]);

  const openAdd = () => {
    setEditingPod(null);
    setForm({ name: "", code: "", leadId: "", description: "", status: "active" });
    setError("");
    setShowForm(true);
  };

  const openEdit = (pod) => {
    setEditingPod(pod);
    setForm({
      name: pod.name || "",
      code: pod.code || "",
      leadId: pod.leadId?._id || pod.leadId || "",
      description: pod.description || "",
      status: pod.status || "active"
    });
    setError("");
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    try {
      const payload = {
        ...form,
        code: form.code.trim().toUpperCase(),
        leadId: form.leadId || null
      };

      if (editingPod) {
        await axios.put(`${API_BASE_URL}/pods/${editingPod._id}`, payload, {
          headers
        });
        setMessage("Pod updated successfully.");
      } else {
        await axios.post(`${API_BASE_URL}/pods`, payload, { headers });
        setMessage("Pod created successfully.");
      }

      setShowForm(false);
      fetchPods();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save pod.");
    }
  };

  const filteredPods = pods.filter((pod) =>
    `${pod.name} ${pod.code} ${pod.leadId?.name || ""}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <section className="pods-page">
      <div className="pods-heading">
        <div>
          <h1>Pods</h1>
          <p className="muted">
            Manage operational pods and their designated pod leads.
          </p>
        </div>
        <button className="primary-button" onClick={openAdd}>
          <Plus size={16} /> Add Pod
        </button>
      </div>

      {error && <div className="dashboard-error">{error}</div>}
      {message && <div className="roster-message">{message}</div>}

      <div className="pod-summary">
        <div className="pod-summary-icon">
          <Users size={21} />
        </div>
        <div>
          <strong>{pods.length}</strong>
          <span>Total Pods</span>
        </div>
        <div className="pod-summary-divider" />
        <div>
          <strong>{pods.filter((pod) => pod.status === "active").length}</strong>
          <span>Active Pods</span>
        </div>
        <div className="pod-summary-divider" />
        <div>
          <strong>{pods.filter((pod) => Boolean(pod.leadId)).length}</strong>
          <span>Pods with Lead</span>
        </div>
      </div>

      <div className="pod-table-panel">
        <div className="pod-toolbar">
          <div>
            <h3>All Pods</h3>
            <p>View and manage your organizational teams.</p>
          </div>

          <div className="pod-filters">
            <div className="pod-search">
              <Search size={15} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search pods..."
              />
            </div>
          </div>
        </div>

        <div className="table-scroll">
          <table className="pod-table">
            <thead>
              <tr>
                <th>POD NAME</th>
                <th>POD CODE</th>
                <th>POD LEAD</th>
                <th>MEMBERS</th>
                <th>DESCRIPTION</th>
                <th>STATUS</th>
                <th>ACTION</th>
              </tr>
            </thead>
            <tbody>
              {filteredPods.map((pod) => {
                const memberCount = employees.filter(
                  (e) => (e.podId?._id || e.podId) === pod._id
                ).length;

                return (
                  <tr key={pod._id}>
                    <td>
                      <div className="pod-name-cell">
                        <div className="pod-avatar">
                          {pod.name?.charAt(0).toUpperCase()}
                        </div>
                        <strong>{pod.name}</strong>
                      </div>
                    </td>
                    <td>{pod.code}</td>
                    <td>{pod.leadId?.name || "Unassigned"}</td>
                    <td>{memberCount}</td>
                    <td>{pod.description || "—"}</td>
                    <td>
                      <span className={`pod-status ${pod.status || "active"}`}>
                        {pod.status || "active"}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="table-action-btn"
                        onClick={() => openEdit(pod)}
                      >
                        <Pencil size={13} /> Edit
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {filteredPods.length === 0 && (
            <div className="pod-empty">No pods found.</div>
          )}
        </div>
      </div>

      {showForm && (
        <div className="modal-backdrop" onClick={() => setShowForm(false)}>
          <div className="pod-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-heading">
              <div>
                <h3>{editingPod ? "Edit Pod" : "Create New Pod"}</h3>
                <p>Manage team name, code, and pod lead.</p>
              </div>
              <button
                className="modal-close"
                type="button"
                onClick={() => setShowForm(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <label>Pod Name</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Enter pod name"
              />

              <label>Pod Code</label>
              <input
                required
                value={form.code}
                onChange={(e) =>
                  setForm({ ...form, code: e.target.value.toUpperCase() })
                }
                placeholder="Enter pod code"
              />

              <label>Pod Lead</label>
              <select
                value={form.leadId}
                onChange={(e) => setForm({ ...form, leadId: e.target.value })}
              >
                <option value="">Unassigned</option>
                {employees.map((emp) => (
                  <option key={emp._id} value={emp._id}>
                    {emp.name} ({emp.employeeCode})
                  </option>
                ))}
              </select>

              <label>Description</label>
              <textarea
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                placeholder="Enter description"
                rows={3}
              />

              <label>Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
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
                <button type="submit" className="primary-button">
                  {editingPod ? "Save Changes" : "Create Pod"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

export default Pods;
