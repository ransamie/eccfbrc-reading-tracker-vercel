import { signToken } from "@/lib/email/tracking";
import { reminderEmail, welcomeEmail } from "@/lib/email/templates";
import { sendEmailViaBridge } from "@/lib/email/bridge";
import { DEFAULT_EMAIL_TEMPLATES, normalizeEmailTemplates } from "./emailTemplates";
import { updateRegistration } from "./sheets";

export function appBaseUrl(origin) {
  return String(process.env.NEXT_PUBLIC_APP_URL || origin || "").replace(/\/$/, "");
}

// Builds the email, sends it through Resend, then records the
// result on the registration row. Throws if Resend rejects the send.
export async function sendRegistrationEmail({ registration, allRows, kind = "welcome", origin, settings = {}, message, formEdition, templates }) {
  const base = appBaseUrl(origin);
  const trackingUrl = base ? `${base}/api/email/open/${signToken(registration.id)}` : "";
  const challengeName = settings.Challenge_Name || "ECCF Bible Reading Challenge";
  // Registrations are for the upcoming edition configured on the form, not the
  // tracker's currently active Challenge_Edition setting.
  const edition = (formEdition !== undefined ? formEdition : settings.Challenge_Edition) || "";
  const copy = templates ? normalizeEmailTemplates(templates) : DEFAULT_EMAIL_TEMPLATES;

  const template =
    kind === "reminder"
      ? reminderEmail({ name: registration.name, edition, challengeName, trackingUrl, message, template: copy.reminder })
      : welcomeEmail({ name: registration.name, edition, challengeName, trackingUrl, template: copy.welcome });

  await sendEmailViaBridge({
    to: registration.email,
    name: registration.name,
    subject: template.subject,
    html: template.html,
    meta: { registrationId: registration.id, kind },
  });

  const now = new Date().toISOString();
  const patch = {
    ...(kind === "reminder"
      ? { lastEmailAt: now, reminderCount: registration.reminderCount + 1, emailStatus: "Reminder sent" }
      : { welcomeSentAt: now, lastEmailAt: now, emailStatus: "Welcome sent" }),
    formData: registration.formData // Ensure formData is always included in the patch if it exists
  };

  const rowObject = allRows.find(r => r.get("Registration_ID") === registration.id);
  if (!rowObject) {
    console.error(`Row object not found for registration ID: ${registration.id}`);
    throw new Error(`Could not find row for registration ${registration.id}`);
  }

  // Use the new helper function to update the sheet row
  const updatedRow = await updateSheetRow(rowObject, patch);

  // Return the updated patch data for batch processing if needed later
  return {
    id: registration.id,
    patch: updatedRow ? { ...patch, ...Object.fromEntries(Object.entries(updatedRow).filter(([key]) => key !== 'formData')) } : patch, // Include updated row data if available
    formData: updatedRow ? updatedRow.formData : registration.formData // Ensure formData is correctly included
  };
