import { NextResponse } from "next/server";
import {
  fetchGlobalData,
  getActiveLeadersSheet,
  getActiveTrackerSheet,
  getDatabase,
  invalidateCache,
} from "@/lib/googleSheets";
import { syncTeamsToRegistrations } from "@/lib/registrations/sheets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MEMBER_STATUSES = ["Active", "Evicted", "Left", "Declined", "Inactive"];

const normalizeTeamName = (name) =>
  String(name || "")
    .replace(/[^\x00-\x7F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

// Mirrors the sanitizer used by /api/update so phone numbers stay pure digits
// (and Google Sheets never treats them as formulas).
function sanitizePhone(value) {
  if (value === null || value === undefined) return "";
  let text = String(value).trim();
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

function canonicalStatus(value) {
  const raw = String(value || "").trim();
  if (!raw) return "Active";
  const match = MEMBER_STATUSES.find((s) => s.toLowerCase() === raw.toLowerCase());
  return match || raw;
}

function normalizeStatusInput(value) {
  return MEMBER_STATUSES.find((s) => s.toLowerCase() === String(value || "").trim().toLowerCase()) || null;
}

function fail(error, status = 400) {
  return NextResponse.json({ ok: false, error }, { status });
}

// Loads the active tracker sheet (respects the globally active edition) and,
// when asked, makes sure the columns the manager writes to exist.
async function loadTrackerSheet(db, { ensureHeaders = false } = {}) {
  const sheet = await getActiveTrackerSheet(db);
  if (!sheet) return null;
  await sheet.loadHeaderRow();
  if (!ensureHeaders) return sheet;

  const headers = [...(sheet.headerValues || [])];
  const required = ["Team_Name", "Member_Name", "WhatsApp_Number", "Status", "System_ID"];
  const missing = required.filter((h) => !headers.includes(h));
  if (missing.length) {
    const next = [...headers, ...missing];
    if (next.length > sheet.columnCount) {
      await sheet.resize({ rowCount: sheet.rowCount, columnCount: next.length + 5 });
    }
    await sheet.setHeaderRow(next);
    await sheet.loadHeaderRow();
  }
  return sheet;
}

function countDaysRead(row) {
  const raw = row.toObject();
  let count = 0;
  for (const key of Object.keys(raw)) {
    if (/^Day_\d+$/i.test(key) && String(raw[key] || "").trim().toUpperCase() === "TRUE") {
      count += 1;
    }
  }
  return count;
}

function rowToMember(row, totalDays = 0) {
  const daysRead = countDaysRead(row);
  return {
    rowNumber: row.rowNumber,
    systemId: String(row.get("System_ID") || "").trim(),
    name: String(row.get("Member_Name") || "").trim(),
    phone: String(row.get("WhatsApp_Number") || "").trim(),
    team: String(row.get("Team_Name") || row.get("Team") || "").trim(),
    status: canonicalStatus(row.get("Status")),
    daysRead: totalDays > 0 ? Math.min(daysRead, totalDays) : daysRead,
  };
}

// Teams come from Team_Credentials (canonical names + PINs), validTeams and
// any team already present on the tracker. Leader names are attached for the
// team filter tooltips.
async function getTeamsMeta(db, globalData, trackerRows = []) {
  const teamMap = new Map();
  const ensureTeam = (rawName) => {
    const name = String(rawName || "").trim();
    if (!name || name.toLowerCase() === "admin") return null;
    const key = normalizeTeamName(name);
    if (!teamMap.has(key)) {
      teamMap.set(key, { name, pin: "", leaderName: "", assistantName: "" });
    }
    return teamMap.get(key);
  };

  const credsSheet = db.sheetsByTitle["Team_Credentials"];
  if (credsSheet) {
    try {
      await credsSheet.loadHeaderRow();
      const credRows = await credsSheet.getRows();
      credRows.forEach((r) => {
        const entry = ensureTeam(r.get("Team_Name") || r.get("Team"));
        if (entry) entry.pin = String(r.get("PIN") || "").trim();
      });
    } catch (err) {
      console.warn("Could not read Team_Credentials:", err?.message);
    }
  }

  (globalData?.validTeams || []).forEach((t) => ensureTeam(t));
  trackerRows.forEach((r) => ensureTeam(r.get("Team_Name") || r.get("Team")));

  const leadersSheet = await getActiveLeadersSheet(db);
  if (leadersSheet) {
    try {
      await leadersSheet.loadHeaderRow();
      const leaderRows = await leadersSheet.getRows();
      leaderRows.forEach((r) => {
        const entry = ensureTeam(r.get("Team") || r.get("Team_Name"));
        if (!entry) return;
        const role = String(r.get("Role") || "").toLowerCase();
        const person = String(r.get("Team Leader") || r.get("Name") || r.get("Member_Name") || "").trim();
        if (!person) return;
        if (role.includes("asst") || role.includes("assistant")) {
          if (!entry.assistantName) entry.assistantName = person;
        } else if (!entry.leaderName) {
          entry.leaderName = person;
        }
      });
    } catch (err) {
      console.warn("Could not read Leaders_Tracker_Data:", err?.message);
    }
  }

  return Array.from(teamMap.values()).sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" })
  );
}

// Finds a tracker row by a stable-ish reference. The row number is validated
// against the system id / phone we sent, with fallbacks so edits still land
// even if rows shifted because someone else modified the sheet.
function findMemberRow(rows, ref = {}) {
  if (!Array.isArray(rows) || !rows.length) return null;
  const refRowNumber = Number(ref.rowNumber);
  const refSystemId = String(ref.systemId || "").trim();
  const refPhone = sanitizePhone(ref.phone);

  const matches = (row) => {
    if (!row) return false;
    const sys = String(row.get("System_ID") || "").trim();
    const phone = sanitizePhone(row.get("WhatsApp_Number"));
    if (refSystemId && sys && sys !== refSystemId) return false;
    if (refPhone && phone && phone !== refPhone) return false;
    return true;
  };

  if (Number.isFinite(refRowNumber) && refRowNumber > 1) {
    const byNumber = rows.find((r) => r.rowNumber === refRowNumber);
    if (byNumber && matches(byNumber)) return byNumber;
  }
  if (refSystemId) {
    const bySys = rows.find((r) => String(r.get("System_ID") || "").trim() === refSystemId);
    if (bySys) return bySys;
  }
  if (refPhone) {
    const byPhone = rows.find((r) => sanitizePhone(r.get("WhatsApp_Number")) === refPhone);
    if (byPhone) return byPhone;
  }
  return null;
}

function nextSystemId(rows) {
  let prefix = "ECCFBRC";
  let maxSeq = 0;
  const idRegex = /^([A-Za-z0-9_-]+)-(\d+)$/;
  rows.forEach((r) => {
    const sid = String(r.get("System_ID") || "").trim();
    const m = sid.match(idRegex);
    if (m) {
      prefix = m[1];
      const num = parseInt(m[2], 10);
      if (num > maxSeq) maxSeq = num;
    }
  });
  if (maxSeq === 0) maxSeq = rows.length;
  const nextSeq = maxSeq + 1;
  const padLength = Math.max(3, String(nextSeq).length);
  return `${prefix}-${String(nextSeq).padStart(padLength, "0")}`;
}

const teamKey = (name) => normalizeTeamName(name);

export async function GET() {
  try {
    const db = await getDatabase();
    const globalData = await fetchGlobalData();
    const sheet = await loadTrackerSheet(db);
    const rows = sheet ? await sheet.getRows() : [];
    const settings = globalData?.settings || {};
    const totalDays = parseInt(settings.Total_Days || 0) || 0;

    const members = rows
      .map((row) => rowToMember(row, totalDays))
      .filter((m) => m.name || m.phone);

    const teamsRaw = await getTeamsMeta(db, globalData, rows);
    const counts = new Map();
    members.forEach((m) => {
      const key = teamKey(m.team) || "unassigned";
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    const teams = teamsRaw.map((t) => ({
      ...t,
      memberCount: counts.get(teamKey(t.name)) || 0,
    }));

    const stats = {
      total: members.length,
      active: members.filter((m) => m.status.toLowerCase() === "active").length,
      evicted: members.filter((m) => m.status.toLowerCase() === "evicted").length,
      exited: members.filter((m) => ["left", "declined"].includes(m.status.toLowerCase())).length,
      inactive: members.filter((m) => m.status.toLowerCase() === "inactive").length,
      teams: teams.length,
    };

    return NextResponse.json({
      ok: true,
      members,
      teams,
      stats,
      totalDays,
      isArchive: Boolean(globalData?.isArchive),
      edition: settings.Challenge_Edition || "",
    });
  } catch (error) {
    console.error("List members error:", error);
    return NextResponse.json({ ok: false, error: "Could not load members." }, { status: 500 });
  }
}

async function handleAdd(body) {
  const db = await getDatabase();
  const sheet = await loadTrackerSheet(db, { ensureHeaders: true });
  if (!sheet) return fail("Active Tracker sheet not found.", 404);

  const globalData = await fetchGlobalData();
  const rows = await sheet.getRows();

  const name = String(body.name || "").trim();
  if (name.length < 2) return fail("Please provide a valid member name (at least 2 characters).");

  const phone = sanitizePhone(body.phone);
  if (phone.length < 10) return fail("Please provide a valid WhatsApp phone number.");

  const duplicate = rows.find((r) => sanitizePhone(r.get("WhatsApp_Number")) === phone);
  if (duplicate) {
    const dupName = String(duplicate.get("Member_Name") || "another member").trim();
    const dupTeam = String(duplicate.get("Team_Name") || duplicate.get("Team") || "Unknown Team").trim();
    return fail(`Phone number ${phone} is already registered under ${dupName} in ${dupTeam}.`);
  }

  const teamsRaw = await getTeamsMeta(db, globalData, rows);
  let targetTeam = String(body.team || "").trim();

  if (!targetTeam || targetTeam.toLowerCase() === "auto") {
    const teamNames = teamsRaw.map((t) => t.name);
    if (!teamNames.length) {
      targetTeam = "Team 01";
    } else {
      const counts = new Map(teamNames.map((t) => [teamKey(t), 0]));
      rows.forEach((r) => {
        const key = teamKey(r.get("Team_Name") || r.get("Team"));
        if (counts.has(key)) counts.set(key, counts.get(key) + 1);
      });
      const sorted = [...teamNames].sort((a, b) => {
        const diff = (counts.get(teamKey(a)) || 0) - (counts.get(teamKey(b)) || 0);
        if (diff !== 0) return diff;
        return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
      });
      targetTeam = sorted[0];
    }
  } else {
    const match = teamsRaw.find((t) => teamKey(t.name) === teamKey(targetTeam));
    if (!match) return fail(`Team "${targetTeam}" was not found. Choose an existing team.`);
    targetTeam = match.name;
  }

  let status = "Active";
  if (body.status) {
    const normalized = normalizeStatusInput(body.status);
    if (!normalized) return fail(`Status must be one of: ${MEMBER_STATUSES.join(", ")}.`);
    status = normalized;
  }

  const systemId = nextSystemId(rows);
  const added = await sheet.addRow({
    Team_Name: targetTeam,
    Member_Name: name,
    WhatsApp_Number: phone,
    Status: status,
    System_ID: systemId,
  });

  invalidateCache();
  await syncTeamsToRegistrations([{ phone, team: targetTeam }]).catch((err) =>
    console.warn("Registration team sync failed:", err?.message)
  );

  return NextResponse.json({
    ok: true,
    member: {
      rowNumber: added?.rowNumber,
      systemId,
      name,
      phone,
      team: targetTeam,
      status,
      daysRead: 0,
    },
    message: `Added ${name} to ${targetTeam} (${systemId}).`,
  });
}

async function handleUpdate(body) {
  const db = await getDatabase();
  const sheet = await loadTrackerSheet(db, { ensureHeaders: true });
  if (!sheet) return fail("Active Tracker sheet not found.", 404);

  const globalData = await fetchGlobalData();
  const rows = await sheet.getRows();
  const row = findMemberRow(rows, body.ref || {});
  if (!row) return fail("Member not found. Refresh the list and try again.", 404);

  const patch = body.patch && typeof body.patch === "object" ? body.patch : {};
  const totalDays = parseInt(globalData?.settings?.Total_Days || 0) || 0;

  const currentName = String(row.get("Member_Name") || "").trim();
  const currentPhone = sanitizePhone(row.get("WhatsApp_Number"));
  const currentTeam = String(row.get("Team_Name") || row.get("Team") || "").trim();
  const currentStatus = canonicalStatus(row.get("Status"));

  let nextName = currentName;
  let nextPhone = currentPhone;
  let nextTeam = currentTeam;
  let nextStatus = currentStatus;

  if ("name" in patch) {
    const clean = String(patch.name || "").trim();
    if (clean.length < 2) return fail("Member name must be at least 2 characters.");
    nextName = clean;
  }

  if ("phone" in patch) {
    const cleanPhone = sanitizePhone(patch.phone);
    if (cleanPhone.length < 10) return fail("Please provide a valid WhatsApp phone number.");
    if (cleanPhone !== currentPhone) {
      const duplicate = rows.find(
        (r) => r.rowNumber !== row.rowNumber && sanitizePhone(r.get("WhatsApp_Number")) === cleanPhone
      );
      if (duplicate) {
        const dupName = String(duplicate.get("Member_Name") || "another member").trim();
        const dupTeam = String(duplicate.get("Team_Name") || duplicate.get("Team") || "Unknown Team").trim();
        return fail(`Phone number ${cleanPhone} is already registered under ${dupName} in ${dupTeam}.`);
      }
    }
    nextPhone = cleanPhone;
  }

  if ("team" in patch) {
    const wanted = String(patch.team || "").trim();
    if (!wanted) return fail("Please choose a team.");
    const teamsRaw = await getTeamsMeta(db, globalData, rows);
    const match = teamsRaw.find((t) => teamKey(t.name) === teamKey(wanted));
    if (!match) return fail(`Team "${wanted}" was not found. Choose an existing team.`);
    nextTeam = match.name;
  }

  if ("status" in patch) {
    const normalized = normalizeStatusInput(patch.status);
    if (!normalized) return fail(`Status must be one of: ${MEMBER_STATUSES.join(", ")}.`);
    nextStatus = normalized;
  }

  let changed = false;
  if (nextName !== currentName) {
    row.set("Member_Name", nextName);
    changed = true;
  }
  if (nextPhone !== currentPhone) {
    row.set("WhatsApp_Number", nextPhone);
    changed = true;
  }
  if (nextTeam !== currentTeam) {
    row.set("Team_Name", nextTeam);
    changed = true;
  }
  if (nextStatus !== currentStatus) {
    row.set("Status", nextStatus);
    changed = true;
  }

  if (changed) {
    await row.save();
    invalidateCache();

    if (nextTeam !== currentTeam || nextPhone !== currentPhone) {
      const pairs = [];
      if (nextPhone) pairs.push({ phone: nextPhone, team: nextTeam });
      if (currentPhone && currentPhone !== nextPhone) pairs.push({ phone: currentPhone, team: nextTeam });
      await syncTeamsToRegistrations(pairs).catch((err) =>
        console.warn("Registration team sync failed:", err?.message)
      );
    }
  }

  return NextResponse.json({
    ok: true,
    member: rowToMember(row, totalDays),
    changed,
  });
}

async function handleBulk(body) {
  const db = await getDatabase();
  const sheet = await loadTrackerSheet(db, { ensureHeaders: true });
  if (!sheet) return fail("Active Tracker sheet not found.", 404);

  const refs = Array.isArray(body.refs) ? body.refs : [];
  if (!refs.length) return fail("Select at least one member.");

  const patch = body.patch && typeof body.patch === "object" ? body.patch : {};
  const hasTeam = "team" in patch;
  const hasStatus = "status" in patch;
  if (!hasTeam && !hasStatus) return fail("Nothing to update.");

  const globalData = await fetchGlobalData();
  const rows = await sheet.getRows();

  let teamValue = null;
  if (hasTeam) {
    const teamsRaw = await getTeamsMeta(db, globalData, rows);
    const match = teamsRaw.find((t) => teamKey(t.name) === teamKey(patch.team));
    if (!match) return fail(`Team "${patch.team}" was not found. Choose an existing team.`);
    teamValue = match.name;
  }

  let statusValue = null;
  if (hasStatus) {
    statusValue = normalizeStatusInput(patch.status);
    if (!statusValue) return fail(`Status must be one of: ${MEMBER_STATUSES.join(", ")}.`);
  }

  const targets = [];
  const seen = new Set();
  for (const ref of refs) {
    const row = findMemberRow(rows, ref);
    if (!row || seen.has(row.rowNumber)) continue;
    seen.add(row.rowNumber);
    targets.push(row);
  }
  if (!targets.length) return fail("No matching members found. Refresh the list and try again.", 404);

  const headers = [...sheet.headerValues];
  const teamCol = headers.includes("Team_Name") ? headers.indexOf("Team_Name") : headers.indexOf("Team");
  const statusCol = headers.indexOf("Status");
  if (hasTeam && teamCol < 0) return fail("Tracker sheet is missing the Team column.");
  if (hasStatus && statusCol < 0) return fail("Tracker sheet is missing the Status column.");

  // Batch-write through the cell API so large re-assignments finish in one
  // request instead of one Sheets call per member. Only load the columns up to
  // the last one we touch (not the potentially hundreds of Day_N columns).
  const maxRowNumber = Math.max(...targets.map((r) => r.rowNumber));
  const lastCol = Math.max(teamCol + 1, statusCol + 1, 1);
  await sheet.loadCells({
    startRowIndex: 1,
    endRowIndex: maxRowNumber,
    startColumnIndex: 0,
    endColumnIndex: Math.min(lastCol, sheet.columnCount),
  });

  const teamPairs = [];
  let updated = 0;
  for (const row of targets) {
    const rIdx = row.rowNumber - 1;
    let rowChanged = false;

    if (hasTeam && teamCol >= 0) {
      const cell = sheet.getCell(rIdx, teamCol);
      if (String(cell.value || "").trim() !== teamValue) {
        cell.value = teamValue;
        rowChanged = true;
      }
      const phone = sanitizePhone(row.get("WhatsApp_Number"));
      if (phone) teamPairs.push({ phone, team: teamValue });
    }
    if (hasStatus && statusCol >= 0) {
      const cell = sheet.getCell(rIdx, statusCol);
      if (canonicalStatus(cell.value) !== statusValue) {
        cell.value = statusValue;
        rowChanged = true;
      }
    }
    if (rowChanged) updated += 1;
  }

  if (updated > 0) {
    await sheet.saveUpdatedCells();
    invalidateCache();
  }

  if (hasTeam && teamPairs.length) {
    await syncTeamsToRegistrations(teamPairs).catch((err) =>
      console.warn("Registration team sync failed:", err?.message)
    );
  }

  return NextResponse.json({
    ok: true,
    updated,
    total: targets.length,
    message: `Updated ${updated} of ${targets.length} member${targets.length === 1 ? "" : "s"}.`,
  });
}

async function handleDelete(body) {
  const db = await getDatabase();
  const sheet = await loadTrackerSheet(db, { ensureHeaders: true });
  if (!sheet) return fail("Active Tracker sheet not found.", 404);

  const rows = await sheet.getRows();
  const row = findMemberRow(rows, body.ref || {});
  if (!row) return fail("Member not found. Refresh the list and try again.", 404);

  const name = String(row.get("Member_Name") || "").trim();
  await row.delete();
  invalidateCache();
  return NextResponse.json({ ok: true, deleted: name, message: `${name || "Member"} removed from the roster.` });
}

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || "").trim();

    if (action === "add") return await handleAdd(body);
    if (action === "update") return await handleUpdate(body);
    if (action === "bulk") return await handleBulk(body);
    if (action === "delete") return await handleDelete(body);

    return fail("Unknown action.");
  } catch (error) {
    console.error("Member action error:", error);
    return NextResponse.json(
      { ok: false, error: `Could not save changes: ${error.message}` },
      { status: 500 }
    );
  }
}
