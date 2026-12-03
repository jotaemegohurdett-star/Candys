import { Router, type IRouter } from "express";
import { MercadoPagoConfig, Preference, Payment } from "mercadopago";
import { db, stockTable, ordersTable, settingsTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { randomUUID } from "crypto";
import { logger } from "../lib/logger";
import { priceCheckout, CheckoutError, stockVariantId } from "../lib/catalog-pricing";
import { CreatePaymentPreferenceBody } from "@workspace/api-zod";
import { verifyMercadoPagoWebhookSignature } from "../lib/mercadopago-webhook";
import { isFirstApproval } from "../lib/order-state";
import { sendApprovedOrderEmails } from "../lib/order-notifications";

const router: IRouter = Router();

function normalizeCheckoutPayload(input: unknown): unknown {
  if (!input || typeof input !== "object" || Array.isArray(input)) return input;
  const body = input as Record<string, unknown>;
  const trimFields = (value: unknown, fields: string[], uppercaseFields: string[] = []) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return value;
    const record = value as Record<string, unknown>;
    const normalized = { ...record };
    for (const field of fields) {
      if (typeof normalized[field] === "string") {
        const text = (normalized[field] as string).trim();
        normalized[field] = uppercaseFields.includes(field) ? text.toUpperCase() : text;
      }
    }
    return normalized;
  };

  return {
    ...body,
    items: Array.isArray(body.items)
      ? body.items.map(item => trimFields(item, ["productId", "title", "color", "size"], ["size"]))
      : body.items,
    customer: trimFields(body.customer, ["name", "email", "phone"]),
    fulfillment: trimFields(body.fulfillment, ["provider", "recipient", "address", "comuna", "region", "instructions"]),
  };
}

function isStockManagedProduct(productId: string): boolean {
  return productId !== "shipping" && !productId.startsWith("custom-");
}

function getMpClient() {
  const accessToken = process.env["MP_ACCESS_TOKEN"];
  if (!accessToken) return null;
  return new MercadoPagoConfig({ accessToken });
}

/** Deduct stock for each item in an order (runs inside a transaction). */
async function deductStock(
  executor: Pick<typeof db, "update">,
  items: { productId: string; size: string; color?: string; stockId?: string; quantity: number }[]
) {
  for (const item of items) {
    if (!isStockManagedProduct(item.productId)) continue;
    const stockId = item.stockId ?? `${item.productId}-${item.size}`;
    const result = await executor
      .update(stockTable)
      .set({
        qty: sql`GREATEST(qty - ${item.quantity}, 0)`,
        updatedAt: new Date(),
      })
      .where(eq(stockTable.id, stockId));
    if (!result.rowCount) throw new Error(`Missing stock row for ${stockId}`);
  }
}

const PUBLIC_APP_URL = (process.env["PUBLIC_APP_URL"] ?? "https://candyspet.cl").replace(/\/+$/, "");

/**
 * POST /api/payment/preference
 *
 * Creates a MercadoPago Checkout Pro preference and a pending order.
 * Body:
 *   items:    [{ productId, title, quantity, unit_price, size, color }]
 *   customer: { name, email, phone }
 *   fulfillment: { method, provider?, recipient?, address?, comuna?, region?, instructions? }
 */
router.post("/preference", async (req, res) => {
  const client = getMpClient();

  if (!client) {
    res.status(503).json({
      error: "MP_NOT_CONFIGURED",
      message: "MercadoPago aún no está configurado. Coordina tu pago por WhatsApp.",
    });
    return;
  }

  const parsed = CreatePaymentPreferenceBody.safeParse(normalizeCheckoutPayload(req.body));
  if (!parsed.success) {
    const invalidFields = [...new Set(parsed.error.issues.map(issue => issue.path.map(String).join(".")))];
    logger.warn({ invalidFields }, "Checkout payload validation failed");
    res.status(400).json({
      error: "INVALID_ITEMS",
      message: "Revisa los datos de compra, los productos y el despacho.",
      invalidFields,
    });
    return;
  }
  const { items, customer, fulfillment } = parsed.data;
  if (fulfillment.method === "shipping" &&
    [fulfillment.provider, fulfillment.recipient, fulfillment.address, fulfillment.comuna, fulfillment.region].some(value => !value?.trim())) {
    res.status(400).json({ error: "SHIPPING_DETAILS_REQUIRED", message: "Completa los datos de despacho." });
    return;
  }

  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: "INVALID_ITEMS" });
    return;
  }

  let orderId: string | null = null;
  try {
    const [settingRows, stockRows] = await Promise.all([
      db.select().from(settingsTable),
      db.select().from(stockTable),
    ]);
    const settings = Object.fromEntries(settingRows.map(row => [row.key, row.value]));
    const normalizedItems = priceCheckout(items, settings, stockRows);
    if (normalizedItems.some((item, index) => item.unit_price !== items[index]?.unit_price)) {
      res.status(409).json({
        error: "PRICE_CHANGED",
        message: "Los precios se actualizaron. Revisa el total y vuelve a iniciar el pago.",
        items: normalizedItems,
      });
      return;
    }
    orderId = randomUUID();
    const totalAmount = normalizedItems.reduce((acc, i) => acc + i.unit_price * i.quantity, 0);

    await db.insert(ordersTable).values({
      id: orderId,
      status: "pending",
      items: normalizedItems as unknown as Record<string, unknown>[],
      totalAmount,
      buyerName: customer.name.trim(),
      buyerEmail: customer.email.trim().toLowerCase(),
      buyerPhone: customer.phone.trim(),
      fulfillmentMethod: fulfillment.method,
      shippingProvider: fulfillment.provider ?? null,
      shippingRecipient: fulfillment.recipient ?? null,
      shippingAddress: fulfillment.address ?? null,
      shippingComuna: fulfillment.comuna ?? null,
      shippingRegion: fulfillment.region ?? null,
      shippingInstructions: fulfillment.instructions ?? null,
    });

    const preference = new Preference(client);
    const result = await preference.create({
      body: {
        external_reference: orderId,
        items: normalizedItems.filter(item => item.unit_price > 0).map((item) => ({
          id: item.stockId ?? stockVariantId(item.productId, item.size, item.color),
          title: item.title,
          quantity: item.quantity,
          unit_price: item.unit_price,
          currency_id: item.currency_id ?? "CLP",
        })),
        payer: { name: customer.name.trim(), email: customer.email.trim().toLowerCase() },
        back_urls: {
          success: `${PUBLIC_APP_URL}/?payment=success&order=${orderId}`,
          failure: `${PUBLIC_APP_URL}/?payment=failure&order=${orderId}`,
          pending: `${PUBLIC_APP_URL}/?payment=pending&order=${orderId}`,
        },
        auto_return: "approved",
        statement_descriptor: "CANDYS PET",
        payment_methods: {
          installments: 12,
        },
        notification_url: `${PUBLIC_APP_URL}/api/payment/webhook`,
      },
    });

    if (typeof result.id !== "string" || !result.id || typeof result.init_point !== "string" || !result.init_point) {
      throw new Error("Mercado Pago did not return a usable checkout URL");
    }

    await db.update(ordersTable).set({ mpPreferenceId: result.id }).where(eq(ordersTable.id, orderId));

    logger.info({ orderId, preference_id: result.id }, "Order created, preference ready");

    res.json({
      order_id: orderId,
      preference_id: result.id,
      init_point: result.init_point,
      sandbox_init_point: result.sandbox_init_point,
    });
  } catch (err) {
    if (err instanceof CheckoutError) {
      res.status(err.code === "OUT_OF_STOCK" ? 409 : 400).json({
        error: err.code, message: err.message, ...err.details,
      });
      return;
    }
    if (orderId) {
      await db.update(ordersTable).set({ status: "preference_failed", updatedAt: new Date() })
        .where(eq(ordersTable.id, orderId)).catch(updateError => {
          logger.error({ err: updateError, orderId }, "Failed to mark checkout preference as failed");
        });
    }
    logger.error({ err }, "Failed to create MP preference");
    res.status(500).json({
      error: "MP_ERROR",
      message: "No se pudo iniciar el pago. Intenta nuevamente o coordina por WhatsApp.",
    });
  }
});

/**
 * POST /api/payment/webhook
 *
 * MercadoPago notifies payment status here.
 * On approval → update order status + deduct stock.
 */
router.post("/webhook", async (req, res) => {
  const client = getMpClient();
  const { type, data } = req.body as { type?: string; data?: { id?: string } };
  const dataId = String(req.query["data.id"] ?? data?.id ?? "");

  logger.info({ type, payment_id: dataId }, "MP webhook received");

  // Only process payment events
  if (type !== "payment" || !dataId) {
    res.status(200).json({ received: true });
    return;
  }

  try {
    if (!client) {
      logger.warn("Webhook received but MP is not configured");
      res.status(503).json({ error: "MP_NOT_CONFIGURED" });
      return;
    }
    if (!process.env["MP_WEBHOOK_SECRET"]) {
      logger.error("MP_WEBHOOK_SECRET is not configured");
      res.status(503).json({ error: "WEBHOOK_NOT_CONFIGURED" });
      return;
    }
    if (!verifyMercadoPagoWebhookSignature({
      dataId,
      requestId: req.header("x-request-id"),
      signature: req.header("x-signature"),
      secret: process.env["MP_WEBHOOK_SECRET"],
    })) {
      res.status(401).json({ error: "INVALID_WEBHOOK_SIGNATURE" });
      return;
    }

    const payment = await new Payment(client).get({ id: dataId });
    const orderId = payment.external_reference;
    const status = payment.status; // approved | rejected | pending | cancelled

    if (!orderId) {
      logger.warn({ payment_id: dataId }, "Payment has no external_reference");
      res.status(200).json({ received: true });
      return;
    }

    await db.transaction(async tx => {
      const [order] = await tx.select().from(ordersTable).where(eq(ordersTable.id, orderId)).for("update");
      if (!order) throw new Error("Payment references an unknown order");
      if (payment.currency_id !== "CLP" || Number(payment.transaction_amount) !== order.totalAmount) {
        throw new Error("Payment amount or currency does not match the order");
      }
      if (order.status === "approved") return;
      if (isFirstApproval(order.status, status)) {
        const orderItems = order.items as { productId: string; size: string; color?: string; stockId?: string; quantity: number }[];
        await deductStock(tx, orderItems);
      }
      await tx.update(ordersTable).set({
        mpPaymentId: String(dataId),
        status: status ?? "unknown",
        buyerEmail: payment.payer?.email ?? order.buyerEmail,
        buyerName: payment.payer?.first_name
          ? `${payment.payer.first_name} ${payment.payer.last_name ?? ""}`.trim()
          : order.buyerName,
        updatedAt: new Date(),
      }).where(eq(ordersTable.id, orderId));
    });

    if (status === "approved") {
      const [approvedOrder] = await db.select().from(ordersTable).where(eq(ordersTable.id, orderId));
      if (approvedOrder?.status === "approved") {
        await sendApprovedOrderEmails(approvedOrder);
      }
    }

    res.status(200).json({ received: true });
  } catch (err) {
    logger.error({ err }, "Webhook processing error");
    res.status(500).json({ error: "WEBHOOK_PROCESSING_FAILED" });
  }
});

/**
 * GET /api/payment/order/:orderId
 * Returns order status — used by the frontend after redirect from MP.
 */
router.get("/order/:orderId", async (req, res) => {
  const { orderId } = req.params;
  try {
    const [order] = await db
      .select({
        id: ordersTable.id,
        status: ordersTable.status,
        totalAmount: ordersTable.totalAmount,
        createdAt: ordersTable.createdAt,
      })
      .from(ordersTable)
      .where(eq(ordersTable.id, orderId));

    if (!order) {
      res.status(404).json({ error: "ORDER_NOT_FOUND" });
      return;
    }

    res.json(order);
  } catch (err) {
    logger.error({ err }, "Failed to fetch order");
    res.status(500).json({ error: "ORDER_ERROR" });
  }
});

export default router;
