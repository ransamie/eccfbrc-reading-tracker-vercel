import { getDatabase } from "@/lib/googleSheets";
import { normalizeSchema } from "./formSchema";

const SHEET_TITLE = "Registration_Form";
const HEADERS = ["Form_ID", "Form_JSON", "Updated_At"];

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

export async function getFormSchema() {
  try {
    const sheet = await getFormSheet();
    if (!sheet) return normalizeSchema(null);
    const rows = await sheet.getRows();
    const row = rows.find(r => r.get("Form_ID") === "default") || rows[0];
    if (!row) return normalizeSchema(null);
    return normalizeSchema(JSON.parse(row.get("Form_JSON") || "null"));
  } catch (error) {
    console.error("Read registration form schema failed:", error);
    return normalizeSchema(null);
  }
}

export async function saveFormSchema(schema) {
  const normalized = normalizeSchema(schema);
  const sheet = await getFormSheet({ create: true });
  const rows = await sheet.getRows();
  const row = rows.find(r => r.get("Form_ID") === "default");
  const json = JSON.stringify(normalized);
  const now = new Date().toISOString();
  if (row) {
    row.set("Form_JSON", json);
    row.set("Updated_At", now);
    await row.save();
  } else {
    await sheet.addRow({ Form_ID: "default", Form_JSON: json, Updated_At: now });
  }
  return normalized;
}
