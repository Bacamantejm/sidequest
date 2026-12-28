import crypto from "node:crypto";
import type { DemoUser } from "@/lib/demo-auth";
import { parseDemoUser } from "@/lib/demo-auth";

const DEV_FALLBACK_SECRET = "sidequest-local-dev-session-secret";

function getSessionSecret(): string | null {
  const configured = process.env.DEMO_SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) return configured;
  if (process.env.NODE_ENV === "production") return null;
  return DEV_FALLBACK_SECRET;
}

function hmacSign(payloadB64: string, secret: string): string {
  return crypto.createHmac("sha256", secret).update(payloadB64).digest("base64url");
}

export function signDemoUserCookie(user: DemoUser): string {
  const secret = getSessionSecret();
  if (!secret) {
    throw new Error("DEMO_SESSION_SECRET must be set (min 16 chars) in production.");
  }
  const payloadB64 = Buffer.from(JSON.stringify(user), "utf8").toString("base64url");
  const sig = hmacSign(payloadB64, secret);
  return `${payloadB64}.${sig}`;
}

export function verifyDemoUserCookie(raw?: string | null): DemoUser | null {
  if (!raw) return null;
  const secret = getSessionSecret();
  if (!secret) return null;

  const parts = raw.split(".");
  if (parts.length !== 2) return null;

  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return null;

  const expectedSig = hmacSign(payloadB64, secret);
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
