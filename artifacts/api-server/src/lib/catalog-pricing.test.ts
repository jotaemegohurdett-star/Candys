import { test } from "node:test";
import assert from "node:assert/strict";
import { priceCheckout, resolvePrice, positiveInteger, priceKey, stockVariantId, CheckoutError, type CheckoutItem } from "./catalog-pricing";
import { canonicalProductId, colorForStockRow, visibleStockRows } from "./catalog-models";

const settings = { price_m: "15990", price_l: "17990", price_p5_m: "22990", price_p5_l: "25990" };
const stocks = [
  { productId: "p1", productName: "Bolso existente", size: "M", qty: 10 },
  { productId: "p5", productName: "Bolso nuevo", size: "M", qty: 3 },
  { productId: "p5", productName: "Bolso nuevo", size: "L", qty: 10 },
];
const item = (overrides: Partial<CheckoutItem> = {}): CheckoutItem => ({
  productId: "p5", title: "Título del navegador", size: "M", quantity: 1, unit_price: 1, ...overrides,
});
const shipping = item({ productId: "shipping", size: undefined, title: "Despacho", quantity: 1, unit_price: 1 });
const throwsCode = (items: CheckoutItem[], code: string, fulfillment?: Parameters<typeof priceCheckout>[3]) =>
  assert.throws(() => priceCheckout(items, settings, stocks, fulfillment), error => error instanceof CheckoutError && error.code === code);

test("product overrides are isolated and old products retain their global prices", () => {
  assert.equal(priceKey("p5", "M"), "price_p5_m");
  assert.equal(resolvePrice(settings, "p5", "M"), 22990);
  assert.equal(resolvePrice(settings, "p5", "L"), 25990);
  const editedProductSettings = { ...settings, [priceKey("p5", "M")]: "24990" };
  assert.equal(resolvePrice(editedProductSettings, "p5", "M"), 24990);
  assert.equal(priceCheckout([item()], editedProductSettings, stocks)[0].unit_price, 24990);
  assert.equal(resolvePrice(editedProductSettings, "p5", "L"), 25990);
  assert.equal(resolvePrice(settings, "p1", "M"), 15990);
  assert.equal(resolvePrice({ ...settings, price_m: "16990" }, "p5", "M"), 22990);
  assert.equal(resolvePrice({}, "p1", "L"), 17990);
});

test("Bomber, Sofía and Premium keep their agreed model prices", () => {
  assert.equal(resolvePrice(settings, "p12", "M"), 15990);
  assert.equal(resolvePrice(settings, "p25", "L"), 17990);
  assert.equal(resolvePrice(settings, "p26", "M"), 18990);
  assert.equal(resolvePrice(settings, "p26", "L"), 20990);
  assert.equal(resolvePrice({ ...settings, price_p26_m: "19990" }, "p26", "M"), 19990);
});

test("browser price, title and currency are not authoritative", () => {
  const [priced] = priceCheckout([item({ currency_id: "USD" })], settings, stocks);
  assert.equal(priced.unit_price, 22990);
  assert.equal(priced.currency_id, "CLP");
  assert.equal(priced.title, "Bolso nuevo · Talla M");
});

test("shipping uses the fixed Montaña rates by coverage and delivery choice", () => {
  const atHome = { method: "shipping", region: "Región de Atacama", deliveryType: "home" } as const;
  const atBranch = { ...atHome, deliveryType: "branch" } as const;
  const north = { ...atHome, region: "Región de Arica y Parinacota" } as const;
  const austral = { ...atHome, region: "Región de Magallanes y de la Antártica Chilena" } as const;

  assert.equal(priceCheckout([item(), shipping], settings, stocks, atHome)[1].unit_price, 4150);
  assert.equal(priceCheckout([item(), shipping], settings, stocks, atBranch)[1].unit_price, 3960);
  assert.equal(priceCheckout([item(), shipping], settings, stocks, north)[1].unit_price, 5030);
  assert.equal(priceCheckout([item(), shipping], settings, stocks, { ...north, deliveryType: "branch" })[1].unit_price, 4770);
  assert.equal(priceCheckout([item(), shipping], settings, stocks, austral)[1].unit_price, 5300);
  assert.equal(priceCheckout([item(), shipping], settings, stocks, { ...austral, deliveryType: "branch" })[1].unit_price, 5050);
});

test("Metropolitana and VI charge a fixed $3,500 for home or branch, including above the free-shipping threshold", () => {
  const regions = [
    "Región Metropolitana",
    "Región del Libertador General Bernardo O'Higgins",
  ];
  for (const region of regions) {
    for (const deliveryType of ["home", "branch"] as const) {
      const fulfillment = { method: "shipping", region, deliveryType } as const;
      assert.equal(
        priceCheckout([item({ size: "L", quantity: 2 }), shipping], settings, stocks, fulfillment)[1].unit_price,
        3500,
      );
    }
  }
});

test("existing free-shipping promotion remains only in its covered regions", () => {
  const home = { method: "shipping", region: "Región Metropolitana", deliveryType: "home" } as const;
  const outsidePromo = { ...home, region: "Región de Arica y Parinacota" } as const;
  assert.equal(priceCheckout([item({ size: "L", quantity: 2 }), shipping], settings, stocks, home)[1].unit_price, 3500);
  assert.equal(priceCheckout([item({ quantity: 2 }), shipping], settings, stocks, home)[1].unit_price, 3500);
  assert.equal(priceCheckout([item(), shipping], { ...settings, price_p5_m: "49900" }, stocks, home)[1].unit_price, 3500);
  assert.equal(priceCheckout([item({ size: "L", quantity: 2 }), shipping], settings, stocks, outsidePromo)[1].unit_price, 5030);
  const maule = { ...home, region: "Región del Maule" } as const;
  assert.equal(priceCheckout([item({ size: "L", quantity: 2 }), shipping], settings, stocks, maule)[1].unit_price, 0);
});

test("shipping checkout requires an allowed region, modality and matching shipping line", () => {
  throwsCode([item(), shipping], "INVALID_SHIPPING");
  assert.throws(
    () => priceCheckout([item(), shipping], settings, stocks, {
      method: "shipping",
      region: "Región Metropolitana",
      deliveryType: "pickup" as never,
    }),
    error => error instanceof CheckoutError && error.code === "INVALID_SHIPPING",
  );
  assert.throws(
    () => priceCheckout([item(), shipping], settings, stocks, {
      method: "shipping",
      region: "Región de Isla de Pascua",
      deliveryType: "home",
    }),
    error => error instanceof CheckoutError && error.code === "INVALID_SHIPPING",
  );
  assert.throws(
    () => priceCheckout([item()], settings, stocks, {
      method: "shipping",
      region: "Región Metropolitana",
      deliveryType: "home",
    }),
    error => error instanceof CheckoutError && error.code === "INVALID_SHIPPING",
  );
});

test("different colors aggregate into the same stock variant", () => {
  throwsCode([item({ color: "Rosa", quantity: 2 }), item({ color: "Negro", quantity: 2 })], "OUT_OF_STOCK");
  assert.equal(priceCheckout([item({ color: "Rosa", quantity: 1 }), item({ color: "Negro", quantity: 2 })], settings, stocks).length, 2);
});

test("color variants keep separate inventory and require an available color", () => {
  const variants = [
    { id: "p5-M-rosa", productId: "p5", productName: "Bolso nuevo", size: "M", color: "Rosa", qty: 1 },
    { id: "p5-M-negro", productId: "p5", productName: "Bolso nuevo", size: "M", color: "Negro", qty: 3 },
  ];
  const [blackOrderItem] = priceCheckout([item({ color: "Negro", quantity: 3 })], settings, variants);
  assert.equal(blackOrderItem.stockId, "p5-M-negro");
  assert.throws(() => priceCheckout([item({ color: "Rosa", quantity: 2 })], settings, variants),
    error => error instanceof CheckoutError && error.code === "OUT_OF_STOCK");
  assert.throws(() => priceCheckout([item()], settings, variants),
    error => error instanceof CheckoutError && error.code === "INVALID_PRODUCT");
  assert.equal(stockVariantId("p5", "M", "Celeste cielo"), "p5-M-celeste-cielo");
});

test("Premium accepts its eleven active colors, including gray and turquoise", () => {
  const activeColor = {
    id: "p26-M-celeste-cielo",
    productId: "p26",
    productName: "Premium",
    size: "M",
    color: "Celeste cielo",
    qty: 5,
  };
  const oldColors = [
    { ...activeColor, id: "p26-M-blanco", color: "Blanco" },
    { ...activeColor, id: "p26-M-ocre", color: "Ocre" },
  ];
  assert.equal(
    priceCheckout([item({ productId: "p26", color: "Celeste cielo" })], settings, [activeColor])[0].stockId,
    "p26-M-celeste-cielo",
  );
  assert.equal(
    priceCheckout([item({ productId: "p26", color: "Gris" })], settings, [
      { ...activeColor, id: "p26-M-gris" },
    ])[0].stockId,
    "p26-M-gris",
  );
  assert.equal(
    priceCheckout([item({ productId: "p26", color: "Turquesa" })], settings, [
      { ...activeColor, id: "p26-M-turquesa" },
    ])[0].stockId,
    "p26-M-turquesa",
  );
  assert.throws(
    () => priceCheckout([item({ productId: "p26", color: "Blanco" })], settings, oldColors),
    error => error instanceof CheckoutError && error.code === "INVALID_PRODUCT",
  );
  assert.throws(
    () => priceCheckout([item({ productId: "p26", color: "Ocre" })], settings, oldColors),
    error => error instanceof CheckoutError && error.code === "INVALID_PRODUCT",
  );
});

test("merged catalog aliases stay hidden without deleting their stock history", () => {
  const rows = [
    { id: "p12-M", productId: "p12", size: "M", qty: 4 },
    { id: "p12-M-rosado", productId: "p12", size: "M", qty: 5 },
    { id: "p21-M", productId: "p21", size: "M", qty: 6 },
    { id: "p11-M", productId: "p11", size: "M", qty: 2 },
  ];
  assert.equal(canonicalProductId("p21"), "p12");
  assert.deepEqual(visibleStockRows(rows).map(row => row.id), ["p12-M-rosado", "p11-M"]);
  assert.equal(colorForStockRow(rows[1]), "Rosado");
});

test("admin and public stock hide retired Premium colors without deleting their rows", () => {
  const rows = [
    { id: "p26-M-celeste-cielo", productId: "p26", size: "M", qty: 5 },
    { id: "p26-M-blanco", productId: "p26", size: "M", qty: 5 },
    { id: "p26-M-ocre", productId: "p26", size: "M", qty: 5 },
  ];
  assert.deepEqual(visibleStockRows(rows).map(row => row.id), ["p26-M-celeste-cielo"]);
});

test("deleted products, untracked variants and unknown custom products are rejected", () => {
  throwsCode([item({ productId: "p999" })], "INVALID_PRODUCT");
  throwsCode([item({ size: "XL" })], "INVALID_PRODUCT");
  throwsCode([item({ productId: "p1", size: "L" })], "INVALID_PRODUCT");
  throwsCode([item({ productId: "custom-fake", size: "A6" })], "INVALID_PRODUCT");
  throwsCode([item({ productId: "custom-veterinary-notebook", size: "A6" })], "INVALID_PRODUCT");
  throwsCode([item({ productId: "custom-veterinary-notebook", size: "A5" })], "INVALID_PRODUCT");
});

test("quantities and shipping lines cannot change the total illicitly", () => {
  for (const quantity of [0, -1, 1.5, NaN, Infinity]) throwsCode([item({ quantity })], "INVALID_ITEMS");
  const fulfillment = { method: "shipping", region: "Región Metropolitana", deliveryType: "home" } as const;
  throwsCode([item(), shipping, shipping], "INVALID_ITEMS", fulfillment);
  throwsCode([item(), { ...shipping, quantity: 2 }], "INVALID_ITEMS", fulfillment);
  throwsCode([shipping], "INVALID_ITEMS", fulfillment);
  throwsCode([], "INVALID_ITEMS");
});

test("invalid configured prices fail explicitly instead of falling back", () => {
  for (const value of ["0", "-1", "1.5", "", "abc", "Infinity", "100clp"]) {
    assert.equal(positiveInteger(value), null);
    assert.equal(resolvePrice({ ...settings, price_p5_m: value }, "p5", "M"), null);
  }
  assert.equal(positiveInteger("22990"), 22990);
});