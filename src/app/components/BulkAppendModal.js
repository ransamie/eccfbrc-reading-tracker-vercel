"use client";
import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  UserPlus, X, Users, Check, AlertCircle, RefreshCw, Trash2, ListPlus, Phone,
  MessageSquare, Copy, ExternalLink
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

const normalizeTeamName = (name) =>
  String(name || "")
    .replace(/[^\x00-\x7F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

function resolveLeadersByTeam(data) {
  const map = new Map();
  const leadersRows = data?.leadersData || data?.dfLeaders || [];
  leadersRows.forEach(ld => {
    const rawTeam = ld.Team || ld.Team_Name || ld.team || "";
    const key = normalizeTeamName(rawTeam);
    if (!key) return;

    const role = String(ld.Role || "").trim().toLowerCase();
    const isAssistant = role.includes("asst") || role.includes("assistant");
    const name = String(ld["Team Leader"] || ld.leaderName || ld.Member_Name || ld.Name || "").trim();
    const phone = normalizePhone(
      ld.Leader_Phone || ld["Leader Phone"] || ld.Phone_Number || ld.Phone || ""
    );

    const existing = map.get(key) || {
      leaderName: "",
      leaderPhone: "",
      assistantName: "",
      assistantPhone: ""
    };

    if (isAssistant) {
      existing.assistantName = name || existing.assistantName;
      existing.assistantPhone = phone || existing.assistantPhone;
    } else {
      existing.leaderName = name || existing.leaderName;
      existing.leaderPhone = phone || existing.leaderPhone;
      const asstName = String(ld.Assistant || ld.assistantName || "").trim();
      const asstPhone = normalizePhone(ld.Assistant_Phone || ld["Assistant Phone"] || "");
      if (asstName) existing.assistantName = asstName;
      if (asstPhone) existing.assistantPhone = asstPhone;
    }

    map.set(key, existing);
  });
  return map;
}

function resolvePinsByTeam(data) {
  const map = new Map();
  const creds = data?.credentialsData || data?.dfCredentials || [];
  creds.forEach(cr => {
    const key = normalizeTeamName(cr.Team_Name || cr.Team);
    if (key) map.set(key, String(cr.PIN || "1234").trim() || "1234");
  });
  return map;
}

function buildLeaderInviteMessage({
  teamName,
  leaderName,
  leaderPhone,
  assistantName,
  assistantPhone,
  pin,
  editionTitle,
  members,
  baseUrl
}) {
  const formattedTeam = formatTeamName(teamName);
  const leaderDisplay = leaderName || "[TEAM LEADER'S NAME]";
  const leaderWaLink = leaderPhone ? `https://wa.me/${leaderPhone}` : "https://wa.me/";
  const assistantText = assistantName
    ? `${assistantName} [${assistantPhone ? `https://wa.me/${assistantPhone}` : "https://wa.me/"}]`
    : "[ASSISTANT NAME] [https://wa.me/]";

  const membersList = members.map((m, idx) => {
    const memberName = String(m.name || "").trim();
    const namePrefix =
      memberName && memberName.toLowerCase() !== "participant" ? `${memberName} - ` : "";
    return `${idx + 1}. ${namePrefix}https://wa.me/${m.phone}`;
  }).join("\n");

  const addedSummary =
    members.length === 1
      ? "1 new member has just been added to your team"
      : `${members.length} new members have just been added to your team`;

  return (
    `Hello Dear ECCFBRC Team Leader. ${addedSummary} in the ECCF Bible Reading Challenge (${editionTitle}). I believe you've already created your Group chat, and have added your Assistant, if not please do that as soon as possible.\n\n` +
    `*Your Team Dashboard Access:*\n` +
    `🌐 *App Link*: ${baseUrl}\n` +
    `👥 *Team*: ${formattedTeam}\n` +
    `🔑 *Team Login PIN*: ${pin}\n` +
    `(Open the link, select "${formattedTeam}", and enter your 4-digit PIN to sign in)\n\n` +
    `Please move on to send each of your new members this message;\n\n` +
    `-----------------------------------------------------------\n` +
    `Hello!\n\n` +
    `I am ${leaderDisplay}, your Team Leader for ${formattedTeam} in the ECCF Bible Reading Challenge (${editionTitle}).\n\n` +
    `I am reaching out to welcome you and to request your permission to add you to our team's group chat for mutual follow-up and accountability.\n\n` +
    `If you are happy to proceed, you can join the group directly using the invite link below:\n\n` +
    `[LINK TO TEAM GROUP CHAT]\n\n` +
    `I look forward to welcoming you to the team!\n` +
    `-----------------------------------------------------------\n` +
    `Ensure to replace the brackets with your actual details.\n\n` +
    `-----------------------------------------------------------\n` +
    `*${formattedTeam}*\n` +
    `*Team Leader*: ${leaderDisplay} [${leaderWaLink}]\n` +
    `*Assistant*: ${assistantText}\n` +
    `*App Link*: ${baseUrl}\n` +
    `*Team Login PIN*: ${pin}\n\n` +
    `*New Members:*\n` +
    `${membersList}\n\n` +
    `Click their links to access their DMs and paste the edited message in each of them.\n` +
    `If you have any question, please feel free to ask.`
  );
}

export default function BulkAppendModal({
  isOpen,
  onClose,
  data,
  registrations = [],
  registrationsLoading = false,
  registrationsError = "",
  onSuccess
}) {
  const [rows, setRows] = useState([]);
  const [assignMode, setAssignMode] = useState("auto"); // "auto" | "manual"
  const [selectedTeam, setSelectedTeam] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [result, setResult] = useState(null);
  const [copyFeedback, setCopyFeedback] = useState({});
  const wasOpenRef = useRef(false);
  const seededRef = useRef(false);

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

  // Unassigned registrants are derived from the list the wizard has already
  // loaded once — opening/appending in this modal never re-fetches them.
  const unassignedRegistrants = useMemo(() => {
    const seenPhones = new Set();
    const list = [];
    registrations.forEach((reg, idx) => {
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
      if (existingPhones.has(regPhone) || seenPhones.has(regPhone)) return;
      seenPhones.add(regPhone);
      list.push({
        key: `reg_${reg.id || idx}`,
        name: regName,
        phone: regPhone,
        registrationId: reg.id || null,
        source: "Registration"
      });
    });
    return list;
  }, [registrations, existingPhones]);

  // Craft a WhatsApp message to the Team Leader of every team that received
  // newly appended members so they can invite those members right away.
  const leaderMessages = useMemo(() => {
    if (!result) return [];
    const added = Array.isArray(result.added) ? result.added : [];
    if (!added.length) return [];

    const leadersByTeam = resolveLeadersByTeam(data);
    const pinsByTeam = resolvePinsByTeam(data);
    const grouped = new Map();

    added.forEach(m => {
      const rawTeam = String(m.teamName || m.team || "Unassigned").trim();
      const key = normalizeTeamName(rawTeam) || "unassigned";
      const entry = grouped.get(key) || { rawTeam, members: [] };
      entry.members.push({
        name: m.name || "",
        phone: normalizePhone(m.phone),
        systemId: m.systemId || ""
      });
      grouped.set(key, entry);
    });

    const baseUrl =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://eccfbrc-reading-tracker.vercel.app";
    const editionTitle =
      data?.settings?.Challenge_Edition ||
      data?.settings?.Challenge_Name ||
      "ECCF Bible Reading Challenge";

    return Array.from(grouped.entries())
      .map(([key, entry]) => {
        const leaders = leadersByTeam.get(key) || {};
        const pin = pinsByTeam.get(key) || "1234";
        return {
          teamKey: key,
          teamName: entry.rawTeam,
          formattedTeam: formatTeamName(entry.rawTeam),
          leaderName: leaders.leaderName || "",
          leaderPhone: leaders.leaderPhone || "",
          assistantName: leaders.assistantName || "",
          pin,
          members: entry.members,
          messageText: buildLeaderInviteMessage({
            teamName: entry.rawTeam,
            leaderName: leaders.leaderName || "",
            leaderPhone: leaders.leaderPhone || "",
            assistantName: leaders.assistantName || "",
            assistantPhone: leaders.assistantPhone || "",
            pin,
            editionTitle,
            members: entry.members,
            baseUrl
          })
        };
      })
      .sort((a, b) =>
        a.formattedTeam.localeCompare(b.formattedTeam, undefined, {
          numeric: true,
          sensitivity: "base"
        })
      );
  }, [result, data]);

  const allLeaderMessagesText = useMemo(
    () =>
      leaderMessages
        .map(
          team =>
            `*${team.formattedTeam}* — Team Leader: ${team.leaderName || "Not Assigned"}${
              team.leaderPhone ? ` (+${team.leaderPhone})` : ""
            }\n\n${team.messageText}`
        )
        .join("\n\n========================================\n\n"),
    [leaderMessages]
  );

  const handleCopy = (key, text) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopyFeedback(prev => ({ ...prev, [key]: true }));
    setTimeout(() => {
      setCopyFeedback(prev => ({ ...prev, [key]: false }));
    }, 2500);
  };

  // Reset the form when the modal opens.
  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;
    if (!justOpened) return;

    seededRef.current = false;
    setRows([]);
    setAssignMode("auto");
    setSelectedTeam("");
    setErrorMessage("");
    setResult(null);
    setCopyFeedback({});
  }, [isOpen]);

  // Seed the list from the already-loaded registrations once they are ready.
  useEffect(() => {
    if (!isOpen || seededRef.current || registrationsLoading) return;
    seededRef.current = true;
    setRows(unassignedRegistrants);
  }, [isOpen, registrationsLoading, unassignedRegistrants]);

  const regNotice = registrationsLoading
    ? "Loading unassigned registrants..."
    : registrationsError
      ? registrationsError
      : unassignedRegistrants.length > 0
        ? `${unassignedRegistrants.length} unassigned registrant${unassignedRegistrants.length === 1 ? "" : "s"} loaded (Team Leaders & Assistants excluded). Remove any you don't want to append.`
        : "No unassigned members found (Team Leaders & Assistants are excluded). New members must register through the registration page first.";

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
      setErrorMessage("Select at least one member before appending.");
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
      if (onSuccess) onSuccess(json);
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
        style={{ maxWidth: result ? "760px" : "680px" }}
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

                {leaderMessages.length > 0 && (
                  <div style={{
                    background: "rgba(34, 197, 94, 0.06)",
                    border: "1px solid rgba(34, 197, 94, 0.25)",
                    borderRadius: "0.75rem",
                    padding: "0.9rem 1rem"
                  }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.6rem", flexWrap: "wrap", marginBottom: "0.35rem" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                        <MessageSquare size={17} color="#4ADE80" />
                        <span style={{ fontWeight: "800", fontSize: "0.95rem" }}>
                          Team Leader WhatsApp Messages
                        </span>
                        <span style={{
                          fontSize: "0.7rem",
                          background: "rgba(56, 189, 248, 0.15)",
                          color: "#38BDF8",
                          padding: "0.12rem 0.45rem",
                          borderRadius: "9999px",
                          fontWeight: 700
                        }}>
                          {leaderMessages.length} team{leaderMessages.length === 1 ? "" : "s"}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy("all_leader_messages", allLeaderMessagesText)}
                        className="btn-secondary"
                        style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", fontSize: "0.78rem", padding: "0.4rem 0.7rem" }}
                      >
                        {copyFeedback.all_leader_messages ? <Check size={14} color="#10B981" /> : <Copy size={14} />}
                        <span>{copyFeedback.all_leader_messages ? "Copied All!" : "Copy All Messages"}</span>
                      </button>
                    </div>
                    <p style={{ fontSize: "0.77rem", color: "var(--text-secondary)", lineHeight: 1.45, margin: "0 0 0.75rem" }}>
                      Send each crafted message to the Team Leader of that team so they can invite the newly added members. Each message includes the invite script to forward and direct wa.me links for the new members.
                    </p>
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                      {leaderMessages.map((team, idx) => {
                        const isCopied = copyFeedback[`leader_${idx}`];
                        const waUrl = team.leaderPhone
                          ? `https://wa.me/${team.leaderPhone}?text=${encodeURIComponent(team.messageText)}`
                          : null;
                        return (
                          <div key={team.teamKey} style={{
                            background: "rgba(255, 255, 255, 0.02)",
                            border: "1px solid var(--border-light)",
                            borderRadius: "0.65rem",
                            padding: "0.85rem"
                          }}>
                            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "0.6rem", flexWrap: "wrap", marginBottom: "0.6rem" }}>
                              <div>
                                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                                  <strong style={{ fontSize: "0.92rem" }}>{team.formattedTeam}</strong>
                                  <span style={{
                                    fontSize: "0.7rem",
                                    background: "rgba(56, 189, 248, 0.15)",
                                    color: "#38BDF8",
                                    padding: "0.12rem 0.45rem",
                                    borderRadius: "9999px",
                                    fontWeight: 700
                                  }}>
                                    {team.members.length} new member{team.members.length === 1 ? "" : "s"}
                                  </span>
                                </div>
                                <div style={{ fontSize: "0.76rem", color: "var(--text-secondary)", marginTop: "0.25rem", display: "flex", flexWrap: "wrap", gap: "0.25rem 0.55rem" }}>
                                  <span>
                                    Leader: <strong style={{ color: "var(--text-primary)" }}>{team.leaderName || "Not Designated"}</strong>
                                    {team.leaderPhone ? ` (${team.leaderPhone})` : ""}
                                  </span>
                                  {team.assistantName && (
                                    <span>&bull; Asst: <strong style={{ color: "var(--text-primary)" }}>{team.assistantName}</strong></span>
                                  )}
                                  <span>&bull; PIN: <strong style={{ fontFamily: "monospace", color: "#38BDF8" }}>{team.pin}</strong></span>
                                </div>
                                {!team.leaderPhone && (
                                  <div style={{ fontSize: "0.72rem", color: "#FBBF24", marginTop: "0.3rem" }}>
                                    No Team Leader WhatsApp number found — copy the message and send it manually.
                                  </div>
                                )}
                              </div>
                              <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                                <button
                                  type="button"
                                  onClick={() => handleCopy(`leader_${idx}`, team.messageText)}
                                  className="btn-secondary"
                                  style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", fontSize: "0.78rem", padding: "0.4rem 0.7rem" }}
                                >
                                  {isCopied ? <Check size={14} color="#10B981" /> : <Copy size={14} />}
                                  <span>{isCopied ? "Copied!" : "Copy Message"}</span>
                                </button>
                                {waUrl && (
                                  <a
                                    href={waUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="btn-primary"
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "0.35rem",
                                      fontSize: "0.78rem",
                                      padding: "0.4rem 0.7rem",
                                      background: "#15803D",
                                      color: "white"
                                    }}
                                  >
                                    <ExternalLink size={14} />
                                    <span>Send via WhatsApp</span>
                                  </a>
                                )}
                              </div>
                            </div>
                            <div style={{
                              background: "rgba(10, 15, 29, 0.8)",
                              border: "1px solid rgba(255, 255, 255, 0.08)",
                              borderRadius: "0.5rem",
                              padding: "0.8rem",
                              fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
                              fontSize: "0.74rem",
                              lineHeight: 1.5,
                              whiteSpace: "pre-wrap",
                              maxHeight: "220px",
                              overflowY: "auto",
                              color: "#E2E8F0"
                            }}>
                              {team.messageText}
                            </div>
                          </div>
                        );
                      })}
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
                  background: errorMessage || registrationsError ? "rgba(239, 68, 68, 0.12)" : "rgba(56, 189, 248, 0.1)",
                  border: `1px solid ${errorMessage || registrationsError ? "rgba(239, 68, 68, 0.3)" : "rgba(56, 189, 248, 0.25)"}`,
                  color: errorMessage || registrationsError ? "#FCA5A5" : "#7DD3FC",
                  padding: "0.65rem 0.85rem",
                  borderRadius: "0.5rem",
                  marginBottom: "0.9rem",
                  fontSize: "0.82rem"
                }}>
                  {errorMessage || registrationsError ? <AlertCircle size={17} style={{ flexShrink: 0 }} /> : <ListPlus size={17} style={{ flexShrink: 0 }} />}
                  <span>{errorMessage || regNotice}</span>
                </div>
              )}

              <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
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
                    {registrationsLoading ? (
                      <div style={{ padding: "1rem", color: "var(--text-secondary)", fontSize: "0.84rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                        <RefreshCw size={14} className="animate-spin" /> Loading unassigned registrants...
                      </div>
                    ) : rows.length === 0 ? (
                      <div style={{ padding: "1rem", color: "var(--text-secondary)", fontSize: "0.84rem" }}>
                        No unassigned registrants available to append.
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
                disabled={submitting || rows.length === 0}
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
