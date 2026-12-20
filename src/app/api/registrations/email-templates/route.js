import { NextResponse } from "next/server";
import { getEmailTemplates, saveEmailTemplates } from "@/lib/registrations/forms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Admin: editable subjects/headings/bodies for the welcome and reminder emails.
export async function GET() {
  try {
    const templates = await getEmailTemplates();
    return NextResponse.json({ ok: true, templates });
  } catch (error) {
    console.error("Read email templates error:", error);
    return NextResponse.json({ ok: false, error: "Could not load email templates." }, { status: 503 });
  }
}

export async function PUT(request) {
  try {
    const body = await request.json();
    if (!body?.templates || typeof body.templates !== "object" || Array.isArray(body.templates)) {
      return NextResponse.json({ ok: false, error: "Email templates are required." }, { status: 400 });
    }
    const templates = await saveEmailTemplates(body.templates);
    return NextResponse.json({ ok: true, templates });
  } catch (error) {
    console.error("Save email templates error:", error);
    return NextResponse.json({ ok: false, error: "Could not save email templates." }, { status: 503 });
  }
}
