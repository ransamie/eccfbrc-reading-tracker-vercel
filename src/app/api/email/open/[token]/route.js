import { verifyToken } from "@/lib/email/tracking";
import { recordOpen } from "@/lib/registrations/sheets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 1x1 transparent GIF
const GIF = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");

export async function GET(request, { params }) {
  const rawToken = params?.token ? decodeURIComponent(params.token) : "";
  const id = verifyToken(rawToken);
  if (id) {
    await recordOpen(id).catch(error => console.error("Record open failed:", error));
  }
  return new Response(GIF, {
    status: 200,
    headers: {
      "Content-Type": "image/gif",
      "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      Pragma: "no-cache",
    },
  });
}
