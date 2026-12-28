import { incrementQuota } from "@/lib/email/quotaTracker";
import { getDatabase } from "@/lib/googleSheets";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function POST() {
  try {
    const db = await getDatabase();
    const sheet = db.sheetsByTitle["Global_Settings"];
    if (!sheet) {
      return NextResponse.json({ ok: false, error: "Global_Settings sheet not found" }, { status: 404 });
    }

    await sheet.loadHeaderRow();
    const rows = await sheet.getRows();

    let resetCount = 0;
    for (const row of rows) {
      const key = row.get("Setting_Key");
      if (key && key.endsWith("_SENT_TODAY")) {
        await sheet.setRow(row.getRowIndex(), { ...row, Setting_Value: "0" });
        resetCount++;
      }
    }

    return NextResponse.json({ ok: true, resetCount });
  } catch (error) {
    console.error("Reset quota error:", error);
    return NextResponse.json({ ok: false, error: "Failed to reset quotas" }, { status: 500 });
  }
}
