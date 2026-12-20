// Branded HTML emails for registration flows. Inline styles only \u2014 email
// clients strip <style> blocks and often ignore modern CSS.

const esc = value =>
  String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const first = name => String(name || "friend").trim().split(/\s+/)[0] || "friend";

function shell({ title, body, trackingUrl, appUrl }) {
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
            <tr>
              <td style="padding:10px 28px 26px 28px;">
                <a href="${esc(appUrl)}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:11px 18px;border-radius:8px;">Open the reading tracker</a>
              </td>
            </tr>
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

export function welcomeEmail({ name, edition, challengeName, trackingUrl, appUrl }) {
  const subject = `Welcome to the ${challengeName || "ECCF Bible Reading Challenge"}`;
  const body = `
    <p style="margin:0 0 14px;">Hi <strong>${esc(first(name))}</strong>,</p>
    <p style="margin:0 0 14px;">
      You&rsquo;re registered for <strong>${esc(challengeName || "the ECCF Bible Reading Challenge")}</strong>${
        edition ? ` &mdash; <strong>${esc(edition)}</strong>` : ""
      }. Welcome to the family!
    </p>
    <p style="margin:0 0 14px;">
      Each day you&rsquo;ll read your assigned chapters and your team leader records your progress in the tracker.
      The round posters tell you exactly what to read, day by day.
    </p>
    <p style="margin:0 0 14px;">Keep your PIN safe and remember: consistency beats intensity. See you at the finish line.</p>
    <p style="margin:0;">&mdash; ECCF Bible Reading Club</p>`;
  return { subject, html: shell({ title: "You're registered \uD83C\uDF89", body, trackingUrl, appUrl }) };
}

export function reminderEmail({ name, edition, challengeName, trackingUrl, appUrl, message }) {
  const subject = `Keep going \u2014 ${challengeName || "ECCF Bible Reading Challenge"}`;
  const body = `
    <p style="margin:0 0 14px;">Hi <strong>${esc(first(name))}</strong>,</p>
    <p style="margin:0 0 14px;">
      ${message ? esc(message) : `A gentle nudge to keep your reading going${edition ? ` in the <strong>${esc(edition)}</strong> edition` : ""}. Even one chapter today keeps the streak alive.`}
    </p>
    <p style="margin:0 0 14px;">Open the tracker, read your chapters, and let your team leader tick them off.</p>
    <p style="margin:0;">&mdash; ECCF Bible Reading Club</p>`;
  return { subject, html: shell({ title: "Keep the streak alive", body, trackingUrl, appUrl }) };
}
