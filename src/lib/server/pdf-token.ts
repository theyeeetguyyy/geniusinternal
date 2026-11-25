import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

/** Short-lived signed link so headless Chrome can open the print view of one quote. */
function secret() {
  const s = process.env.PDF_SIGNING_SECRET;
  if (!s || s.length < 16) throw new Error("PDF_SIGNING_SECRET is not set.");
  return s;
}

const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");

export function signPrintToken(quoteId: string, ttlSeconds = 300) {
  const payload = b64(JSON.stringify({ id: quoteId, exp: Math.floor(Date.now() / 1000) + ttlSeconds }));
  const sig = b64(createHmac("sha256", secret()).update(payload).digest());
  return `${payload}.${sig}`;
}

export function verifyPrintToken(token: string | undefined | null, quoteId: string): boolean {
  if (!token) return false;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;
  const expected = createHmac("sha256", secret()).update(payload).digest();
  const given = Buffer.from(sig, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return false;
  try {
    const { id, exp } = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { id: string; exp: number };
    return id === quoteId && exp > Date.now() / 1000;
  } catch {
    return false;
  }
}
