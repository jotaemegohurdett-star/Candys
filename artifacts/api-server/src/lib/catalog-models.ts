import { stockVariantId } from "./catalog-pricing";

export const CANONICAL_MODELS = {
  p12: {
    name: "Porta mascota Bomber simple",
    aliases: ["p2", "p6", "p9", "p21", "p22", "p23", "p24", "p35"],
    colors: ["Granitos", "Rosado", "Negro", "Chocolate", "Crudo"],
  },
  p25: {
    name: "Porta mascota Sofía simple",
    aliases: ["p7", "p17", "p29", "p30", "p31", "p32", "p33", "p34"],
    colors: ["Mostaza", "Ocre", "Celeste cielo", "Verde botella", "Lila", "Fucsia", "Beige", "Turquesa"],
  },
  p26: {
    name: "Porta mascota Premium — 3 medidas de seguridad",
    aliases: ["p27"],
    colors: ["Celeste cielo", "Lila", "Mostaza", "Fucsia", "Verde botella", "Beige", "Negro", "Chocolate", "Crudo"],
  },
} as const;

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
  const modelsWithColorVariants = new Set(
    rows.filter(isColorStockRow).map(row => row.productId),
  );
  return rows.filter(row =>
    !isMergedProductAlias(row.productId) &&
    !(modelsWithColorVariants.has(row.productId) && !isColorStockRow(row)),
  );
}
