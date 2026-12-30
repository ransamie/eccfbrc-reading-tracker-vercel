"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { formatTeamName } from "@/lib/teamUtils";
import styles from "./MembersManager.module.css";

const STATUS_OPTIONS = ["Active", "Evicted", "Left", "Declined", "Inactive"];

const normalizeTeamName = (name) =>
  String(name || "")
    .replace(/[^\x00-\x7F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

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

function refOf(member) {
  return {
    rowNumber: member.rowNumber,
    systemId: member.systemId || "",
    phone: member.phone || "",
  };
}

function initialsOf(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  const first = parts[0][0] || "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] || "" : "";
  return `${first}${last}`.toUpperCase();
}

function statusClass(status) {
  const key = String(status || "").toLowerCase();
  if (key === "active") return styles.statusActive;
  if (key === "evicted") return styles.statusEvicted;
  if (key === "left" || key === "declined") return styles.statusWarn;
  return styles.statusNeutral;
}

export default function MembersManager({ editionKey = "", onChanged }) {
  const [members, setMembers] = useState([]);
  const [teams, setTeams] = useState([]);
  const [totalDays, setTotalDays] = useState(0);
  const [edition, setEdition] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);

  const [search, setSearch] = useState("");
  const [teamFilter, setTeamFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("team");

  const [selected, setSelected] = useState(() => new Set());
  const [rowBusy, setRowBusy] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkTeam, setBulkTeam] = useState("");
  const [bulkStatus, setBulkStatus] = useState("");
  const [modal, setModal] = useState(null); // { mode: "add" } | { mode: "edit", member }

  const load = useCallback(async ({ silent = false, keepSelection = false } = {}) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/members?t=${Date.now()}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || "Could not load members.");
      setMembers(json.members || []);
      setTeams(json.teams || []);
      setTotalDays(json.totalDays || 0);
      setEdition(json.edition || "");
      if (!keepSelection) setSelected(new Set());
    } catch (e) {
      setError(e.message || "Could not load members.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, editionKey]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  // Clear row selection when the visible slice changes so bulk actions always
  // apply to what the admin can actually see.
  useEffect(() => {
    setSelected(new Set());
  }, [search, teamFilter, statusFilter]);

  // If the active team filter no longer exists after a reload, fall back to all.
  useEffect(() => {
    if (teamFilter === "all") return;
    const stillExists = teams.some((t) => normalizeTeamName(t.name) === normalizeTeamName(teamFilter));
    if (!stillExists) setTeamFilter("all");
  }, [teams, teamFilter]);

  const teamOptions = useMemo(() => {
    const list = [];
    const seen = new Set();
    const add = (name) => {
      const clean = String(name || "").trim();
      if (!clean || clean.toLowerCase() === "admin") return;
      const key = normalizeTeamName(clean);
      if (seen.has(key)) return;
      seen.add(key);
      list.push(clean);
    };
    teams.forEach((t) => add(t.name));
    members.forEach((m) => add(m.team));
    return list.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }));
  }, [teams, members]);

  const statusOptions = useMemo(() => {
    const list = [...STATUS_OPTIONS];
    members.forEach((m) => {
      const status = m.status || "Active";
      if (!list.some((s) => s.toLowerCase() === status.toLowerCase())) list.push(status);
    });
    return list;
  }, [members]);

  const teamValueFor = useCallback(
    (name) =>
      teamOptions.find((t) => normalizeTeamName(t) === normalizeTeamName(name)) || String(name || ""),
    [teamOptions]
  );

  const localStats = useMemo(() => {
    const active = members.filter((m) => String(m.status).toLowerCase() === "active").length;
    const evicted = members.filter((m) => String(m.status).toLowerCase() === "evicted").length;
    const exited = members.filter((m) => ["left", "declined"].includes(String(m.status).toLowerCase())).length;
    const inactive = members.filter((m) => String(m.status).toLowerCase() === "inactive").length;
    return { total: members.length, active, evicted, exited, inactive, teams: teamOptions.length };
  }, [members, teamOptions]);

  const teamCounts = useMemo(() => {
    const counts = new Map();
    members.forEach((m) => {
      const key = normalizeTeamName(m.team);
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return counts;
  }, [members]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, "");
    const list = members.filter((m) => {
      if (teamFilter !== "all" && normalizeTeamName(m.team) !== normalizeTeamName(teamFilter)) return false;
      if (statusFilter !== "all" && String(m.status || "").toLowerCase() !== statusFilter.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      const haystack = [m.name, m.team, m.systemId, m.phone].some((v) =>
        String(v || "").toLowerCase().includes(q)
      );
      const phoneHit =
        qDigits.length >= 3 && String(m.phone || "").replace(/\D/g, "").includes(qDigits);
      return haystack || phoneHit;
    });

    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
    return [...list].sort((a, b) => {
      if (sortBy === "name") return collator.compare(a.name || "", b.name || "");
      if (sortBy === "status") {
        const s = collator.compare(a.status || "", b.status || "");
        if (s !== 0) return s;
      }
      const t = collator.compare(a.team || "\uffff", b.team || "\uffff");
      if (t !== 0) return t;
      return collator.compare(a.name || "", b.name || "");
    });
  }, [members, search, teamFilter, statusFilter, sortBy]);

  const selectedMembers = useMemo(
    () => filtered.filter((m) => selected.has(m.rowNumber)),
    [filtered, selected]
  );
  const allFilteredSelected = filtered.length > 0 && filtered.every((m) => selected.has(m.rowNumber));

  function toggleSelected(rowNumber) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(rowNumber)) next.delete(rowNumber);
      else next.add(rowNumber);
      return next;
    });
  }

  function toggleSelectAll() {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) filtered.forEach((m) => next.delete(m.rowNumber));
      else filtered.forEach((m) => next.add(m.rowNumber));
      return next;
    });
  }

  async function apiAction(action, payload = {}) {
    const res = await fetch("/api/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...payload }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) throw new Error(json.error || "Request failed.");
    return json;
  }

  async function reassignTeam(member, team) {
    const target = teamValueFor(team);
    if (!target || target === member.team) return;
    setRowBusy(member.rowNumber);
    try {
      const json = await apiAction("update", { ref: refOf(member), patch: { team: target } });
      setMembers((prev) =>
        prev.map((m) => (m.rowNumber === member.rowNumber ? { ...m, ...(json.member || {}) } : m))
      );
      setToast({
        type: "success",
        message: target === member.team ? "No change." : `${member.name} moved to ${formatTeamName(target)}.`,
      });
      await load({ silent: true, keepSelection: true });
      onChanged?.();
    } catch (e) {
      setToast({ type: "error", message: e.message });
    } finally {
      setRowBusy(null);
    }
  }

  async function changeStatus(member, status) {
    if (!status || status === member.status) return;
    setRowBusy(member.rowNumber);
    try {
      const json = await apiAction("update", { ref: refOf(member), patch: { status } });
      setMembers((prev) =>
        prev.map((m) => (m.rowNumber === member.rowNumber ? { ...m, ...(json.member || {}) } : m))
      );
      setToast({ type: "success", message: `${member.name} is now ${status}.` });
      await load({ silent: true, keepSelection: true });
      onChanged?.();
    } catch (e) {
      setToast({ type: "error", message: e.message });
    } finally {
      setRowBusy(null);
    }
  }

  async function applyBulk(kind) {
    if (!selectedMembers.length) return;
    if (kind === "team" && !bulkTeam) {
      setToast({ type: "warning", message: "Choose a team to move the selected members to." });
      return;
    }
    if (kind === "status" && !bulkStatus) {
      setToast({ type: "warning", message: "Choose a status for the selected members." });
      return;
    }
    const patch = kind === "team" ? { team: teamValueFor(bulkTeam) } : { status: bulkStatus };
    setBulkBusy(true);
    try {
      const json = await apiAction("bulk", {
        refs: selectedMembers.map(refOf),
        patch,
      });
      setToast({
        type: "success",
        message:
          kind === "team"
            ? `Moved ${json.updated} member${json.updated === 1 ? "" : "s"} to ${formatTeamName(patch.team)}.`
            : `Updated ${json.updated} member${json.updated === 1 ? "" : "s"} to ${patch.status}.`,
      });
      setSelected(new Set());
      setBulkTeam("");
      setBulkStatus("");
      await load({ silent: true });
      onChanged?.();
    } catch (e) {
      setToast({ type: "error", message: e.message });
    } finally {
      setBulkBusy(false);
    }
  }

  async function removeMember(member) {
    if (!window.confirm(`Remove ${member.name} from the reading roster? This cannot be undone.`)) return;
    setRowBusy(member.rowNumber);
    try {
      const json = await apiAction("delete", { ref: refOf(member) });
      setToast({ type: "success", message: json.message || `${member.name} removed.` });
      await load({ silent: true });
      onChanged?.();
    } catch (e) {
      setToast({ type: "error", message: e.message });
    } finally {
      setRowBusy(null);
    }
  }

  async function saveModal(payload) {
    if (modal?.mode === "edit" && modal.member) {
      const json = await apiAction("update", { ref: refOf(modal.member), patch: payload });
      setToast({ type: "success", message: `${json.member?.name || payload.name} updated.` });
    } else {
      const json = await apiAction("add", payload);
      setToast({ type: "success", message: json.message || `${payload.name} added.` });
    }
    setModal(null);
    await load({ silent: true });
    onChanged?.();
  }

  const canEdit = !bulkBusy && !rowBusy;

  return (
    <div className={styles.wrap}>
      {/* Header / actions */}
      <div className={styles.panelHead}>
        <div>
          <h2 className={styles.title}>
            <UserCheck size={17} /> Manage Members
          </h2>
          <p className={styles.subtitle}>
            Search the roster, move members between teams, update statuses, and keep the
            registrations list in sync. {edition ? <span className={styles.editionTag}>{edition}</span> : null}
          </p>
        </div>
        <div className={styles.headActions}>
          <button
            type="button"
            className={styles.btn}
            onClick={() => load()}
            disabled={loading || Boolean(rowBusy) || bulkBusy}
          >
            <RefreshCw size={14} className={loading ? styles.spin : ""} /> Refresh
          </button>
          <button
            type="button"
            className={`${styles.btn} ${styles.btnPrimary}`}
            onClick={() => setModal({ mode: "add" })}
            disabled={Boolean(rowBusy) || bulkBusy}
          >
            <UserPlus size={14} /> Add Member
          </button>
        </div>
      </div>

      {error && (
        <div className={styles.errorBanner} role="alert">
          <AlertTriangle size={15} /> <span>{error}</span>
        </div>
      )}

      {/* Stats */}
      <div className={styles.statsGrid}>
        <StatCell label="Total members" value={localStats.total} icon={Users} />
        <StatCell label="Active" value={localStats.active} icon={CheckCircle2} tone="ok" />
        <StatCell label="Evicted" value={localStats.evicted} icon={AlertTriangle} tone="danger" />
        <StatCell label="Left / Declined" value={localStats.exited} icon={UserCheck} tone="warn" />
        <StatCell label="Teams" value={localStats.teams} icon={Users} />
      </div>

      {/* Team filter chips */}
      <div className={styles.teamChips} aria-label="Filter by team">
        <button
          type="button"
          className={`${styles.teamChip} ${teamFilter === "all" ? styles.teamChipActive : ""}`}
          onClick={() => setTeamFilter("all")}
        >
          All teams <span className={styles.teamChipCount}>{members.length}</span>
        </button>
        {teamOptions.map((name) => {
          const teamMeta = teams.find((t) => normalizeTeamName(t.name) === normalizeTeamName(name));
          const title = teamMeta?.leaderName
            ? `${formatTeamName(name)} — Leader: ${teamMeta.leaderName}${teamMeta.pin ? ` (PIN: ${teamMeta.pin})` : ""}`
            : formatTeamName(name);
          return (
            <button
              key={name}
              type="button"
              title={title}
              className={`${styles.teamChip} ${
                teamFilter !== "all" && normalizeTeamName(teamFilter) === normalizeTeamName(name)
                  ? styles.teamChipActive
                  : ""
              }`}
              onClick={() => setTeamFilter(name)}
            >
              {formatTeamName(name)}
              <span className={styles.teamChipCount}>{teamCounts.get(normalizeTeamName(name)) || 0}</span>
            </button>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className={styles.toolbar}>
        <div className={styles.searchWrap}>
          <Search size={15} className={styles.searchIcon} aria-hidden="true" />
          <input
            className={styles.searchInput}
            placeholder="Search name, phone, team or member ID…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search members"
          />
          {search ? (
            <button
              type="button"
              className={styles.clearSearch}
              onClick={() => setSearch("")}
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          ) : null}
        </div>
        <select
          className={styles.select}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
        >
          <option value="all">All statuses</option>
          {statusOptions.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
        <select
          className={styles.select}
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          aria-label="Sort members"
        >
          <option value="team">Sort: Team, then name</option>
          <option value="name">Sort: Name A–Z</option>
          <option value="status">Sort: Status</option>
        </select>
        <span className={styles.resultCount}>
          <ArrowUpDown size={12} /> {filtered.length} of {members.length}
        </span>
      </div>

      {/* Bulk action bar */}
      {selectedMembers.length > 0 && (
        <div className={styles.bulkBar}>
          <span className={styles.bulkCount}>
            <strong>{selectedMembers.length}</strong> selected
          </span>
          <div className={styles.bulkGroup}>
            <select
              className={styles.bulkSelect}
              value={bulkTeam}
              onChange={(e) => setBulkTeam(e.target.value)}
              disabled={bulkBusy}
              aria-label="Choose team for selected members"
            >
              <option value="">Move to team…</option>
              {teamOptions.map((name) => (
                <option key={name} value={name}>
                  {formatTeamName(name)}
                </option>
              ))}
            </select>
            <button
              type="button"
              className={styles.btnSmall}
              onClick={() => applyBulk("team")}
              disabled={bulkBusy || !bulkTeam}
            >
              {bulkBusy ? <Loader2 size={13} className={styles.spin} /> : null} Move
            </button>
          </div>
          <div className={styles.bulkGroup}>
            <select
              className={styles.bulkSelect}
              value={bulkStatus}
              onChange={(e) => setBulkStatus(e.target.value)}
              disabled={bulkBusy}
              aria-label="Choose status for selected members"
            >
              <option value="">Set status…</option>
              {statusOptions.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
            <button
              type="button"
              className={styles.btnSmall}
              onClick={() => applyBulk("status")}
              disabled={bulkBusy || !bulkStatus}
            >
              Apply
            </button>
          </div>
          <button
            type="button"
            className={styles.bulkClear}
            onClick={() => setSelected(new Set())}
            disabled={bulkBusy}
          >
            Clear selection
          </button>
        </div>
      )}

      {/* Members table */}
      {loading && !members.length ? (
        <div className={styles.empty}>
          <Loader2 size={24} className={styles.spin} />
          <span>Loading members…</span>
        </div>
      ) : !members.length ? (
        <div className={styles.empty}>
          <Users size={28} />
          <strong>No members on this roster yet</strong>
          <span>Add a member to a team to get started.</span>
        </div>
      ) : !filtered.length ? (
        <div className={styles.empty}>
          <Search size={26} />
          <strong>No members match these filters</strong>
          <span>Try a different search, team or status.</span>
          <button
            type="button"
            className={styles.btn}
            onClick={() => {
              setSearch("");
              setTeamFilter("all");
              setStatusFilter("all");
            }}
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th className={styles.checkCol}>
                  <input
                    type="checkbox"
                    className={styles.check}
                    checked={allFilteredSelected}
                    onChange={toggleSelectAll}
                    aria-label="Select all visible members"
                  />
                </th>
                <th>Member</th>
                <th>Contact</th>
                <th>Team</th>
                <th>Status</th>
                {totalDays > 0 && <th>Reading progress</th>}
                <th className={styles.actionsCol}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((member) => {
                const busy = rowBusy === member.rowNumber;
                const selectedRow = selected.has(member.rowNumber);
                return (
                  <tr
                    key={`${member.rowNumber}-${member.systemId || member.phone || member.name}`}
                    className={`${selectedRow ? styles.rowSelected : ""} ${busy ? styles.rowBusy : ""}`}
                  >
                    <td className={styles.checkCol}>
                      <input
                        type="checkbox"
                        className={styles.check}
                        checked={selectedRow}
                        onChange={() => toggleSelected(member.rowNumber)}
                        aria-label={`Select ${member.name}`}
                      />
                    </td>
                    <td>
                      <div className={styles.memberCell}>
                        <span className={styles.avatar} aria-hidden="true">
                          {initialsOf(member.name)}
                        </span>
                        <div className={styles.memberText}>
                          <span className={styles.memberName}>{member.name || "Unnamed member"}</span>
                          <span className={styles.memberId}>{member.systemId || "No member ID"}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      {member.phone ? (
                        <a
                          className={styles.phoneLink}
                          href={`https://wa.me/${String(member.phone).replace(/\D/g, "")}`}
                          target="_blank"
                          rel="noreferrer"
                          title="Open WhatsApp chat"
                        >
                          +{member.phone} <ExternalLink size={11} />
                        </a>
                      ) : (
                        <span className={styles.muted}>—</span>
                      )}
                    </td>
                    <td>
                      <select
                        className={styles.teamSelect}
                        value={teamValueFor(member.team)}
                        disabled={busy || bulkBusy}
                        onChange={(e) => reassignTeam(member, e.target.value)}
                        aria-label={`Team for ${member.name}`}
                      >
                        {teamOptions.map((name) => (
                          <option key={name} value={name}>
                            {formatTeamName(name)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select
                        className={`${styles.statusSelect} ${statusClass(member.status)}`}
                        value={member.status || "Active"}
                        disabled={busy || bulkBusy}
                        onChange={(e) => changeStatus(member, e.target.value)}
                        aria-label={`Status for ${member.name}`}
                      >
                        {statusOptions.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </td>
                    {totalDays > 0 && (
                      <td>
                        <div className={styles.readCell} title={`${member.daysRead} of ${totalDays} days read`}>
                          <span className={styles.readCount}>
                            {member.daysRead}
                            <span className={styles.readTotal}>/{totalDays}</span>
                          </span>
                          <div className={styles.readBar}>
                            <div
                              className={styles.readFill}
                              style={{
                                width: `${totalDays ? Math.min(100, (member.daysRead / totalDays) * 100) : 0}%`,
                              }}
                            />
                          </div>
                        </div>
                      </td>
                    )}
                    <td className={styles.actionsCol}>
                      <div className={styles.rowActions}>
                        <button
                          type="button"
                          className={styles.iconBtn}
                          title="Edit member"
                          disabled={busy || bulkBusy}
                          onClick={() => setModal({ mode: "edit", member })}
                          aria-label={`Edit ${member.name}`}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          className={`${styles.iconBtn} ${styles.iconDanger}`}
                          title="Remove from roster"
                          disabled={busy || bulkBusy}
                          onClick={() => removeMember(member)}
                          aria-label={`Remove ${member.name}`}
                        >
                          {busy ? <Loader2 size={14} className={styles.spin} /> : <Trash2 size={14} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className={styles.footNote}>
        Team changes made here also update matching registration rows (matched by phone number).
        Team leaders and assistants are managed from the Roster tab. Archived editions are editable.
      </p>

      {modal && (
        <MemberModal
          mode={modal.mode}
          member={modal.member || null}
          teamOptions={teamOptions}
          teamCounts={teamCounts}
          statusOptions={statusOptions}
          members={members}
          totalDays={totalDays}
          onClose={() => setModal(null)}
          onSave={saveModal}
        />
      )}

      {toast && (
        <div
          className={`${styles.toast} ${
            toast.type === "error"
              ? styles.toastError
              : toast.type === "warning"
              ? styles.toastWarn
              : ""
          }`}
          role="status"
        >
          {toast.type === "error" || toast.type === "warning" ? (
            <AlertTriangle size={15} />
          ) : (
            <CheckCircle2 size={15} />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}

function StatCell({ label, value, icon: Icon, tone }) {
  return (
    <div className={styles.stat}>
      <span
        className={`${styles.statIcon} ${
          tone === "ok"
            ? styles.statIconOk
            : tone === "danger"
            ? styles.statIconDanger
            : tone === "warn"
            ? styles.statIconWarn
            : ""
        }`}
      >
        <Icon size={15} />
      </span>
      <div>
        <div className={styles.statLabel}>{label}</div>
        <div className={styles.statValue}>{value}</div>
      </div>
    </div>
  );
}

function MemberModal({
  mode,
  member,
  teamOptions,
  teamCounts,
  statusOptions,
  members,
  totalDays,
  onClose,
  onSave,
}) {
  const isEdit = mode === "edit";
  const [name, setName] = useState(member?.name || "");
  const [phone, setPhone] = useState(member?.phone || "");
  const [team, setTeam] = useState(member ? member.team || "" : "auto");
  const [status, setStatus] = useState(member?.status || "Active");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const cleanPhone = normalizePhone(phone);
  const phoneValid = cleanPhone.length >= 10;
  const duplicate = useMemo(() => {
    if (!cleanPhone) return null;
    return (
      members.find(
        (m) =>
          m.rowNumber !== member?.rowNumber &&
          normalizePhone(m.phone) === cleanPhone
      ) || null
    );
  }, [cleanPhone, members, member]);

  const autoTeam = useMemo(() => {
    if (!teamOptions.length) return "";
    const sorted = [...teamOptions].sort((a, b) => {
      const diff =
        (teamCounts.get(normalizeTeamName(a)) || 0) - (teamCounts.get(normalizeTeamName(b)) || 0);
      if (diff !== 0) return diff;
      return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
    });
    return sorted[0];
  }, [teamOptions, teamCounts]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, submitting]);

  const teamSelectValue = team === "auto" ? "auto" : teamOptions.find((t) => normalizeTeamName(t) === normalizeTeamName(team)) || team;

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    const cleanName = name.trim();
    if (cleanName.length < 2) {
      setError("Please enter the member's full name (at least 2 characters).");
      return;
    }
    if (!phoneValid) {
      setError("Please enter a valid WhatsApp phone number (minimum 10 digits).");
      return;
    }
    if (duplicate) {
      setError(`This phone number is already registered under ${duplicate.name} (${duplicate.team || "Unassigned"}).`);
      return;
    }
    if (!isEdit && !team) {
      setError("Please choose a team.");
      return;
    }

    const payload = isEdit
      ? { name: cleanName, phone: cleanPhone, status }
      : { name: cleanName, phone: cleanPhone, team: team === "auto" ? "auto" : team };
    // Only send team when it actually changed so editing an unassigned member's
    // name doesn't force them onto a team.
    if (isEdit && team && team !== (member?.team || "")) {
      payload.team = team;
    }

    setSubmitting(true);
    try {
      await onSave(payload);
    } catch (err) {
      setError(err.message || "Could not save the member. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="modal-backdrop-responsive"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="modal-dialog-responsive"
        style={{ maxWidth: "540px" }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={isEdit ? "Edit member" : "Add member"}
      >
        <div className="modal-header-responsive">
          <div className="modal-header-top-row">
            <div className="modal-header-title-wrap">
              <div className="modal-header-icon-box" style={{ background: "rgba(37, 99, 235, 0.15)" }}>
                {isEdit ? <Pencil size={19} color="#60A5FA" /> : <UserPlus size={19} color="#60A5FA" />}
              </div>
              <div>
                <h3 className="modal-header-title">{isEdit ? "Edit Member" : "Add Member"}</h3>
                <p className="modal-header-subtitle">
                  {isEdit
                    ? "Update details, move teams, or change membership status."
                    : "Add a participant to the active reading roster."}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="modal-close-button"
              aria-label="Close"
              disabled={submitting}
            >
              <X size={20} />
            </button>
          </div>
        </div>

        <form className="modal-form-layout" onSubmit={handleSubmit}>
          <div className="modal-body-responsive">
            {error && (
              <div className={styles.modalError} role="alert">
                <AlertTriangle size={16} /> <span>{error}</span>
              </div>
            )}

            <div className={styles.fieldStack}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>
                  Full name <span className={styles.required}>*</span>
                </span>
                <input
                  type="text"
                  className={styles.input}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Sister Miracle Imaru"
                  autoFocus
                  required
                />
              </label>

              <label className={styles.field}>
                <span className={styles.fieldLabel}>
                  WhatsApp phone number <span className={styles.required}>*</span>
                </span>
                <input
                  type="tel"
                  className={styles.input}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. 08012345678 or +234 801 234 5678"
                  required
                />
                <span className={styles.hint}>
                  {duplicate ? (
                    <span className={styles.hintError}>
                      Already registered under {duplicate.name} ({duplicate.team || "Unassigned"})
                    </span>
                  ) : phoneValid ? (
                    <span className={styles.hintOk}>
                      Normalized for WhatsApp: +{cleanPhone}
                    </span>
                  ) : (
                    "Nigerian numbers (080…) are automatically converted to 234… format."
                  )}
                </span>
              </label>

              <label className={styles.field}>
                <span className={styles.fieldLabel}>Team</span>
                <select
                  className={styles.input}
                  value={teamSelectValue}
                  onChange={(e) => setTeam(e.target.value)}
                >
                  {!isEdit && (
                    <option value="auto">
                      Auto-assign (fewest members{autoTeam ? ` → ${formatTeamName(autoTeam)}` : ""})
                    </option>
                  )}
                  {isEdit && !team && teamOptions.length > 0 && (
                    <option value="">Unassigned — choose a team</option>
                  )}
                  {teamOptions.map((t) => {
                    const count = teamCounts.get(normalizeTeamName(t)) || 0;
                    return (
                      <option key={t} value={t}>
                        {formatTeamName(t)} ({count} member{count === 1 ? "" : "s"})
                      </option>
                    );
                  })}
                </select>
                {isEdit && !teamOptions.length && <span className={styles.hint}>No teams available.</span>}
              </label>

              {isEdit && (
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Status</span>
                  <select
                    className={styles.input}
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    {statusOptions.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {totalDays > 0 && isEdit && (
                <p className={styles.modalNote}>
                  Reading progress is tracked automatically from daily check-ins
                  ({member?.daysRead || 0} of {totalDays} days so far).
                </p>
              )}
            </div>
          </div>

          <div className="modal-footer-responsive">
            <button
              type="button"
              className={styles.btn}
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={`${styles.btn} ${styles.btnPrimary}`}
              disabled={submitting}
            >
              {submitting ? <Loader2 size={14} className={styles.spin} /> : null}
              {isEdit ? "Save changes" : "Add member"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
