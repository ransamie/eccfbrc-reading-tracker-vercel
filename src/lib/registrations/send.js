import { signToken } from "@/lib/email/tracking";
import { reminderEmail, welcomeEmail } from "@/lib/email/templates";
import { DEFAULT_EMAIL_TEMPLATES, normalizeEmailTemplates } from "./emailTemplates";
import { getRegistrationsSheet, updateSheetRow } from "./sheets";
import { sendEmailWithFallback } from "@/lib/email/dispatcher";

export function appBaseUrl(origin) {
  return String(process.env.NEXT_PUBLIC_APP_URL || origin || "").replace(/\/$/, "");
}

// Builds the email template (unchanged logic)
function buildTemplate(kind, registration, settings, formEdition, copy, message) {
  const challengeName = settings.Challenge_Name || "ECCF Bible Reading Challenge";
  const edition = (formEdition !== undefined ? formEdition : settings.Challenge_Edition) || "";

  const trackingUrl = `${appBaseUrl(process.env.NEXT_PUBLIC_APP_URL || "")}/api/email/open/${signToken(registration.id)}`;

  if (kind === "reminder") {
    return reminderEmail({
      name: registration.name,
      edition,
      challengeName,
      trackingUrl,
      message: message,
      template: copy.reminder,
    });
  }
  return welcomeEmail({
    name: registration.name,
    edition,
    challengeName,
    trackingUrl,
    template: copy.welcome,
  });
}

// —————————————————————————————————————————————————————————————————————
// Public: sendRegistrationEmail
//
// Sends the welcome (or reminder) email using the fallback dispatcher.
// On success it updates the registration row (welcomeSentAt / reminderCount)
// exactly as before.  If **all** providers are exhausted the function
// throws so the admin can see an error in the UI and trigger a manual
// resend or a daily quota reset.
export async function sendRegistrationEmail({
  registration,
  kind = "welcome",
  origin,
  settings,
  formEdition,
  templates,
  message,
  allRows,
}) {
  // 1️⃣ Resolve the template object
  const copy = templates ? normalizeEmailTemplates(templates) : DEFAULT_EMAIL_TEMPLATES;
  const template = buildTemplate(kind, registration, settings, formEdition, copy, message);

  // 2️⃣ Send via the fallback dispatcher (Resend → Brevo → Sender)
  let sendResult;
  try {
    sendResult = await sendEmailWithFallback({
      template,
      variables: { name: registration.name, email: registration.email },
      to: registration.email,
    });
  } catch (err) {
    // Re‑throw with a helpful message so the admin UI can surface it
    throw new Error(`Welcome email failed: all email providers exhausted. ${err.message}`);
  }

  // 3️⃣ Update the registration row (welcomeSentAt / reminderCount …)
  const now = new Date().toISOString();
  const patch = {
    ...(kind === "reminder"
      ? { lastEmailAt: now, reminderCount: Number(registration.reminderCount || 0) + 1, emailStatus: "Reminder sent" }
      : { welcomeSentAt: now, lastEmailAt: now, emailStatus: "Welcome sent" }),
    formData: registration.formData,
  };

  const rows = allRows || (await (await getRegistrationsSheet()).getRows());
  const rowObject = rows.find((r) => r.get("Registration_ID") === registration.id);
  if (!rowObject) {
    throw new Error(`Could not find row for registration ${registration.id}`);
  }
  await updateSheetRow(rowObject, patch);

  // 4️⃣ Return a minimal payload (unchanged shape)
  return {
    id: registration.id,
    patch,
    formData: registration.formData,
    // Optionally expose which provider sent the mail – helpful for debugging
    provider: sendResult?.provider,
  };
}