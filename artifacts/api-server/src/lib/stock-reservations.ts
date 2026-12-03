import { db, ordersTable, stockTable } from "@workspace/db";
import { and, eq, lt, sql } from "drizzle-orm";

export type OrderStockItem = {
  productId: string;
  size: string;
  color?: string;
  stockId?: string;
  quantity: number;
};

const RESERVATION_MINUTES = 30;

export class StockReservationError extends Error {
  constructor(public stockId: string) {
    super(`Insufficient stock for ${stockId}`);
  }
}

function managed(item: OrderStockItem) {
  return item.productId !== "shipping" && !item.productId.startsWith("custom-");
}

export async function adjustReservedStock(
  executor: Pick<typeof db, "update">,
  items: OrderStockItem[],
  direction: "reserve" | "release",
) {
  for (const item of items) {
    if (!managed(item)) continue;
    const stockId = item.stockId ?? `${item.productId}-${item.size}`;
    const result = await executor
      .update(stockTable)
      .set({
        qty: direction === "reserve"
          ? sql`${stockTable.qty} - ${item.quantity}`
          : sql`${stockTable.qty} + ${item.quantity}`,
        updatedAt: new Date(),
      })
      .where(direction === "reserve"
        ? and(eq(stockTable.id, stockId), sql`${stockTable.qty} >= ${item.quantity}`)
        : eq(stockTable.id, stockId));
    if (!result.rowCount) {
      if (direction === "reserve") throw new StockReservationError(stockId);
      throw new Error(`Missing stock row while releasing ${stockId}`);
    }
  }
}

/** Release timed-out checkout reservations exactly once; each order is locked in the transaction. */
export async function releaseExpiredReservations() {
  const cutoff = new Date(Date.now() - RESERVATION_MINUTES * 60_000);
  return db.transaction(async tx => {
    const expired = await tx.select().from(ordersTable)
      .where(and(eq(ordersTable.status, "reserved"), lt(ordersTable.createdAt, cutoff)))
      .for("update");
    for (const order of expired) {
      await adjustReservedStock(tx, order.items as OrderStockItem[], "release");
      await tx.update(ordersTable)
        .set({ status: "expired", updatedAt: new Date() })
        .where(and(eq(ordersTable.id, order.id), eq(ordersTable.status, "reserved")));
    }
    return expired.length;
  });
}
