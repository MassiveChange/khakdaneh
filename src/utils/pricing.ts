import { Product, SalesInvoice } from '../types';

export function getDiscountPercent(product: Product): number {
  const pct = Number(product.discountPercent || 0);
  if (!Number.isFinite(pct) || pct <= 0) return 0;
  return Math.min(90, Math.max(0, Math.round(pct)));
}

export function getEffectivePriceRials(product: Product): number {
  const pct = getDiscountPercent(product);
  if (pct <= 0 || product.priceRials <= 0) return product.priceRials;
  return Math.max(0, Math.round(product.priceRials * (1 - pct / 100)));
}

export function isProductSpecialOffer(product: Product): boolean {
  return Boolean(product.isSpecialOffer || getDiscountPercent(product) > 0);
}

export function getProductSalesStats(
  products: Product[],
  invoices: SalesInvoice[],
): {
  salesByProductId: Map<string, { qty: number; revenueRials: number }>;
  bestSellerIds: Set<string>;
} {
  const salesByProductId = new Map<string, { qty: number; revenueRials: number }>();

  for (const inv of invoices) {
    if (inv.status === 'cancelled') continue;
    for (const item of inv.items) {
      const prev = salesByProductId.get(item.productId) || { qty: 0, revenueRials: 0 };
      prev.qty += item.quantity;
      prev.revenueRials += item.lineTotalRials;
      salesByProductId.set(item.productId, prev);
    }
  }

  const ranked = Array.from(salesByProductId.entries())
    .filter(([, s]) => s.qty > 0)
    .sort((a, b) => b[1].qty - a[1].qty || b[1].revenueRials - a[1].revenueRials)
    .slice(0, 24)
    .map(([id]) => id);

  const bestSellerIds = new Set<string>(ranked);
  for (const p of products) {
    if (p.isBestSellerOverride) bestSellerIds.add(p.id);
  }

  return { salesByProductId, bestSellerIds };
}
