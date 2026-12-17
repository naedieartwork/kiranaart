import React from 'react';
import { Clock, Info, PackageCheck, PackageX, Star } from 'lucide-react';
import { Product } from '../types/catalog';
import { formatRupiah } from '../utils/formatters';
import {
  getLowestVariantPrice,
  hasDifferentVariantPrices,
  normalizeProductVariants,
} from '../utils/variantHelpers';
import { ResilientImage } from './ResilientImage';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = React.memo(({ product, onSelect }) => {
  const isReady = product.availabilityType === 'ready_stock';
  const isPreOrder = product.availabilityType === 'pre_order';
  const isOut = product.availabilityType === 'out_of_stock';

  const variants = normalizeProductVariants(product.variants);
  const lowestVariantPrice = getLowestVariantPrice(variants);
  const hasVariedPrices = hasDifferentVariantPrices(variants);
  const displayPrice = lowestVariantPrice !== null ? lowestVariantPrice : product.price;
  const displayRating = Number.isFinite(product.rating)
    ? Math.min(5, Math.max(1, product.rating))
    : 5.0;
  const soldCount = Math.max(0, Math.round(Number(product.soldCount) || 0));

  let priceLabel = 'Hubungi Admin / Custom';
  if (hasVariedPrices && lowestVariantPrice !== null) {
    priceLabel = `Mulai ${formatRupiah(lowestVariantPrice)}`;
  } else if (displayPrice > 0) {
    priceLabel = `${
      product.pricingType === 'starting_from' ? 'Mulai ' : ''
    }${formatRupiah(displayPrice)}`;
  }

  return (
    <article
      onClick={() => onSelect(product)}
      className="product-card group flex flex-col rounded-xl bg-[#121722] border border-white/[0.08] overflow-hidden cursor-pointer touch-manipulation"
    >
      {/* Subtle Top Cerulean-Gold Accent Sheen on Hover */}
      <div
        aria-hidden="true"
        className="product-card-sheen pointer-events-none absolute inset-x-0 top-0 z-20 h-[2px] bg-gradient-to-r from-transparent via-[#38BDF8]/80 to-[#D4AF37]/80"
      />

      {/* 1:1 Square Product Image with Corner Status */}
      <div className="relative aspect-square w-full bg-[#0D1119] overflow-hidden">
        <ResilientImage
          src={product.images[0] ?? ''}
          alt={product.name}
          fallbackLabel={product.name}
          loading="lazy"
          className={`product-card-media w-full h-full object-cover ${
            isOut ? 'opacity-55 grayscale-[35%]' : ''
          }`}
        />

        {/* Subtle Dark Scrim for Corner Contrast */}
        <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/55 to-transparent pointer-events-none" />

        {/* Soft Bottom Vignette Sheen on Hover */}
        <div
          aria-hidden="true"
          className="product-card-sheen absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#121722]/90 via-[#121722]/30 to-transparent pointer-events-none"
        />

        {/* Status Badge in Top-Left Corner */}
        <div className="absolute top-2.5 left-2.5 z-10">
          {isReady && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-950/95 border border-emerald-400/30 text-[11px] font-medium text-emerald-300 whitespace-nowrap">
              <PackageCheck className="w-3 h-3 shrink-0" />
              <span>Ready Stock</span>
            </span>
          )}
          {isPreOrder && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-950/95 border border-amber-400/30 text-[11px] font-medium text-amber-300 whitespace-nowrap">
              <Clock className="w-3 h-3 shrink-0" />
              <span>PO · {product.estimatedDays} Hari</span>
            </span>
          )}
          {isOut && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-950/95 border border-white/15 text-[11px] font-medium text-slate-400 whitespace-nowrap">
              <PackageX className="w-3 h-3 shrink-0" />
              <span>Habis</span>
            </span>
          )}
        </div>
      </div>

      {/* Card Content (Gallery Catalog View: Category, Title, Price, Info Detail CTA) */}
      <div className="flex flex-col flex-1 p-3 sm:p-4">
        <div className="flex items-center justify-between gap-1.5 mb-1">
          <span className="text-[11px] font-medium text-[#38BDF8]/85 group-hover:text-[#7DD3FC] transition-colors duration-200 truncate">
            {product.category}
          </span>
          {variants.length > 0 && (
            <span className="text-[10px] font-medium text-slate-400 whitespace-nowrap shrink-0">
              {variants.length} varian
            </span>
          )}
        </div>

        <h3 className="text-sm sm:text-[15px] font-semibold text-slate-100 group-hover:text-white transition-colors duration-200 leading-snug line-clamp-2 min-h-[2.5rem] mb-3">
          {product.name}
        </h3>

        <div className="mt-auto">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(product);
            }}
            className="w-full h-10 px-2.5 sm:px-3 rounded-lg bg-[#D4AF37] group-hover:bg-[#E5C158] hover:bg-[#E5C158] text-[#0B0E14] border border-transparent text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-[background-color,color,transform] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] whitespace-nowrap touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            <Info className="w-3.5 h-3.5 shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-110" />
            <span>Deskripsi Produk</span>
          </button>
        </div>
      </div>
    </article>
  );
});

ProductCard.displayName = 'ProductCard';
