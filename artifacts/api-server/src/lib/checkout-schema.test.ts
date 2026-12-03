import assert from "node:assert/strict";
import test from "node:test";
import { CreatePaymentPreferenceBody } from "@workspace/api-zod";

const emailSchema = CreatePaymentPreferenceBody.shape.customer.shape.email;

test("checkout accepts ordinary and plus-addressed customer emails", () => {
  assert.equal(emailSchema.safeParse("cliente@gmail.com").success, true);
  assert.equal(emailSchema.safeParse("cliente+mascota@example.cl").success, true);
});

test("checkout rejects malformed customer emails", () => {
  assert.equal(emailSchema.safeParse("mal-correo").success, false);
  assert.equal(emailSchema.safeParse("texto@dominio").success, false);
});

test("checkout accepts the domicile or branch shipping choices", () => {
  const fulfillmentSchema = CreatePaymentPreferenceBody.shape.fulfillment;
  assert.equal(fulfillmentSchema.safeParse({ method: "shipping", deliveryType: "home" }).success, true);
  assert.equal(fulfillmentSchema.safeParse({ method: "shipping", deliveryType: "branch" }).success, true);
  assert.equal(fulfillmentSchema.safeParse({ method: "shipping", deliveryType: "invalid" }).success, false);
});
