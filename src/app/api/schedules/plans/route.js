import { NextResponse } from "next/server";
import { getDatabase } from "@/lib/googleSheets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const SHEET_TITLE = "Schedule_Plans";
const HEADERS = ["Plan_ID", "Name", "Source_File", "Total_Days", "Total_Rounds", "Plan_JSON", "Created_At", "Updated_At"];

async function getSheet() {
  const db = await getDatabase();
  let sheet = db.sheetsByTitle[SHEET_TITLE];
  if (!sheet) {
    sheet = await db.addSheet({ title: SHEET_TITLE, headerValues: HEADERS });
  } else {
    await sheet.loadHeaderRow().catch(() => {});
  }
  return sheet;
}

export async function GET() {
  try {
    const sheet = await getSheet();
    const rows = await sheet.getRows();
    const plans = rows
      .map(row => ({
        id: row.get("Plan_ID"),
        name: row.get("Name"),
        sourceName: row.get("Source_File"),
        totalDays: Number(row.get("Total_Days") || 0),
        totalRounds: Number(row.get("Total_Rounds") || 0),
        createdAt: row.get("Created_At"),
        updatedAt: row.get("Updated_At"),
      }))
      .filter(p => p.id)
      .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    return NextResponse.json({ ok: true, plans, source: "cloud" });
  } catch (error) {
    console.error("List schedule plans error:", error);
    return NextResponse.json({ ok: false, error: "Cloud storage is unavailable.", plans: [], source: "unavailable" }, { status: 503 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const plan = body.plan;
    if (!plan?.days?.length) {
      return NextResponse.json({ ok: false, error: "A plan with days is required." }, { status: 400 });
    }
    const sheet = await getSheet();
    const rows = await sheet.getRows();
    const now = new Date().toISOString();
    const id = body.id || rows.find(r => r.get("Plan_ID") === body.id)?.get("Plan_ID") || `plan_${Date.now().toString(36)}`;

    const payload = {
      Plan_ID: id,
      Name: String(plan.name || "Untitled plan").slice(0, 120),
      Source_File: String(plan.sourceName || "").slice(0, 200),
      Total_Days: plan.days.length,
      Total_Rounds: plan.rounds?.length || 0,
      Plan_JSON: JSON.stringify(plan),
      Created_At: rows.find(r => r.get("Plan_ID") === id)?.get("Created_At") || now,
      Updated_At: now,
    };

    const existing = rows.find(r => r.get("Plan_ID") === id);
    if (existing) {
      for (const [key, value] of Object.entries(payload)) existing.set(key, value);
      await existing.save();
    } else {
      await sheet.addRow(payload);
    }

    return NextResponse.json({ ok: true, id, updatedAt: now, source: "cloud" });
  } catch (error) {
    console.error("Save schedule plan error:", error);
    return NextResponse.json({ ok: false, error: "Could not save to cloud storage." }, { status: 503 });
  }
}

export async function DELETE(request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ ok: false, error: "id is required" }, { status: 400 });
    const sheet = await getSheet();
    const rows = await sheet.getRows();
    const row = rows.find(r => r.get("Plan_ID") === id);
    if (!row) return NextResponse.json({ ok: false, error: "Plan not found" }, { status: 404 });
    await row.delete();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Delete schedule plan error:", error);
    return NextResponse.json({ ok: false, error: "Could not delete from cloud storage." }, { status: 503 });
  }
}

// Load a single plan's full JSON.
export async function PATCH(request) {
  try {
    const { id } = await request.json();
    if (!id) return NextResponse.json({ ok: false, error: "id is required" }, { status: 400 });
    const sheet = await getSheet();
    const rows = await sheet.getRows();
    const row = rows.find(r => r.get("Plan_ID") === id);
    if (!row) return NextResponse.json({ ok: false, error: "Plan not found" }, { status: 404 });
    const plan = JSON.parse(row.get("Plan_JSON") || "{}");
    return NextResponse.json({ ok: true, plan, id, updatedAt: row.get("Updated_At") });
  } catch (error) {
    console.error("Load schedule plan error:", error);
    return NextResponse.json({ ok: false, error: "Could not load that plan." }, { status: 503 });
  }
}
