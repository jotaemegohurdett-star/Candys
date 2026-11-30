import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import { verifyMercadoPagoWebhookSignature } from "./mercadopago-webhook";
import { isFirstApproval } from "./order-state";

const secret = "test-signing-secret";
const nowMs = 1_800_000_000_000;
const timestamp = String(Math.floor(nowMs / 1000));
const dataId = "12345";
const requestId = "request-abc";
const manifest = `id:${dataId};request-id:${requestId};ts:${timestamp};`;
const v1 = createHmac("sha256", secret).update(manifest).digest("hex");
const signature = `ts=${timestamp},v1=${v1}`;

test("accepts a valid recent Mercado Pago signature", () => {
  assert.equal(verifyMercadoPagoWebhookSignature({ dataId, requestId, signature, secret, nowMs }), true);
});

test("rejects missing or mismatched signature data", () => {
  assert.equal(verifyMercadoPagoWebhookSignature({ dataId, requestId, signature: undefined, secret, nowMs }), false);
  assert.equal(verifyMercadoPagoWebhookSignature({ dataId, requestId: undefined, signature, secret, nowMs }), false);
  assert.equal(verifyMercadoPagoWebhookSignature({ dataId: "other", requestId, signature, secret, nowMs }), false);
});

test("rejects stale timestamps and malformed digests", () => {
  assert.equal(verifyMercadoPagoWebhookSignature({ dataId, requestId, signature, secret, nowMs: nowMs + 6 * 60 * 1000 }), false);
  assert.equal(verifyMercadoPagoWebhookSignature({ dataId, requestId, signature: `ts=${timestamp},v1=xyz`, secret, nowMs }), false);
});

test("only the first approved event triggers stock deduction", () => {
  assert.equal(isFirstApproval("pending", "approved"), true);
  assert.equal(isFirstApproval("rejected", "approved"), true);
  assert.equal(isFirstApproval("approved", "approved"), false);
  assert.equal(isFirstApproval("pending", "in_process"), false);
  assert.equal(isFirstApproval("pending", "rejected"), false);
});
