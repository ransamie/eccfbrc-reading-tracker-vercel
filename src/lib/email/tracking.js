import crypto from "crypto";

// Signed, stateless tokens for the open-tracking pixel. The token carries the
// registration id so the pixel route can log an open without a session.
function secret() {
  return process.env.EMAIL_TRACKING_SECRET || process.env.ADMIN_PIN || "eccfbrc-email-tracking";
}

export function signToken(id) {
  const payload = Buffer.from(String(id)).toString("base64url");
  const sig = crypto.createHmac("sha256", secret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyToken(token) {
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = crypto.createHmac("sha256", secret()).update(payload).digest("base64url");
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    return Buffer.from(payload, "base64url").toString("utf8");
  } catch {
    return null;
  }
}
