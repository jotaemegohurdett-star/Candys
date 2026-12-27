import { ReplitConnectors } from "@replit/connectors-sdk";
import type { Order } from "@workspace/db";
import { logger } from "./logger";
import { getEstimatedDeliveryBusinessDays } from "./shipping-estimate";

const SENDER = "Candy's Pet <contacto@candyspet.cl>";
const BUSINESS_EMAIL = process.env["BUSINESS_EMAIL"]?.trim() || "contacto@candyspet.cl";
const REPLY_TO = BUSINESS_EMAIL;
const BUSINESS_INBOX = BUSINESS_EMAIL;

type OrderItem = {
  title?: unknown;
  quantity?: unknown;
  unit_price?: unknown;
  size?: unknown;
  color?: unknown;
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;",
  })[character] ?? character);
}

function clp(value: number): string {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(value);
}

function itemsFor(order: Order): OrderItem[] {
  return Array.isArray(order.items) ? order.items as OrderItem[] : [];
}

function titleWithoutVariantDetails(item: OrderItem): string {
  const title = String(item.title ?? "Producto");
  const size = typeof item.size === "string" ? `talla ${item.size.trim()}`.toLocaleLowerCase("es-CL") : "";
  const color = typeof item.color === "string" ? item.color.trim().toLocaleLowerCase("es-CL") : "";
  return title.split(" · ").filter(part => {
    const normalized = part.trim().toLocaleLowerCase("es-CL");
    return normalized !== size && normalized !== color;
  }).join(" · ");
}

function formatItems(order: Order): { text: string; html: string } {
  const items = itemsFor(order);
  const text = items.map(item => {
    const details = [item.size, item.color].filter(value => typeof value === "string" && value.trim()).join(" · ");
    const base = `${String(item.quantity ?? 1)} × ${titleWithoutVariantDetails(item)}`;
    return `• ${base}${details ? ` (${details})` : ""} — ${clp(Number(item.unit_price ?? 0) * Number(item.quantity ?? 1))}`;
  }).join("\n");
  const html = items.map(item => {
    const details = [item.size, item.color]
      .filter((value): value is string => typeof value === "string" && Boolean(value.trim()))
      .map(escapeHtml)
      .join(" · ");
    const title = escapeHtml(titleWithoutVariantDetails(item));
    const quantity = Number(item.quantity ?? 1);
    const price = clp(Number(item.unit_price ?? 0) * quantity);
    return `<li>${quantity} × ${title}${details ? ` (${details})` : ""} — ${escapeHtml(price)}</li>`;
  }).join("");
  return { text, html };
}

function fulfillmentDetails(order: Order): string {
  if (order.fulfillmentMethod !== "shipping") return "Retiro o entrega coordinada";
  const isBranchDelivery = order.shippingProvider?.includes("Sucursal") ?? false;
  const deliveryDays = getEstimatedDeliveryBusinessDays(order.shippingRegion);
  return [
    order.shippingProvider && `Despacho: ${order.shippingProvider}`,
    order.shippingProvider?.toLocaleLowerCase("es-CL").startsWith("paket") &&
      "Paket realiza repartos de lunes a jueves",
    order.shippingRecipient && `Recibe: ${order.shippingRecipient}`,
    order.shippingAddress && `${isBranchDelivery ? "Sucursal" : "Dirección"}: ${order.shippingAddress}`,
    order.shippingComuna && `Comuna: ${order.shippingComuna}`,
    order.shippingRegion && `Región: ${order.shippingRegion}`,
    deliveryDays !== null && `Entrega estimada: hasta ${deliveryDays} días hábiles desde la confirmación del pago`,
    order.shippingInstructions && `Instrucciones: ${order.shippingInstructions}`,
  ].filter(Boolean).join("\n");
}

async function sendEmail(input: {
  orderId: string;
  kind: "buyer" | "business";
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<void> {
  const headers = {
    "Content-Type": "application/json",
    "Idempotency-Key": `candyspet-order-${input.orderId}-${input.kind}`,
  };
  const body = JSON.stringify({
    from: SENDER,
    to: input.to,
    reply_to: REPLY_TO,
    subject: input.subject,
    text: input.text,
    html: input.html,
  });
  const resendApiKey = process.env["RESEND_API_KEY"]?.trim();

  let response: Response;
  if (resendApiKey) {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        ...headers,
        Authorization: `Bearer ${resendApiKey}`,
      },
      body,
    });
  } else if (process.env["VERCEL"]) {
    throw new Error("RESEND_API_KEY must be configured when hosted on Vercel");
  } else {
    response = await new ReplitConnectors().proxy("resend", "/emails", {
      method: "POST",
      headers,
      body,
    });
  }

  if (!response.ok) {
    logger.error(
      { orderId: input.orderId, recipient: input.kind, statusCode: response.status },
      "Order notification email failed",
    );
    throw new Error(`Order notification failed with HTTP ${response.status}`);
  }
}

export async function sendApprovedOrderEmails(order: Order): Promise<void> {
  const buyerEmail = order.buyerEmail?.trim();
  if (!buyerEmail) {
    throw new Error("Approved order has no buyer email");
  }

  const orderReference = order.id.slice(0, 8).toUpperCase();
  const total = clp(order.totalAmount);
  const items = formatItems(order);
  const delivery = fulfillmentDetails(order);
  const safeName = escapeHtml(order.buyerName ?? "Cliente");
  const safeDelivery = escapeHtml(delivery).replace(/\n/g, "<br>");
  const safeReference = escapeHtml(orderReference);
  const safeTotal = escapeHtml(total);

  const buyerText = [
    `Hola ${order.buyerName ?? "Cliente"},`,
    "",
    "Tu pago fue confirmado. Gracias por comprar en Candy's Pet.",
    `Pedido: ${orderReference}`,
    "",
    items.text,
    "",
    `Total pagado: ${total}`,
    "",
    "Datos de entrega:",
    delivery,
    "",
    "Si necesitas ayuda, responde a este correo.",
  ].join("\n");
  const buyerHtml = `<p>Hola ${safeName},</p><p>Tu pago fue confirmado. Gracias por comprar en Candy's Pet.</p><p><strong>Pedido:</strong> ${safeReference}</p><ul>${items.html}</ul><p><strong>Total pagado:</strong> ${safeTotal}</p><p><strong>Datos de entrega:</strong><br>${safeDelivery}</p><p>Si necesitas ayuda, responde a este correo.</p>`;

  const businessText = [
    `Se confirmó una compra. Pedido ${orderReference}`,
    `Cliente: ${order.buyerName ?? "No informado"}`,
    `Correo: ${buyerEmail}`,
    `Teléfono: ${order.buyerPhone ?? "No informado"}`,
    "",
    items.text,
    "",
    `Total pagado: ${total}`,
    "",
    "Datos de entrega:",
    delivery,
  ].join("\n");
  const businessHtml = `<p>Se confirmó una compra.</p><p><strong>Pedido:</strong> ${safeReference}<br><strong>Cliente:</strong> ${escapeHtml(order.buyerName ?? "No informado")}<br><strong>Correo:</strong> ${escapeHtml(buyerEmail)}<br><strong>Teléfono:</strong> ${escapeHtml(order.buyerPhone ?? "No informado")}</p><ul>${items.html}</ul><p><strong>Total pagado:</strong> ${safeTotal}</p><p><strong>Datos de entrega:</strong><br>${safeDelivery}</p>`;

  const results = await Promise.allSettled([
    sendEmail({
      orderId: order.id,
      kind: "buyer",
      to: buyerEmail,
      subject: `Pago confirmado — pedido ${orderReference}`,
      text: buyerText,
      html: buyerHtml,
    }),
    sendEmail({
      orderId: order.id,
      kind: "business",
      to: BUSINESS_INBOX,
      subject: `Nueva venta pagada — pedido ${orderReference}`,
      text: businessText,
      html: businessHtml,
    }),
  ]);

  const failed = results.filter(result => result.status === "rejected");
  if (failed.length > 0) {
    throw new Error(`${failed.length} order notification email(s) failed`);
  }
}
