import assert from "node:assert/strict";
import test from "node:test";
import { getEstimatedDeliveryBusinessDays } from "./shipping-estimate";

test("delivery estimate is two business days for Metropolitan Region", () => {
  assert.equal(getEstimatedDeliveryBusinessDays("Región Metropolitana"), 2);
});

test("delivery estimate is three business days for regions X and XI", () => {
  assert.equal(getEstimatedDeliveryBusinessDays("Región de Los Lagos"), 3);
  assert.equal(
    getEstimatedDeliveryBusinessDays("Región de Aysén del General Carlos Ibáñez del Campo"),
    3,
  );
});

test("delivery estimate is four business days for other supported regions", () => {
  assert.equal(getEstimatedDeliveryBusinessDays("Región de Arica y Parinacota"), 4);
  assert.equal(getEstimatedDeliveryBusinessDays("Región de Valparaíso"), 4);
  assert.equal(getEstimatedDeliveryBusinessDays("Región de Magallanes y de la Antártica Chilena"), 4);
});

test("unknown or missing regions do not get a misleading delivery estimate", () => {
  assert.equal(getEstimatedDeliveryBusinessDays("Región no reconocida"), null);
  assert.equal(getEstimatedDeliveryBusinessDays(null), null);
});
