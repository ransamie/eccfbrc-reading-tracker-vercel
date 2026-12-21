import { normalizeEmailTemplates } from "@/lib/registrations/emailTemplates";
import { normalizeLinkHref } from "@/lib/registrations/richText";

// Branded HTML emails for registration flows. Inline styles only — email
// clients strip <style> blocks and often ignore modern CSS. The editable copy
// (subject, heading, body) comes from the Email templates panel in the admin.

const esc = value =>
  String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const first = name => String(name || "friend").trim().split(/\s+/)[0] || "friend";

function fillTokens(text, vars) {
  return String(text ?? "").replace(/\{([a-zA-Z][a-zA-Z0-9]*)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key] ?? "") : match
  );
}

function renderLine(template, vars) {
  return fillTokens(template, vars).replace(/\s+/g, " ").trim();
}

// Plain-text body: blank lines separate paragraphs, single newlines become
// line breaks, **text** becomes bold, and tokens are filled with escaped values.
function renderBody(template, vars) {
  const escapedVars = Object.fromEntries(
    Object.entries(vars).map(([key, value]) => [key, esc(value)])
  );
  return String(template || "")
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map(block => block.trim())
    .filter(Boolean)
    .map(block => {
      const html = fillTokens(esc(block), escapedVars)
        .replace(/\*\*([^*]+?)\*\*/g, "<strong>$1</strong>")
        .replace(/\n/g, "<br>");
      return html.trim() ? `<p style="margin:0 0 14px;">${html}</p>` : "";
    })
    .filter(Boolean)
    .join("\n    ");
}

// Optional call-to-action: rendered as a button only when the admin set a
// valid link. Button text may use the same tokens as the rest of the email.
function templateButton(tpl, vars) {
  const url = normalizeLinkHref(fillTokens(tpl.buttonUrl, vars));
  if (!url) return null;
  const text = fillTokens(tpl.buttonText, vars).replace(/\s+/g, " ").trim() || "Open link";
  return { url, text };
}

function shell({ title, body, trackingUrl, button }) {
  return `<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#eef4f8;font-family:Helvetica,Arial,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef4f8;padding:28px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #dbe7ef;">
            <tr>
              <td style="background:#0f172a;padding:22px 28px;">
                <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#7dd3fc;font-weight:700;">ECCF Bible Reading Club</div>
                <div style="font-size:22px;font-weight:800;color:#ffffff;margin-top:6px;">${esc(title)}</div>
              </td>
            </tr>
            <tr>
              <td style="padding:26px 28px 8px 28px;font-size:15px;line-height:1.7;">
                ${body}
              </td>
            </tr>
            ${button ? `<tr>
              <td style="padding:10px 28px 26px 28px;">
                <a href="${esc(button.url)}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:11px 18px;border-radius:8px;">${esc(button.text)}</a>
              </td>
            </tr>` : ""}
            <tr>
              <td style="padding:16px 28px 22px 28px;border-top:1px solid #e5eef4;font-size:11px;line-height:1.6;color:#64748b;">
                You are receiving this because you registered for the ECCF Bible Reading Challenge.
                If you no longer want these emails, reply to this message with &ldquo;unsubscribe&rdquo;.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
    ${trackingUrl ? `<img src="${esc(trackingUrl)}" width="1" height="1" alt="" style="display:block;border:0;outline:none;" />` : ""}
  </body>
</html>`;
}

export function welcomeEmail({ name, edition, challengeName, trackingUrl, template }) {
  const challenge = String(challengeName || "ECCF Bible Reading Challenge").trim();
  const tpl = normalizeEmailTemplates({ welcome: template }).welcome;
  const vars = {
    firstName: first(name),
    name: String(name || "").trim() || "friend",
    challengeName: challenge,
    edition: String(edition || "").trim(),
  };
  const subject = renderLine(tpl.subject, vars) || `Welcome to the ${challenge}`;
  const body = renderBody(tpl.body, vars);
  return {
    subject,
    html: shell({ title: renderLine(tpl.heading, vars), body, trackingUrl, button: templateButton(tpl, vars) }),
  };
}

export function reminderEmail({ name, edition, challengeName, trackingUrl, message, template }) {
  const challenge = String(challengeName || "ECCF Bible Reading Challenge").trim();
  const editionText = String(edition || "").trim();
  const note = String(message || "").trim();
  let tpl = normalizeEmailTemplates({ reminder: template }).reminder;
  // If a one-off note was typed but the editable body no longer has {message},
  // still deliver the note rather than silently dropping it.
  if (note && !tpl.body.includes("{message}")) {
    tpl = { ...tpl, body: `${tpl.body}\n\n${note}` };
  }
  const fallbackNudge = `A gentle nudge to keep your reading going${editionText ? ` in the **${editionText}** edition` : ""}. Even one chapter today keeps the streak alive.`;
  const vars = {
    firstName: first(name),
    name: String(name || "").trim() || "friend",
    challengeName: challenge,
    edition: editionText,
    message: note || fallbackNudge,
  };
  const subject = renderLine(tpl.subject, vars) || `Keep going — ${challenge}`;
  const body = renderBody(tpl.body, vars);
  return {
    subject,
    html: shell({ title: renderLine(tpl.heading, vars), body, trackingUrl, button: templateButton(tpl, vars) }),
  };
}
