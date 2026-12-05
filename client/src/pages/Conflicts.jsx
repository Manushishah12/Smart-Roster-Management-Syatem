import { useEffect, useState } from "react";
import axios from "axios";
import {
  AlertTriangle,
  CheckCircle,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
  GitBranch,
  Lock,
  X
} from "lucide-react";
import { API_BASE_URL } from "../services/api";

const API = API_BASE_URL;

function Conflicts({ token }) {
  const [conflicts, setConflicts] = useState([]);
  const [rosters, setRosters] = useState([]);
  const [selectedRoster, setSelectedRoster] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [loading, setLoading] = useState(false);
  const [updatingConflictId, setUpdatingConflictId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [reassignConflict, setReassignConflict] = useState(null);
  const [replacements, setReplacements] = useState([]);
  const [selectedReplacementId, setSelectedReplacementId] = useState("");
  const [loadingReplacements, setLoadingReplacements] = useState(false);
  const [reassigning, setReassigning] = useState(false);

  const headers = {
    Authorization: `Bearer ${token}`
  };

  const activeRosterObj = rosters.find((r) => r._id === selectedRoster) || null;
  const isPublished = activeRosterObj?.status === "published";

  const fetchConflicts = async (rosterId) => {
    if (!rosterId) {
      setConflicts([]);
      return;
    }

    try {
      const response = await axios.get(`${API}/conflicts`, {
        headers,
        params: { rosterId }
      });

      setConflicts(response.data.conflicts || []);
    } catch (err) {
      setConflicts([]);
      setError(err.response?.data?.message || "Failed to load conflicts.");
    }
  };

  const fetchData = async (preferredRosterId = "") => {
    setLoading(true);
    setError("");

    try {
      const response = await axios.get(`${API}/rosters/all`, {
        headers
      });

      const rosterList = response.data.rosters || [];
      setRosters(rosterList);

      if (rosterList.length === 0) {
        setSelectedRoster("");
        setConflicts([]);
        return;
      }

      const targetId =
        preferredRosterId ||
        rosterList.find((r) => r._id === selectedRoster)?._id ||
        rosterList[0]._id;

      setSelectedRoster(targetId);
      await fetchConflicts(targetId);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load rosters.");
      setConflicts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [token]);

  const handleRosterChange = async (rosterId) => {
    setSelectedRoster(rosterId);
    setLoading(true);
    setError("");
    setMessage("");

    await fetchConflicts(rosterId);
    setLoading(false);
  };

  const revalidateSelectedRoster = async () => {
    if (!selectedRoster) return;
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const res = await axios.post(
        `${API}/rosters/${selectedRoster}/validate`,
        {},
        { headers }
      );
      setMessage(res.data.message);
      await fetchData(selectedRoster);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to validate roster.");
    } finally {
      setLoading(false);
    }
  };

  const createDraftRevision = async () => {
    if (!selectedRoster) return;
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const res = await axios.post(
        `${API}/rosters/${selectedRoster}/revision`,
        {},
        { headers }
      );
      setMessage(res.data.message);
      await fetchData(res.data.roster?._id);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to create revision.");
    } finally {
      setLoading(false);
    }
  };

  const handleConflictStatus = async (conflictId, status) => {
    const resolution =
      status === "resolved"
        ? "Verified and resolved."
        : status === "ignored"
        ? "Acknowledged by operations manager."
        : "";

    setUpdatingConflictId(conflictId);
    setError("");
    setMessage("");

    try {
      const res = await axios.put(
        `${API}/conflicts/${conflictId}/status`,
        { status, resolution },
        { headers }
      );

      setMessage(res.data.message || `Conflict marked as ${status}.`);
      await fetchConflicts(selectedRoster);
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to update conflict status."
      );
    } finally {
      setUpdatingConflictId("");
    }
  };

  const openReassignModal = async (conflict) => {
    setReassignConflict(conflict);
    setReplacements([]);
    setSelectedReplacementId("");
    setLoadingReplacements(true);
    setError("");

    try {
      const res = await axios.get(
        `${API}/rosters/${selectedRoster}/replacements`,
        {
          headers,
          params: {
            brandId: conflict.brandId?._id || conflict.brandId,
            processId: conflict.processId?._id || conflict.processId,
            date: new Date(conflict.date).toISOString().slice(0, 10),
            excludeEmployeeId: conflict.employeeId?._id || conflict.employeeId || ""
          }
        }
      );

      const list = res.data.suggestions || [];
      setReplacements(list);
      if (list.length > 0) setSelectedReplacementId(list[0]._id);
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to load replacement candidates."
      );
    } finally {
      setLoadingReplacements(false);
    }
  };

  const submitReassignment = async (event) => {
    event.preventDefault();
    if (!reassignConflict || !selectedReplacementId) return;

    setReassigning(true);
    setError("");
    setMessage("");

    try {
      const res = await axios.post(
        `${API}/rosters/${selectedRoster}/reassign`,
        {
          conflictId: reassignConflict._id,
          unavailableEmployeeId:
            reassignConflict.employeeId?._id || reassignConflict.employeeId || null,
          replacementEmployeeId: selectedReplacementId,
          brandId: reassignConflict.brandId?._id || reassignConflict.brandId,
          processId:
            reassignConflict.processId?._id || reassignConflict.processId,
          date: new Date(reassignConflict.date).toISOString().slice(0, 10),
          unavailableStatus:
            reassignConflict.type === "weekly_off_violation"
              ? "weekly_off"
              : "leave",
          allowCrossSkill: true,
          reason: `Reassigned via conflict resolution (${reassignConflict.type})`
        },
        { headers }
      );

      setMessage(res.data.message);
      setReassignConflict(null);
      await fetchData(selectedRoster);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to reassign work.");
    } finally {
      setReassigning(false);
    }
  };

  const filteredConflicts = conflicts.filter((conflict) => {
    const cat = conflict.category || "hard";
    return (
      (categoryFilter === "all" || cat === categoryFilter) &&
      (statusFilter === "all" || conflict.status === statusFilter) &&
      (severityFilter === "all" || conflict.severity === severityFilter)
    );
  });

  const openHardCount = conflicts.filter(
    (c) => c.status === "open" && c.category !== "soft"
  ).length;

  const openSoftCount = conflicts.filter(
    (c) => c.status === "open" && c.category === "soft"
  ).length;

  const criticalCount = conflicts.filter(
    (c) => c.severity === "critical" && c.status === "open"
  ).length;

  const formatDate = (date) =>
    date
      ? new Date(date).toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          timeZone: "UTC"
        })
      : "—";

  const rosterLabel = (roster) => {
    const monthName = new Date(
      roster.year,
      roster.month - 1
    ).toLocaleString("en", { month: "long" });

    return `${monthName} ${roster.year} · Version ${roster.version} · ${roster.status}`;
  };

  const canReassign = (conflict) =>
    !isPublished &&
    conflict.status === "open" &&
    conflict.brandId &&
    conflict.processId &&
    [
      "coverage_gap",
      "insufficient_staff",
      "leave_conflict",
      "weekly_off_violation",
      "outside_assignment_dates",
      "inactive_entity"
    ].includes(conflict.type);

  return (
    <section className="conflicts-page">
      <div className="conflicts-heading">
        <div>
          <h1>Conflicts & Coverage</h1>
          <p>
            Distinguish hard constraints from soft preferences, inspect coverage gaps, and reassign backups.
          </p>
        </div>

        <div className="inline-actions">
          {isPublished ? (
            <button
              className="secondary-button"
              onClick={createDraftRevision}
              disabled={loading}
            >
              <GitBranch size={16} />
              Create Draft Revision
            </button>
          ) : (
            <button
              className="secondary-button"
              onClick={revalidateSelectedRoster}
              disabled={loading || !selectedRoster}
            >
              <ShieldCheck size={16} />
              Revalidate Roster
            </button>
          )}

          <button
            className="primary-button"
            onClick={() => fetchData(selectedRoster)}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>
      </div>

      {error && <div className="dashboard-error">{error}</div>}
      {message && <div className="roster-message">{message}</div>}

      {isPublished && (
        <div className="roster-locked-banner">
          <Lock size={16} />
          <span>
            This roster version is published and locked. Create a draft revision to reassign or resolve conflicts.
          </span>
        </div>
      )}

      <div className="conflicts-roster-selector">
        <label htmlFor="conflict-roster">Select Roster Version</label>
        <select
          id="conflict-roster"
          value={selectedRoster}
          onChange={(e) => handleRosterChange(e.target.value)}
          disabled={loading || rosters.length === 0}
        >
          {rosters.length === 0 && (
            <option value="">No rosters available</option>
          )}

          {rosters.map((roster) => (
            <option key={roster._id} value={roster._id}>
              {rosterLabel(roster)}
            </option>
          ))}
        </select>
      </div>

      <div className="conflict-stats">
        <div className="conflict-stat critical">
          <ShieldAlert size={21} />
          <div>
            <strong>{openHardCount}</strong>
            <span>Open Hard Conflicts ({criticalCount} critical)</span>
          </div>
        </div>

        <div className="conflict-stat">
          <AlertTriangle size={21} />
          <div>
            <strong>{openSoftCount}</strong>
            <span>Soft Preference Warnings</span>
          </div>
        </div>

        <div className="conflict-stat resolved">
          <CheckCircle size={21} />
          <div>
            <strong>
              {conflicts.filter((c) => c.status !== "open").length}
            </strong>
            <span>Resolved / Ignored</span>
          </div>
        </div>
      </div>

      <div className="conflicts-panel">
        <div className="conflicts-toolbar">
          <div>
            <h3>Conflict & Constraint Records</h3>
            <p>
              Hard constraints block publishing until fixed; soft constraints can be acknowledged.
            </p>
          </div>

          <div className="conflicts-filters">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">All Categories</option>
              <option value="hard">Hard Constraints</option>
              <option value="soft">Soft Preferences</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="open">Open</option>
              <option value="resolved">Resolved</option>
              <option value="ignored">Ignored</option>
            </select>

            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
            >
              <option value="all">All Severities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
        </div>

        <div className="table-scroll">
          <table className="conflicts-table">
            <thead>
              <tr>
                <th>DATE</th>
                <th>CATEGORY</th>
                <th>CONFLICT & SUGGESTION</th>
                <th>EMPLOYEE</th>
                <th>BRAND / PROCESS</th>
                <th>SEVERITY</th>
                <th>STATUS</th>
                <th>ELIGIBLE BACKUPS</th>
                <th>ACTIONS</th>
              </tr>
            </thead>

            <tbody>
              {filteredConflicts.map((conflict) => {
                const category = conflict.category || "hard";
                return (
                  <tr key={conflict._id}>
                    <td>{formatDate(conflict.date)}</td>

                    <td>
                      <span className={`category-pill ${category}`}>
                        {category === "soft" ? "Soft" : "Hard"}
                      </span>
                    </td>

                    <td>
                      <strong>{conflict.type?.replaceAll("_", " ")}</strong>
                      <small>{conflict.message}</small>
                      {conflict.suggestedResolution && (
                        <small className="suggested-resolution-text">
                          Suggestion: {conflict.suggestedResolution}
                        </small>
                      )}
                    </td>

                    <td>{conflict.employeeId?.name || "—"}</td>

                    <td>
                      {conflict.brandId?.name || "—"}
                      <small>{conflict.processId?.name || ""}</small>
                    </td>

                    <td>
                      <span className={`conflict-severity ${conflict.severity}`}>
                        {conflict.severity}
                      </span>
                    </td>

                    <td>
                      <span className={`conflict-status ${conflict.status}`}>
                        {conflict.status}
                      </span>
                    </td>

                    <td>
                      {conflict.suggestedBackupIds?.length
                        ? conflict.suggestedBackupIds
                            .map((employee) => employee.name)
                            .join(", ")
                        : "None available"}
                    </td>

                    <td>
                      <div className="conflict-actions">
                        {canReassign(conflict) && (
                          <button
                            className="conflict-reassign-button"
                            onClick={() => openReassignModal(conflict)}
                          >
                            <UserPlus size={13} /> Reassign
                          </button>
                        )}

                        {conflict.status === "open" ? (
                          <>
                            {category === "soft" && (
                              <button
                                className="conflict-ignore-button"
                                disabled={updatingConflictId === conflict._id}
                                onClick={() =>
                                  handleConflictStatus(conflict._id, "ignored")
                                }
                              >
                                Ignore
                              </button>
                            )}
                            <button
                              className="conflict-resolve-button"
                              disabled={
                                isPublished || updatingConflictId === conflict._id
                              }
                              onClick={() =>
                                handleConflictStatus(conflict._id, "resolved")
                              }
                            >
                              Verify & Resolve
                            </button>
                          </>
                        ) : (
                          <button
                            className="conflict-reopen-button"
                            disabled={
                              isPublished || updatingConflictId === conflict._id
                            }
                            onClick={() =>
                              handleConflictStatus(conflict._id, "open")
                            }
                          >
                            Reopen
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {!loading && filteredConflicts.length === 0 && (
          <div className="conflicts-empty">
            <CheckCircle size={25} />
            <strong>No conflicts found</strong>
            <span>There are no matching conflict records for this roster.</span>
          </div>
        )}

        {loading && (
          <div className="conflicts-empty">Loading conflicts...</div>
        )}
      </div>

      {reassignConflict && (
        <div
          className="modal-backdrop"
          onClick={() => setReassignConflict(null)}
        >
          <div
            className="employee-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <h3>Reassign Coverage</h3>
                <p>
                  {reassignConflict.brandId?.name} ·{" "}
                  {reassignConflict.processId?.name} on{" "}
                  {formatDate(reassignConflict.date)}
                </p>
              </div>
              <button
                className="modal-close"
                type="button"
                onClick={() => setReassignConflict(null)}
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={submitReassignment}>
              <p className="muted" style={{ marginBottom: "14px" }}>
                {reassignConflict.message}
              </p>

              {loadingReplacements ? (
                <p>Finding eligible replacement employees...</p>
              ) : replacements.length === 0 ? (
                <div className="dashboard-error">
                  No eligible active replacements with an active assignment are available on this date. Assign a cross-trained employee in Assignments or adjust staffing rules.
                </div>
              ) : (
                <>
                  <label>Select Replacement Employee</label>
                  <select
                    required
                    value={selectedReplacementId}
                    onChange={(e) => setSelectedReplacementId(e.target.value)}
                  >
                    {replacements.map((candidate) => (
                      <option key={candidate._id} value={candidate._id}>
                        {candidate.name} ({candidate.employeeCode}) ·{" "}
                        {candidate.matchType === "assigned"
                          ? "Assigned"
                          : "Cross-skill"}{" "}
                        · {candidate.workloadDays}d worked
                        {candidate.hasRosterWeeklyOffOnDate
                          ? " (scheduled weekly off)"
                          : ""}
                      </option>
                    ))}
                  </select>
                </>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="cancel-button"
                  onClick={() => setReassignConflict(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={
                    reassigning ||
                    loadingReplacements ||
                    replacements.length === 0
                  }
                >
                  {reassigning ? "Reassigning..." : "Reassign & Revalidate"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

export default Conflicts;
