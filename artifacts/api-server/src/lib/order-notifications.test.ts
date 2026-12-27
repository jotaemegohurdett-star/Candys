import assert from "node:assert/strict";
import { test } from "node:test";
import type { Order } from "@workspace/db";
import { sendApprovedOrderEmails } from "./order-notifications";

const order: Order = {
  id: "12345678-1234-4234-9234-123456789abc",
  mpPreferenceId: "preference-test",
  mpPaymentId: "payment-test",
  status: "approved",
  items: [{ title: "Porta mascota", quantity: 1, unit_price: 10000 }],
  totalAmount: 10000,
  buyerEmail: "client@example.com",
  buyerName: "Cliente de prueba",
  buyerPhone: "+56912345678",
  fulfillmentMethod: "pickup",
  shippingProvider: null,
  shippingRecipient: null,
  shippingAddress: null,
  shippingComuna: null,
  shippingRegion: null,
  shippingInstructions: null,
  createdAt: new Date("2026-12-01T12:00:00.000Z"),
  updatedAt: new Date("2026-12-01T12:00:00.000Z"),
};

test("Vercel sends buyer and store emails through the configured Resend API key", async () => {
  const previousVercel = process.env["VERCEL"];
  const previousApiKey = process.env["RESEND_API_KEY"];
  const originalFetch = globalThis.fetch;
  const requests: Array<{ url: string; init: RequestInit }> = [];

  process.env["VERCEL"] = "1";
  process.env["RESEND_API_KEY"] = "unit-test-key";
  globalThis.fetch = async (input, init) => {
    requests.push({ url: String(input), init: init ?? {} });
    return new Response(null, { status: 200 });
  };

  try {
    await sendApprovedOrderEmails(order);
    assert.equal(requests.length, 2);
    assert.deepEqual(
      requests.map(request => new URL(request.url).hostname),
      ["api.resend.com", "api.resend.com"],
    );
    for (const request of requests) {
      const headers = new Headers(request.init.headers);
      assert.equal(headers.get("Authorization"), "Bearer unit-test-key");
      assert.equal(headers.get("Content-Type"), "application/json");
      assert.ok(headers.get("Idempotency-Key")?.startsWith("candyspet-order-"));
    }
  } finally {
    globalThis.fetch = originalFetch;
    if (previousVercel === undefined) delete process.env["VERCEL"];
    else process.env["VERCEL"] = previousVercel;
    if (previousApiKey === undefined) delete process.env["RESEND_API_KEY"];
    else process.env["RESEND_API_KEY"] = previousApiKey;
  }
});

test("Vercel fails clearly instead of relying on the Replit email connector", async () => {
  const previousVercel = process.env["VERCEL"];
  const previousApiKey = process.env["RESEND_API_KEY"];
  const originalFetch = globalThis.fetch;
  let fetchCalled = false;

  process.env["VERCEL"] = "1";
  delete process.env["RESEND_API_KEY"];
  globalThis.fetch = async () => {
    fetchCalled = true;
    return new Response(null, { status: 200 });
  };

  try {
    await assert.rejects(
      sendApprovedOrderEmails(order),
      /2 order notification email\(s\) failed/,
    );
    assert.equal(fetchCalled, false);
  } finally {
    globalThis.fetch = originalFetch;
    if (previousVercel === undefined) delete process.env["VERCEL"];
    else process.env["VERCEL"] = previousVercel;
    if (previousApiKey === undefined) delete process.env["RESEND_API_KEY"];
    else process.env["RESEND_API_KEY"] = previousApiKey;
  }
});
