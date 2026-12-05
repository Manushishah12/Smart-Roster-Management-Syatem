import { useEffect, useState } from "react";
import axios from "axios";
import {
  Users,
  CalendarDays,
  AlertTriangle,
  CheckCircle,
  Download,
  RefreshCw,
  Building2
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend
} from "recharts";
import { API_BASE_URL } from "../services/api";

const API = API_BASE_URL;
const COLORS = ["#4779dc", "#20a477", "#e6a23c", "#d96b61", "#8b78d6"];

function Reports({ token }) {
  const [employees, setEmployees] = useState([]);
  const [brands, setBrands] = useState([]);
  const [pods, setPods] = useState([]);
  const [processes, setProcesses] = useState([]);
  const [entries, setEntries] = useState([]);
  const [conflicts, setConflicts] = useState([]);
  const [roster, setRoster] = useState(null);
  const [rosterPeriods, setRosterPeriods] = useState([]);
  const [selectedPeriod, setSelectedPeriod] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const headers = {
    Authorization: `Bearer ${token}`
  };

  const fetchInitialData = async () => {
    setLoading(true);
    setError("");

    try {
      const [
        employeeResponse,
        brandResponse,
        podResponse,
        processResponse,
        rosterListResponse
      ] = await Promise.all([
        axios.get(`${API}/employees`, { headers }),
        axios.get(`${API}/brands`, { headers }),
        axios.get(`${API}/pods`, { headers }),
        axios.get(`${API}/processes`, { headers }),
        axios.get(`${API}/rosters/all`, { headers })
      ]);

      setEmployees(employeeResponse.data.employees || []);
      setBrands(brandResponse.data.brands || []);
      setPods(podResponse.data.pods || []);
      setProcesses(processResponse.data.processes || []);

      const rosters = rosterListResponse.data.rosters || [];

      const uniquePeriods = [
        ...new Map(
          rosters.map((item) => [
            `${item.month}-${item.year}`,
            {
              month: item.month,
              year: item.year
            }
          ])
        ).values()
      ].sort((a, b) => b.year - a.year || b.month - a.month);

      setRosterPeriods(uniquePeriods);

      if (uniquePeriods.length > 0) {
        const nextPeriod =
          selectedPeriod &&
          uniquePeriods.some(
            (p) => `${p.month}-${p.year}` === selectedPeriod
          )
            ? selectedPeriod
            : `${uniquePeriods[0].month}-${uniquePeriods[0].year}`;
        setSelectedPeriod(nextPeriod);
      } else {
        setRoster(null);
        setEntries([]);
        setConflicts([]);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load reports.");
    } finally {
      setLoading(false);
    }
  };

  const fetchReports = async () => {
    if (!selectedPeriod) return;

    const [month, year] = selectedPeriod.split("-").map(Number);

    setLoading(true);
    setError("");

    try {
      const rosterResponse = await axios.get(`${API}/rosters`, {
        headers,
        params: { month, year }
      });

      const currentRoster = rosterResponse.data.roster || null;

      setRoster(currentRoster);

      if (currentRoster?._id) {
        const conflictResponse = await axios.get(`${API}/conflicts`, {
          headers,
          params: {
            rosterId: currentRoster._id
          }
        });

        setEntries(
          rosterResponse.data.entries ||
            rosterResponse.data.rosterEntries ||
            []
        );

        setConflicts(conflictResponse.data.conflicts || []);
      } else {
        setEntries([]);
        setConflicts([]);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load reports.");
      setEntries([]);
      setConflicts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInitialData();
  }, [token]);

  useEffect(() => {
    if (selectedPeriod) {
      fetchReports();
    }
  }, [selectedPeriod]);

  const activeEmployees = employees.filter(
    (employee) => employee.status === "active"
  ).length;

  const workingEntries = entries.filter((entry) => entry.status === "working");
  const weeklyOffEntries = entries.filter(
    (entry) => entry.status === "weekly_off"
  );
  const leaveEntries = entries.filter((entry) => entry.status === "leave");
  const holidayEntries = entries.filter((entry) => entry.status === "holiday");
  const compOffEntries = entries.filter((entry) => entry.status === "comp_off");

  const openConflictsList = conflicts.filter(
    (conflict) => conflict.status === "open"
  );
  const openConflicts = openConflictsList.length;
  const coverageGapsCount = openConflictsList.filter((c) =>
    ["coverage_gap", "insufficient_staff"].includes(c.type)
  ).length;

  const coveragePercentage =
    entries.length > 0
      ? Math.round((workingEntries.length / entries.length) * 100)
      : 0;

  const fullWorkloadData = employees
    .map((employee) => ({
      name: employee.name,
      employeeCode: employee.employeeCode,
      workingDays: workingEntries.filter(
        (entry) =>
          String(entry.employeeId?._id || entry.employeeId) ===
          String(employee._id)
      ).length
    }))
    .sort((a, b) => b.workingDays - a.workingDays);

  const workloadChartData = fullWorkloadData.slice(0, 12);

  const brandData = brands.map((brand) => {
    const brandWorking = workingEntries.filter(
      (entry) =>
        String(entry.brandId?._id || entry.brandId) === String(brand._id)
    );
    return {
      name: brand.name,
      employees: new Set(
        brandWorking.map((entry) =>
          String(entry.employeeId?._id || entry.employeeId)
        )
      ).size,
      shifts: brandWorking.length
    };
  });

  const statusData = [
    { name: "Working", value: workingEntries.length },
    { name: "Weekly Off", value: weeklyOffEntries.length },
    { name: "Leave", value: leaveEntries.length },
    { name: "Holiday", value: holidayEntries.length },
    { name: "Comp-Off", value: compOffEntries.length }
  ].filter((item) => item.value > 0);

  const severityData = ["critical", "high", "medium", "low"].map(
    (severity) => ({
      name: severity,
      count: openConflictsList.filter(
        (conflict) => conflict.severity === severity
      ).length
    })
  );

  const downloadCSV = () => {
    const rows = [
      ["RosterFlow Monthly Report", selectedMonthLabel],
      ["Roster Version", roster?.version ?? "N/A"],
      ["Roster Status", roster?.status ?? "N/A"],
      [],
      ["Organization Summary", "Count"],
      ["Total Employees", employees.length],
      ["Active Employees", activeEmployees],
      ["Total Brands", brands.length],
      ["Total Pods", pods.length],
      ["Total Processes", processes.length],
      [],
      ["Monthly Schedule Breakdown", "Count"],
      ["Total Schedule Entries", entries.length],
      ["Working Entries", workingEntries.length],
      ["Weekly Off Entries", weeklyOffEntries.length],
      ["Leave Entries", leaveEntries.length],
      ["Holiday Entries", holidayEntries.length],
      ["Comp-Off Entries", compOffEntries.length],
      ["Coverage Gaps (Open)", coverageGapsCount],
      ["Total Open Conflicts", openConflicts],
      [],
      ["Employee Code", "Employee Name", "Working Days"],
      ...fullWorkloadData.map((item) => [
        item.employeeCode || "",
        item.name,
        item.workingDays
      ]),
      [],
      ["Brand", "Unique Employees", "Working Shifts"],
      ...brandData.map((item) => [item.name, item.employees, item.shifts]),
      [],
      ["Open Conflict Date", "Type", "Severity", "Brand", "Process", "Message"],
      ...openConflictsList.map((c) => [
        c.date ? new Date(c.date).toISOString().slice(0, 10) : "",
        c.type,
        c.severity,
        c.brandId?.name || "",
        c.processId?.name || "",
        c.message
      ])
    ];

    const csv = rows
      .map((row) =>
        row
          .map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `roster-report-${selectedPeriod}-v${roster?.version || 1}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const refreshReports = async () => {
    if (!selectedPeriod) {
      await fetchInitialData();
      return;
    }

    await fetchReports();
  };

  const selectedMonthLabel = selectedPeriod
    ? (() => {
        const [month, year] = selectedPeriod.split("-").map(Number);

        return new Date(year, month - 1).toLocaleDateString("en-IN", {
          month: "long",
          year: "numeric"
        });
      })()
    : "No roster available";

  return (
    <section className="reports-page">
      <div className="reports-heading">
        <div>
          <h1>Reports & Analytics</h1>
          <p>
            Monitor workforce distribution, coverage gaps, and roster performance for {selectedMonthLabel}.
          </p>
        </div>

        <div className="reports-actions">
          <button
            className="secondary-button"
            onClick={refreshReports}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          <button
            className="primary-button"
            onClick={downloadCSV}
            disabled={!roster || loading}
          >
            <Download size={16} />
            Export CSV
          </button>
        </div>
      </div>

      {error && <div className="dashboard-error">{error}</div>}

      <div className="reports-period">
        <CalendarDays size={16} />

        <select
          className="reports-period-select"
          value={selectedPeriod}
          onChange={(event) => setSelectedPeriod(event.target.value)}
          disabled={loading || rosterPeriods.length === 0}
        >
          {rosterPeriods.length === 0 && (
            <option value="">No rosters available</option>
          )}

          {rosterPeriods.map((period) => (
            <option
              key={`${period.month}-${period.year}`}
              value={`${period.month}-${period.year}`}
            >
              {new Date(period.year, period.month - 1).toLocaleDateString(
                "en-IN",
                {
                  month: "long",
                  year: "numeric"
                }
              )}
            </option>
          ))}
        </select>

        {roster && (
          <span className="report-roster-version">
            Version {roster.version}
          </span>
        )}

        <span className={`report-roster-status ${roster?.status || "none"}`}>
          {roster?.status || "No roster"}
        </span>
      </div>

      {loading ? (
        <div className="reports-empty">Loading analytics...</div>
      ) : !roster ? (
        <div className="reports-empty">
          No roster data available for this period.
        </div>
      ) : (
        <>
          <div className="report-stats">
            <div className="report-stat">
              <Users size={21} />
              <div>
                <strong>{employees.length}</strong>
                <span>Total Employees</span>
                <small>{activeEmployees} active</small>
              </div>
            </div>

            <div className="report-stat">
              <Building2 size={21} />
              <div>
                <strong>{brands.length}</strong>
                <span>Brands · {pods.length} Pods</span>
                <small>{processes.length} processes</small>
              </div>
            </div>

            <div className="report-stat">
              <CalendarDays size={21} />
              <div>
                <strong>{workingEntries.length}</strong>
                <span>Working Entries ({coveragePercentage}%)</span>
                <small>
                  {weeklyOffEntries.length} WO · {leaveEntries.length} Leave ·{" "}
                  {holidayEntries.length} Hol · {compOffEntries.length} Comp
                </small>
              </div>
            </div>

            <div className="report-stat">
              <AlertTriangle size={21} />
              <div>
                <strong>{openConflicts}</strong>
                <span>Open Conflicts</span>
                <small>{coverageGapsCount} coverage gap(s)</small>
              </div>
            </div>
          </div>

          <div className="reports-chart-grid">
            <div className="reports-chart-panel">
              <div className="reports-panel-heading">
                <h3>Employee Workload</h3>
                <span>Top {workloadChartData.length} employees</span>
              </div>

              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={workloadChartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar
                    dataKey="workingDays"
                    name="Working days"
                    fill="#4779dc"
                    radius={[5, 5, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="reports-chart-panel">
              <div className="reports-panel-heading">
                <h3>Roster Distribution</h3>
                <span>Entry status breakdown</span>
              </div>

              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={statusData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="45%"
                    outerRadius={90}
                    label
                  >
                    {statusData.map((entry, index) => (
                      <Cell
                        key={entry.name}
                        fill={COLORS[index % COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="reports-chart-grid">
            <div className="reports-chart-panel">
              <div className="reports-panel-heading">
                <h3>Brand-wise Staffing</h3>
                <span>Unique employees & shifts</span>
              </div>

              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={brandData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar
                    dataKey="employees"
                    name="Unique Employees"
                    fill="#20a477"
                    radius={[5, 5, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="reports-chart-panel">
              <div className="reports-panel-heading">
                <h3>Conflicts by Severity</h3>
                <span>Open conflicts & coverage gaps ({coverageGapsCount})</span>
              </div>

              <div className="severity-report-list">
                {severityData.map((item) => (
                  <div className="severity-report-row" key={item.name}>
                    <span className={`severity-dot ${item.name}`} />
                    <span>{item.name}</span>
                    <strong>{item.count}</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

export default Reports;
