/**
 * GET /api/catalog
 * Public endpoint — returns prices and product images for the storefront.
 * No auth required.
 */
import { Router, type IRouter } from "express";
import { db, settingsTable, productImagesTable, stockTable } from "@workspace/db";
import { asc } from "drizzle-orm";
import { logger } from "../lib/logger";
import { CANONICAL_MODELS, canonicalProductId, visibleStockRows } from "../lib/catalog-models";
import { GetCatalogResponse } from "@workspace/api-zod";

const router: IRouter = Router();
const PRODUCT_DESCRIPTION_PREFIX = "product_description_";
const LEGACY_IMAGE_COLORS: Record<string, string> = {
  p2: "Chocolate",
  p7: "Celeste cielo",
  p17: "Fucsia",
  p21: "Rosado",
  p22: "Chocolate",
  p23: "Chocolate",
  p24: "Negro",
  p29: "Fucsia",
  p30: "Verde botella",
  p31: "Lila",
  p32: "Celeste cielo",
  p33: "Turquesa",
  p34: "Beige",
  p35: "Crudo",
};

router.get("/", async (_req, res) => {
  try {
    const [settingsRows, imageRows, stockRows] = await Promise.all([
      db.select().from(settingsTable),
      db.select().from(productImagesTable).orderBy(
        asc(productImagesTable.productId),
        asc(productImagesTable.position),
      ),
      db.select().from(stockTable).orderBy(asc(stockTable.productId)),
    ]);

    // Only expose pricing settings; product descriptions are returned with each product.
    const prices: Record<string, string> = {};
    const descriptions: Record<string, string> = {};
    for (const r of settingsRows) {
      if (r.key.startsWith("price_")) {
        prices[r.key] = r.value;
      } else if (r.key.startsWith(PRODUCT_DESCRIPTION_PREFIX)) {
        descriptions[r.key.slice(PRODUCT_DESCRIPTION_PREFIX.length)] = r.value;
      }
    }

    // Build ordered image galleries with optional color labels.
    const images: Record<string, { url: string; color: string | null }[]> = {};
    const seenImageUrls = new Map<string, Set<string>>();
    for (const r of imageRows) {
      const productId = canonicalProductId(r.productId);
      const seenForProduct = seenImageUrls.get(productId) ?? new Set<string>();
      if (seenForProduct.has(r.url)) continue;
      seenForProduct.add(r.url);
      seenImageUrls.set(productId, seenForProduct);
      if (!images[productId]) images[productId] = [];
      const inferredColor = LEGACY_IMAGE_COLORS[r.productId] ?? null;
      images[productId].push({ url: r.url, color: r.color ?? inferredColor });
    }

    // Keep historical rows but expose merged model cards in the public catalog.
    const seen = new Set<string>();
    const products: { id: string; name: string; description: string }[] = [];
    for (const r of visibleStockRows(stockRows)) {
      const productId = canonicalProductId(r.productId);
      if (!seen.has(productId)) {
        seen.add(productId);
        const model = CANONICAL_MODELS[productId as keyof typeof CANONICAL_MODELS];
        products.push({
          id: productId,
          name: model?.name ?? r.productName,
          description: descriptions[productId] ?? descriptions[r.productId] ?? "",
        });
      }
    }

    res.setHeader("Cache-Control", "no-store");
    res.json(GetCatalogResponse.parse({ prices, images, products }));
  } catch (err) {
    logger.error({ err }, "Failed to fetch catalog");
    res.status(500).json({ error: "CATALOG_ERROR" });
  }
});

export default router;
