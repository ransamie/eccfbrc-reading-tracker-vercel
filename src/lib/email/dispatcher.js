import { checkQuota, incrementQuota } from "@/lib/email/quotaTracker";
import { sendViaProvider, EMAIL_PROVIDERS } from "@/lib/email/providers";

/**
 * Sends an email trying providers in priority order.
 * - Tries the primary provider (Resend) first.
 * - If the quota is exhausted or the provider returns a 429/403,
   it automatically falls back to the next configured provider.
 * - On success, increments that provider's sent‑today counter.
 *
 * @param {{ template: any, variables: object, to: string }} obj
 *   template – email template object with .subject and .body (HTML)
 *   variables – mapping of token names to values (e.g. { name, email })
 *   to – recipient email address
 * @returns {{ success: boolean, provider: string }} on success
 * @throws {Error} if all providers are exhausted
 */
export async function sendEmailWithFallback({ template, variables, to }) {
  // Build the ordered list: primary first, then fallbacks preserving order
  const providers = [EMAIL_PROVIDERS.resend, ...Object.values(EMAIL_PROVIDERS).filter((p) => p.status === "fallback")];

  let lastError = null;

  for (const provider of providers) {
    // 1️⃣ Check quota
    const { allowed, remaining, exhausted } = await checkQuota(provider.name);
    if (!allowed || exhausted) {
      console.log(`${provider.name} quota exhausted (remaining=${remaining}/${EMAIL_PROVIDERS[provider.name]?.quota?.daily}), trying next provider...`);
      lastError = new Error(`${provider.name} quota exhausted`);
      continue;
    }

    // 2️⃣ Reserve the quota (increment before send so we don’t double‑count if the send fails later)
    await incrementQuota(provider.name);

    try {
      // 3️⃣ Send via this provider’s adapter
      const result = await sendViaProvider(provider, template, variables, to);

      console.log(`${provider.name} sent email successfully to ${to}`);
      return { success: true, provider: provider.name };
    } catch (error) {
      // 4️⃣ Send failed – roll back the quota increment so the count isn’t inflated
      // (optional: you could keep the increment even on failure, depending on policy)
      const rollbackKey = provider.name.toUpperCase() + "_SENT_TODAY";
      // Simple rollback: decrement by 1 (safe because we just incremented)
      try {
        await decrementQuotaRollback(provider.name);
      } catch (e) {
        console.warn("Quota rollback failed:", e.message);
      }

      console.log(`${provider.name} send failed: ${error.message}, trying next provider...`);
      lastError = error;
      continue;
    }
  }

  // All providers failed
  throw new Error(`All email providers exhausted. Last error: ${lastError ? lastError.message : "unknown"}`);
}

/**
 * Small helper to decrement the sent‑today counter (rollback).
 * Used when a provider’s send fails after we already incremented.
 */
async function decrementQuotaRollback(providerName) {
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

// Export the config for use by other modules if needed
export { EMAIL_PROVIDERS };