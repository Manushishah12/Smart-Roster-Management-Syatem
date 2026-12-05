import { useEffect, useState } from "react";
import axios from "axios";
import { Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";
import Employees from "./pages/Employees";
import Assignments from "./pages/Assignments";
import Brands from "./pages/Brands";
import Processes from "./pages/Processes";
import Pods from "./pages/Pods";
import MonthlyRoster from "./pages/MonthlyRoster";
import Availability from "./pages/Availability";
import Conflicts from "./pages/Conflicts";
import Holidays from "./pages/Holidays";
import Reports from "./pages/Reports";
import SettingsPage from "./pages/Settings";
import {
  LayoutDashboard,
  Users,
  Link2,
  Building2,
  Workflow,
  Layers,
  CalendarDays,
  CalendarCheck,
  Palmtree,
  AlertTriangle,
  BarChart3,
  Settings,
  Search,
  Bell,
  LogOut,
  Menu,
  X,
  RefreshCw,
  CheckCircle2,
  Clock3
} from "lucide-react";
import { API_BASE_URL } from "./services/api";
import "./App.css";

const API = API_BASE_URL;

const navigation = [
  { label: "Overview", path: "/", icon: LayoutDashboard },
  { label: "Employees", path: "/employees", icon: Users },
  { label: "Assignments", path: "/assignments", icon: Link2 },
  { label: "Brands", path: "/brands", icon: Building2 },
  { label: "Processes", path: "/processes", icon: Workflow },
  { label: "Pods", path: "/pods", icon: Layers },
  { label: "Monthly Roster", path: "/roster", icon: CalendarDays },
  { label: "Availability & Leaves", path: "/availability", icon: CalendarCheck },
  { label: "Holidays", path: "/holidays", icon: Palmtree },
  { label: "Conflicts & Coverage", path: "/conflicts", icon: AlertTriangle },
  { label: "Reports & Analytics", path: "/reports", icon: BarChart3 },
  { label: "Settings", path: "/settings", icon: Settings }
];

function App() {
  const location = useLocation();
  const navigate = useNavigate();

  const [token, setToken] = useState(
    localStorage.getItem("rosterflow_token") || ""
  );

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const now = new Date();
  const [selectedPeriod, setSelectedPeriod] = useState(
    `${now.getMonth() + 1}-${now.getFullYear()}`
  );
  const [availablePeriods, setAvailablePeriods] = useState([]);

  const [dashboard, setDashboard] = useState({
    totalEmployees: 0,
    activeEmployees: 0,
    totalBrands: 0,
    activeBrands: 0,
    pods: 0,
    processes: 0,
    openConflicts: 0,
    coverageGaps: 0,
    rosterStatus: "Not generated",
    rosterVersion: null,
    entries: 0,
    workingEntries: 0,
    offEntries: 0
  });

  const activeNav =
    navigation.find((item) => item.path === location.pathname) || navigation[0];
  const activePage = activeNav.label;

  const navigateByLabel = (label) => {
    const target = navigation.find((item) => item.label === label);
    navigate(target ? target.path : "/");
    setSidebarOpen(false);
  };

  const login = async (event) => {
    event.preventDefault();
    setLoading(true);
    setLoginError("");

    try {
      const response = await axios.post(`${API}/auth/login`, {
        email,
        password
      });

      const newToken = response.data.token;

      localStorage.setItem("rosterflow_token", newToken);
      setToken(newToken);
      setPassword("");
    } catch (error) {
      const serverMessage = error.response?.data?.message;
      const networkHint = !error.response
        ? `Unable to reach API at ${API}. Verify VITE_API_URL, ensure the backend is running, and check CORS_ORIGIN allows ${window.location.origin}.`
        : `Login failed (HTTP ${error.response.status}).`;

      setLoginError(serverMessage || networkHint);
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem("rosterflow_token");
    setToken("");
    navigate("/");
    setLoginError("");

    setDashboard({
      totalEmployees: 0,
      activeEmployees: 0,
      totalBrands: 0,
      activeBrands: 0,
      pods: 0,
      processes: 0,
      openConflicts: 0,
      coverageGaps: 0,
      rosterStatus: "Not generated",
      rosterVersion: null,
      entries: 0,
      workingEntries: 0,
      offEntries: 0
    });
  };

  const loadDashboard = async (periodOverride = "") => {
    if (!token) return;

    setRefreshing(true);
    setLoginError("");

    try {
      const headers = { Authorization: `Bearer ${token}` };

      const [empRes, brandRes, podRes, procRes, allRostersRes] =
        await Promise.all([
          axios.get(`${API}/employees`, { headers }),
          axios.get(`${API}/brands`, { headers }),
          axios.get(`${API}/pods`, { headers }),
          axios.get(`${API}/processes`, { headers }),
          axios.get(`${API}/rosters/all`, { headers })
        ]);

      const empList = empRes.data.employees || [];
      const brandList = brandRes.data.brands || [];
      const podList = podRes.data.pods || [];
      const procList = procRes.data.processes || [];
      const rosterList = allRostersRes.data.rosters || [];

      const uniquePeriods = [
        ...new Map(
          rosterList.map((r) => [
            `${r.month}-${r.year}`,
            { month: r.month, year: r.year }
          ])
        ).values()
      ].sort((a, b) => b.year - a.year || b.month - a.month);

      setAvailablePeriods(uniquePeriods);

      let targetPeriod = periodOverride || selectedPeriod;
      if (
        !periodOverride &&
        uniquePeriods.length > 0 &&
        !uniquePeriods.some((p) => `${p.month}-${p.year}` === targetPeriod)
      ) {
        targetPeriod = `${uniquePeriods[0].month}-${uniquePeriods[0].year}`;
        setSelectedPeriod(targetPeriod);
      }

      const [m, y] = targetPeriod.split("-").map(Number);

      const rosterResponse = await axios
        .get(`${API}/rosters`, {
          headers,
          params: { month: m, year: y }
        })
        .catch((error) => {
          if (error.response?.status === 404) return null;
          throw error;
        });

      const rosterData = rosterResponse?.data;
      const entries = rosterData?.entries || [];
      const conflicts = rosterData?.conflicts || [];
      const openConflicts = conflicts.filter((c) => c.status === "open");
      const coverageGaps = openConflicts.filter((c) =>
        ["coverage_gap", "insufficient_staff"].includes(c.type)
      ).length;

      const workingEntries = entries.filter(
        (e) => e.status === "working"
      ).length;
      const offEntries = entries.length - workingEntries;

      setDashboard({
        totalEmployees: empList.length,
        activeEmployees: empList.filter((e) => e.status === "active").length,
        totalBrands: brandList.length,
        activeBrands: brandList.filter((b) => b.status === "active").length,
        pods: podList.filter((p) => p.status === "active").length,
        processes: procList.filter((p) => p.status === "active").length,
        openConflicts: openConflicts.length,
        coverageGaps,
        rosterStatus: rosterData?.roster?.status || "Not generated",
        rosterVersion: rosterData?.roster?.version || null,
        entries: entries.length,
        workingEntries,
        offEntries
      });
    } catch (error) {
      if (error.response?.status === 401) {
        logout();
        setLoginError("Your session expired. Please log in again.");
      } else {
        setLoginError(
          error.response?.data?.message || "Could not load dashboard data."
        );
      }
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (token) {
      loadDashboard();
    }
  }, [token]);

  if (!token) {
    return (
      <div className="login-screen">
        <div className="login-card">
          <div className="login-brand">
            <div className="brand-mark">R</div>
            <span>RosterFlow</span>
          </div>

          <p className="eyebrow">WORKFORCE MANAGEMENT</p>
          <h1>Welcome back</h1>
          <p className="login-subtitle">
            Sign in to manage your workforce and monthly rosters.
          </p>

          <form onSubmit={login}>
            <label>Email address</label>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="admin@example.com"
              required
            />

            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              required
            />

            {loginError && <div className="login-error">{loginError}</div>}

            <button
              className="login-button"
              type="submit"
              disabled={loading}
            >
              {loading ? "Signing in..." : "Sign in to dashboard"}
            </button>
          </form>

          <p className="login-footer">Secure administrator access</p>
        </div>
      </div>
    );
  }

  const stats = [
    {
      label: "Active Employees",
      value: dashboard.activeEmployees,
      icon: Users,
      color: "blue",
      note: `${dashboard.totalEmployees} total registered`
    },
    {
      label: "Active Brands",
      value: dashboard.activeBrands,
      icon: Building2,
      color: "purple",
      note: `${dashboard.totalBrands} total brands`
    },
    {
      label: "Pods & Processes",
      value: dashboard.pods,
      icon: Layers,
      color: "orange",
      note: `${dashboard.processes} active processes`
    },
    {
      label: "Open Conflicts",
      value: dashboard.openConflicts,
      icon: AlertTriangle,
      color: "red",
      note: `${dashboard.coverageGaps} coverage gap(s)`
    }
  ];

  const [selMonth, selYear] = selectedPeriod.split("-").map(Number);
  const currentMonthLabel = new Date(selYear, selMonth - 1).toLocaleDateString(
    "en-IN",
    {
      month: "long",
      year: "numeric"
    }
  );

  const overviewElement = (
    <>
      <section className="welcome-row">
        <div>
          <p className="eyebrow">OVERVIEW</p>
          <h1>Good to see you again</h1>
          <p className="muted">
            Live database metrics for {currentMonthLabel}.
          </p>
        </div>

        <div className="inline-actions">
          {availablePeriods.length > 0 && (
            <select
              className="reports-period-select"
              value={selectedPeriod}
              onChange={(e) => {
                setSelectedPeriod(e.target.value);
                loadDashboard(e.target.value);
              }}
            >
              {availablePeriods.map((p) => (
                <option
                  key={`${p.month}-${p.year}`}
                  value={`${p.month}-${p.year}`}
                >
                  {new Date(p.year, p.month - 1).toLocaleDateString("en-IN", {
                    month: "long",
                    year: "numeric"
                  })}
                </option>
              ))}
            </select>
          )}

          <button
            className="secondary-button"
            onClick={() => loadDashboard(selectedPeriod)}
            disabled={refreshing}
          >
            <RefreshCw size={16} className={refreshing ? "spin" : ""} />
            Refresh data
          </button>
        </div>
      </section>

      {loginError && <div className="dashboard-error">{loginError}</div>}

      <section className="stats-grid">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div className="stat-card" key={stat.label}>
              <div className="stat-top">
                <span>{stat.label}</span>
                <div className={`stat-icon ${stat.color}`}>
                  <Icon size={19} />
                </div>
              </div>

              <div className="stat-value">{stat.value}</div>
              <div className="stat-note">{stat.note}</div>
            </div>
          );
        })}
      </section>

      <section className="dashboard-grid">
        <div className="panel roster-panel">
          <div className="panel-heading">
            <div>
              <h3>Monthly roster</h3>
              <p>
                {currentMonthLabel}
                {dashboard.rosterVersion ? ` · Version ${dashboard.rosterVersion}` : ""}
              </p>
            </div>
            <CalendarDays size={20} className="panel-icon" />
          </div>

          <div className="roster-summary">
            <div>
              <span className="summary-label">Roster status</span>

              <div
                className={`status-pill ${dashboard.rosterStatus
                  .toLowerCase()
                  .replaceAll(" ", "-")}`}
              >
                {dashboard.rosterStatus === "published" ? (
                  <CheckCircle2 size={14} />
                ) : (
                  <Clock3 size={14} />
                )}

                {dashboard.rosterStatus}
              </div>
            </div>

            <div className="entry-count">
              <strong>{dashboard.entries}</strong>
              <span>
                {dashboard.workingEntries} working · {dashboard.offEntries} off
              </span>
            </div>
          </div>

          <div className="roster-progress">
            <div className="progress-label">
              <span>Roster readiness</span>
              <strong>
                {dashboard.rosterStatus === "published"
                  ? "100%"
                  : dashboard.rosterStatus === "validated"
                  ? "90%"
                  : dashboard.rosterStatus === "draft"
                  ? "50%"
                  : "0%"}
              </strong>
            </div>

            <div className="progress-track">
              <div
                className="progress-fill"
                style={{
                  width:
                    dashboard.rosterStatus === "published"
                      ? "100%"
                      : dashboard.rosterStatus === "validated"
                      ? "90%"
                      : dashboard.rosterStatus === "draft"
                      ? "50%"
                      : "10%"
                }}
              />
            </div>
          </div>

          <button
            className="text-link"
            onClick={() => navigateByLabel("Monthly Roster")}
          >
            View monthly roster →
          </button>
        </div>

        <div className="panel conflicts-panel">
          <div className="panel-heading">
            <div>
              <h3>Conflicts & coverage</h3>
              <p>Roster validation summary</p>
            </div>

            <AlertTriangle size={20} className="panel-icon" />
          </div>

          <div className="conflict-number">{dashboard.openConflicts}</div>

          <div className="conflict-caption">
            {dashboard.openConflicts === 0
              ? "No open conflicts detected"
              : `${dashboard.coverageGaps} coverage gap(s) in open items`}
          </div>

          <div
            className={`conflict-status ${
              dashboard.openConflicts === 0 ? "clear" : "warning"
            }`}
          >
            {dashboard.openConflicts === 0 ? (
              <CheckCircle2 size={17} />
            ) : (
              <AlertTriangle size={17} />
            )}

            {dashboard.openConflicts === 0 ? "All clear" : "Review conflicts"}
          </div>

          <button
            className="text-link"
            onClick={() => navigateByLabel("Conflicts & Coverage")}
          >
            View conflict details →
          </button>
        </div>
      </section>

      <section className="panel quick-panel">
        <div className="panel-heading">
          <div>
            <h3>Quick access</h3>
            <p>Manage your workforce operations</p>
          </div>
        </div>

        <div className="quick-links">
          {[
            {
              label: "Manage employees",
              icon: Users,
              page: "Employees"
            },
            {
              label: "Manage assignments",
              icon: Link2,
              page: "Assignments"
            },
            {
              label: "Configure brands & rules",
              icon: Building2,
              page: "Brands"
            },
            {
              label: "View reports",
              icon: BarChart3,
              page: "Reports & Analytics"
            }
          ].map((item) => {
            const Icon = item.icon;

            return (
              <button
                className="quick-link"
                key={item.label}
                onClick={() => navigateByLabel(item.page)}
              >
                <Icon size={19} />
                <span>{item.label}</span>
                <span className="quick-arrow">→</span>
              </button>
            );
          })}
        </div>
      </section>
    </>
  );

  return (
    <div className="app-shell">
      {sidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">R</div>
          <span>RosterFlow</span>

          <button
            className="mobile-close"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={19} />
          </button>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav className="sidebar-nav">
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.label}
                className={`nav-item ${
                  activePage === item.label ? "active" : ""
                }`}
                onClick={() => navigateByLabel(item.label)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="admin-profile">
            <div className="avatar">A</div>

            <div className="admin-info">
              <strong>Administrator</strong>
              <span>Workspace admin</span>
            </div>

            <button
              className="logout-button"
              onClick={logout}
              title="Log out"
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu size={21} />
            </button>

            <div>
              <div className="breadcrumb">
                Workspace / <strong>{activePage}</strong>
              </div>
              <h2>{activePage}</h2>
            </div>
          </div>

          <div className="topbar-actions">
            <div className="search-box">
              <Search size={17} />
              <input placeholder="Search anything..." />
              <span>⌘ K</span>
            </div>

            <button
              className="icon-button"
              title="Conflicts"
              onClick={() => navigateByLabel("Conflicts & Coverage")}
            >
              <Bell size={19} />
              {dashboard.openConflicts > 0 && <i />}
            </button>

            <div className="top-avatar">A</div>
          </div>
        </header>

        <div className="page-content">
          <Routes>
            <Route path="/" element={overviewElement} />
            <Route path="/employees" element={<Employees token={token} />} />
            <Route path="/assignments" element={<Assignments token={token} />} />
            <Route path="/brands" element={<Brands token={token} />} />
            <Route path="/processes" element={<Processes token={token} />} />
            <Route path="/pods" element={<Pods token={token} />} />
            <Route path="/roster" element={<MonthlyRoster token={token} />} />
            <Route
              path="/availability"
              element={<Availability token={token} onNavigate={navigateByLabel} />}
            />
            <Route path="/holidays" element={<Holidays token={token} />} />
            <Route path="/conflicts" element={<Conflicts token={token} />} />
            <Route path="/reports" element={<Reports token={token} />} />
            <Route path="/settings" element={<SettingsPage token={token} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </main>
    </div>
  );
}

export default App;
