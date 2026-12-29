/**
 * Email Provider Configuration
 *
 * Primary provider (Resend) is tried first.
 * Fallback providers (Brevo, Sender) are tried automatically when the
 * primary quota is exhausted or the provider returns a 429/403.
 *
 * To add Brevo or Sender later, add a new entry with status: "fallback"
 * and provide the API key via the corresponding env var:
 *   BREVO_API_KEY
 *   SENDER_API_KEY
 *
 * The dispatcher (src/lib/email/dispatcher.js) iterates through the
 * providers array in order and stops on the first successful send.
 */
function parseFromEmail(raw) {
  const match = String(raw || "").match(/^(.*?)\s*<([^>]+)>$/);
  if (match) {
    return { name: match[1].trim(), email: match[2].trim() };
  }
  return { name: "ECCF Bible Reading Club", email: String(raw || "").trim() };
}

/** Provider adapter for Resend (primary), Brevo, and Sender */
export async function sendViaProvider(provider, template, variables, to) {
  const apiKey = process.env[provider.apiKeyEnv];
  if (!apiKey) throw new Error(`Missing ${provider.apiKeyEnv} env var`);

  const fromEmail = process.env.RESEND_FROM_EMAIL || "ECCF Bible Reading Club <hello@contact.brc.eccffamily.org>";
  const fromParts = parseFromEmail(fromEmail);
  const html = template.html ?? template.body;

  let headers;
  let body;

  if (provider.name === "Brevo") {
    headers = {
      "api-key": apiKey,
      "Content-Type": "application/json",
      Accept: "application/json",
    };
    body = {
      sender: { name: fromParts.name, email: fromParts.email },
      to: [{ email: to, name: variables?.name || to }],
      subject: template.subject,
      htmlContent: html,
    };
  } else if (provider.name === "Sender") {
    headers = {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    };
    body = {
      from: { email: fromParts.email, name: fromParts.name },
      to: { email: to, name: variables?.name || to },
      subject: template.subject,
      html,
    };
  } else {
    headers = {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    };
    body = {
      from: fromEmail,
      to: [to],
      subject: template.subject,
      html,
      tags: Object.entries(variables || {}).map(([key, value]) => ({
        name: String(key).replace(/[^a-zA-Z0-9_-]/g, "_"),
        value: String(value).replace(/[^a-zA-Z0-9_-]/g, "_"),
      })),
    };
  }

  const res = await fetch(provider.endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });

  if (res.status === 429) throw new Error("daily_exhausted");
  if (!res.ok) {
    const txt = await res.text();
    let errorMsg = txt;
    try {
      const json = JSON.parse(txt);
      if (json.message) {
        errorMsg = json.message;
      }
    } catch {}
    throw new Error(`${provider.name} error: ${errorMsg}`);
  }
  return res.json();
}

/** Provider adapters for fallbacks (Brevo, Sender) – placeholders */ export async function sendViaProviderBrevo(template, variables, to) {
  throw new Error("Brevo not yet configured – add BREVO_API_KEY to Vercel env");
}
export async function sendViaProviderSender(template, variables, to) {
  throw new Error("Sender not yet configured – add SENDER_API_KEY to Vercel env");
}

export const EMAIL_PROVIDERS = {
  resend: {
    name: "Resend",
    apiKeyEnv: "RESEND_API_KEY",
    endpoint: "https://api.resend.com/emails",
    quota: {
      daily: 100, // Free tier daily limit
      hourly: 10,
    },
    status: "primary",
  },
  // —— Placeholders: add your API keys in Vercel env to enable —— //
  brevo: {
    name: "Brevo",
    apiKeyEnv: "BREVO_API_KEY",
    endpoint: "https://api.brevo.com/v3/smtp/email",
    quota: {
      daily: 300, // Free tier daily limit
      hourly: 20,
    },
    status: "fallback",
  },
  sender: {
    name: "Sender",
    apiKeyEnv: "SENDER_API_KEY",
    endpoint: "https://api.sender.net/v1/email",
    quota: {
      daily: 500, // Free tier daily limit
      hourly: 30,
    },
    status: "fallback",
  },
  // ———————————————————————————————————————————————————————————————— //
};
