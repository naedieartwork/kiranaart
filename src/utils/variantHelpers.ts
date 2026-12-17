import { Product, ProductVariant } from '../types/catalog';
import { createId } from './formatters';

export function normalizeProductVariants(raw: unknown): ProductVariant[] {
  let list: unknown[] = [];

  if (Array.isArray(raw)) {
    list = raw;
  } else if (typeof raw === 'string' && raw.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        list = parsed;
      }
    } catch {
      return [];
    }
  } else {
    return [];
  }

  return list
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item) => {
      const rawId = typeof item.id === 'string' ? item.id.trim() : '';
      const rawModel = typeof item.model === 'string' ? item.model.trim() : '';
      const rawColor = typeof item.color === 'string' ? item.color.trim() : '';
      const rawImageUrl =
        typeof item.image_url === 'string'
          ? item.image_url.trim()
          : typeof item.imageUrl === 'string'
          ? item.imageUrl.trim()
          : '';
      const parsedPrice = Number(item.price);
      const parsedStock = Number(item.stock);

      return {
        id: rawId || createId('var'),
        model: rawModel,
        color: rawColor,
        price: Number.isFinite(parsedPrice) && parsedPrice >= 0 ? Math.round(parsedPrice) : 0,
        stock: Number.isFinite(parsedStock) && parsedStock >= 0 ? Math.round(parsedStock) : 0,
        ...(rawImageUrl ? { image_url: rawImageUrl } : {}),
      };
    })
    .filter((v) => v.model.length > 0 || v.color.length > 0);
}

export function getLowestVariantPrice(variants?: ProductVariant[] | null): number | null {
  if (!variants || variants.length === 0) return null;
  const prices = variants
    .map((v) => Number(v.price))
    .filter((p) => Number.isFinite(p) && p >= 0);
  if (prices.length === 0) return null;
  return Math.min(...prices);
}

export function hasDifferentVariantPrices(variants?: ProductVariant[] | null): boolean {
  if (!variants || variants.length <= 1) return false;
  const uniquePrices = new Set(variants.map((v) => Number(v.price)));
  return uniquePrices.size > 1;
}

export function formatVariantLabel(variant?: {
  model?: string | null;
  color?: string | null;
} | null): string {
  if (!variant) return '';
  const parts = [variant.model?.trim(), variant.color?.trim()].filter(
    (part): part is string => Boolean(part && part.length > 0)
  );
  return parts.join(' · ');
}

export function getEffectiveProductStock(
  product: Pick<Product, 'availabilityType' | 'stock' | 'variants'>
): number {
  if (product.availabilityType !== 'ready_stock') return 0;
  const variants = normalizeProductVariants(product.variants);
  if (variants.length > 0) {
    return variants.reduce((sum, v) => sum + Math.max(0, v.stock), 0);
  }
  return Math.max(0, Number(product.stock) || 0);
}
