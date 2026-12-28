"use client";
import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  UserPlus, X, Users, Check, AlertCircle, RefreshCw, Trash2, ListPlus, Phone, UserCheck
} from "lucide-react";
import { formatTeamName } from "@/lib/teamUtils";

function normalizePhone(raw) {
  if (raw === null || raw === undefined) return "";
  let text = String(raw).trim();
  if (["none", "nan", "n/a", ""].includes(text.toLowerCase())) return "";
  text = text.replace(/^[+=@]+/, "").trim();
  if (text.endsWith(".0")) text = text.slice(0, -2);
  let digits = text.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 11 && digits.startsWith("0")) {
    digits = "234" + digits.slice(1);
  } else if (digits.length === 10 && ["7", "8", "9"].includes(digits[0])) {
    digits = "234" + digits;
  }
  return digits;
}

function roleKind(role) {
  const value = String(role || "").trim().toLowerCase();
  if (value === "team leader") return "leader";
  if (value === "assistant leader") return "assistant";
  return "member";
}

function isLeaderRole(role) {
  return roleKind(role) !== "member";
}

export default function BulkAppendModal({ isOpen, onClose, data, onSuccess }) {
  const [rows, setRows] = useState([]);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [assignMode, setAssignMode] = useState("auto"); // "auto" | "manual"
  const [selectedTeam, setSelectedTeam] = useState("");
  const [loadingRegs, setLoadingRegs] = useState(false);
  const [regNotice, setRegNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [result, setResult] = useState(null);
  const wasOpenRef = useRef(false);

  const trackerRows = useMemo(
    () => data?.trackerData || data?.dfTracker || [],
    [data]
  );

  const allTeams = useMemo(() => {
    const teamsSet = new Set();
    (data?.validTeams || []).forEach(t => {
      if (t && String(t).toLowerCase() !== "admin") teamsSet.add(String(t).trim());
    });
    trackerRows.forEach(m => {
      const t = m.Team_Name || m.Team;
      if (t && String(t).toLowerCase() !== "admin") teamsSet.add(String(t).trim());
    });
    return Array.from(teamsSet).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" })
    );
  }, [data, trackerRows]);

  const existingPhones = useMemo(() => {
    const set = new Set();
    trackerRows.forEach(m => {
      const p = normalizePhone(m.WhatsApp_Number || m.Phone_Number || m.Phone);
      if (p) set.add(p);
    });
    return set;
  }, [trackerRows]);

  // Reset the form and pull unassigned registrants when the modal opens.
  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;
    if (!justOpened) return;

    let cancelled = false;
    setRows([]);
    setFullName("");
    setPhone("");
    setAssignMode("auto");
    setSelectedTeam("");
    setRegNotice("");
    setErrorMessage("");
    setResult(null);
    setLoadingRegs(true);

    const trackerPhones = new Set();
    trackerRows.forEach(m => {
      const p = normalizePhone(m.WhatsApp_Number || m.Phone_Number || m.Phone);
      if (p) trackerPhones.add(p);
    });

    fetch("/api/registrations", { cache: "no-store" })
      .then(async res => {
        const json = await res.json();
        if (!res.ok || !json.ok) throw new Error(json.error || "Could not load registrations.");
        return json;
      })
      .then(json => {
        if (cancelled) return;
        const seenPhones = new Set();
        const unassigned = [];
        (json.registrations || []).forEach((reg, idx) => {
          const regTeam = String(reg.team || "").trim();
          const regPhone = normalizePhone(reg.phone);
          const regName = String(reg.name || "").trim();
          if (regTeam) return;
          if (String(reg.status || "").trim().toLowerCase() === "inactive") return;
          // Team Leaders and Assistant Leaders are kept out of the member pool
          // (same rule as the fresh edition wizard).
          if (isLeaderRole(reg.role)) return;
          if (!regPhone || regPhone.length < 10) return;
          if (!regName || regName.length < 2) return;
          if (trackerPhones.has(regPhone) || seenPhones.has(regPhone)) return;
          seenPhones.add(regPhone);
          unassigned.push({
            key: `reg_${reg.id || idx}`,
            name: regName,
            phone: regPhone,
            registrationId: reg.id || null,
            source: "Registration"
          });
        });
        setRows(unassigned);
        setRegNotice(
          unassigned.length > 0
            ? `${unassigned.length} unassigned registrant${unassigned.length === 1 ? "" : "s"} loaded. Remove any you don't want to append.`
            : "No unassigned registrants found. Add members manually below."
        );
      })
      .catch(err => {
        if (!cancelled) setRegNotice(err.message || "Could not load registrations.");
      })
      .finally(() => {
        if (!cancelled) setLoadingRegs(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, trackerRows]);

  const handleAddManualMember = () => {
    setErrorMessage("");
    const cleanName = fullName.trim();
    const cleanPhone = normalizePhone(phone);

    if (cleanName.length < 2) {
      setErrorMessage("Please enter the participant's full name (at least 2 characters).");
      return;
    }
    if (cleanPhone.length < 10 || cleanPhone.length > 15) {
      setErrorMessage("Please enter a valid WhatsApp phone number (minimum 10 digits).");
      return;
    }
    if (existingPhones.has(cleanPhone)) {
      setErrorMessage("That WhatsApp number is already on the active roster.");
      return;
    }
    if (rows.some(r => r.phone === cleanPhone)) {
      setErrorMessage("That member is already in the append list.");
      return;
    }

    setRows(prev => [
      ...prev,
      {
        key: `manual_${Date.now()}_${prev.length}`,
        name: cleanName,
        phone: cleanPhone,
        registrationId: null,
        source: "Manual"
      }
    ]);
    setFullName("");
    setPhone("");
  };

  const handleRemoveRow = (key) => {
    setRows(prev => prev.filter(r => r.key !== key));
  };

  const handleClose = () => {
    if (submitting) return;
    setResult(null);
    setRows([]);
    setErrorMessage("");
    onClose();
  };

  const handleSubmit = async () => {
    setErrorMessage("");
    if (rows.length === 0) {
      setErrorMessage("Add at least one member before appending.");
      return;
    }
    if (assignMode === "manual" && !selectedTeam) {
      setErrorMessage("Please select a team for the new members.");
      return;
    }

    setSubmitting(true);
    try {
      const members = rows.map(r => ({
        name: r.name,
        phone: r.phone,
        team: assignMode === "auto" ? "auto" : selectedTeam,
        registrationId: r.registrationId || undefined
      }));

      const res = await fetch("/api/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "admin_bulk_append", payload: { members } })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to append members to the active roster.");
      }

      setResult(json);
      if (onSuccess) onSuccess();
    } catch (err) {
      console.error("Bulk append error:", err);
      setErrorMessage(err.message || "Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const targetTeamLabel = assignMode === "auto"
    ? "Auto-assign (balanced across teams)"
    : (selectedTeam ? formatTeamName(selectedTeam) : "Choose a team");

  return (
    <div className="modal-backdrop-responsive" onClick={handleClose}>
      <div
        className="modal-dialog-responsive"
        style={{ maxWidth: result ? "660px" : "680px" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header-responsive">
          <div className="modal-header-top-row">
            <div className="modal-header-title-wrap">
              <div
                className="modal-header-icon-box"
                style={{ background: result ? "rgba(16, 185, 129, 0.15)" : "rgba(5, 150, 105, 0.15)" }}
              >
                {result ? <Check size={20} color="#10B981" /> : <UserPlus size={20} color="#10B981" />}
              </div>
              <div>
                <h3 className="modal-header-title">
                  {result ? "Members Appended!" : "Append Members to Active Roster"}
                </h3>
                <p className="modal-header-subtitle">
                  {result
                    ? `Added ${result.created} member${result.created === 1 ? "" : "s"} directly to the active reading.`
                    : "Add multiple members straight to the active tracker — no edition setup or leader assignment."}
                </p>
              </div>
            </div>
            <button onClick={handleClose} className="modal-close-button" aria-label="Close" disabled={submitting}>
              <X size={20} />
            </button>
          </div>
        </div>

        {result ? (
          <div className="modal-form-layout">
            <div className="modal-body-responsive">
              <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                <div style={{
                  background: "rgba(16, 185, 129, 0.08)",
                  border: "1px solid rgba(16, 185, 129, 0.25)",
                  borderRadius: "0.75rem",
                  padding: "0.9rem 1rem"
                }}>
                  <div style={{ fontWeight: "800", color: "#34D399", marginBottom: "0.5rem", display: "flex", alignItems: "center", gap: "0.4rem" }}>
                    <Check size={16} /> {result.created} member{result.created === 1 ? "" : "s"} added
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                    {(result.added || []).map((m, i) => (
                      <div key={i} style={{ display: "flex", alignItems: "center", gap: "0.6rem", padding: "0.45rem 0.6rem", background: "rgba(0,0,0,0.25)", borderRadius: "0.45rem", fontSize: "0.82rem" }}>
                        <span style={{ fontWeight: "700", flex: 1 }}>{m.name}</span>
                        <span style={{ color: "var(--text-secondary)" }}>{m.team}</span>
                        <span style={{ color: "#38BDF8", fontFamily: "monospace", fontSize: "0.76rem" }}>{m.systemId}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {(result.skipped || []).length > 0 && (
                  <div style={{
                    background: "rgba(245, 158, 11, 0.1)",
                    border: "1px solid rgba(245, 158, 11, 0.3)",
                    borderRadius: "0.75rem",
                    padding: "0.9rem 1rem"
                  }}>
                    <div style={{ fontWeight: "800", color: "#FBBF24", marginBottom: "0.4rem", display: "flex", alignItems: "center", gap: "0.4rem" }}>
                      <AlertCircle size={15} /> {result.skipped.length} skipped
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem", fontSize: "0.82rem" }}>
                      {result.skipped.map((s, i) => (
                        <div key={i}>
                          <strong>{s.name || "(no name)"}</strong> — {s.reason}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div className="modal-footer-responsive">
              <button type="button" onClick={handleClose} className="btn-primary" style={{ minWidth: "90px", padding: "0.55rem 1.25rem", fontSize: "0.88rem" }}>
                Done
              </button>
            </div>
          </div>
        ) : (
          <div className="modal-form-layout">
            <div className="modal-body-responsive">
              {(errorMessage || regNotice) && (
                <div style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.6rem",
                  background: errorMessage ? "rgba(239, 68, 68, 0.12)" : "rgba(56, 189, 248, 0.1)",
                  border: `1px solid ${errorMessage ? "rgba(239, 68, 68, 0.3)" : "rgba(56, 189, 248, 0.25)"}`,
                  color: errorMessage ? "#FCA5A5" : "#7DD3FC",
                  padding: "0.65rem 0.85rem",
                  borderRadius: "0.5rem",
                  marginBottom: "0.9rem",
                  fontSize: "0.82rem"
                }}>
                  {errorMessage ? <AlertCircle size={17} style={{ flexShrink: 0 }} /> : <ListPlus size={17} style={{ flexShrink: 0 }} />}
                  <span>{errorMessage || regNotice}</span>
                </div>
              )}

              <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                {/* Manual add member */}
                <div>
                  <label className="label" style={{ fontWeight: "700", display: "flex", alignItems: "center", gap: "0.4rem", marginBottom: "0.4rem" }}>
                    <UserCheck size={16} color="var(--primary)" />
                    <span>Add Member Manually</span>
                  </label>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAddManualMember();
                    }}
                    style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: "0.5rem", alignItems: "center" }}
                  >
                    <input
                      type="text"
                      placeholder="Full name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="input-field"
                      style={{ fontSize: "0.88rem", padding: "0.55rem 0.7rem", width: "100%" }}
                      aria-label="Member full name"
                    />
                    <input
                      type="tel"
                      placeholder="WhatsApp number"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="input-field"
                      style={{ fontSize: "0.88rem", padding: "0.55rem 0.7rem", width: "100%" }}
                      aria-label="Member WhatsApp phone number"
                    />
                    <button
                      type="submit"
                      className="btn-secondary"
                      style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", whiteSpace: "nowrap", padding: "0.55rem 0.85rem", fontSize: "0.82rem" }}
                    >
                      <UserPlus size={14} /> Add
                    </button>
                  </form>
                </div>

                {/* Team assignment */}
                <div>
                  <label className="label" style={{ fontWeight: "700", display: "flex", alignItems: "center", gap: "0.4rem", marginBottom: "0.4rem" }}>
                    <Users size={16} color="#60A5FA" />
                    <span>Team Assignment</span>
                  </label>
                  <div className="add-member-assign-grid">
                    <div
                      onClick={() => setAssignMode("auto")}
                      className={`add-member-assign-card ${assignMode === "auto" ? "active-auto" : ""}`}
                    >
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                        <span style={{ fontWeight: "700", fontSize: "0.86rem", color: assignMode === "auto" ? "#10B981" : "var(--text-primary)" }}>
                          Auto-Assign (Recommended)
                        </span>
                        {assignMode === "auto" && <Check size={15} color="#10B981" />}
                      </div>
                      <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", lineHeight: 1.35 }}>
                        Balances new members evenly into the teams with the fewest participants.
                      </span>
                    </div>
                    <div
                      onClick={() => {
                        setAssignMode("manual");
                        if (!selectedTeam && allTeams.length) setSelectedTeam(allTeams[0]);
                      }}
                      className={`add-member-assign-card ${assignMode === "manual" ? "active-manual" : ""}`}
                    >
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                        <span style={{ fontWeight: "700", fontSize: "0.86rem", color: assignMode === "manual" ? "#60A5FA" : "var(--text-primary)" }}>
                          Specific Team
                        </span>
                        {assignMode === "manual" && <Check size={15} color="#60A5FA" />}
                      </div>
                      <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", lineHeight: 1.35 }}>
                        Place every member in the list into one selected team.
                      </span>
                    </div>
                  </div>
                  {assignMode === "manual" && (
                    <select
                      value={selectedTeam}
                      onChange={(e) => setSelectedTeam(e.target.value)}
                      className="input-field"
                      style={{ width: "100%", fontSize: "0.88rem", padding: "0.5rem 0.75rem", marginTop: "0.5rem" }}
                      aria-label="Select team"
                    >
                      {allTeams.map(t => (
                        <option key={t} value={t}>{formatTeamName(t)}</option>
                      ))}
                    </select>
                  )}
                </div>

                {/* Members to append */}
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.45rem" }}>
                    <span style={{ fontWeight: "800", fontSize: "0.88rem" }}>
                      Members to Append ({rows.length})
                    </span>
                    <span style={{ fontSize: "0.76rem", color: "var(--text-secondary)" }}>
                      Target: {targetTeamLabel}
                    </span>
                  </div>
                  <div style={{
                    maxHeight: "230px",
                    overflowY: "auto",
                    border: "1px solid var(--border-light)",
                    borderRadius: "0.55rem",
                    background: "rgba(0, 0, 0, 0.18)"
                  }}>
                    {loadingRegs ? (
                      <div style={{ padding: "1rem", color: "var(--text-secondary)", fontSize: "0.84rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                        <RefreshCw size={14} className="animate-spin" /> Loading unassigned registrants...
                      </div>
                    ) : rows.length === 0 ? (
                      <div style={{ padding: "1rem", color: "var(--text-secondary)", fontSize: "0.84rem" }}>
                        No members in the list yet. Add one manually above.
                      </div>
                    ) : (
                      rows.map(r => (
                        <div key={r.key} style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "0.6rem",
                          padding: "0.55rem 0.7rem",
                          borderBottom: "1px solid rgba(255,255,255,0.05)"
                        }}>
                          <span style={{ flex: 1, fontWeight: "600", fontSize: "0.84rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {r.name}
                          </span>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem", fontSize: "0.76rem", color: "var(--text-secondary)" }}>
                            <Phone size={12} /> +{r.phone}
                          </span>
                          <span style={{
                            fontSize: "0.68rem",
                            padding: "0.1rem 0.4rem",
                            borderRadius: "0.3rem",
                            background: r.source === "Registration" ? "rgba(56, 189, 248, 0.15)" : "rgba(16, 185, 129, 0.15)",
                            color: r.source === "Registration" ? "#7DD3FC" : "#6EE7B7",
                            fontWeight: "700",
                            whiteSpace: "nowrap"
                          }}>
                            {r.source}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(r.key)}
                            aria-label={`Remove ${r.name}`}
                            title="Remove from list"
                            style={{ background: "transparent", border: "none", color: "#F87171", cursor: "pointer", padding: "0.15rem", display: "inline-flex" }}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="modal-footer-responsive">
              <button type="button" onClick={handleClose} className="btn-secondary add-member-cancel-btn" disabled={submitting}>
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting || loadingRegs || rows.length === 0}
                className="btn-primary add-member-submit-btn"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "0.5rem",
                  background: "#059669",
                  color: "white",
                  fontWeight: "700"
                }}
              >
                {submitting ? (
                  <>
                    <RefreshCw size={16} className="animate-spin" />
                    <span>Appending {rows.length} member{rows.length === 1 ? "" : "s"}...</span>
                  </>
                ) : (
                  <>
                    <UserPlus size={16} />
                    <span>Append {rows.length} Member{rows.length === 1 ? "" : "s"}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
