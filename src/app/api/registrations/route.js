import { NextResponse } from "next/server";
import { bridgeConfigured } from "@/lib/email/bridge";
import {
  REGISTRATION_ROLES,
  createRegistration,
  deleteRegistration,
  findRegistration,
  getPublicSettings,
  listRegistrations,
  normalizeEmail,
  normalizePhone,
  updateRegistration,
} from "@/lib/registrations/sheets";
import { getEmailTemplates, getFormSchema } from "@/lib/registrations/forms";
import { composeFullName, isFormClosed, validateValues } from "@/lib/registrations/formSchema";
import { sendRegistrationEmail } from "@/lib/registrations/send";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  try {
    const [registrations, settings, form] = await Promise.all([
      listRegistrations(),
      getPublicSettings().catch(() => ({})),
      getFormSchema(),
    ]);
    return NextResponse.json({
      ok: true,
      registrations,
      form,
      bridgeConfigured: bridgeConfigured(),
      publicUrl: process.env.NEXT_PUBLIC_APP_URL || null,
      settings: {
        challengeName: settings.Challenge_Name || "ECCF Bible Reading Challenge",
        edition: settings.Challenge_Edition || "",
      },
    });
  } catch (error) {
    console.error("List registrations error:", error);
    return NextResponse.json({ ok: false, error: "Could not load registrations." }, { status: 503 });
  }
}

export async function DELETE(request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ ok: false, error: "id is required" }, { status: 400 });
    const deleted = await deleteRegistration(id);
    if (!deleted) return NextResponse.json({ ok: false, error: "Registration not found" }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Delete registration error:", error);
    return NextResponse.json({ ok: false, error: "Could not delete that registration." }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    const body = await request.json();
    const { id, patch } = body;
    if (!id || !patch) {
      return NextResponse.json({ ok: false, error: "id and patch are required" }, { status: 400 });
    }
    if (patch.role !== undefined && !REGISTRATION_ROLES.includes(patch.role)) {
      return NextResponse.json(
        { ok: false, error: `Role must be one of: ${REGISTRATION_ROLES.join(", ")}.` },
        { status: 400 }
      );
    }
    const updated = await updateRegistration(id, patch);
    if (!updated) {
      return NextResponse.json({ ok: false, error: "Registration not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, registration: updated });
  } catch (error) {
    console.error("Update registration error:", error);
    return NextResponse.json({ ok: false, error: "Could not update registration." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    
    // Handle admin_bulk_append - bypasses leader assignment and edition settings
    if (body.action === "admin_bulk_append") {
      const { members } = body;
      if (!members || !Array.isArray(members)) {
        return NextResponse.json({ ok: false, error: "Members array is required" }, { status: 400 });
      }
      
      const createdMembers = [];
      for (const member of members) {
        // Create registration without edition/form validation
        const registration = await createRegistration({
          name: member.name,
          email: member.email,
          phone: member.phone,
          source: "admin_bulk_append",
          formData: {}
        });
        
        // Auto-assign as Member role (bypasses leader assignment)
        await updateRegistrantRole(registration.id, "Member");
        
        createdMembers.push({
          id: registration.id,
          name: registration.name,
          role: "Member"
        });
      }
      
      return NextResponse.json({ 
        ok: true, 
        created: createdMembers.length,
        members: createdMembers
      });
    }
    
    let values;
    if (body.values && typeof body.values === "object") {
      values = body.values;
    } else {
      const first = body.first_name ?? body.firstName;
      const last = body.last_name ?? body.lastName;
      if (first == null && last == null && body.name) {
        const parts = String(body.name).trim().split(/\s+/).filter(Boolean);
        values = { first_name: parts.shift() || "", last_name: parts.join(" "), email: body.email, phone: body.phone };
      } else {
        values = { first_name: first, last_name: last, email: body.email, phone: body.phone };
      }
    }

    const checked = validateValues(schema, values);
    if (!checked.ok) {
      return NextResponse.json({ ok: false, error: checked.errors[0], errors: checked.errors }, { status: 400 });
    }

    const name = composeFullName(checked.values);
    const email = normalizeEmail(checked.values.email);
    const phone = normalizePhone(checked.values.phone);
    const formData = { ...checked.values };
    delete formData.first_name;
    delete formData.last_name;
    delete formData.name;
    delete formData.email;
    delete formData.phone;

    if (!name || !email) {
      return NextResponse.json({ ok: false, error: "First name, last name and email are required." }, { status: 400 });
    }

    const existing = await findRegistration({ email, phone });
    if (existing) {
      return NextResponse.json({
        ok: true,
        alreadyRegistered: true,
        id: existing.id,
        name: existing.name,
        message: "You're already registered for this reading.",
      });
    }

    const registration = await createRegistration({ name, email, phone, source: "web", formData });

    let welcomeEmailSent = false;
    let emailError = null;
    if (registration?.email && bridgeConfigured()) {
      try {
        const [settings, templates] = await Promise.all([
          getPublicSettings(),
          getEmailTemplates(),
        ]);
        const origin = new URL(request.url).origin;
        await sendRegistrationEmail({ registration, kind: "welcome", origin, settings, formEdition: schema.edition, templates });
        welcomeEmailSent = true;
      } catch (error) {
        console.error("Welcome email failed:", error);
        emailError = "Registration saved, but the welcome email could not be sent yet.";
        await updateRegistration(registration.id, {
          emailStatus: `Welcome failed: ${String(error.message || error).slice(0, 120)}`,
        }).catch(() => {});
      }
    }

    return NextResponse.json({
      ok: true,
      id: registration?.id,
      name: registration?.name,
      welcomeEmailSent,
      emailError,
      bridgeConfigured: bridgeConfigured(),
    });
  } catch (error) {
    console.error("Create registration error:", error);
    return NextResponse.json({ ok: false, error: "Registration could not be saved. Please try again." }, { status: 500 });
  }
}
