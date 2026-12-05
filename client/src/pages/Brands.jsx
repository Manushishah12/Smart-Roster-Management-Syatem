import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  Search,
  Plus,
  Building2,
  X,
  RefreshCw,
  Pencil,
  SlidersHorizontal
} from "lucide-react";
import { API_BASE_URL } from "../services/api";

const WEEKDAYS = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 0, label: "Sun" }
];

function Brands({ token }) {
  const [brands, setBrands] = useState([]);
  const [processes, setProcesses] = useState([]);
  const [rules, setRules] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [editingBrand, setEditingBrand] = useState(null);
  const [showRuleModal, setShowRuleModal] = useState(false);
  const [editingRule, setEditingRule] = useState(null);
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

  const [ruleForm, setRuleForm] = useState({
    brandId: "",
    processId: "",
    workingDays: [1, 2, 3, 4, 5, 6],
    holidayPolicy: "off",
    minimumStaff: 1,
    shiftStart: "09:00",
    shiftEnd: "18:00",
    status: "active"
  });

  const headers = { Authorization: `Bearer ${token}` };

  const loadBrands = async () => {
    setLoading(true);
    setError("");

    try {
      const [brandRes, procRes, ruleRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/brands`, { headers }),
        axios.get(`${API_BASE_URL}/processes`, { headers }),
        axios.get(`${API_BASE_URL}/brand-process-rules`, { headers })
      ]);
      setBrands(brandRes.data.brands || []);
      setProcesses(procRes.data.processes || []);
      setRules(ruleRes.data.rules || []);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load brands.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBrands();
  }, [token]);

  const filteredBrands = useMemo(() => {
    return brands.filter((brand) => {
      const term = search.toLowerCase();

      const matchesSearch =
        brand.name?.toLowerCase().includes(term) ||
        brand.code?.toLowerCase().includes(term) ||
        brand.description?.toLowerCase().includes(term);

      const matchesStatus =
        statusFilter === "all" || brand.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [brands, search, statusFilter]);

  const openAddBrand = () => {
    setEditingBrand(null);
    setForm({ name: "", code: "", description: "", status: "active" });
    setError("");
    setShowForm(true);
  };

  const openEditBrand = (brand) => {
    setEditingBrand(brand);
    setForm({
      name: brand.name || "",
      code: brand.code || "",
      description: brand.description || "",
      status: brand.status || "active"
    });
    setError("");
    setShowForm(true);
  };

  const saveBrand = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const payload = { ...form, code: form.code.toUpperCase() };
      if (editingBrand) {
        await axios.put(`${API_BASE_URL}/brands/${editingBrand._id}`, payload, {
          headers
        });
        setMessage("Brand updated successfully.");
      } else {
        await axios.post(`${API_BASE_URL}/brands`, payload, { headers });
        setMessage("Brand created successfully.");
      }

      setShowForm(false);
      await loadBrands();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to save brand.");
    } finally {
      setSaving(false);
    }
  };

  const openCreateRule = (brandId = "") => {
    setEditingRule(null);
    setRuleForm({
      brandId,
      processId: "",
      workingDays: [1, 2, 3, 4, 5, 6],
      holidayPolicy: "off",
      minimumStaff: 1,
      shiftStart: "09:00",
      shiftEnd: "18:00",
      status: "active"
    });
    setError("");
    setShowRuleModal(true);
  };

  const openEditRule = (rule) => {
    setEditingRule(rule);
    setRuleForm({
      brandId: rule.brandId?._id || rule.brandId || "",
      processId: rule.processId?._id || rule.processId || "",
      workingDays: rule.workingDays || [1, 2, 3, 4, 5, 6],
      holidayPolicy: rule.holidayPolicy || "off",
      minimumStaff: rule.minimumStaff || 1,
      shiftStart: rule.requiredShift?.start || "09:00",
      shiftEnd: rule.requiredShift?.end || "18:00",
      status: rule.status || "active"
    });
    setError("");
    setShowRuleModal(true);
  };

  const toggleRuleDay = (dayValue) => {
    const exists = ruleForm.workingDays.includes(dayValue);
    const next = exists
      ? ruleForm.workingDays.filter((d) => d !== dayValue)
      : [...ruleForm.workingDays, dayValue];
    setRuleForm({ ...ruleForm, workingDays: next });
  };

  const saveRule = async (event) => {
    event.preventDefault();
    if (ruleForm.workingDays.length === 0) {
      setError("Select at least one working day.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const payload = {
        brandId: ruleForm.brandId,
        processId: ruleForm.processId,
        workingDays: ruleForm.workingDays,
        holidayPolicy: ruleForm.holidayPolicy,
        minimumStaff: Number(ruleForm.minimumStaff),
        requiredShift: {
          start: ruleForm.shiftStart,
          end: ruleForm.shiftEnd
        },
        status: ruleForm.status
      };

      if (editingRule) {
        await axios.put(
          `${API_BASE_URL}/brand-process-rules/${editingRule._id}`,
          payload,
          { headers }
        );
        setMessage("Scheduling rule updated successfully.");
      } else {
        await axios.post(`${API_BASE_URL}/brand-process-rules`, payload, {
          headers
        });
        setMessage("Scheduling rule created successfully.");
      }

      setShowRuleModal(false);
      await loadBrands();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save scheduling rule.");
    } finally {
      setSaving(false);
    }
  };

  const formatDays = (days = []) =>
    WEEKDAYS.filter((d) => days.includes(d.value))
      .map((d) => d.label)
      .join(", ");

  return (
    <div className="brands-page">
      <div className="brands-heading">
        <div>
          <p className="eyebrow">ORGANIZATION</p>
          <h1>Brands & Scheduling Rules</h1>
          <p className="muted">
            Manage client brands, operating calendars, holiday policies, and minimum staffing rules.
          </p>
        </div>

        <div className="inline-actions">
          <button
            className="secondary-button"
            onClick={() => openCreateRule("")}
          >
            <SlidersHorizontal size={16} />
            Add scheduling rule
          </button>
          <button className="primary-button" onClick={openAddBrand}>
            <Plus size={17} />
            Add brand
          </button>
        </div>
      </div>

      <div className="brand-summary">
        <div className="brand-summary-icon">
          <Building2 size={21} />
        </div>

        <div>
          <strong>{brands.length}</strong>
          <span>Total brands</span>
        </div>

        <div className="brand-summary-divider" />

        <div>
          <strong>{brands.filter((brand) => brand.status === "active").length}</strong>
          <span>Active brands</span>
        </div>

        <div className="brand-summary-divider" />

        <div>
          <strong>{rules.filter((r) => r.status === "active").length}</strong>
          <span>Active scheduling rules</span>
        </div>
      </div>

      {error && <div className="dashboard-error">{error}</div>}
      {message && <div className="roster-message">{message}</div>}

      <div className="brand-table-panel">
        <div className="brand-toolbar">
          <div>
            <h3>All brands</h3>
            <p>{filteredBrands.length} brands found</p>
          </div>

          <div className="brand-filters">
            <div className="brand-search">
              <Search size={16} />
              <input
                placeholder="Search brands..."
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
              onClick={loadBrands}
              title="Refresh"
            >
              <RefreshCw size={17} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="brand-empty">Loading brands...</div>
        ) : (
          <div className="table-scroll">
            <table className="brand-table">
              <thead>
                <tr>
                  <th>BRAND</th>
                  <th>BRAND CODE</th>
                  <th>DESCRIPTION</th>
                  <th>RULES</th>
                  <th>STATUS</th>
                  <th>ACTION</th>
                </tr>
              </thead>

              <tbody>
                {filteredBrands.map((brand) => {
                  const brandRuleCount = rules.filter(
                    (r) => (r.brandId?._id || r.brandId) === brand._id
                  ).length;

                  return (
                    <tr key={brand._id}>
                      <td>
                        <div className="brand-name-cell">
                          <div className="brand-avatar">
                            {brand.name?.charAt(0)?.toUpperCase()}
                          </div>
                          <strong>{brand.name}</strong>
                        </div>
                      </td>

                      <td>{brand.code}</td>
                      <td>{brand.description || "—"}</td>
                      <td>{brandRuleCount} rule(s)</td>

                      <td>
                        <span className={`brand-status ${brand.status}`}>
                          {brand.status}
                        </span>
                      </td>
                      <td>
                        <div className="inline-actions">
                          <button
                            type="button"
                            className="table-action-btn"
                            onClick={() => openEditBrand(brand)}
                          >
                            <Pencil size={13} /> Edit
                          </button>
                          <button
                            type="button"
                            className="table-action-btn"
                            onClick={() => openCreateRule(brand._id)}
                          >
                            + Rule
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {filteredBrands.length === 0 && (
              <div className="brand-empty">No brands found.</div>
            )}
          </div>
        )}
      </div>

      <div className="brand-table-panel" style={{ marginTop: "20px" }}>
        <div className="brand-toolbar">
          <div>
            <h3>Brand-Process Scheduling Rules</h3>
            <p>
              Operating days, holiday policies, minimum daily staffing, and shift timings per brand & process.
            </p>
          </div>
        </div>

        <div className="table-scroll">
          <table className="brand-table">
            <thead>
              <tr>
                <th>BRAND</th>
                <th>PROCESS</th>
                <th>WORKING DAYS</th>
                <th>HOLIDAY POLICY</th>
                <th>MIN STAFF</th>
                <th>SHIFT</th>
                <th>STATUS</th>
                <th>ACTION</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => (
                <tr key={rule._id}>
                  <td><strong>{rule.brandId?.name || "—"}</strong></td>
                  <td>{rule.processId?.name || "—"}</td>
                  <td>{formatDays(rule.workingDays)}</td>
                  <td>
                    <span className="role-label">
                      {rule.holidayPolicy === "working" ? "Operates on holidays" : "Off on holidays"}
                    </span>
                  </td>
                  <td><strong>{rule.minimumStaff}</strong></td>
                  <td>
                    {rule.requiredShift?.start || "09:00"} - {rule.requiredShift?.end || "18:00"}
                  </td>
                  <td>
                    <span className={`brand-status ${rule.status}`}>
                      {rule.status}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="table-action-btn"
                      onClick={() => openEditRule(rule)}
                    >
                      <Pencil size={13} /> Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {rules.length === 0 && (
            <div className="brand-empty">No scheduling rules configured yet.</div>
          )}
        </div>
      </div>

      {showForm && (
        <div className="modal-backdrop" onClick={() => setShowForm(false)}>
          <div
            className="brand-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <h3>{editingBrand ? "Edit brand" : "Add brand"}</h3>
                <p>Enter the brand information below.</p>
              </div>

              <button
                className="modal-close"
                type="button"
                onClick={() => setShowForm(false)}
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={saveBrand}>
              <label>Brand name</label>
              <input
                required
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
                placeholder="Enter brand name"
              />

              <label>Brand code</label>
              <input
                required
                value={form.code}
                onChange={(event) =>
                  setForm({ ...form, code: event.target.value.toUpperCase() })
                }
                placeholder="BRAND_D"
              />

              <label>Description</label>
              <textarea
                value={form.description}
                onChange={(event) =>
                  setForm({ ...form, description: event.target.value })
                }
                placeholder="Enter brand description"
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
                    : editingBrand
                    ? "Save changes"
                    : "Add brand"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showRuleModal && (
        <div className="modal-backdrop" onClick={() => setShowRuleModal(false)}>
          <div
            className="brand-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <h3>{editingRule ? "Edit Scheduling Rule" : "Add Scheduling Rule"}</h3>
                <p>Configure working days, holiday policy, minimum staffing, and shift.</p>
              </div>
              <button
                className="modal-close"
                type="button"
                onClick={() => setShowRuleModal(false)}
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={saveRule}>
              <label>Brand</label>
              <select
                required
                disabled={Boolean(editingRule)}
                value={ruleForm.brandId}
                onChange={(e) =>
                  setRuleForm({ ...ruleForm, brandId: e.target.value })
                }
              >
                <option value="">Select brand</option>
                {brands.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                  </option>
                ))}
              </select>

              <label>Process</label>
              <select
                required
                disabled={Boolean(editingRule)}
                value={ruleForm.processId}
                onChange={(e) =>
                  setRuleForm({ ...ruleForm, processId: e.target.value })
                }
              >
                <option value="">Select process</option>
                {processes.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>

              <label>Operating Days</label>
              <div className="weekday-checkboxes">
                {WEEKDAYS.map((day) => (
                  <button
                    type="button"
                    key={day.value}
                    className={`weekday-chip ${
                      ruleForm.workingDays.includes(day.value) ? "selected" : ""
                    }`}
                    onClick={() => toggleRuleDay(day.value)}
                  >
                    {day.label}
                  </button>
                ))}
              </div>

              <div className="roster-shift-fields">
                <label>
                  Holiday Policy
                  <select
                    value={ruleForm.holidayPolicy}
                    onChange={(e) =>
                      setRuleForm({ ...ruleForm, holidayPolicy: e.target.value })
                    }
                  >
                    <option value="off">Off on Holidays</option>
                    <option value="working">Working on Holidays</option>
                  </select>
                </label>

                <label>
                  Minimum Daily Staff
                  <input
                    type="number"
                    min={1}
                    required
                    value={ruleForm.minimumStaff}
                    onChange={(e) =>
                      setRuleForm({ ...ruleForm, minimumStaff: e.target.value })
                    }
                  />
                </label>
              </div>

              <div className="roster-shift-fields">
                <label>
                  Shift Start
                  <input
                    type="time"
                    required
                    value={ruleForm.shiftStart}
                    onChange={(e) =>
                      setRuleForm({ ...ruleForm, shiftStart: e.target.value })
                    }
                  />
                </label>
                <label>
                  Shift End
                  <input
                    type="time"
                    required
                    value={ruleForm.shiftEnd}
                    onChange={(e) =>
                      setRuleForm({ ...ruleForm, shiftEnd: e.target.value })
                    }
                  />
                </label>
              </div>

              <label>Status</label>
              <select
                value={ruleForm.status}
                onChange={(e) =>
                  setRuleForm({ ...ruleForm, status: e.target.value })
                }
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>

              <div className="modal-actions">
                <button
                  type="button"
                  className="cancel-button"
                  onClick={() => setShowRuleModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="primary-button" disabled={saving}>
                  {saving ? "Saving..." : "Save Rule"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Brands;
