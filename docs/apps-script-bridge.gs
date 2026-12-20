/**
 * ECCF Bible Reading Club - email bridge
 * --------------------------------------
 * Google Apps Script web app that sends club email through the club Gmail
 * account. The Next.js app calls it instead of holding SMTP credentials.
 *
 * The app POSTs JSON (as text/plain, to avoid a CORS preflight):
 *   {
 *     secret,
 *     to,
 *     name,                 // recipient name (used in the email body by the app)
 *     subject,
 *     html,
 *     meta: { registrationId, kind }
 *   }
 *
 * Success response: { "ok": true }
 * Failure response: { "ok": false, "error": "..." }
 *
 * Apps Script web apps always answer with HTTP 200, so callers must read the
 * JSON body: a non-ok body can still arrive with a 200 status.
 *
 * SETUP
 *   1. script.google.com > New project > paste this file into Code.gs.
 *   2. Project Settings (gear) > Script Properties > add:
 *        SHARED_SECRET = a long random value
 *      Use the same value for APPS_SCRIPT_SECRET in the web app.
 *      The secret is NOT stored in this file and must never be committed.
 *   3. Deploy > New deployment > Web app
 *        Execute as: Me (the club Google account)
 *        Who has access: Anyone
 *      Authorize when prompted, then copy the Web app URL (ends in /exec).
 *   4. Put that URL in APPS_SCRIPT_WEBHOOK_URL.
 *
 *   "Anyone" access is required because the Next.js server calls the URL
 *   without a Google session. "Execute as: Me" makes the mail come from the
 *   club account. After editing, redeploy with
 *   Deploy > Manage deployments > Edit > New version > Deploy
 *   so the /exec URL keeps working.
 */

const SENDER_NAME = "ECCF Bible Reading Club";
const SECRET_PROPERTY = "SHARED_SECRET";

/** JSON response helper. */
function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/** Reads the shared secret from Script Properties (never hardcode it). */
function getSharedSecret() {
  return PropertiesService.getScriptProperties().getProperty(SECRET_PROPERTY) || "";
}

/** Health check: open the /exec URL in a browser to confirm the deployment. */
function doGet() {
  return json({ ok: true, service: "eccfbrc-email-bridge" });
}

/** Receives { secret, to, name, subject, html, meta } and sends one email. */
function doPost(e) {
  try {
    const expected = getSharedSecret();
    if (!expected) {
      return json({
        ok: false,
        error: "Bridge is not configured: set SHARED_SECRET in Script Properties.",
      });
    }

    const raw = e && e.postData && e.postData.contents;
    if (!raw) {
      return json({ ok: false, error: "Missing request body." });
    }

    let data;
    try {
      data = JSON.parse(raw);
    } catch (parseError) {
      return json({ ok: false, error: "Request body is not valid JSON." });
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return json({ ok: false, error: "Request body must be a JSON object." });
    }

    if (String(data.secret || "") !== expected) {
      return json({ ok: false, error: "Unauthorized." });
    }

    const to = String(data.to || "").trim();
    const subject = String(data.subject || "").replace(/[\r\n]+/g, " ").trim();
    const html = String(data.html || "");

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      return json({ ok: false, error: "Missing or invalid 'to' email address." });
    }
    if (!subject) {
      return json({ ok: false, error: "Missing 'subject'." });
    }
    if (!html) {
      return json({ ok: false, error: "Missing 'html' body." });
    }

    MailApp.sendEmail({
      to: to,
      subject: subject,
      htmlBody: html,
      name: SENDER_NAME,
    });

    return json({ ok: true });
  } catch (error) {
    // Return the message only - never the request body or the secret.
    return json({
      ok: false,
      error: "Bridge error: " + String((error && error.message) || error),
    });
  }
}
