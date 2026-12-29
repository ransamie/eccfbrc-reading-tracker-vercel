import { getDatabase } from "@/lib/googleSheets";
import { EMAIL_PROVIDERS } from "@/lib/email/providers";

/**
 * Checks the daily quota for a given provider by reading
 * the corresponding rows in the Global_Settings sheet.
 *
 * Returns { allowed, remaining, exhausted }.
 * If the sheet or rows are missing, it defaults to allowing the send
 * so that the existing flow is not broken.
 */
export async function checkQuota(providerName) {
  const db = await getDatabase();
  const sheet = db.sheetsByTitle["Global_Settings"];
  if (!sheet) {
    // No sheet → allow send (existing behaviour preserved)
    const quota = EMAIL_PROVIDERS[providerName]?.quota?.daily;
    return quota !== undefined ? { allowed: true, remaining: quota } : { allowed: true, remaining: undefined };
  }

  await sheet.loadHeaderRow();
  const rows = await sheet.getRows();

  // Find the quota row (e.g. RESEND_QUOTA_DAILY)
  const quotaRow = rows.find((r) => r.get("Setting_Key") === `${providerName.toUpperCase()}_QUOTA_DAILY`);
  if (!quotaRow) {
    // No quota defined → allow
    const quota = EMAIL_PROVIDERS[providerName]?.quota?.daily;
    return quota !== undefined ? { allowed: true, remaining: quota } : { allowed: true, remaining: undefined };
  }

  const quota = parseInt(quotaRow.get("Setting_Value") || "0");

  // Find the sent-today row (e.g. RESEND_SENT_TODAY)
  const sentKey = `${providerName.toUpperCase()}_SENT_TODAY`;
  const sentRow = rows.find((r) => r.get("Setting_Key") === sentKey);
  const sentToday = sentRow ? parseInt(sentRow.get("Setting_Value") || "0") : 0;

  const remaining = quota - sentToday;
  if (sentToday >= quota) {
    return { allowed: false, remaining: 0, exhausted: true };
  }
  return { allowed: true, remaining };
}

/**
 * Increments the sent‑today counter for a provider in the
 * Global_Settings sheet.  Call this after a successful send.
 */
export async function incrementQuota(providerName) {
  const db = await getDatabase();
  const sheet = db.sheetsByTitle["Global_Settings"];
  if (!sheet) return;

  await sheet.loadHeaderRow();
  const rows = await sheet.getRows();

  const sentKey = `${providerName.toUpperCase()}_SENT_TODAY`;
  const sentIndex = rows.findIndex((r) => r.get("Setting_Key") === sentKey);
  let sentRow = rows[sentIndex];

  if (sentIndex === -1) {
    // Add new row if it does not exist yet
    await sheet.addRow({
      Setting_Key: sentKey,
      Setting_Value: "1",
    });
  } else {
    const current = parseInt(sentRow.get("Setting_Value") || "0");
    // setRow expects a row index (number), not a row object
    await sheet.setRow(sentIndex + 1, {
      Setting_Key: sentKey,
      Setting_Value: String(current + 1),
    });
  }
}

/**
 * Decrements the sent‑today counter for a provider in the
 * Global_Settings sheet.  Call this when a provider's send fails
 * after we already incremented the counter (rollback).
 */
export async function decrementQuotaRollback(providerName) {
  const db = await getDatabase();
  const sheet = db.sheetsByTitle["Global_Settings"];
  if (!sheet) return;

  await sheet.loadHeaderRow();
  const rows = await sheet.getRows();

  const sentKey = `${providerName.toUpperCase()}_SENT_TODAY`;
  const sentIndex = rows.findIndex((r) => r.get("Setting_Key") === sentKey);
  if (sentIndex === -1) return; // no row to roll back

  const sentRow = rows[sentIndex];
  const current = parseInt(sentRow.get("Setting_Value") || "0");
  if (current <= 0) return; // nothing to roll back

  // setRow expects a 1-based row index (number), not a row object
  await sheet.setRow(sentIndex + 1, {
    Setting_Key: sentKey,
    Setting_Value: String(current - 1),
  });
}

// Helper: look up the daily quota value from the config (useful for UI)
export function getProviderQuota(providerName) {
  return EMAIL_PROVIDERS[providerName]?.quota?.daily;
}

// (No re‑export – the dispatcher imports directly from providers.js)