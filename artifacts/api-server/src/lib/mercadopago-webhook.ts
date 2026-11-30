import { createHmac, timingSafeEqual } from "node:crypto";

export function verifyMercadoPagoWebhookSignature(input: {
  dataId: string;
  requestId: string | undefined;
  signature: string | undefined;
  secret: string | undefined;
  nowMs?: number;
}): boolean {
  const { dataId, requestId, signature, secret } = input;
  if (!dataId || !requestId || !signature || !secret) return false;

  const parts = Object.fromEntries(signature.split(",").map((part) => {
    const [key, ...value] = part.trim().split("=");
    return [key, value.join("=")];
  }));
  if (!parts.ts || !parts.v1 || !/^[a-f0-9]{64}$/i.test(parts.v1)) return false;
  const timestamp = Number(parts.ts);
  if (!Number.isFinite(timestamp) || Math.abs((input.nowMs ?? Date.now()) - timestamp * 1000) > 5 * 60 * 1000) {
    return false;
  }

  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${parts.ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest();
  const supplied = Buffer.from(parts.v1, "hex");
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}
