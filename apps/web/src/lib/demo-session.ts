import crypto from "node:crypto";
import type { DemoUser } from "@/lib/demo-auth";
import { parseDemoUser } from "@/lib/demo-auth";

const SESSION_SECRET =
  process.env.DEMO_SESSION_SECRET ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  "sidequest-local-dev-session-secret";

function hmacSign(payloadB64: string): string {
  return crypto.createHmac("sha256", SESSION_SECRET).update(payloadB64).digest("base64url");
}

export function signDemoUserCookie(user: DemoUser): string {
  const payloadB64 = Buffer.from(JSON.stringify(user), "utf8").toString("base64url");
  const sig = hmacSign(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function verifyDemoUserCookie(raw?: string | null): DemoUser | null {
  if (!raw) return null;
  const parts = raw.split(".");
  if (parts.length !== 2) return null;

  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return null;

  const expectedSig = hmacSign(payloadB64);
  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const json = Buffer.from(payloadB64, "base64url").toString("utf8");
    return parseDemoUser(encodeURIComponent(json));
  } catch {
    return null;
  }
}
