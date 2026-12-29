import { getDatabase } from "@/lib/googleSheets";
import { EMAIL_PROVIDERS } from "@/lib/email/providers";

const CACHE_TTL_MS = 60_000;
let settingsCache = {
  fetchedAt: 0,
  sheet: null,
  rows: null,
};

async function getGlobalSettingsRows() {
  const now = Date.now();
  if (settingsCache.rows && now - settingsCache.fetchedAt < CACHE_TTL_MS) {
    return settingsCache;
  }
  const db = await getDatabase();
  const sheet = db.sheetsByTitle["Global_Settings"];
  if (!sheet) {
    settingsCache = { fetchedAt: now, sheet: null, rows: null };
    return settingsCache;
  }
  await sheet.loadHeaderRow();
  const rows = await sheet.getRows();
  settingsCache = { fetchedAt: now, sheet, rows };
  return settingsCache;
}

/**
 * Checks the daily quota for a given provider by reading
 * the corresponding rows in the Global_Settings sheet.
 *
 * Returns { allowed, remaining, exhausted }.
 * If the sheet or rows are missing, it defaults to allowing the send
 * so that the existing flow is not broken.
 */
export async function checkQuota(providerName) {
  const { sheet, rows } = await getGlobalSettingsRows();
  if (!sheet || !rows) {
    // No sheet → allow send (existing behaviour preserved)
    const quota = EMAIL_PROVIDERS[providerName]?.quota?.daily;
    return quota !== undefined ? { allowed: true, remaining: quota } : { allowed: true, remaining: undefined };
  }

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
  const { sheet, rows } = await getGlobalSettingsRows();
  if (!sheet || !rows) return;

  const sentKey = `${providerName.toUpperCase()}_SENT_TODAY`;
  const sentIndex = rows.findIndex((r) => r.get("Setting_Key") === sentKey);
  let sentRow = rows[sentIndex];

  if (sentIndex === -1) {
    // Add new row if it does not exist yet
    const newRow = await sheet.addRow({
      Setting_Key: sentKey,
      Setting_Value: "1",
    });
    rows.push(newRow);
  } else {
    const current = parseInt(sentRow.get("Setting_Value") || "0");
    sentRow.set("Setting_Key", sentKey);
    sentRow.set("Setting_Value", String(current + 1));
    await sentRow.save();
  }
}

/**
 * Decrements the sent‑today counter for a provider in the
 * Global_Settings sheet.  Call this when a provider's send fails
 * after we already incremented the counter (rollback).
 */
export async function decrementQuotaRollback(providerName) {
  const { sheet, rows } = await getGlobalSettingsRows();
  if (!sheet || !rows) return;

  const sentKey = `${providerName.toUpperCase()}_SENT_TODAY`;
  const sentIndex = rows.findIndex((r) => r.get("Setting_Key") === sentKey);
  if (sentIndex === -1) return; // no row to roll back

  const sentRow = rows[sentIndex];
  const current = parseInt(sentRow.get("Setting_Value") || "0");
  if (current <= 0) return; // nothing to roll back

  sentRow.set("Setting_Key", sentKey);
  sentRow.set("Setting_Value", String(current - 1));
  await sentRow.save();
}

// Helper: look up the daily quota value from the config (useful for UI)
export function getProviderQuota(providerName) {
  return EMAIL_PROVIDERS[providerName]?.quota?.daily;
}

// (No re‑export – the dispatcher imports directly from providers.js)