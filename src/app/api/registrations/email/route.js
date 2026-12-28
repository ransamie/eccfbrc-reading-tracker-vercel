import { NextResponse } from "next/server";
import { bridgeConfigured } from "@/lib/email/bridge";
import {
  getPublicSettings,
  getRegistrationsSheet,
  listRegistrations,
  updateRegistrationsBatch,
} from "@/lib/registrations/sheets";
import { getEmailTemplates, getFormSchema } from "@/lib/registrations/forms";
import { sendRegistrationEmail } from "@/lib/registrations/send";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const BATCH_SIZE = 15;

export async function POST(request) {
  try {
    if (!bridgeConfigured()) {
      return NextResponse.json(
        { ok: false, error: "Email sending is not configured. Set RESEND_API_KEY in the environment." },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const action = body.action === "reminder" ? "reminder" : "welcome";
    const ids = Array.isArray(body.ids) && body.ids.length ? body.ids : null;
    const message = String(body.message || "").slice(0, 500);

    const all = await listRegistrations();
    let eligible = all.filter(r => !r.unsubscribed && r.email);
    if (ids) {
      // Explicit targets (a resend) are always honoured, even if already sent.
      eligible = eligible.filter(r => ids.includes(r.id));
    } else if (action === "welcome") {
      eligible = eligible.filter(r => r.emailStatus !== "Welcome sent");
    }

    const batch = eligible.slice(0, BATCH_SIZE);
    if (!batch.length) {
      return NextResponse.json({ ok: true, sent: 0, failed: 0, remaining: 0, results: [] });
    }

    const sheet = await getRegistrationsSheet();
    const allRows = await sheet.getRows();

    const [settings, form, templates] = await Promise.all([
      getPublicSettings(),
      getFormSchema().catch(() => null),
      getEmailTemplates(),
    ]);
    const origin = new URL(request.url).origin;
    const results = [];
    const failurePatches = [];

    for (const registration of batch) {
      try {
        // This also records the successful send on the sheet.
        await sendRegistrationEmail({
          registration,
          allRows,
          kind: action,
          origin,
          settings,
          message,
          formEdition: form ? form.edition : "",
          templates,
        });
        results.push({ id: registration.id, name: registration.name, ok: true });
      } catch (error) {
        console.error(`Email (${action}) failed for ${registration.id}:`, error);
        results.push({ id: registration.id, name: registration.name, ok: false, error: String(error.message || error) });
        failurePatches.push({
          id: registration.id,
          patch: { emailStatus: `Failed: ${String(error.message || error).slice(0, 120)}` },
        });
      }
    }

    await updateRegistrationsBatch(allRows, failurePatches).catch(err => console.error("Batch sheet update failed:", err));

    return NextResponse.json({
      ok: true,
      action,
      sent: results.filter(r => r.ok).length,
      failed: results.filter(r => !r.ok).length,
      remaining: Math.max(0, eligible.length - batch.length),
      results,
    });
  } catch (error) {
    console.error("Send registration email error:", error);
    return NextResponse.json(
      { ok: false, error: error?.message ? `Could not send emails: ${error.message}` : "Could not send emails." },
      { status: 500 }
    );
  }
}