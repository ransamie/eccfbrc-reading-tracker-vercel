import { NextResponse } from "next/server";
import { getDatabase } from "@/lib/googleSheets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const SHEET_TITLE = "Devotion_Quotes";
const HEADERS = [
  "Quote_ID",
  "Quote_Text",
  "Reference",
  "Author",
  "Category",
  "Edition",
  "Palette_ID",
  "Font_Scale",
  "Show_Reference",
  "Created_At",
  "Updated_At",
];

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

function clean(value, max) {
  return String(value ?? "").trim().slice(0, max);
}

function rowToQuote(row) {
  return {
    id: row.get("Quote_ID"),
    text: row.get("Quote_Text") || "",
    reference: row.get("Reference") || "",
    author: row.get("Author") || "",
    category: row.get("Category") || "",
    edition: row.get("Edition") || "",
    design: {
      paletteId: row.get("Palette_ID") || "template",
      fontScale: Number(row.get("Font_Scale") || 1) || 1,
      showReference: String(row.get("Show_Reference") ?? "true").toLowerCase() !== "false",
    },
    createdAt: row.get("Created_At"),
    updatedAt: row.get("Updated_At"),
  };
}

export async function GET() {
  try {
    const sheet = await getSheet();
    const rows = await sheet.getRows();
    const quotes = rows
      .map(rowToQuote)
      .filter(q => q.id)
      .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    return NextResponse.json({ ok: true, quotes, source: "cloud" });
  } catch (error) {
    console.error("List quotes error:", error);
    return NextResponse.json(
      { ok: false, error: "Cloud storage is unavailable.", quotes: [], source: "unavailable" },
      { status: 503 }
    );
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const quote = body.quote || {};
    const text = clean(quote.text, 1200);
    if (!text) {
      return NextResponse.json({ ok: false, error: "Quote text is required." }, { status: 400 });
    }

    const sheet = await getSheet();
    const rows = await sheet.getRows();
    const now = new Date().toISOString();

    const requestedId = clean(body.id || quote.id, 120);
    const id = requestedId && !requestedId.startsWith("local_")
      ? requestedId
      : `quote_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const existing = rows.find(r => r.get("Quote_ID") === id);

    const design = quote.design || {};
    const fontScale = Number(design.fontScale);
    const payload = {
      Quote_ID: id,
      Quote_Text: text,
      Reference: clean(quote.reference, 160),
      Author: clean(quote.author, 160),
      Category: clean(quote.category, 80),
      Edition: clean(quote.edition, 80),
      Palette_ID: clean(design.paletteId || "template", 40),
      Font_Scale: Number.isFinite(fontScale) ? Math.min(1.4, Math.max(0.7, fontScale)) : 1,
      Show_Reference: design.showReference === false ? "false" : "true",
      Created_At: existing?.get("Created_At") || now,
      Updated_At: now,
    };

    if (existing) {
      for (const [key, value] of Object.entries(payload)) existing.set(key, value);
      await existing.save();
    } else {
      await sheet.addRow(payload);
    }

    return NextResponse.json({ ok: true, id, updatedAt: now, source: "cloud" });
  } catch (error) {
    console.error("Save quote error:", error);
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
    const row = rows.find(r => r.get("Quote_ID") === id);
    if (!row) return NextResponse.json({ ok: false, error: "Quote not found" }, { status: 404 });
    await row.delete();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Delete quote error:", error);
    return NextResponse.json({ ok: false, error: "Could not delete from cloud storage." }, { status: 503 });
  }
}
