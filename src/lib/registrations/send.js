import { signToken } from "@/lib/email/tracking";
import { reminderEmail, welcomeEmail } from "@/lib/email/templates";
import { sendEmailViaBridge } from "@/lib/email/bridge";
import { DEFAULT_EMAIL_TEMPLATES, normalizeEmailTemplates } from "./emailTemplates";
import { updateRegistration } from "./sheets";

export function appBaseUrl(origin) {
  return String(process.env.NEXT_PUBLIC_APP_URL || origin || "").replace(/\/$/, "");
}

// Builds the email, sends it through the Apps Script bridge, then records the
// result on the registration row. Throws if the bridge fails.
export async function sendRegistrationEmail({ registration, kind = "welcome", origin, settings = {}, message, formEdition, templates, skipUpdate = false }) {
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
  const patch =
    kind === "reminder"
      ? { lastEmailAt: now, reminderCount: registration.reminderCount + 1, emailStatus: "Reminder sent" }
      : { welcomeSentAt: now, lastEmailAt: now, emailStatus: "Welcome sent" };
  if (skipUpdate) return patch;
  return updateRegistration(registration.id, patch);
}
