import { getDatabase } from "@/lib/googleSheets";

const SHEET_TITLE = "Registrations";
const HEADERS = [
  "Registration_ID",
  "Timestamp",
  "Name",
  "Email",
  "Phone",
  "Team",
  "Role",
  "Status",
  "Email_Status",
  "Welcome_Sent_At",
  "Last_Email_At",
  "Reminder_Count",
  "Opened_At",
  "Open_Count",
  "Unsubscribed",
  "Notes",
  "Form_Data",
];

export async function getRegistrationsSheet() {
  const db = await getDatabase();
  let sheet = db.sheetsByTitle[SHEET_TITLE];
  if (!sheet) {
    sheet = await db.addSheet({ title: SHEET_TITLE, headerValues: HEADERS });
  } else {
    await sheet.loadHeaderRow().catch(() => { });
    // Ensure all expected headers exist on older sheets (e.g. Form_Data, Open_Count, Opened_At).
    if (sheet.headerValues?.length) {
      const missing = HEADERS.filter(h => !sheet.headerValues.includes(h));
      if (missing.length) {
        await sheet.setHeaderRow([...sheet.headerValues, ...missing]).catch(() => { });
      }
    }
  }
  return sheet;
}

export const REGISTRATION_ROLES = ["Member", "Team Leader", "Assistant Leader"];

export function normalizeRole(value) {
  const raw = String(value || "").trim().toLowerCase();
  if (["team leader", "teamleader", "leader"].includes(raw)) return "Team Leader";
  if (["assistant leader", "assistant", "assistantleader"].includes(raw)) return "Assistant Leader";
  return "Member";
}

function rowToRegistration(row) {
  let formData = {};
  try {
    formData = JSON.parse(row.get("Form_Data") || "{}") || {};
  } catch {
    formData = {};
  }
  return {
    id: row.get("Registration_ID") || "",
    timestamp: row.get("Timestamp") || "",
    name: row.get("Name") || "",
    email: row.get("Email") || "",
    phone: row.get("Phone") || "",
    team: row.get("Team") || "",
    role: normalizeRole(row.get("Role")),
    status: row.get("Status") || "Active",
    emailStatus: row.get("Email_Status") || "",
    welcomeSentAt: row.get("Welcome_Sent_At") || "",
    lastEmailAt: row.get("Last_Email_At") || "",
    reminderCount: Number(row.get("Reminder_Count") || 0),
    openedAt: row.get("Opened_At") || "",
    openCount: Number(row.get("Open_Count") || 0),
    unsubscribed: String(row.get("Unsubscribed") || "").toUpperCase() === "TRUE",
    notes: row.get("Notes") || "",
    formData,
  };
}

const FIELD_MAP = {
  name: "Name",
  email: "Email",
  phone: "Phone",
  team: "Team",
  role: "Role",
  status: "Status",
  emailStatus: "Email_Status",
  welcomeSentAt: "Welcome_Sent_At",
  lastEmailAt: "Last_Email_At",
  reminderCount: "Reminder_Count",
  openedAt: "Opened_At",
  openCount: "Open_Count",
  unsubscribed: "Unsubscribed",
  notes: "Notes",
  formData: "Form_Data",
};

export function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

export function normalizePhone(value) {
  const digits = String(value || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 11 && digits.startsWith("0")) return "234" + digits.slice(1);
  if (digits.length === 10 && /^[789]/.test(digits)) return "234" + digits;
  return digits;
}

export async function listRegistrations() {
  const sheet = await getRegistrationsSheet();
  const rows = await sheet.getRows();
  return rows.map(rowToRegistration).filter(r => r.id);
}

export async function findRegistration({ email, phone }) {
  const wantedEmail = normalizeEmail(email);
  const wantedPhone = normalizePhone(phone);
  const all = await listRegistrations();
  return all.find(r => (wantedEmail && normalizeEmail(r.email) === wantedEmail) || (wantedPhone && normalizePhone(r.phone) === wantedPhone)) || null;
}

export async function getRegistrationById(id) {
  const all = await listRegistrations();
  return all.find(r => r.id === id) || null;
}

export async function createRegistration({ name, email, phone, team = "", role = "Member", source = "web", formData = {} }) {
  const sheet = await getRegistrationsSheet();
  const id = `reg_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const now = new Date().toISOString();
  await sheet.addRow({
    Registration_ID: id,
    Timestamp: now,
    Name: name,
    Email: normalizeEmail(email),
    Phone: normalizePhone(phone),
    Team: team,
    Role: normalizeRole(role),
    Status: "Active",
    Email_Status: "Pending welcome",
    Welcome_Sent_At: "",
    Last_Email_At: "",
    Reminder_Count: 0,
    Opened_At: "",
    Open_Count: 0,
    Unsubscribed: "FALSE",
    Notes: source,
    Form_Data: JSON.stringify(formData || {}),
  });
  return getRegistrationById(id);
}

export async function updateSheetRow(rowObject, patch) {
  if (!rowObject) return null;
  for (const [key, value] of Object.entries(patch)) {
    const column = FIELD_MAP[key];
    if (!column) continue;
    if (key === "formData" && value && typeof value === "object") rowObject.set(column, JSON.stringify(value));
    else if (key === "role") rowObject.set(column, normalizeRole(value));
    else rowObject.set(column, value);
  }
  await rowObject.save();
  return rowToRegistration(rowObject);
}

export async function updateRegistration(id, patch) {
  const sheet = await getRegistrationsSheet();
  const rows = await sheet.getRows();
  const row = rows.find(r => r.get("Registration_ID") === id);
  return updateSheetRow(row, patch); // null if the row isn't found
}


export async function updateRegistrationsBatch(rows, updates = []) {
  const byId = new Map(updates.map(u => [u.id, u.patch]));
  let rowsToSave = [];
  for (const row of rows) {
    const patch = byId.get(row.get("Registration_ID"));
    if (!patch) continue;
    for (const [key, value] of Object.entries(patch)) {
      const column = FIELD_MAP[key];
      if (!column) continue;
      if (key === "formData" && value && typeof value === "object") row.set(column, JSON.stringify(value));
      else if (key === "role") row.set(column, normalizeRole(value));
      else row.set(column, value);
    }
    await row.save();
  }
}

export async function deleteRegistration(id) {
  const sheet = await getRegistrationsSheet();
  const rows = await sheet.getRows();
  const row = rows.find(r => r.get("Registration_ID") === id);
  if (!row) return false;
  await row.delete();
  return true;
}

export async function recordOpen(id) {
  const sheet = await getRegistrationsSheet();
  const rows = await sheet.getRows();
  const row = rows.find(r => r.get("Registration_ID") === id);
  if (!row) return false;
  const now = new Date().toISOString();
  if (!row.get("Opened_At")) row.set("Opened_At", now);
  row.set("Open_Count", Number(row.get("Open_Count") || 0) + 1);
  await row.save();
  return true;
}

// Tags registrations with the team they were placed in when a new reading is
// launched, so they are not offered for import into the next edition again.
// assignments: [{ id, team }]
export async function assignRegistrations(assignments = []) {
  const wanted = new Map(
    assignments
      .filter(a => a && a.id)
      .map(a => [String(a.id), String(a.team || "")])
  );
  if (!wanted.size) return 0;

  const sheet = await getRegistrationsSheet();
  const rows = await sheet.getRows();
  let updated = 0;
  for (const row of rows) {
    const id = row.get("Registration_ID");
    if (!wanted.has(id)) continue;
    const team = wanted.get(id);
    if (row.get("Team") !== team) {
      row.set("Team", team);
      await row.save();
      updated += 1;
    }
  }
  return updated;
}

// Syncs Team assignments from the active Tracker sheet back to the Registrations sheet.
// This ensures the Registrations admin page always reflects the current team membership.
export async function syncTeamsFromTracker() {
  const db = await getDatabase();
  const trackerSheet = db.sheetsByTitle["Tracker_Data"];
  if (!trackerSheet) return 0;
  await trackerSheet.loadHeaderRow();
  const trackerRows = await trackerSheet.getRows();
  const regSheet = db.sheetsByTitle["Registrations"];
  if (!regSheet) return 0;
  await regSheet.loadHeaderRow();
  const regRows = await regSheet.getRows();
  let synced = 0;
  for (const trackerRow of trackerRows) {
    const twPhone = String(trackerRow.get("WhatsApp_Number") || "").trim();
    if (!twPhone) continue;
    const normTwPhone = normalizePhone(twPhone);
    for (const regRow of regRows) {
      const regPhone = String(regRow.get("Phone") || "").trim();
      if (normalizePhone(regPhone) === normTwPhone) {
        const newTeam = String(
          trackerRow.get("Team_Name") || trackerRow.get("Team") || ""
        ).trim();
        const currentTeam = String(regRow.get("Team") || "").trim();
        if (currentTeam !== newTeam) {
          regRow.set("Team", newTeam);
          await regRow.save();
          synced++;
        }
        break; // one registration per phone
      }
    }
  }
  return synced;
}

// Updates the Team column on matching Registrations rows (matched by phone).
// Used when an admin reassigns a member's team from the Members manager.
// pairs: [{ phone, team }]
export async function syncTeamsToRegistrations(pairs = []) {
  const byPhone = new Map();
  for (const pair of pairs) {
    const norm = normalizePhone(pair?.phone);
    if (norm && pair?.team !== undefined) byPhone.set(norm, String(pair.team || "").trim());
  }
  if (!byPhone.size) return 0;
  const sheet = await getRegistrationsSheet();
  const rows = await sheet.getRows();
  let updated = 0;
  for (const row of rows) {
    const norm = normalizePhone(row.get("Phone"));
    if (!norm || !byPhone.has(norm)) continue;
    const team = byPhone.get(norm);
    if (String(row.get("Team") || "").trim() !== team) {
      row.set("Team", team);
      await row.save();
      updated += 1;
    }
  }
  return updated;
}

// Reads only Global_Settings \u2014 cheap enough to call from public routes.
export async function getPublicSettings() {
  const db = await getDatabase();
  const sheet = db.sheetsByTitle["Global_Settings"];
  if (!sheet) return {};
  const rows = await sheet.getRows();
  const settings = {};
  rows.forEach(row => {
    const key = row.get("Setting_Key");
    if (key) settings[key] = row.get("Setting_Value");
  });
  return settings;
}
