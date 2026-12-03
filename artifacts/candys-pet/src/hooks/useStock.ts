import { useState, useEffect, useCallback } from 'react';

type StockMap = Record<string, number>; // e.g. { "p1-M": 15, "p1-L": 12 }

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
const COLOR_TRACKED_MODELS = new Set(['p12', 'p25', 'p26']);

function colorStockKey(productId: string, size: string, color: string): string {
  const slug = color.trim().toLocaleLowerCase('es-CL')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${productId}-${size}-${slug}`;
}

export function useStock() {
  const [stock, setStock] = useState<StockMap>({});
  const [loading, setLoading] = useState(true);

  const fetchStock = useCallback(async () => {
    try {
      const res = await fetch(`${BASE}/api/stock`);
      if (!res.ok) return;
      const data = await res.json();
      setStock(data.stock ?? {});
    } catch {
      // silently fail — stock badges just won't show
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStock();
    // Refresh every 60s
    const interval = setInterval(fetchStock, 60_000);
    return () => clearInterval(interval);
  }, [fetchStock]);

  /**
   * Returns qty. While loading, returns Infinity so UI doesn't block purchases.
   * After load, missing keys return Infinity (product not tracked → assume available).
   * Only explicit 0 values mean out of stock.
   */
  const getQty = (productId: string, size: string, color?: string): number => {
    const key = color ? colorStockKey(productId, size, color) : `${productId}-${size}`;
    if (loading) return Infinity;
    if (key in stock) return stock[key];
    if (color && COLOR_TRACKED_MODELS.has(productId)) return 0;
    if (color) return Infinity;
    const variants = Object.entries(stock).filter(([variantKey]) => variantKey.startsWith(`${productId}-${size}-`));
    if (variants.length) return variants.reduce((total, [, qty]) => total + qty, 0);
    return Infinity;
  };

  const isOutOfStock = (productId: string, size: string, color?: string): boolean => {
    const qty = getQty(productId, size, color);
    return qty !== Infinity && qty === 0;
  };

  const isLowStock = (productId: string, size: string, color?: string): boolean => {
    const qty = getQty(productId, size, color);
    return qty !== Infinity && qty > 0 && qty <= 3;
  };

  return { stock, loading, getQty, isOutOfStock, isLowStock, refresh: fetchStock };
}
