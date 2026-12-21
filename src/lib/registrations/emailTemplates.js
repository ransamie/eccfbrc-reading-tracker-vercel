// Editable copy for registration emails. This module stays free of server
// imports so the admin form builder and the email renderer can both use it.

export const EMAIL_PLACEHOLDERS = {
  welcome: [
    { token: "{firstName}", label: "Recipient's first name" },
    { token: "{name}", label: "Recipient's full name" },
    { token: "{challengeName}", label: "Challenge name from Global Settings" },
    { token: "{edition}", label: "Edition tag from the registration form" },
  ],
  reminder: [
    { token: "{firstName}", label: "Recipient's first name" },
    { token: "{name}", label: "Recipient's full name" },
    { token: "{challengeName}", label: "Challenge name from Global Settings" },
    { token: "{edition}", label: "Edition tag from the registration form" },
    { token: "{message}", label: "Optional reminder note, or the default nudge" },
  ],
};

export const DEFAULT_EMAIL_TEMPLATES = {
  welcome: {
    subject: "Welcome to the {challengeName}",
    heading: "You're registered 🎉",
    body: `Hi {firstName},

You're registered for **{challengeName}** — **{edition}**. Welcome to the family!

Each day you'll read your assigned chapters and your team leader records your progress in the tracker. The round posters tell you exactly what to read, day by day.

Keep your PIN safe and remember: consistency beats intensity. See you at the finish line.

— ECCF Bible Reading Club`,
    buttonText: "",
    buttonUrl: "",
  },
  reminder: {
    subject: "Keep going — {challengeName}",
    heading: "Keep the streak alive",
    body: `Hi {firstName},

{message}

Open the tracker, read your chapters, and let your team leader tick them off.

— ECCF Bible Reading Club`,
    buttonText: "",
    buttonUrl: "",
  },
};

function cleanLine(value, max) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

function cleanBody(value) {
  return String(value ?? "").replace(/\r\n?/g, "\n").trim().slice(0, 6000);
}

export function normalizeEmailTemplates(raw) {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const result = {};
  for (const kind of ["welcome", "reminder"]) {
    const item = source[kind] && typeof source[kind] === "object" ? source[kind] : {};
    const fallback = DEFAULT_EMAIL_TEMPLATES[kind];
    result[kind] = {
      subject: cleanLine(item.subject, 200) || fallback.subject,
      heading: cleanLine(item.heading, 120) || fallback.heading,
      body: cleanBody(item.body) || fallback.body,
      // Optional call-to-action button; hidden while the link is empty.
      buttonText: cleanLine(item.buttonText, 60),
      buttonUrl: cleanLine(item.buttonUrl, 500),
    };
  }
  return result;
}
