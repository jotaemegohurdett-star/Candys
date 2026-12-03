import { db, settingsTable, stockTable } from "@workspace/db";
import { inArray, sql } from "drizzle-orm";
import { CANONICAL_MODELS } from "./catalog-models";
import { priceKey, stockVariantId } from "./catalog-pricing";

const SIZES = ["M", "L"] as const;
const INITIAL_PRICES: Record<string, { M: number; L: number }> = {
  p12: { M: 15990, L: 17990 },
  p25: { M: 15990, L: 17990 },
  p26: { M: 18990, L: 20990 },
};

/**
 * Add only missing model/color/size rows, preserving every quantity already in stock.
 * Prices are reset to the agreed values only for models with no variant stock yet.
 */
export async function initializeCatalogVariants(): Promise<{ inserted: number }> {
  const productIds = Object.keys(CANONICAL_MODELS);
  const existing = await db.select({ id: stockTable.id, productId: stockTable.productId })
    .from(stockTable)
    .where(inArray(stockTable.productId, productIds));
  const initializedModels = new Set(
    existing
      .filter(row => row.id !== `${row.productId}-M` && row.id !== `${row.productId}-L`)
      .map(row => row.productId),
  );
  const modelsNeedingPrices = productIds.filter(productId => !initializedModels.has(productId));
  const rows = Object.entries(CANONICAL_MODELS).flatMap(([productId, model]) =>
    model.colors.flatMap(color => SIZES.map(size => ({
      id: stockVariantId(productId, size, color),
      productId,
      productName: model.name,
      size,
      qty: 5,
    }))),
  );

  return db.transaction(async tx => {
    const inserted = await tx.insert(stockTable).values(rows)
      .onConflictDoNothing({ target: stockTable.id })
      .returning({ id: stockTable.id });
    const prices = modelsNeedingPrices.flatMap(productId =>
      SIZES.map(size => ({
        key: priceKey(productId, size),
        value: String(INITIAL_PRICES[productId][size]),
      })),
    );
    if (prices.length) {
      await tx.insert(settingsTable).values(prices).onConflictDoUpdate({
        target: settingsTable.key,
        set: { value: sql`excluded.value`, updatedAt: new Date() },
      });
    }
    return { inserted: inserted.length };
  });
}
