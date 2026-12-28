import { NextResponse } from "next/server";
import { syncTeamsFromTracker } from "@/lib/registrations/sheets";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST() {
  try {
    const synced = await syncTeamsFromTracker();
    return NextResponse.json({ ok: true, synced });
  } catch (error) {
    console.error("Sync teams error:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to sync teams." },
      { status: 500 }
    );
  }
}
