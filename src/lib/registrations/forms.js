import { getDatabase } from "@/lib/googleSheets";
import { normalizeSchema } from "./formSchema";
import { normalizeEmailTemplates } from "./emailTemplates";

const SHEET_TITLE = "Registration_Form";
const HEADERS = ["Form_ID", "Form_JSON", "Updated_At"];
const FORM_ROW_ID = "default";
const EMAIL_TEMPLATES_ROW_ID = "email_templates";

async function getFormSheet({ create = false } = {}) {
  const db = await getDatabase();
  let sheet = db.sheetsByTitle[SHEET_TITLE];
  if (!sheet && create) {
    sheet = await db.addSheet({ title: SHEET_TITLE, headerValues: HEADERS });
  } else if (sheet) {
    await sheet.loadHeaderRow().catch(() => {});
  }
  return sheet;
}

async function readRowJson(id) {
  const sheet = await getFormSheet();
  if (!sheet) return null;
  const rows = await sheet.getRows();
  const row = rows.find(r => r.get("Form_ID") === id);
  if (!row) return null;
  return JSON.parse(row.get("Form_JSON") || "null");
}

async function writeRowJson(id, data) {
  const sheet = await getFormSheet({ create: true });
  const rows = await sheet.getRows();
  const row = rows.find(r => r.get("Form_ID") === id);
  const json = JSON.stringify(data);
  const now = new Date().toISOString();
  if (row) {
    row.set("Form_JSON", json);
    row.set("Updated_At", now);
    await row.save();
  } else {
    await sheet.addRow({ Form_ID: id, Form_JSON: json, Updated_At: now });
  }
}

export async function getFormSchema() {
  try {
    const sheet = await getFormSheet();
    if (!sheet) return normalizeSchema(null);
    const rows = await sheet.getRows();
    const row = rows.find(r => r.get("Form_ID") === FORM_ROW_ID)
      || rows.find(r => r.get("Form_ID") !== EMAIL_TEMPLATES_ROW_ID);
    if (!row) return normalizeSchema(null);
    return normalizeSchema(JSON.parse(row.get("Form_JSON") || "null"));
  } catch (error) {
    console.error("Read registration form schema failed:", error);
    return normalizeSchema(null);
  }
}

export async function saveFormSchema(schema) {
  const normalized = normalizeSchema(schema);
  await writeRowJson(FORM_ROW_ID, normalized);
  return normalized;
}

export async function getEmailTemplates() {
  try {
    const raw = await readRowJson(EMAIL_TEMPLATES_ROW_ID);
    return normalizeEmailTemplates(raw);
  } catch (error) {
    console.error("Read email templates failed:", error);
    return normalizeEmailTemplates(null);
  }
}

export async function saveEmailTemplates(templates) {
  const normalized = normalizeEmailTemplates(templates);
  await writeRowJson(EMAIL_TEMPLATES_ROW_ID, normalized);
  return normalized;
}
