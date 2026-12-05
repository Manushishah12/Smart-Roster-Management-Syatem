import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  ShieldCheck,
  Send,
  Pencil,
  X,
  Save,
  Plus,
  GitBranch,
  Lock,
  Layers,
  Building2,
  Workflow,
  User,
  Globe
} from "lucide-react";
import { API_BASE_URL } from "../services/api";

const API = `${API_BASE_URL}/rosters`;
const BASE_API = API_BASE_URL;

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December"
];

const VIEWS = [
  { id: "company", label: "Company-wide", icon: Globe },
  { id: "pod", label: "Pod-wise", icon: Layers },
  { id: "brand", label: "Brand-wise", icon: Building2 },
  { id: "process", label: "Process-wise", icon: Workflow },
  { id: "employee", label: "Individual Employee", icon: User }
];

const toDateKey = (value) => new Date(value).toISOString().slice(0, 10);

function MonthlyRoster({ token }) {
  const today = new Date();

  const [month, setMonth] = useState(today.getMonth() + 1);
  const [year, setYear] = useState(today.getFullYear());
  const [selectedVersion, setSelectedVersion] = useState("");
  const [activeView, setActiveView] = useState("company");

  const [roster, setRoster] = useState(null);
  const [versions, setVersions] = useState([]);
  const [entries, setEntries] = useState([]);
  const [conflicts, setConflicts] = useState([]);
  const [rules, setRules] = useState([]);
  const [pods, setPods] = useState([]);
  const [holidays, setHolidays] = useState([]);

  const [employees, setEmployees] = useState([]);
  const [brands, setBrands] = useState([]);
  const [processes, setProcesses] = useState([]);

  const [podFilter, setPodFilter] = useState("");
  const [brandFilter, setBrandFilter] = useState("");
  const [processFilter, setProcessFilter] = useState("");
  const [employeeFilter, setEmployeeFilter] = useState("");
  const [selectedEmployeeId, setSelectedEmployeeId] = useState("");

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [editingEntry, setEditingEntry] = useState(null);
  const [isAddingEntry, setIsAddingEntry] = useState(false);
  const [editForm, setEditForm] = useState({
    employeeId: "",
    brandId: "",
    processId: "",
    date: "",
    status: "working",
    shiftStart: "09:00",
    shiftEnd: "18:00",
    reason: ""
  });

  const headers = { Authorization: `Bearer ${token}` };

  const fetchRoster = async (targetVersion = "") => {
    setLoading(true);
    setError("");

    try {
      const params = { month, year };
      if (targetVersion) params.version = targetVersion;

      const response = await axios.get(API, { headers, params });
      const data = response.data;

      setRoster(data.roster || null);
      setVersions(data.versions || []);
      setSelectedVersion(
        data.roster?.version ? String(data.roster.version) : ""
      );
      setEntries(data.entries || []);
      setConflicts(data.conflicts || []);
      setRules(data.rules || []);
      if (data.pods) setPods(data.pods);
      setHolidays(data.holidays || []);
    } catch (err) {
      setRoster(null);
      setVersions([]);
      setSelectedVersion("");
      setEntries([]);
      setConflicts([]);
      setError(err.response?.data?.message || "Failed to load roster.");
    } finally {
      setLoading(false);
    }
  };

  const fetchOptions = async () => {
    try {
      const [empRes, brandRes, procRes, podRes, ruleRes] = await Promise.all([
        axios.get(`${BASE_API}/employees`, { headers }),
        axios.get(`${BASE_API}/brands`, { headers }),
        axios.get(`${BASE_API}/processes`, { headers }),
        axios.get(`${BASE_API}/pods`, { headers }),
        axios.get(`${BASE_API}/brand-process-rules`, { headers })
      ]);

      const activeEmps = (empRes.data.employees || []).filter(
        (item) => item.status === "active"
      );
      setEmployees(activeEmps);
      if (activeEmps.length > 0 && !selectedEmployeeId) {
        setSelectedEmployeeId(activeEmps[0]._id);
      }
      setBrands(
        (brandRes.data.brands || []).filter((item) => item.status === "active")
      );
      setProcesses(
        (procRes.data.processes || []).filter(
          (item) => item.status === "active"
        )
      );
      setPods(podRes.data.pods || []);
      setRules(
        (ruleRes.data.rules || []).filter((item) => item.status === "active")
      );
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to load roster options."
      );
    }
  };

  useEffect(() => {
    setSelectedVersion("");
    fetchRoster("");
  }, [token, month, year]);

  useEffect(() => {
    if (token) fetchOptions();
  }, [token]);

  const handleVersionChange = (nextVersion) => {
    setSelectedVersion(nextVersion);
    fetchRoster(nextVersion);
  };

  const generateRoster = async () => {
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await axios.post(
        `${API}/generate`,
        { month, year },
        { headers }
      );

      setMessage(
        `${response.data.message || "Roster generated"} (Version ${response.data.roster?.version || ""})`
      );
      await fetchRoster(response.data.roster?.version || "");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to generate roster.");
    } finally {
      setLoading(false);
    }
  };

  const createDraftRevision = async () => {
    if (!roster?._id) return;
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await axios.post(
        `${API}/${roster._id}/revision`,
        {},
        { headers }
      );
      setMessage(response.data.message);
      await fetchRoster(response.data.roster?.version || "");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to create revision.");
    } finally {
      setLoading(false);
    }
  };

  const validateRoster = async () => {
    if (!roster?._id) return;

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await axios.post(
        `${API}/${roster._id}/validate`,
        {},
        { headers }
      );

      setMessage(response.data.message || "Roster validation completed.");
      await fetchRoster(roster.version);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to validate roster.");
    } finally {
      setLoading(false);
    }
  };

  const publishRoster = async () => {
    if (!roster?._id) return;

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await axios.post(
        `${API}/${roster._id}/publish`,
        {},
        { headers }
      );

      setMessage(response.data.message || "Roster published successfully.");
      await fetchRoster(roster.version);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to publish roster.");
    } finally {
      setLoading(false);
    }
  };

  const openEdit = (entry) => {
    setIsAddingEntry(false);
    setEditingEntry(entry);
    setEditForm({
      employeeId: entry.employeeId?._id || entry.employeeId || "",
      brandId: entry.brandId?._id || entry.brandId || "",
      processId: entry.processId?._id || entry.processId || "",
      date: toDateKey(entry.date),
      status: entry.status || "working",
      shiftStart: entry.shiftStart || "09:00",
      shiftEnd: entry.shiftEnd || "18:00",
      reason: entry.reason || ""
    });
    setError("");
    setMessage("");
  };

  const openAddEntry = (defaultDate = "") => {
    const padMonth = String(month).padStart(2, "0");
    setEditingEntry(null);
    setIsAddingEntry(true);
    setEditForm({
      employeeId:
        activeView === "employee" && selectedEmployeeId
          ? selectedEmployeeId
          : employees[0]?._id || "",
      brandId: brandFilter || brands[0]?._id || "",
      processId: processFilter || processes[0]?._id || "",
      date: defaultDate || `${year}-${padMonth}-01`,
      status: "working",
      shiftStart: "09:00",
      shiftEnd: "18:00",
      reason: ""
    });
    setError("");
    setMessage("");
  };

  const saveEdit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const payload = {
        ...editForm,
        brandId: editForm.status === "working" ? editForm.brandId : null,
        processId: editForm.status === "working" ? editForm.processId : null,
        shiftStart: editForm.status === "working" ? editForm.shiftStart : null,
        shiftEnd: editForm.status === "working" ? editForm.shiftEnd : null
      };

      let response;
      if (isAddingEntry) {
        response = await axios.post(
          `${API}/${roster._id}/entries`,
          payload,
          { headers }
        );
      } else {
        response = await axios.put(
          `${API}/entries/${editingEntry._id}`,
          payload,
          { headers }
        );
      }

      setMessage(response.data.message || "Roster updated successfully.");
      setEditingEntry(null);
      setIsAddingEntry(false);
      await fetchRoster(roster?.version);
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to save roster entry."
      );
    } finally {
      setSaving(false);
    }
  };

  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstDay = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const mondayOffset = (firstDay + 6) % 7;

  const monthDates = useMemo(
    () =>
      Array.from({ length: daysInMonth }, (_, i) => {
        const day = i + 1;
        const dateObj = new Date(Date.UTC(year, month - 1, day));
        return {
          day,
          weekday: dateObj.getUTCDay(),
          dateKey: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
        };
      }),
    [year, month, daysInMonth]
  );

  const filteredEntries = useMemo(() => {
    const term = employeeFilter.trim().toLowerCase();

    return entries.filter((entry) => {
      const empName = entry.employeeId?.name?.toLowerCase() || "";
      const empCode = entry.employeeId?.employeeCode?.toLowerCase() || "";
      const empPodId =
        entry.employeeId?.podId?._id || entry.employeeId?.podId || "";
      const entryBrandId = entry.brandId?._id || entry.brandId || "";
      const entryProcId = entry.processId?._id || entry.processId || "";

      const matchesEmp = !term || empName.includes(term) || empCode.includes(term);
      const matchesPod = !podFilter || String(empPodId) === String(podFilter);
      const matchesBrand =
        !brandFilter || String(entryBrandId) === String(brandFilter);
      const matchesProc =
        !processFilter || String(entryProcId) === String(processFilter);

      return matchesEmp && matchesPod && matchesBrand && matchesProc;
    });
  }, [entries, employeeFilter, podFilter, brandFilter, processFilter]);

  const entriesByDate = useMemo(() => {
    const grouped = {};
    filteredEntries.forEach((entry) => {
      const dateKey = toDateKey(entry.date);
      if (!grouped[dateKey]) grouped[dateKey] = [];
      grouped[dateKey].push(entry);
    });
    return grouped;
  }, [filteredEntries]);

  const openHardConflicts = useMemo(
    () =>
      conflicts.filter(
        (c) => c.status === "open" && c.category !== "soft"
      ),
    [conflicts]
  );

  const openCoverageByDate = useMemo(() => {
    const map = {};
    for (const d of monthDates) {
      let requiredRules = 0;
      let metRules = 0;
      let gaps = 0;

      for (const rule of rules) {
        const bId = rule.brandId?._id || rule.brandId;
        const pId = rule.processId?._id || rule.processId;
        if (brandFilter && String(bId) !== String(brandFilter)) continue;
        if (processFilter && String(pId) !== String(processFilter)) continue;
        if (!rule.workingDays?.includes(d.weekday)) continue;

        const holiday = holidays.find((h) => {
          if (h.status !== "active" || toDateKey(h.date) !== d.dateKey) {
            return false;
          }
          return (
            h.scope === "global" ||
            (h.scope === "brand" && String(h.brandId) === String(bId))
          );
        });
        if (holiday && rule.holidayPolicy === "off") continue;

        requiredRules++;
        const workingCount = entries.filter(
          (e) =>
            e.status === "working" &&
            toDateKey(e.date) === d.dateKey &&
            String(e.brandId?._id || e.brandId) === String(bId) &&
            String(e.processId?._id || e.processId) === String(pId)
        ).length;

        if (workingCount >= rule.minimumStaff) {
          metRules++;
        } else {
          gaps++;
        }
      }
      map[d.dateKey] = { requiredRules, metRules, gaps };
    }
    return map;
  }, [monthDates, rules, holidays, entries, brandFilter, processFilter]);

  const calendarCells = [
    ...Array(mondayOffset).fill(null),
    ...monthDates.map((d) => d.day)
  ];
  while (calendarCells.length % 7 !== 0) {
    calendarCells.push(null);
  }

  const changeMonth = (direction) => {
    const next = new Date(year, month - 1 + direction, 1);
    setMonth(next.getMonth() + 1);
    setYear(next.getFullYear());
  };

  const isPublished = roster?.status === "published";

  const statusCounts = useMemo(() => {
    const counts = {
      working: 0,
      weekly_off: 0,
      leave: 0,
      holiday: 0,
      comp_off: 0
    };
    filteredEntries.forEach((e) => {
      if (counts[e.status] !== undefined) counts[e.status]++;
    });
    return counts;
  }, [filteredEntries]);

  const renderEntryCard = (entry) => {
    const employeeName = entry.employeeId?.name || "Employee";
    const brandName = entry.brandId?.name || "";
    const processName = entry.processId?.code || entry.processId?.name || "";
    const shiftText =
      entry.status === "working" && entry.shiftStart && entry.shiftEnd
        ? `${entry.shiftStart}–${entry.shiftEnd}`
        : "";

    return (
      <div
        className={`roster-status ${entry.status || "working"}`}
        key={entry._id}
        title={`${employeeName}${brandName ? ` | ${brandName}` : ""}${processName ? ` | ${processName}` : ""}${shiftText ? ` | ${shiftText}` : ""}`}
      >
        <strong>{employeeName}</strong>
        <span>
          {entry.status === "working"
            ? `${brandName} · ${processName}`
            : entry.status?.replace("_", " ")}
        </span>
        {shiftText && <small className="roster-shift-tag">{shiftText}</small>}

        {!isPublished && (
          <button
            type="button"
            className="roster-edit-button"
            onClick={() => openEdit(entry)}
            title="Edit roster entry"
          >
            <Pencil size={12} /> Edit
          </button>
        )}
      </div>
    );
  };

  const renderPodView = () => {
    const visiblePods = pods.filter(
      (pod) => !podFilter || String(pod._id) === String(podFilter)
    );

    return (
      <div className="roster-grouped-views">
        {visiblePods.map((pod) => {
          const podEmployees = employees.filter(
            (e) =>
              String(e.podId?._id || e.podId || "") === String(pod._id) &&
              (!employeeFilter ||
                `${e.name} ${e.employeeCode}`
                  .toLowerCase()
                  .includes(employeeFilter.toLowerCase()))
          );
          const podEntryIds = new Set(podEmployees.map((e) => String(e._id)));
          const podEntries = filteredEntries.filter((entry) =>
            podEntryIds.has(
              String(entry.employeeId?._id || entry.employeeId)
            )
          );

          return (
            <div className="roster-group-card" key={pod._id}>
              <div className="roster-group-header">
                <div>
                  <h3>
                    {pod.name} ({pod.code})
                  </h3>
                  <p className="muted">
                    Pod Lead: <strong>{pod.leadId?.name || "Unassigned"}</strong> ·{" "}
                    {podEmployees.length} active member(s) · {podEntries.length} entries
                  </p>
                </div>
              </div>

              {podEmployees.length === 0 ? (
                <div className="roster-empty">No matching employees in this pod.</div>
              ) : (
                <div className="table-scroll">
                  <table className="roster-matrix-table">
                    <thead>
                      <tr>
                        <th className="sticky-col">EMPLOYEE</th>
                        {monthDates.map((d) => (
                          <th key={d.dateKey}>{d.day}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {podEmployees.map((emp) => {
                        const empMap = new Map();
                        podEntries
                          .filter(
                            (e) =>
                              String(e.employeeId?._id || e.employeeId) ===
                              String(emp._id)
                          )
                          .forEach((e) => empMap.set(toDateKey(e.date), e));

                        return (
                          <tr key={emp._id}>
                            <td className="sticky-col">
                              <strong>{emp.name}</strong>
                              <div className="table-subtext">{emp.employeeCode}</div>
                            </td>
                            {monthDates.map((d) => {
                              const entry = empMap.get(d.dateKey);
                              if (!entry) {
                                return (
                                  <td key={d.dateKey} className="matrix-cell empty">
                                    —
                                  </td>
                                );
                              }
                              return (
                                <td key={d.dateKey} className="matrix-cell">
                                  <button
                                    type="button"
                                    disabled={isPublished}
                                    onClick={() => !isPublished && openEdit(entry)}
                                    className={`matrix-pill ${entry.status}`}
                                    title={
                                      entry.status === "working"
                                        ? `${entry.brandId?.name} - ${entry.processId?.name} (${entry.shiftStart || ""}-${entry.shiftEnd || ""})`
                                        : entry.reason || entry.status
                                    }
                                  >
                                    {entry.status === "working"
                                      ? entry.processId?.code || "W"
                                      : entry.status === "weekly_off"
                                      ? "WO"
                                      : entry.status === "leave"
                                      ? "LV"
                                      : entry.status === "comp_off"
                                      ? "CO"
                                      : "HD"}
                                  </button>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  const renderBrandView = () => {
    const visibleBrands = brands.filter(
      (b) => !brandFilter || String(b._id) === String(brandFilter)
    );

    return (
      <div className="roster-grouped-views">
        {visibleBrands.map((brand) => {
          const brandRules = rules.filter(
            (r) =>
              String(r.brandId?._id || r.brandId) === String(brand._id) &&
              (!processFilter ||
                String(r.processId?._id || r.processId) === String(processFilter))
          );

          return (
            <div className="roster-group-card" key={brand._id}>
              <div className="roster-group-header">
                <div>
                  <h3>
                    {brand.name} ({brand.code})
                  </h3>
                  <p className="muted">
                    {brandRules.length} active process rule(s) · Daily coverage vs minimum staffing
                  </p>
                </div>
              </div>

              {brandRules.length === 0 ? (
                <div className="roster-empty">
                  No active scheduling rules configured for this brand.
                </div>
              ) : (
                <div className="table-scroll">
                  <table className="roster-matrix-table">
                    <thead>
                      <tr>
                        <th className="sticky-col">PROCESS (MIN / SHIFT)</th>
                        {monthDates.map((d) => (
                          <th key={d.dateKey}>{d.day}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {brandRules.map((rule) => {
                        const procId = rule.processId?._id || rule.processId;
                        return (
                          <tr key={rule._id}>
                            <td className="sticky-col">
                              <strong>{rule.processId?.name || "Process"}</strong>
                              <div className="table-subtext">
                                Min {rule.minimumStaff} · {rule.requiredShift?.start || "09:00"}–
                                {rule.requiredShift?.end || "18:00"} ·{" "}
                                {rule.holidayPolicy === "working" ? "365d/Hol On" : "Hol Off"}
                              </div>
                            </td>
                            {monthDates.map((d) => {
                              const operates = rule.workingDays?.includes(d.weekday);
                              const holiday = holidays.find((h) => {
                                if (h.status !== "active" || toDateKey(h.date) !== d.dateKey) {
                                  return false;
                                }
                                return (
                                  h.scope === "global" ||
                                  (h.scope === "brand" &&
                                    String(h.brandId) === String(brand._id))
                                );
                              });

                              if (!operates || (holiday && rule.holidayPolicy === "off")) {
                                return (
                                  <td key={d.dateKey} className="matrix-cell empty">
                                    <span className="matrix-pill holiday" title="Non-operating / Holiday">
                                      OFF
                                    </span>
                                  </td>
                                );
                              }

                              const dayStaff = filteredEntries.filter(
                                (e) =>
                                  e.status === "working" &&
                                  toDateKey(e.date) === d.dateKey &&
                                  String(e.brandId?._id || e.brandId) === String(brand._id) &&
                                  String(e.processId?._id || e.processId) === String(procId)
                              );

                              const count = dayStaff.length;
                              const met = count >= rule.minimumStaff;

                              return (
                                <td key={d.dateKey} className="matrix-cell">
                                  <span
                                    className={`matrix-pill ${
                                      met ? "working" : count === 0 ? "leave" : "comp_off"
                                    }`}
                                    title={
                                      dayStaff.length
                                        ? `Staff (${count}/${rule.minimumStaff}): ${dayStaff
                                            .map((s) => s.employeeId?.name)
                                            .join(", ")}`
                                        : `Coverage gap: 0/${rule.minimumStaff}`
                                    }
                                  >
                                    {count}/{rule.minimumStaff}
                                  </span>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  const renderProcessView = () => {
    const visibleProcesses = processes.filter(
      (p) => !processFilter || String(p._id) === String(processFilter)
    );

    return (
      <div className="roster-grouped-views">
        {visibleProcesses.map((proc) => {
          const procEntries = filteredEntries.filter(
            (e) =>
              e.status === "working" &&
              String(e.processId?._id || e.processId) === String(proc._id)
          );
          const procRules = rules.filter(
            (r) => String(r.processId?._id || r.processId) === String(proc._id)
          );

          return (
            <div className="roster-group-card" key={proc._id}>
              <div className="roster-group-header">
                <div>
                  <h3>
                    {proc.name} ({proc.code})
                  </h3>
                  <p className="muted">
                    {procRules.length} brand rule(s) · {procEntries.length} scheduled working shifts
                  </p>
                </div>
              </div>

              {procEntries.length === 0 ? (
                <div className="roster-empty">
                  No scheduled shifts for {proc.name} with current filters.
                </div>
              ) : (
                <div className="table-scroll">
                  <table className="employee-table">
                    <thead>
                      <tr>
                        <th>DATE</th>
                        <th>BRAND</th>
                        <th>EMPLOYEE</th>
                        <th>POD</th>
                        <th>SHIFT TIMINGS</th>
                        <th>ACTION</th>
                      </tr>
                    </thead>
                    <tbody>
                      {procEntries.slice(0, 120).map((entry) => (
                        <tr key={entry._id}>
                          <td>{toDateKey(entry.date)}</td>
                          <td><strong>{entry.brandId?.name || "—"}</strong></td>
                          <td>{entry.employeeId?.name || "—"}</td>
                          <td>{entry.employeeId?.podId?.name || "Unassigned"}</td>
                          <td>
                            {entry.shiftStart || "09:00"} – {entry.shiftEnd || "18:00"}
                          </td>
                          <td>
                            {!isPublished ? (
                              <button
                                type="button"
                                className="table-action-btn"
                                onClick={() => openEdit(entry)}
                              >
                                <Pencil size={13} /> Edit
                              </button>
                            ) : (
                              <span className="table-subtext">Locked</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  const renderEmployeeView = () => {
    const selectedEmp = employees.find((e) => e._id === selectedEmployeeId) || employees[0];
    const empEntries = selectedEmp
      ? entries.filter(
          (e) =>
            String(e.employeeId?._id || e.employeeId) === String(selectedEmp._id)
        )
      : [];

    const empByDate = new Map();
    empEntries.forEach((e) => empByDate.set(toDateKey(e.date), e));

    const empStats = {
      working: empEntries.filter((e) => e.status === "working").length,
      weekly_off: empEntries.filter((e) => e.status === "weekly_off").length,
      leave: empEntries.filter((e) => e.status === "leave").length,
      holiday: empEntries.filter((e) => e.status === "holiday").length,
      comp_off: empEntries.filter((e) => e.status === "comp_off").length
    };

    return (
      <div className="roster-group-card">
        <div className="roster-group-header">
          <div>
            <h3>Individual Employee Schedule</h3>
            <p className="muted">
              {selectedEmp
                ? `${selectedEmp.name} (${selectedEmp.employeeCode}) · Pod: ${
                    selectedEmp.podId?.name || "Unassigned"
                  }`
                : "Select an employee"}
            </p>
          </div>

          <select
            className="roster-employee-select"
            value={selectedEmployeeId}
            onChange={(e) => setSelectedEmployeeId(e.target.value)}
          >
            {employees.map((emp) => (
              <option key={emp._id} value={emp._id}>
                {emp.name} ({emp.employeeCode})
              </option>
            ))}
          </select>
        </div>

        <div className="roster-mini-stats">
          <span className="mini-stat working">Working: {empStats.working}</span>
          <span className="mini-stat weekly_off">Weekly Off: {empStats.weekly_off}</span>
          <span className="mini-stat leave">Leave: {empStats.leave}</span>
          <span className="mini-stat holiday">Holiday: {empStats.holiday}</span>
          <span className="mini-stat comp_off">Comp-Off: {empStats.comp_off}</span>
        </div>

        <div className="roster-calendar">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
            <div className="roster-weekday" key={day}>
              {day}
            </div>
          ))}

          {calendarCells.map((day, index) => {
            if (!day) {
              return <div className="roster-day empty-day" key={`emp-empty-${index}`} />;
            }

            const dateKey = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            const entry = empByDate.get(dateKey);

            return (
              <div className="roster-day" key={dateKey}>
                <div className="roster-day-number">{day}</div>
                <div className="roster-day-entries">
                  {entry ? (
                    renderEntryCard(entry)
                  ) : (
                    !isPublished &&
                    roster?._id && (
                      <button
                        type="button"
                        className="roster-edit-button"
                        onClick={() => openAddEntry(dateKey)}
                      >
                        <Plus size={12} /> Assign
                      </button>
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <section className="monthly-roster-page">
      <div className="monthly-roster-heading">
        <div>
          <h1>Monthly Roster</h1>
          <p className="muted">
            Generate, inspect across 5 operational views, validate, and publish monthly rosters.
          </p>
        </div>

        <div className="inline-actions">
          {roster && !isPublished && (
            <button
              className="secondary-button"
              onClick={() => openAddEntry()}
              disabled={loading}
            >
              <Plus size={16} />
              Add Entry
            </button>
          )}

          {isPublished && (
            <button
              className="secondary-button"
              onClick={createDraftRevision}
              disabled={loading}
            >
              <GitBranch size={16} />
              Create Draft Revision
            </button>
          )}

          <button
            className="primary-button"
            onClick={generateRoster}
            disabled={loading}
          >
            <RefreshCw size={16} />
            {roster ? "Generate New Version" : "Generate Roster"}
          </button>
        </div>
      </div>

      {error && <div className="dashboard-error">{error}</div>}
      {message && <div className="roster-message">{message}</div>}

      {isPublished && (
        <div className="roster-locked-banner">
          <Lock size={16} />
          <span>
            Version {roster.version} is <strong>Published</strong> and protected from edits. Create a draft revision or generate a new version to make modifications while preserving history.
          </span>
        </div>
      )}

      <div className="roster-toolbar">
        <div className="roster-month-selector">
          <button onClick={() => changeMonth(-1)} aria-label="Previous month">
            <ChevronLeft size={18} />
          </button>

          <select
            aria-label="Select month"
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
          >
            {MONTHS.map((label, idx) => (
              <option key={label} value={idx + 1}>
                {label}
              </option>
            ))}
          </select>

          <select
            aria-label="Select year"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          >
            {[2025, 2026, 2027, 2028].map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>

          <button onClick={() => changeMonth(1)} aria-label="Next month">
            <ChevronRight size={18} />
          </button>
        </div>

        <div className="roster-actions">
          {versions.length > 0 && (
            <select
              className="roster-version-select"
              aria-label="Select roster version"
              value={selectedVersion}
              onChange={(e) => handleVersionChange(e.target.value)}
            >
              {versions.map((v) => (
                <option key={v._id} value={String(v.version)}>
                  Version {v.version} ({v.status})
                </option>
              ))}
            </select>
          )}

          <span className={`roster-status-badge ${roster?.status || "empty"}`}>
            {roster?.status || "Not generated"}
          </span>

          <button
            className="secondary-button"
            onClick={validateRoster}
            disabled={loading || !roster?._id || isPublished}
          >
            <ShieldCheck size={16} />
            Validate
          </button>

          <button
            className="primary-button"
            onClick={publishRoster}
            disabled={
              loading ||
              !roster?._id ||
              roster?.status !== "validated"
            }
          >
            <Send size={16} />
            Publish
          </button>
        </div>
      </div>

      <div className="roster-view-tabs">
        {VIEWS.map((view) => {
          const Icon = view.icon;
          return (
            <button
              key={view.id}
              type="button"
              className={`roster-view-tab ${activeView === view.id ? "active" : ""}`}
              onClick={() => setActiveView(view.id)}
            >
              <Icon size={15} />
              <span>{view.label}</span>
            </button>
          );
        })}
      </div>

      <div className="roster-filters">
        <select
          value={podFilter}
          onChange={(e) => setPodFilter(e.target.value)}
        >
          <option value="">All Pods</option>
          {pods.map((pod) => (
            <option key={pod._id} value={pod._id}>
              {pod.name}
            </option>
          ))}
        </select>

        <select
          value={brandFilter}
          onChange={(e) => setBrandFilter(e.target.value)}
        >
          <option value="">All Brands</option>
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
          <option value="">All Processes</option>
          {processes.map((proc) => (
            <option key={proc._id} value={proc._id}>
              {proc.name}
            </option>
          ))}
        </select>

        <input
          value={employeeFilter}
          onChange={(e) => setEmployeeFilter(e.target.value)}
          placeholder="Search employee name or code..."
        />
      </div>

      {roster && (
        <div className="roster-mini-stats">
          <span className="mini-stat working">Working: {statusCounts.working}</span>
          <span className="mini-stat weekly_off">Weekly Off: {statusCounts.weekly_off}</span>
          <span className="mini-stat leave">Leave: {statusCounts.leave}</span>
          <span className="mini-stat holiday">Holiday: {statusCounts.holiday}</span>
          <span className="mini-stat comp_off">Comp-Off: {statusCounts.comp_off}</span>
          <span
            className={`mini-stat ${
              openHardConflicts.length === 0 ? "clear" : "gap"
            }`}
          >
            Hard Conflicts: {openHardConflicts.length}
          </span>
        </div>
      )}

      {loading ? (
        <div className="roster-calendar-panel">
          <div className="roster-empty">Loading roster...</div>
        </div>
      ) : !roster ? (
        <div className="roster-calendar-panel">
          <div className="roster-empty">
            No roster found for {MONTHS[month - 1]} {year}. Click "Generate Roster" to create one.
          </div>
        </div>
      ) : activeView === "pod" ? (
        renderPodView()
      ) : activeView === "brand" ? (
        renderBrandView()
      ) : activeView === "process" ? (
        renderProcessView()
      ) : activeView === "employee" ? (
        renderEmployeeView()
      ) : (
        <div className="roster-calendar-panel">
          <div className="roster-calendar-title">
            <div>
              <CalendarDays size={19} />
              <h3>Company-Wide Schedule Calendar</h3>
            </div>
            <span>{filteredEntries.length} schedule entries</span>
          </div>

          <div className="roster-calendar">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
              <div className="roster-weekday" key={day}>
                {day}
              </div>
            ))}

            {calendarCells.map((day, index) => {
              if (!day) {
                return <div className="roster-day empty-day" key={`empty-${index}`} />;
              }

              const dateKey = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
              const dayEntries = entriesByDate[dateKey] || [];
              const cov = openCoverageByDate[dateKey];

              return (
                <div className="roster-day" key={dateKey}>
                  <div className="roster-day-header">
                    <span className="roster-day-number">{day}</span>
                    {cov && cov.requiredRules > 0 && (
                      <span
                        className={`coverage-badge ${cov.gaps > 0 ? "gap" : "met"}`}
                        title={`${cov.metRules}/${cov.requiredRules} active rules met`}
                      >
                        {cov.gaps > 0 ? `${cov.gaps} gap` : `${cov.metRules}/${cov.requiredRules} OK`}
                      </span>
                    )}
                  </div>

                  <div className="roster-day-entries">
                    {dayEntries.map((entry) => renderEntryCard(entry))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {(editingEntry || isAddingEntry) && (
        <div className="roster-modal-overlay">
          <form onSubmit={saveEdit} className="roster-edit-modal">
            <div className="roster-modal-header">
              <div>
                <h2>{isAddingEntry ? "Add Roster Entry" : "Edit Roster Entry"}</h2>
                <p className="muted">
                  {isAddingEntry
                    ? "Create a schedule entry in the current draft"
                    : new Date(editingEntry.date).toLocaleDateString("en-IN", {
                        timeZone: "UTC"
                      })}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setEditingEntry(null);
                  setIsAddingEntry(false);
                }}
                aria-label="Close editor"
              >
                <X size={20} />
              </button>
            </div>

            {isAddingEntry && (
              <label>
                Date
                <input
                  type="date"
                  required
                  value={editForm.date}
                  onChange={(e) =>
                    setEditForm({ ...editForm, date: e.target.value })
                  }
                />
              </label>
            )}

            <label>
              Employee
              <select
                required
                value={editForm.employeeId}
                onChange={(e) =>
                  setEditForm({ ...editForm, employeeId: e.target.value })
                }
              >
                <option value="">Select employee</option>
                {employees.map((employee) => (
                  <option key={employee._id} value={employee._id}>
                    {employee.name} ({employee.employeeCode})
                  </option>
                ))}
              </select>
            </label>

            <label>
              Status
              <select
                required
                value={editForm.status}
                onChange={(e) =>
                  setEditForm({ ...editForm, status: e.target.value })
                }
              >
                <option value="working">Working</option>
                <option value="weekly_off">Weekly Off</option>
                <option value="leave">Leave</option>
                <option value="holiday">Holiday</option>
                <option value="comp_off">Comp Off</option>
              </select>
            </label>

            {editForm.status === "working" && (
              <>
                <label>
                  Brand
                  <select
                    required
                    value={editForm.brandId}
                    onChange={(e) =>
                      setEditForm({ ...editForm, brandId: e.target.value })
                    }
                  >
                    <option value="">Select brand</option>
                    {brands.map((brand) => (
                      <option key={brand._id} value={brand._id}>
                        {brand.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Process
                  <select
                    required
                    value={editForm.processId}
                    onChange={(e) =>
                      setEditForm({ ...editForm, processId: e.target.value })
                    }
                  >
                    <option value="">Select process</option>
                    {processes.map((process) => (
                      <option key={process._id} value={process._id}>
                        {process.name}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="roster-shift-fields">
                  <label>
                    Shift Start
                    <input
                      type="time"
                      required
                      value={editForm.shiftStart}
                      onChange={(e) =>
                        setEditForm({ ...editForm, shiftStart: e.target.value })
                      }
                    />
                  </label>

                  <label>
                    Shift End
                    <input
                      type="time"
                      required
                      value={editForm.shiftEnd}
                      onChange={(e) =>
                        setEditForm({ ...editForm, shiftEnd: e.target.value })
                      }
                    />
                  </label>
                </div>
              </>
            )}

            <label>
              Reason for change
              <textarea
                rows="3"
                value={editForm.reason}
                onChange={(e) =>
                  setEditForm({ ...editForm, reason: e.target.value })
                }
                placeholder="Enter reason for this change"
              />
            </label>

            <div className="roster-edit-actions">
              <button
                type="button"
                onClick={() => {
                  setEditingEntry(null);
                  setIsAddingEntry(false);
                }}
                disabled={saving}
              >
                Cancel
              </button>

              <button type="submit" disabled={saving}>
                <Save size={16} />
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}

export default MonthlyRoster;
