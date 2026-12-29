// Sends mail through Resend instead of the old Google Apps Script bridge.
// The app holds a Resend API key in RESEND_API_KEY; Resend handles delivery.
//
// Expected payload: { to, name, subject, html, meta }
//   - meta is carried through to Resend as `tags` for traceability.
export async function sendEmailViaBridge({ to, name, subject, html, meta = {} }) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("Email sending is not configured. Set RESEND_API_KEY in the environment.");
  }

  // Send from hello@ contact domain in live mode (people can reply — 
  // include "unsubscribe" in their reply to opt out). Not
  // Resend's test domain (resend.dev). Override with RESEND_FROM_EMAIL if needed.
  const fromEmail = process.env.RESEND_FROM_EMAIL || "ECCF Bible Reading Club <hello@contact.brc.eccffamily.org>";

  // Resend SDK is ESM-only, so call the REST API directly to keep this module
  // compatible with the Next.js server runtime used by this project.
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [to],
      subject,
      html,
      // Construct tags more explicitly to avoid potential build errors.
      tags: Object.entries(meta || {}).map(([key, value]) => ({ name: key, value: String(value) })),
    }),
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(25000),
  });

  const text = await response.text();
  if (!response.ok) {
    throw new Error(`Resend send failed (${response.status}): ${text.slice(0, 240)}`);
  }

  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`Resend returned an unexpected response: ${text.slice(0, 240)}`);
  }
  if (!data || !data.id) {
    throw new Error(`Resend did not accept the message: ${String(data?.error || "unknown error").slice(0, 240)}`);
  }
  return { ok: true, response: JSON.stringify(data).slice(0, 300) };
}

export function bridgeConfigured() {
  return Boolean(process.env.RESEND_API_KEY);
}
