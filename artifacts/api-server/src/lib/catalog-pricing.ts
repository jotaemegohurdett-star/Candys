import { CANONICAL_MODELS } from "./catalog-data";

export const DEFAULT_PRICES: Record<string, number> = { M: 15990, L: 17990 };
export const MODEL_PRICE_DEFAULTS: Record<string, Record<"M" | "L", number>> = {
  p12: { M: 15990, L: 17990 },
  p25: { M: 15990, L: 17990 },
  p26: { M: 18990, L: 20990 },
};
export const priceKey = (productId: string, size: string) =>
  `price_${productId}_${size.toLowerCase()}`;

type ShippingDeliveryType = "home" | "branch";
type ShippingCoverage = "north" | "center-south" | "austral";

const NORTH_REGIONS = new Set([
  "Región de Arica y Parinacota",
  "Región de Tarapacá",
  "Región de Antofagasta",
]);
const AUSTRAL_REGIONS = new Set([
  "Región de Aysén del General Carlos Ibáñez del Campo",
  "Región de Magallanes y de la Antártica Chilena",
]);
const FREE_SHIPPING_REGIONS = new Set([
  "Región del Maule",
  "Región de Ñuble",
  "Región del Biobío",
  "Región de La Araucanía",
  "Región de Los Ríos",
  "Región de Los Lagos",
  "Región de Aysén del General Carlos Ibáñez del Campo",
]);
const FIXED_3500_REGIONS = new Set([
  "Región Metropolitana",
  "Región del Libertador General Bernardo O'Higgins",
]);
const SHIPPING_RATES: Record<ShippingCoverage, Record<ShippingDeliveryType, number>> = {
  "center-south": { branch: 3960, home: 4150 },
  north: { branch: 4770, home: 5030 },
  austral: { branch: 5050, home: 5300 },
};

const SHIPPING_REGIONS = new Set([
  "Región de Arica y Parinacota",
  "Región de Tarapacá",
  "Región de Antofagasta",
  "Región de Atacama",
  "Región de Coquimbo",
  "Región de Valparaíso",
  "Región Metropolitana",
  "Región del Libertador General Bernardo O'Higgins",
  "Región del Maule",
  "Región de Ñuble",
  "Región del Biobío",
  "Región de La Araucanía",
  "Región de Los Ríos",
  "Región de Los Lagos",
  "Región de Aysén del General Carlos Ibáñez del Campo",
  "Región de Magallanes y de la Antártica Chilena",
]);

export function getShippingCoverage(region: string): ShippingCoverage | null {
  if (!SHIPPING_REGIONS.has(region)) return null;
  if (NORTH_REGIONS.has(region)) return "north";
  if (AUSTRAL_REGIONS.has(region)) return "austral";
  return "center-south";
}

export function calculateShippingCost(input: {
  region: string;
  deliveryType: ShippingDeliveryType;
  subtotal: number;
}): number {
  const coverage = getShippingCoverage(input.region);
  if (!coverage) throw new CheckoutError("INVALID_SHIPPING", "La región de despacho no está cubierta.");
  if (FIXED_3500_REGIONS.has(input.region)) return 3500;
  if (input.subtotal > 49900 && FREE_SHIPPING_REGIONS.has(input.region)) return 0;
  return SHIPPING_RATES[coverage][input.deliveryType];
}

export function stockVariantId(productId: string, size: string, color?: string | null): string {
  const normalizedColor = color?.trim().toLocaleLowerCase("es-CL")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return normalizedColor
    ? `${productId}-${size}-${normalizedColor}`
    : `${productId}-${size}`;
}

export function positiveInteger(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  if (typeof value === "string" && !/^\d+$/.test(value.trim())) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : null;
}

export function resolvePrice(settings: Record<string, string>, productId: string, size: string): number | null {
  if (productId.startsWith("custom-") || (size !== "M" && size !== "L")) return null;
  const configured = settings[priceKey(productId, size)]
    ?? MODEL_PRICE_DEFAULTS[productId]?.[size as "M" | "L"]
    ?? settings[`price_${size.toLowerCase()}`];
  return configured === undefined ? DEFAULT_PRICES[size]! : positiveInteger(configured);
}

export interface CheckoutItem {
  productId: string;
  title: string;
  size?: string;
  color?: string;
  quantity: number;
  stockId?: string;
  unit_price?: number;
  currency_id?: string;
}

export interface CheckoutFulfillment {
  method?: string;
  region?: string;
  deliveryType?: ShippingDeliveryType;
}

export class CheckoutError extends Error {
  constructor(public code: string, message: string, public details: Record<string, unknown> = {}) {
    super(message);
  }
}

/** Pure checkout calculation; never trusts the browser's amount or currency. */
export function priceCheckout(
  items: CheckoutItem[],
  settings: Record<string, string>,
  stocks: { id?: string; productId: string; size: string; qty: number; productName: string }[],
  fulfillment?: CheckoutFulfillment,
) {
  if (!Array.isArray(items) || !items.length || items.length > 100) {
    throw new CheckoutError("INVALID_ITEMS", "El carrito no es válido.");
  }
  const quantities = new Map<string, number>();
  let shippingCount = 0;
  const hasShippingItem = items.some(item => item?.productId === "shipping");
  if ((fulfillment?.method === "shipping") !== hasShippingItem) {
    throw new CheckoutError("INVALID_SHIPPING", "Revisa el tipo de entrega y el despacho del pedido.");
  }
  if (hasShippingItem &&
    (!fulfillment?.region || !fulfillment.deliveryType ||
      !["home", "branch"].includes(fulfillment.deliveryType))) {
    throw new CheckoutError("INVALID_SHIPPING", "Selecciona región y domicilio o sucursal.");
  }
  const normalized = items.map(item => {
    if (!item || typeof item.productId !== "string" || !Number.isSafeInteger(item.quantity) || item.quantity < 1) {
      throw new CheckoutError("INVALID_ITEMS", "La cantidad debe ser un entero positivo.");
    }
    if (item.productId === "shipping") {
      if (++shippingCount > 1 || item.quantity !== 1) {
        throw new CheckoutError("INVALID_ITEMS", "Solo se admite un despacho por pedido.");
      }
      return {
        ...item,
        title: `Despacho ${fulfillment?.deliveryType === "branch" ? "a sucursal" : "a domicilio"}`,
        size: "",
        unit_price: 0,
        currency_id: "CLP",
      };
    }
    const size = item.size ?? "";
    const price = resolvePrice(settings, item.productId, size);
    if (price === null) throw new CheckoutError("INVALID_PRODUCT", "Producto o talla no disponible.");
    const color = typeof item.color === "string" ? item.color.trim() : "";
    const model = CANONICAL_MODELS[item.productId as keyof typeof CANONICAL_MODELS];
    if (model && !model.colors.some(availableColor => availableColor === color)) {
      throw new CheckoutError("INVALID_PRODUCT", "El color seleccionado ya no está disponible.");
    }
    const legacyId = stockVariantId(item.productId, size);
    const variantStocks = stocks.filter(row =>
      row.productId === item.productId && row.size === size && Boolean(row.id) && row.id !== legacyId,
    );
    const stock = variantStocks.length
      ? variantStocks.find(row => row.id === stockVariantId(item.productId, size, color))
      : stocks.find(row => row.productId === item.productId && row.size === size && (!row.id || row.id === legacyId));
    if (!item.productId.startsWith("custom-")) {
      if (!stock) throw new CheckoutError("INVALID_PRODUCT", "El producto ya no está disponible.");
      const key = stock.id ?? legacyId;
      const quantity = (quantities.get(key) ?? 0) + item.quantity;
      quantities.set(key, quantity);
      if (quantity > stock.qty) {
        throw new CheckoutError("OUT_OF_STOCK",
          `Sin stock para ${stock.productName}${color ? `, color ${color}` : ""} (Talla ${size}). Quedan ${stock.qty} unidades.`,
          { productId: item.productId, size, color: color || null, available: stock.qty });
      }
    }
    const title = [stock?.productName ?? item.title, `Talla ${size}`, item.color].filter(Boolean).join(" · ");
    return {
      ...item,
      title,
      size,
      unit_price: price,
      currency_id: "CLP",
      ...(stock?.id ? { stockId: stock.id } : {}),
    };
  });
  const subtotal = normalized.filter(item => item.productId !== "shipping")
    .reduce((total, item) => total + item.unit_price * item.quantity, 0);
  if (!Number.isSafeInteger(subtotal) || subtotal <= 0) {
    throw new CheckoutError("INVALID_ITEMS", "El total del carrito no es válido.");
  }
  const shippingCost = hasShippingItem
    ? calculateShippingCost({
        region: fulfillment!.region!,
        deliveryType: fulfillment!.deliveryType!,
        subtotal,
      })
    : null;
  return normalized.map(item => item.productId === "shipping"
    ? { ...item, unit_price: shippingCost! }
    : item);
}