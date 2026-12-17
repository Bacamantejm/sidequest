import crypto from "node:crypto";

export interface CreditTopUpPackage {
  id: string;
  label: string;
  credits: number;
  bonusCredits: number;
  amountCentavos: number;
  pricePhp: number;
}

export const PAYMONGO_TOPUP_PACKAGES: CreditTopUpPackage[] = [
  {
    id: "starter_100",
    label: "100 Treat Credits",
    credits: 100,
    bonusCredits: 0,
    amountCentavos: 10000,
    pricePhp: 100,
  },
  {
    id: "popular_260",
    label: "260 Treat Credits",
    credits: 260,
    bonusCredits: 10,
    amountCentavos: 25000,
    pricePhp: 250,
  },
  {
    id: "hero_550",
    label: "550 Treat Credits",
    credits: 550,
    bonusCredits: 50,
    amountCentavos: 50000,
    pricePhp: 500,
  },
  {
    id: "campus_1150",
    label: "1,150 Treat Credits",
    credits: 1150,
    bonusCredits: 150,
    amountCentavos: 100000,
    pricePhp: 1000,
  },
];

export function getTopUpPackageById(id: string): CreditTopUpPackage | undefined {
  return PAYMONGO_TOPUP_PACKAGES.find((p) => p.id === id);
}

/**
 * Verifies PayMongo's `Paymongo-Signature` header (`t=...,te=...,li=...`).
 */
export function verifyPaymongoSignature(
  rawBody: string,
  signatureHeader: string | null,
  webhookSecret: string,
): boolean {
  if (!signatureHeader || !webhookSecret) return false;
  const parts = Object.fromEntries(
    signatureHeader.split(",").map((kv) => {
      const idx = kv.indexOf("=");
      return idx === -1 ? [kv.trim(), ""] : [kv.slice(0, idx).trim(), kv.slice(idx + 1).trim()];
    }),
  );

  const timestamp = parts.t;
  const candidate = parts.li || parts.te;
  if (!timestamp || !candidate) return false;

  const expected = crypto
    .createHmac("sha256", webhookSecret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");

  try {
    const a = Buffer.from(expected, "hex");
    const b = Buffer.from(candidate, "hex");
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
