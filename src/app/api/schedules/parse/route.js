import { NextResponse } from "next/server";
import { extractText, getDocumentProxy } from "unpdf";
import { parseScheduleText } from "@/lib/schedule/parser";
import { validatePlan } from "@/lib/schedule/validate";
import { buildRounds } from "@/lib/schedule/rounds";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_BYTES = 15 * 1024 * 1024;

export async function POST(request) {
  try {
    const contentType = request.headers.get("content-type") || "";
    let text = "";
    let sourceName = "Pasted schedule";

    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      if (!file || typeof file === "string") {
        return NextResponse.json({ ok: false, error: "No file was uploaded." }, { status: 400 });
      }
      if (file.size > MAX_BYTES) {
        return NextResponse.json({ ok: false, error: "File is larger than 15 MB." }, { status: 413 });
      }
      sourceName = file.name || "upload";
      const bytes = new Uint8Array(await file.arrayBuffer());
      const isPdf = /\.pdf$/i.test(sourceName) || file.type === "application/pdf";
      if (isPdf) {
        const pdf = await getDocumentProxy(bytes);
        const extracted = await extractText(pdf, { mergePages: true });
        text = Array.isArray(extracted.text) ? extracted.text.join("\n") : extracted.text;
      } else {
        text = new TextDecoder().decode(bytes);
      }
    } else {
      const body = await request.json().catch(() => ({}));
      text = String(body.text || "");
      sourceName = String(body.name || "Pasted schedule");
    }

    if (!text.trim()) {
      return NextResponse.json({ ok: false, error: "The document contained no readable text." }, { status: 422 });
    }

    const parsed = parseScheduleText(text);
    if (!parsed.days.length) {
      return NextResponse.json(
        { ok: false, error: "No day/reading pairs were found. The PDF may be scanned; try a text-based PDF or paste the schedule text." },
        { status: 422 }
      );
    }

    const rounds = buildRounds(parsed.days, parsed.roundsTable);
    const plan = {
      name: sourceName.replace(/\.(pdf|txt)$/i, ""),
      sourceName,
      days: parsed.days,
      rounds,
      roundsTable: parsed.roundsTable,
      meta: parsed.meta,
      warnings: parsed.warnings,
    };
    const validation = validatePlan(plan);

    return NextResponse.json({ ok: true, plan, validation });
  } catch (error) {
    console.error("Schedule parse error:", error);
    return NextResponse.json(
      { ok: false, error: `Could not read that document: ${error?.message || "unknown error"}` },
      { status: 500 }
    );
  }
}
