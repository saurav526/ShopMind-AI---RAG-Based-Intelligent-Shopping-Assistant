import React, { useState } from 'react';
import {
  Star,
  ExternalLink,
  CheckCircle2,
  Sparkles,
  GitCompare,
  Heart,
  Eye,
  AlertCircle,
  Package,
} from 'lucide-react';
import { Product } from '../types';

interface ProductCardProps {
  product: Product;
  onSelectForCompare?: (productId: string) => void;
  isCompared?: boolean;
  onToggleSave?: (productId: string) => void;
  isSaved?: boolean;
  onViewDetails?: (product: Product) => void;
  compact?: boolean;
  showAllDetails?: boolean;
  spotlightBadge?: string;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onSelectForCompare,
  isCompared = false,
  onToggleSave,
  isSaved = false,
  onViewDetails,
  compact = false,
  showAllDetails = false,
  spotlightBadge,
}) => {
  const [imgError, setImgError] = useState(false);
  const specEntries = showAllDetails
    ? Object.entries(product.specifications || {})
    : Object.entries(product.specifications || {}).slice(0, compact ? 3 : 4);

  const mrpPrice =
    product.discount > 0 ? Math.round(product.price / (1 - product.discount / 100)) : null;
  const savingsAmount = mrpPrice ? Math.max(0, mrpPrice - product.price) : 0;
  const isInStock = !product.availability?.toLowerCase().includes('out');

  return (
    <div className="commerce-card group relative flex flex-col justify-between overflow-hidden hover:-translate-y-1 hover:border-violet-500/50 hover:shadow-violet-950/30">
      <div>
        {/* Studio Image Frame */}
        <div className="relative h-48 w-full overflow-hidden bg-slate-900">
          {product.image_url && !imgError ? (
            <img
              src={product.image_url}
              alt={product.name}
              onError={() => setImgError(true)}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              loading="lazy"
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-slate-900 to-slate-950 text-xs text-slate-400">
              <Package className="h-8 w-8 text-violet-400/70" />
              <span>{product.category}</span>
            </div>
          )}

          {/* Subtle gradient scrim for crisp badge contrast */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0C1324] via-transparent to-black/35" />

          {/* Top-Left: Discount & Spotlight Pills */}
          <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
            {spotlightBadge && (
              <span className="rounded-full bg-gradient-to-r from-violet-600 to-blue-600 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-md">
                {spotlightBadge}
              </span>
            )}
            {product.discount > 0 && (
              <span className="rounded-full bg-emerald-500 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide text-slate-950 shadow-md">
                {product.discount}% OFF
              </span>
            )}
          </div>

          {/* Top-Right: Floating Wishlist Heart */}
          {onToggleSave && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleSave(product.product_id);
              }}
              aria-label={isSaved ? 'Remove from Wishlist' : 'Save to Wishlist'}
              title={isSaved ? 'Remove from Wishlist' : 'Save to Wishlist'}
              className={`absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-md transition ${
                isSaved
                  ? 'border-rose-400/60 bg-rose-500/25 text-rose-400 shadow-lg shadow-rose-950/50'
                  : 'border-white/15 bg-slate-950/70 text-slate-200 hover:border-rose-400/50 hover:text-rose-300'
              }`}
            >
              <Heart className={`h-4 w-4 ${isSaved ? 'fill-rose-400' : ''}`} />
            </button>
          )}

          {/* Bottom-Left: Category Tag */}
          <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2">
            <span className="rounded-md border border-slate-700/80 bg-slate-950/80 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-blue-300 backdrop-blur-md">
              {product.category}
            </span>
            <span className="rounded-md bg-slate-950/75 px-2 py-0.5 font-mono text-[10px] text-slate-400 backdrop-blur-md">
              {product.product_id}
            </span>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-4 pb-3">
          {/* Brand & Rating */}
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="truncate text-[11px] font-bold uppercase tracking-wider text-cyan-400">
              {product.brand}
            </span>
            <div className="flex shrink-0 items-center gap-1 rounded-md border border-amber-500/25 bg-amber-500/10 px-1.5 py-0.5 text-[11px]">
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
              <span className="font-bold text-amber-300">{product.rating.toFixed(1)}</span>
              <span className="text-slate-400">
                ({product.review_count >= 1000
                  ? `${(product.review_count / 1000).toFixed(1)}k`
                  : product.review_count})
              </span>
            </div>
          </div>

          {/* Product Name */}
          <h3
            onClick={onViewDetails ? () => onViewDetails(product) : undefined}
            className={`mb-2.5 line-clamp-2 min-h-[2.5rem] font-display text-sm font-bold leading-snug text-white transition group-hover:text-violet-300 ${
              onViewDetails ? 'cursor-pointer' : ''
            }`}
          >
            {product.name}
          </h3>

          {/* Price Block */}
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800/70 pb-3">
            <div>
              <div className="flex items-baseline gap-2">
                <span className="price-tabular text-xl font-extrabold text-white">
                  ₹{product.price.toLocaleString('en-IN')}
                </span>
                {mrpPrice && (
                  <span className="price-tabular text-xs text-slate-500 line-through">
                    ₹{mrpPrice.toLocaleString('en-IN')}
                  </span>
                )}
              </div>
              {savingsAmount > 0 && (
                <div className="mt-0.5 text-[11px] font-semibold text-emerald-400">
                  Save ₹{savingsAmount.toLocaleString('en-IN')}
                </div>
              )}
            </div>

            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                isInStock
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                  : 'bg-amber-500/10 text-amber-300 border border-amber-500/20'
              }`}
            >
              {isInStock ? (
                <CheckCircle2 className="h-3 w-3" />
              ) : (
                <AlertCircle className="h-3 w-3" />
              )}
              {product.availability}
            </span>
          </div>

          {showAllDetails && product.description && (
            <p className="mb-3 text-xs leading-relaxed text-slate-300">{product.description}</p>
          )}

          {/* Scannable Key Specs */}
          {specEntries.length > 0 && (
            <div className="mb-3 rounded-xl border border-slate-800/80 bg-[#080D1A] p-2.5">
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Key Specifications
              </div>
              <div className="space-y-1">
                {specEntries.map(([key, val]) => (
                  <div key={key} className="flex items-start justify-between gap-2 text-[11px]">
                    <span className="shrink-0 capitalize text-slate-400">
                      {key.replace(/_/g, ' ')}
                    </span>
                    <span
                      className={`${
                        showAllDetails ? 'text-right' : 'truncate'
                      } max-w-[64%] font-semibold text-slate-200`}
                      title={String(val)}
                    >
                      {String(val)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {showAllDetails && product.features && product.features.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-1.5">
              {product.features.map((feat) => (
                <span
                  key={feat}
                  className="rounded-full border border-cyan-500/25 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-semibold text-cyan-200"
                >
                  {feat}
                </span>
              ))}
            </div>
          )}

          {/* AI Recommendation Reason */}
          {product.why_recommended && (
            <div className="rounded-xl border border-violet-500/30 bg-violet-950/25 p-2.5 text-xs">
              <div className="mb-0.5 flex items-center gap-1.5 text-[11px] font-bold text-violet-300">
                <Sparkles className="h-3 w-3 text-violet-400" />
                Match Reason
              </div>
              <p
                className={`${
                  showAllDetails ? '' : 'line-clamp-2'
                } text-[11px] leading-relaxed text-slate-300`}
              >
                {product.why_recommended}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Action Footer */}
      <div className="flex items-center gap-2 border-t border-slate-800/80 bg-[#090F1D]/80 px-4 py-3">
        {onViewDetails && (
          <button
            type="button"
            onClick={() => onViewDetails(product)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-800/90 px-3 py-2 text-xs font-semibold text-slate-100 transition hover:bg-slate-700"
          >
            <Eye className="h-3.5 w-3.5 text-violet-300" />
            Quick View
          </button>
        )}
        {onSelectForCompare && (
          <button
            type="button"
            onClick={() => onSelectForCompare(product.product_id)}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
              isCompared
                ? 'bg-gradient-to-r from-violet-600 to-blue-600 text-white shadow-md shadow-violet-600/25'
                : 'border border-slate-700 bg-slate-900 text-slate-300 hover:border-violet-500/50 hover:text-white'
            }`}
          >
            <GitCompare className="h-3.5 w-3.5" />
            {isCompared ? 'In Compare' : 'Compare'}
          </button>
        )}
        <a
          href={product.product_url || `/explorer?search=${encodeURIComponent(product.product_id)}`}
          target={product.product_url ? '_blank' : undefined}
          rel="noreferrer"
          title={`Product reference: ${product.product_id}`}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-400 transition hover:border-blue-500/50 hover:text-blue-400"
        >
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
};
