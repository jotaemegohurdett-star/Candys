import { stockVariantId } from "./catalog-pricing";
import { CANONICAL_MODELS } from "./catalog-data";
export { CANONICAL_MODELS } from "./catalog-data";

const aliasToCanonical = new Map<string, string>(
  Object.entries(CANONICAL_MODELS).flatMap(([canonicalId, model]) =>
    model.aliases.map(alias => [alias, canonicalId] as const),
  ),
);

export function canonicalProductId(productId: string): string {
  return aliasToCanonical.get(productId) ?? productId;
}

export function isMergedProductAlias(productId: string): boolean {
  return aliasToCanonical.has(productId);
}

export function catalogModel(productId: string) {
  return CANONICAL_MODELS[productId as keyof typeof CANONICAL_MODELS];
}

export function isColorStockRow(row: { id: string; productId: string; size: string }): boolean {
  return row.id !== `${row.productId}-${row.size}`;
}

export function colorForStockRow(row: { id: string; productId: string; size: string }): string | null {
  const model = catalogModel(row.productId);
  return model?.colors.find(color => stockVariantId(row.productId, row.size, color) === row.id) ?? null;
}

export function visibleStockRows<T extends { id: string; productId: string; size: string }>(rows: T[]): T[] {
  const activeRows = rows.filter(row => {
    const model = catalogModel(row.productId);
    return !(model && isColorStockRow(row) && !colorForStockRow(row));
  });
  const modelsWithColorVariants = new Set(
    activeRows.filter(isColorStockRow).map(row => row.productId),
  );
  return activeRows.filter(row =>
    !isMergedProductAlias(row.productId) &&
    !(modelsWithColorVariants.has(row.productId) && !isColorStockRow(row)),
  );
}
