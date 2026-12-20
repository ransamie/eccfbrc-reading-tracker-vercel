import { NextResponse } from "next/server";
import { getFormSchema, saveFormSchema } from "@/lib/registrations/forms";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Public: the registration page renders whatever is configured here.
export async function GET() {
  try {
    const form = await getFormSchema();
    return NextResponse.json({ ok: true, form });
  } catch (error) {
    console.error("Read registration form error:", error);
    return NextResponse.json({ ok: false, error: "Could not load the registration form." }, { status: 503 });
  }
}

// Admin: save the form definition (fields, labels, required flags, options).
export async function PUT(request) {
  try {
    const body = await request.json();
    if (!body?.schema || !Array.isArray(body.schema.fields)) {
      return NextResponse.json({ ok: false, error: "A form schema with fields is required." }, { status: 400 });
    }
    const form = await saveFormSchema(body.schema);
    return NextResponse.json({ ok: true, form });
  } catch (error) {
    console.error("Save registration form error:", error);
    return NextResponse.json({ ok: false, error: "Could not save the registration form." }, { status: 503 });
  }
}
