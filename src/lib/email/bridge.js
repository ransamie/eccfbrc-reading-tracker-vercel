// Sends mail through the club's existing Google Apps Script webhook.
// The app never holds SMTP credentials; the script keeps using the club Gmail.
//
// Expected bridge payload (see docs/apps-script-bridge.gs):
//   { secret, to, name, subject, html, meta }
export async function sendEmailViaBridge({ to, name, subject, html, meta = {} }) {
  const url = process.env.APPS_SCRIPT_WEBHOOK_URL;
  if (!url) {
    throw new Error("Email bridge is not configured. Set APPS_SCRIPT_WEBHOOK_URL (and APPS_SCRIPT_SECRET).");
  }

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      secret: process.env.APPS_SCRIPT_SECRET || "",
      to,
      name: name || "",
      subject,
      html,
      meta,
    }),
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(25000),
  });

  const text = await response.text();
  if (!response.ok) {
    throw new Error(`Email bridge failed (${response.status}): ${text.slice(0, 180)}`);
  }
  // Apps Script web apps answer with HTTP 200 even when they refuse a message,
  // so the JSON body is what actually tells us whether Gmail accepted it.
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`Email bridge returned an unexpected response: ${text.slice(0, 180)}`);
  }
  if (!data || data.ok !== true) {
    throw new Error(`Email bridge refused the message: ${String(data?.error || "unknown error").slice(0, 240)}`);
  }
  return { ok: true, response: text.slice(0, 300) };
}

export function bridgeConfigured() {
  return Boolean(process.env.APPS_SCRIPT_WEBHOOK_URL);
}
