
import { useEffect, useState } from "react";
import axios from "axios";
import { Plus, Search, CalendarDays, Trash2 } from "lucide-react";

import { API_BASE_URL } from "../services/api";

const API = API_BASE_URL;

function Holidays({ token }) {
  const [holidays, setHolidays] = useState([]);
  const [brands, setBrands] = useState([]);
  const [search, setSearch] = useState("");
  const [scopeFilter, setScopeFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [form, setForm] = useState({
    name: "",
    date: "",
    scope: "global",
    brandId: "",
    description: ""
  });

  const headers = {
    Authorization: `Bearer ${token}`
  };

  const fetchData = async () => {
    setError("");

    try {
      const [holidayResponse, brandResponse] = await Promise.all([
        axios.get(`${API}/holidays`, { headers }),
        axios.get(`${API}/brands`, { headers })
      ]);

      setHolidays(holidayResponse.data.holidays || []);
      setBrands(brandResponse.data.brands || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load holidays.");
    }
  };

  useEffect(() => {
    fetchData();
  }, [token]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    try {
      const payload = {
        ...form,
        brandId: form.scope === "brand" ? form.brandId : null
      };

      await axios.post(`${API}/holidays`, payload, { headers });

      setMessage("Holiday created successfully.");
      setForm({
        name: "",
        date: "",
        scope: "global",
        brandId: "",
        description: ""
      });
      setShowForm(false);
      fetchData();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to create holiday.");
    }
  };

  const deleteHoliday = async (id) => {
    if (!window.confirm("Are you sure you want to delete this holiday?")) {
      return;
    }

    setError("");
    setMessage("");

    try {
      await axios.delete(`${API}/holidays/${id}`, { headers });
      setMessage("Holiday deleted successfully.");
      fetchData();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to delete holiday.");
    }
  };

  const filteredHolidays = holidays.filter((holiday) => {
    const brandName =
      typeof holiday.brandId === "object"
        ? holiday.brandId?.name || ""
        : "";

    return (
      (holiday.name || "").toLowerCase().includes(search.toLowerCase()) ||
      brandName.toLowerCase().includes(search.toLowerCase())
    ) && (
      scopeFilter === "all" || holiday.scope === scopeFilter
    );
  });

  const formatDate = (date) =>
    new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC"
    });

  return (
    <section className="holidays-page">
      <div className="holidays-heading">
        <div>
          <h1>Holidays</h1>
          <p>Manage global and brand-specific holidays.</p>
        </div>

        <button
          className="primary-button"
          onClick={() => setShowForm(true)}
        >
          <Plus size={16} />
          Add Holiday
        </button>
      </div>

      {error && <div className="dashboard-error">{error}</div>}
      {message && <div className="roster-message">{message}</div>}

      <div className="holiday-stats">
        <div className="holiday-stat">
          <CalendarDays size={21} />
          <div>
            <strong>{holidays.length}</strong>
            <span>Total Holidays</span>
          </div>
        </div>

        <div className="holiday-stat">
          <CalendarDays size={21} />
          <div>
            <strong>{holidays.filter((h) => h.scope === "global").length}</strong>
            <span>Global Holidays</span>
          </div>
        </div>

        <div className="holiday-stat">
          <CalendarDays size={21} />
          <div>
            <strong>{holidays.filter((h) => h.scope === "brand").length}</strong>
            <span>Brand Holidays</span>
          </div>
        </div>
      </div>

      <div className="holidays-panel">
        <div className="holidays-toolbar">
          <div>
            <h3>Holiday Calendar</h3>
            <p>View and manage configured holidays.</p>
          </div>

          <div className="holidays-filters">
            <div className="holidays-search">
              <Search size={16} />
              <input
                placeholder="Search holidays..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              value={scopeFilter}
              onChange={(e) => setScopeFilter(e.target.value)}
            >
              <option value="all">All Scopes</option>
              <option value="global">Global</option>
              <option value="brand">Brand Specific</option>
            </select>
          </div>
        </div>

        <div className="table-scroll">
          <table className="holidays-table">
            <thead>
              <tr>
                <th>HOLIDAY</th>
                <th>DATE</th>
                <th>SCOPE</th>
                <th>BRAND</th>
                <th>STATUS</th>
                <th>ACTION</th>
              </tr>
            </thead>

            <tbody>
              {filteredHolidays.map((holiday) => (
                <tr key={holiday._id}>
                  <td>
                    <strong>{holiday.name}</strong>
                    <small>{holiday.description || "—"}</small>
                  </td>
                  <td>{formatDate(holiday.date)}</td>
                  <td>
                    <span className="holiday-scope">
                      {holiday.scope}
                    </span>
                  </td>
                  <td>
                    {holiday.brandId?.name || "All Brands"}
                  </td>
                  <td>
                    <span className={`holiday-status ${holiday.status}`}>
                      {holiday.status}
                    </span>
                  </td>
                  <td>
                    <button
                      className="holiday-delete"
                      title="Delete holiday"
                      onClick={() => deleteHoliday(holiday._id)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filteredHolidays.length === 0 && (
          <div className="holiday-empty">
            No holidays found.
          </div>
        )}
      </div>

      {showForm && (
        <div className="modal-backdrop">
          <div className="holiday-modal">
            <div className="modal-heading">
              <div>
                <h3>Add Holiday</h3>
                <p>Create a global or brand-specific holiday.</p>
              </div>

              <button
                className="modal-close"
                onClick={() => setShowForm(false)}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <label>Holiday Name</label>
              <input
                required
                value={form.name}
                onChange={(e) =>
                  setForm({ ...form, name: e.target.value })
                }
                placeholder="Enter holiday name"
              />

              <label>Date</label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) =>
                  setForm({ ...form, date: e.target.value })
                }
              />

              <label>Holiday Scope</label>
              <select
                value={form.scope}
                onChange={(e) =>
                  setForm({ ...form, scope: e.target.value, brandId: "" })
                }
              >
                <option value="global">Global</option>
                <option value="brand">Brand Specific</option>
              </select>

              {form.scope === "brand" && (
                <>
                  <label>Brand</label>
                  <select
                    required
                    value={form.brandId}
                    onChange={(e) =>
                      setForm({ ...form, brandId: e.target.value })
                    }
                  >
                    <option value="">Select brand</option>
                    {brands.map((brand) => (
                      <option key={brand._id} value={brand._id}>
                        {brand.name}
                      </option>
                    ))}
                  </select>
                </>
              )}

              <label>Description</label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                placeholder="Optional description"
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
                  Save Holiday
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

export default Holidays;
