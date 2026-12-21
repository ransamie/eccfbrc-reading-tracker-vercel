# Registration & email automation

A practical guide to the registration form, welcome emails, reminders and open
tracking for the ECCF Bible Reading Club.

- **Club owner / technical admin:** do the one-time setup in
  [One-time setup](#one-time-setup).
- **Leaders:** day-to-day instructions are in
  [Daily use for leaders](#daily-use-for-leaders).

---

## What the feature does

- **`/register`** is the public registration form (first name, last name, email
  and optional WhatsApp number).
- Each registration is saved as a row in the **Registrations** tab of the
  club's Google Sheet.
- A **welcome email** is sent automatically through the club's Google Apps
  Script webhook (the "bridge") and the club Gmail account.
- **`/admin/registrations`** lets admins see everyone, send welcomes and
  reminders, export CSV and read open counts.
- Each email contains a **1×1 tracking pixel** so opens are recorded back on
  the registration row.

## How the pieces fit

Registration and automatic welcome:

```
 Visitor fills /register
          |
          v
 POST /api/registrations ---------------> Google Sheets
          |                               "Registrations" tab
          |  (if the bridge is            (one row per person)
          |   configured)
          v
 Build welcome email (HTML + 1x1 tracking pixel)
          |
          v
 POST to the Apps Script bridge
   { secret, to, name, subject, html, meta }
          |
          v
 MailApp sends from the club Gmail account
 ("ECCF Bible Reading Club")
          |
          v
 Recipient opens the email -> pixel loads -> /api/email/open/<token>
          |
          v
 Opened_At / Open_Count updated on the same sheet row
```

Admin sends use the same bridge:

```
 /admin/registrations -> POST /api/registrations/email -> bridge -> Gmail
```

## The Registrations tab

The app creates the tab automatically if it does not exist. Do not rename the
tab or the columns: the app reads and writes them by header name.

| Column | Meaning |
| --- | --- |
| `Registration_ID` | Internal id (for example `reg_lx2...`). Tracking links carry this id - do not edit it. |
| `Timestamp` | When the person registered (ISO date/time). |
| `Name` | Full name, built from the registrant's first and last names. |
| `Email` | Lower-cased email address. |
| `Phone` | WhatsApp number, normalised (Nigerian numbers become `234...`). |
| `Team` | Team assigned when the registrant is imported into a new edition from the launch wizard (or typed in manually). The admin page shows "Unassigned" when blank. |
| `Status` | `Active` for normal registrants. |
| `Email_Status` | `Pending welcome`, `Welcome sent`, `Reminder sent`, or an error such as `Welcome failed: ...` / `Failed: ...`. |
| `Welcome_Sent_At` | When the welcome email succeeded. |
| `Last_Email_At` | When any email last succeeded. |
| `Reminder_Count` | How many reminders this person has received. |
| `Opened_At` | First recorded open. |
| `Open_Count` | Number of recorded pixel loads (not unique readers). |
| `Unsubscribed` | `TRUE` skips this person for all sends. Set it manually when someone asks to stop. |
| `Notes` | Free text; web registrations store the source (`web`) here. |
| `Form_Data` | JSON of answers to the admin-configured extra questions, keyed by field id. The core first and last name answers are joined into `Name`; email and phone have their own columns. |

### Customising the registration form

The form is not hard-coded. **Registrations & Email** is split into three tabs:
**Form**, **Emails** and **Registrants**, so each part stays short. On the
**Form** tab a Google Forms-style editor lets an admin:

- edit the form title, intro text, edition tag and submit-button label inline in
  the form header;
- add, rename, reorder (drag the handle or use the arrow buttons), duplicate,
  hide or delete questions;
- pick a type per question: short answer, paragraph, multiple choice,
  checkboxes, dropdown, email, phone number, number, date or a single checkbox;
- format the title, intro text, question text, question descriptions and final
  screen with Google Forms-style rich text: bold, italic, underline, links,
  bulleted or numbered lists and remove formatting. Bare URLs pasted into any of
  these fields are made clickable automatically on `/register`;
- edit the final screen shown after registering: the new-registration title,
  message when the welcome email is sent, fallback message when it isn't, and
  the already-registered title and message. Use `{name}` and `{email}` tokens
  for the visitor's details; **You can close this page now.** always stays on
  the final screen;
- edit each choice option on its own row, add or remove options, and add an
  **Other** option with free text;
- edit each question's optional description and placeholder text;
- mark questions as required or hidden with the switches on each card.

`First name`, `Last name` and `Email address` are locked on: the app joins the
two names into the full `Name` used by the sheet, admin tables, the launch
wizard and emails, and deduplication and welcome emails depend on them. Older
saved forms that asked for a single `Full name` are upgraded to separate first
and last name questions automatically when read. The definition is stored in
the **Registration_Form** tab, and `/register` renders it live. A **Preview**
button opens the public form, and **Save form** publishes changes. The
**Emails** tab holds the templates and send buttons; the **Registrants** tab
holds the summary and registrant table.

`/register` uses a light, Google Forms-inspired layout with an ECCF header,
edition pill and footer so it feels familiar without being a clone. The header
is blank while the form loads and fills in as soon as the saved form arrives,
so the default title and description never flash. A cleared intro text or
question description is simply hidden, and long copy wraps in full. Rich text
is stored as sanitized HTML in the form schema, so older plain-text descriptions
and older saved forms keep working and are upgraded on read.

The **Edition tag** is the pill shown at the top of `/register`, and the edition
named in welcome and reminder emails. It lives on the registration form, not in
`Global_Settings`, so it describes the edition people are registering for and is
not changed when the tracker's active edition changes. Clear the field to hide
the pill.

### Editing the emails

The **Email templates** section on the **Emails** tab edits the copy of both
emails without touching code:

- **Welcome email** - subject, header title and body for the welcome sent after
  registration and from **Welcome to pending**.
- **Reminder email** - subject, header title and body for reminders sent from
  **Reminder to everyone** and the row send buttons.

Bodies are plain text: blank lines start new paragraphs, single new lines stay
as line breaks, and `**text**` makes text bold. Tokens are filled per recipient
when the email is sent:

| Token | Becomes |
| --- | --- |
| `{firstName}` | Recipient's first name. |
| `{name}` | Recipient's full name. |
| `{challengeName}` | `Challenge_Name` from Global Settings. |
| `{edition}` | The registration form's Edition tag. |
| `{message}` | Reminder only: the optional note typed in Send emails, or a gentle nudge mentioning the edition when left empty. |

If a custom reminder body no longer contains `{message}`, a typed note is added
at the end of the body so it is never lost. **Reset to defaults** loads the
original wording into the editor; click **Save templates** to apply. Changes
affect future sends only. Templates live in the **Registration_Form** sheet
under the `email_templates` row.

Each email can also show one call-to-action button under the body: fill in
**Button text** and **Button link** (the button is hidden while the link is
empty). The link accepts normal web addresses, `mailto:` and `tel:` links, and
the same tokens as the rest of the email. Registrants do not get access to the
tracker, so point the button at things like the WhatsApp group or a reading
guide instead.

---

## One-time setup

This assumes the app is already deployed and its Google Sheets access is
already working (the rest of the tracker uses the same Google setup). If the app
cannot read the sheet yet, fix that first.

### 1. Create the Apps Script bridge

1. Sign in to the browser as the **club Google account** (the Gmail account
   that should send the mail).
2. Go to <https://script.google.com> and choose **New project**.
3. Rename it something like `ECCF Email Bridge`.
4. Replace the contents of `Code.gs` with
   [`docs/apps-script-bridge.gs`](./apps-script-bridge.gs) from this repo.
5. Save (Ctrl+S).

### 2. Set the shared secret

The script reads the secret from **Script Properties**, not from the code.

1. In the Apps Script editor open **Project Settings** (the gear icon).
2. Scroll to **Script Properties** and choose **Add script property**.
3. Property: `SHARED_SECRET`
4. Value: a long random string. Generate one with Node:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

   (Run it twice: once for `SHARED_SECRET`, once for `EMAIL_TRACKING_SECRET`.)
5. Save. Keep the value somewhere safe - you will paste the same value into
   `APPS_SCRIPT_SECRET` in the web app.

If this property is missing the bridge refuses every request with a clear
"Bridge is not configured" error, which is intentional.

### 3. Deploy the web app

1. **Deploy > New deployment**.
2. Click the gear next to "Select type" and choose **Web app**.
3. Fill in:
   - **Description:** `ECCF email bridge`
   - **Execute as:** `Me` (the club Google account)
   - **Who has access:** `Anyone`
4. Click **Deploy**, then **Authorize access** and pick the club account.
   Google may show a warning because the script is not a verified public app:
   choose **Advanced > Go to ... (unsafe)** and allow it. It is the club's own
   code.
5. Copy the **Web app URL** - it ends in `/exec` (not `/dev`).

Open that `/exec` URL in a browser to check the deployment. You should see:

```json
{ "ok": true, "service": "eccfbrc-email-bridge" }
```

"Anyone" access is required because the Next.js server calls the URL without a
Google login. "Execute as: Me" is what makes the mail come from the club Gmail
account.

> When you change the script later: **Deploy > Manage deployments > Edit >
> Version: New version > Deploy**. The `/exec` URL stays the same.

### 4. Configure the app environment

Add these variables to `.env.local` for local development and to Vercel for the
deployed site.

```env
APPS_SCRIPT_WEBHOOK_URL=https://script.google.com/macros/s/XXXXXXXX/exec
APPS_SCRIPT_SECRET=the-same-value-as-SHARED_SECRET
EMAIL_TRACKING_SECRET=another-long-random-value
NEXT_PUBLIC_APP_URL=https://your-public-domain.com
```

| Variable | Purpose |
| --- | --- |
| `APPS_SCRIPT_WEBHOOK_URL` | The deployed web app `/exec` URL. Without it the app shows the "bridge isn't configured" warning and cannot send mail. |
| `APPS_SCRIPT_SECRET` | Must exactly match `SHARED_SECRET` in Script Properties. |
| `EMAIL_TRACKING_SECRET` | Signs the open-tracking tokens. Falls back to `ADMIN_PIN` if unset. Changing it invalidates pixels in already-sent emails. |
| `NEXT_PUBLIC_APP_URL` | Public base URL used in email links **and** the tracking pixel. This one is **not a secret** - it is your site's public address and the `NEXT_PUBLIC_` prefix means Next.js may expose it to the browser. Add it as a plain/normal variable. Important: without it the app falls back to the request origin, which can be a localhost or Vercel preview URL that recipients cannot reach. |

In the Vercel dashboard, mark `APPS_SCRIPT_SECRET` and `EMAIL_TRACKING_SECRET`
as **Sensitive** if the option is offered. `APPS_SCRIPT_WEBHOOK_URL` can be
sensitive too, though the URL alone is useless without the secret.
`NEXT_PUBLIC_APP_URL` should stay a normal (non-sensitive) variable - it is just
your public site URL. Sensitive values cannot be read back from Vercel later,
so keep a copy in a password manager.

Keep all of these out of git. `.env.local` is for your machine only.

### 5. Set them in Vercel and redeploy

1. Vercel dashboard > your project > **Settings > Environment Variables**.
2. Add all four variables for **Production** (add them for **Preview** too if
   preview deployments should send mail).
3. **Redeploy** the project (Deployments > ... > Redeploy, or push a commit).
   Environment changes only apply to new deployments - and
   `NEXT_PUBLIC_APP_URL` is baked in at build time, so a redeploy is mandatory.

---

## Testing the setup

1. Open `/register` on the deployed site.
2. Submit your own first name, last name and a real email address you can check.
3. You should see a success card. If it says the welcome email could not be
   sent, the registration is still saved - the leader can send it later.
4. Open the Google Sheet **Registrations** tab. The new row should have
   `Email_Status = Welcome sent` and a value in `Welcome_Sent_At`.
5. Check the inbox (and spam) for the welcome email from
   **ECCF Bible Reading Club**.
6. Open the email and allow images. After a short delay `Open_Count` should be
   at least 1 and `Opened_At` should be filled in the sheet.
7. Sign in as admin and open `/admin/registrations`. The person should appear,
   the stats should update, and the per-row buttons should be enabled.

If step 4 shows `Pending welcome` instead, the bridge was not configured when
you registered - send the welcome from the admin page after fixing the env.

---

## Daily use for leaders

### Getting into the admin page

Sign in to the app with the admin PIN, then open
**Registrations & Email** from the dashboard menu (or go directly to
`/admin/registrations`). The page redirects to the home page if you are not
signed in as an admin.

### Share the registration link

Send people the registration form URL:

```
https://<your-domain>/register
```

It is also available from the **Registration form** button on the admin page.
Use it in WhatsApp broadcasts, flyers or a QR code. New registrations land in
the sheet and get the welcome email automatically (when the bridge is
configured).

### Welcome people who are pending

Click **Welcome to pending**. It sends the welcome email to everyone who has an
email address, is not unsubscribed, and does not already have
`Welcome sent`. Sending happens in batches of 15 with a progress bar; it is
safe to click again later - already-welcomed people are skipped.

### Send reminders

Type an optional note (it appears in the reminder body), then click
**Reminder to everyone**. This sends to every active, non-unsubscribed
registrant. The paper-plane button on a row sends a reminder to one person.

Be mindful of the daily Gmail quota (see
[Quotas and limits](#quotas-and-limits)) before reminding a large list.

### Read the open counts

The **Email opens** stat and the **Opens** column show how many tracking pixels
have loaded. Treat them as a rough interest signal - see
[Open tracking caveats](#open-tracking-caveats).

### Export CSV

Click **Export CSV** to download `registrations.csv` with name, email, phone,
team, email status, welcome date, reminders, opens, first open date,
registration date and the extra form answers (JSON). It exports everyone loaded
on the page (not just search results).

### Handle unsubscribes and teams

- When someone asks to stop receiving mail, set their `Unsubscribed` cell to
  `TRUE` in the sheet. The app will skip them from then on. (Emails ask people
  to reply "unsubscribe", so a human must update the sheet.)
- To assign a team, type it into the `Team` column. The admin table shows it
  automatically.

### Start a new reading from registrations

The **New Edition** wizard no longer needs an Excel upload. Open
**Start New Edition** from the dashboard menu (or **New Edition** on the
Edition bar), set the edition details in Step 1, then in Step 2 choose the
**Registrations** tab:

- Everyone who registered through `/register` is listed. People without an
  assigned team and with a valid WhatsApp number are selected automatically;
  use the search box or checkboxes to adjust the list.
- Registrants missing a WhatsApp number show a **Missing number** badge and
  cannot be imported (the tracker needs a number for WhatsApp links).
- Registrants already placed in a team show **In Team ...**; leave them
  unchecked for a fresh edition.
- Grouping, team count, leaders, PINs, the readiness audit and launch all work
  exactly as before. On launch, each imported registration's `Team` column is
  updated with the team it was placed in, so it is not imported again next
  time.
- Spreadsheet upload is still available as a fallback tab.

As with any edition launch, pick **Start Fresh Edition** to archive and reset
the live tracker, or **Append to Active Roster** to add the new teams to the
current challenge.

---

## Open tracking caveats

Opens are an estimate, **not proof** that someone read the email.

- **Images blocked:** many clients (Outlook, some mobile clients, corporate
  mail) block remote images. The pixel never loads, so a genuine open can be
  invisible.
- **Apple Mail Privacy Protection:** Apple pre-downloads images, sometimes
  immediately after delivery, whether or not the person opens the message. This
  inflates opens.
- **Gmail image proxy:** Gmail fetches images through Google's servers. It
  usually happens when the message is displayed, but spam filters and security
  scanners can also prefetch.
- **Scanners and link checkers:** corporate mail gateways and antivirus tools
  sometimes load every image, producing opens nobody made.
- **Multiple loads:** `Open_Count` counts every pixel load, not unique people.
  One person opening the email several times counts several times.
- **Secret changes:** if `EMAIL_TRACKING_SECRET` (or the `ADMIN_PIN` fallback)
  changes, tokens in already-sent emails stop verifying and old emails stop
  logging.

Use the numbers to compare rough engagement, not to decide whether one person
read anything. "No opens" does not mean "not read".

---

## Quotas and limits

- The bridge sends with `MailApp`, which uses the Gmail account's quota. A
  consumer Gmail account can send to roughly **100 recipients per day**; Google
  Workspace accounts get a much higher allowance (roughly 1,500). Check the
  current quotas in the Apps Script project.
- Each recipient counts once per email. Reminding 150 people from a consumer
  Gmail account will hit the cap and later sends will fail.
- The send API processes **at most 15 emails per request**. This keeps each
  request inside the server timeout - it does **not** protect you from the
  daily Gmail quota. The admin page automatically loops through all batches, so
  a big reminder run can still exhaust the quota.
- If you have more people than the daily allowance, split the work over several
  days (welcome the pending people first), or use a Google Workspace account.

---

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Yellow banner "The email bridge isn't configured" (or "Email bridge is not configured" when sending) | `APPS_SCRIPT_WEBHOOK_URL` or `APPS_SCRIPT_SECRET` missing in the running environment | Add both to `.env.local` / Vercel, then restart or redeploy. |
| Registration is saved but no welcome email | Bridge not configured, script error, expired authorization, or Gmail quota | Check `Email_Status` in the sheet. Open the Apps Script **Executions** log. Open the `/exec` URL to test. Send the welcome from the admin page after fixing. |
| The bridge returns `{"ok":false,"error":"Unauthorized."}` | `APPS_SCRIPT_SECRET` does not match `SHARED_SECRET` | Copy the exact value from Script Properties into the env var, then redeploy. |
| The bridge returns "Bridge is not configured: set SHARED_SECRET..." | Script Property missing | Add `SHARED_SECRET` under Project Settings > Script Properties. |
| Sheet says "Welcome sent" but no email arrived | Apps Script answers HTTP 200 even for errors, so the app may not notice a rejected send. Or the mail went to spam. | Check the Apps Script Executions log and the Gmail Sent/Spam folders. Confirm the account quota. |
| Tracking pixel never logs an open | Images blocked, wrong pixel URL, site not publicly reachable, or tracking secret changed | Confirm `NEXT_PUBLIC_APP_URL` is the public https domain, redeploy, and send a fresh email. Old emails keep their old links. |
| Tracking link points at localhost or a preview URL | `NEXT_PUBLIC_APP_URL` unset or wrong (it is baked in at build time) | Set the production URL in Vercel and redeploy. |
| Duplicate rows for the same person | They registered with a different email and phone, or before deduplication existed | The API already dedupes by normalised email/phone. In the sheet, merge or remove extras carefully - keep the row whose `Registration_ID` tracking emails use. |
| Admin page redirects to the home page | You are not signed in as an admin | Sign in with the admin PIN. |
| The admin page shows old data | It loads on page open and does not auto-refresh | Click **Refresh**. |
| "Service invoked too many times" / sends start failing | Gmail daily quota exhausted | Wait for the quota to reset, use Workspace, or split sends across days. |
| CSV export is empty | No registrations loaded on the page | Click **Refresh** and try again. |
| Someone needs a welcome again after it was marked sent | The bulk pending welcome action skips rows already marked `Welcome sent` | Use the envelope button on that person's row (a targeted resend always sends), or set `Email_Status` back to `Pending welcome`. |

---

## Security notes

- Secrets live only in `.env.local` / Vercel and Apps Script Script Properties.
  Never put them in code, screenshots or chat messages.
- `APPS_SCRIPT_SECRET` is what stops strangers from using the club Gmail
  account to send mail. Treat it like a password.
- Tracking tokens are HMAC-signed and contain only the registration id, not the
  email address. Do not share `EMAIL_TRACKING_SECRET` or `ADMIN_PIN`.
- The admin page relies on the app's admin login. Do not share the admin PIN
  publicly.
- `EMAIL_TRACKING_SECRET` is better than relying on the `ADMIN_PIN` fallback,
  because rotating the admin PIN should not break tracking in old emails.

---

## Developer reference

| Path | Responsibility |
| --- | --- |
| `src/lib/email/bridge.js` | Posts the payload to the Apps Script bridge, checks its JSON reply, reports whether it is configured. |
| `src/lib/email/templates.js` | Renders the welcome and reminder HTML using the editable templates (inline styles). |
| `src/lib/email/tracking.js` | HMAC signing/verification of open-tracking tokens. |
| `src/lib/registrations/emailTemplates.js` | Default email copy, placeholder list, template normalisation. |
| `src/lib/registrations/sheets.js` | Registrations tab, headers, dedupe, updates, open logging. |
| `src/lib/registrations/formSchema.js` | Default fields, schema normalisation, answer validation. |
| `src/lib/registrations/forms.js` | Reads/writes the editable form definition and email templates (Registration_Form tab). |
| `src/lib/registrations/send.js` | Builds an email from the saved templates, sends it through the bridge, updates the row. |
| `src/app/api/registrations/route.js` | Public registration (POST) and registration list (GET). |
| `src/app/api/registrations/form/route.js` | Public form definition (GET) and admin save (PUT). |
| `src/app/api/registrations/email-templates/route.js` | Admin read (GET) and save (PUT) for the email templates. |
| `src/app/api/registrations/email/route.js` | Admin send endpoint, max 15 emails per request. |
| `src/app/api/email/open/[token]/route.js` | Returns the 1×1 GIF and records the open. |
| `src/app/register/page.js` | Public registration form. |
| `src/app/admin/registrations/page.js` | Admin-only wrapper page. |
| `src/app/components/registrations/RegistrationsAdmin.js` | Admin table, send buttons, CSV export. |

### Send API

`POST /api/registrations/email`

```json
{
  "action": "welcome",
  "ids": ["reg_example"],
  "message": "Optional note for reminders"
}
```

- `action`: `"welcome"` or `"reminder"`.
- `ids`: optional; limits the send to those registration ids.
- `message`: optional; used in reminder emails.
- Response: `{ ok, action, sent, failed, remaining, results }`.
- At most 15 emails are processed per request.
