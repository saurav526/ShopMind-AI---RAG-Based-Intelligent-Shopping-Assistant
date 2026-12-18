import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Star,
  ExternalLink,
  CheckCircle2,
  Bot,
  ArrowLeftRight,
  Heart,
  SlidersHorizontal,
  AlertCircle,
  BadgeCheck,
  Flame,
} from 'lucide-react';
import { Product } from '../types';
import { getCategoryTheme } from '../utils/commerceTheme';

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

  const theme = getCategoryTheme(product.category);
  const DeptIcon = theme.icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 14, rotateX: 5 }}
      whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
      whileHover={{ y: -7, rotateX: 2.5, rotateY: -2, scale: 1.01 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ type: 'spring', stiffness: 250, damping: 22 }}
      style={{ transformPerspective: 1050, transformStyle: 'preserve-3d' }}
      className="commerce-card group relative flex flex-col justify-between overflow-hidden hover:border-orange-300 hover:shadow-2xl hover:shadow-slate-900/12"
    >
      <div>
        {/* Editorial Amazon / Flipkart / Myntra Studio Stage Backdrop */}
        <div
          className={`relative overflow-hidden bg-gradient-to-br ${theme.stageGradient} p-3.5 pb-4`}
        >
          {/* Studio Overhead Radial Light + Subtle Department Pattern */}
          <div
            className={`pointer-events-none absolute -top-10 left-1/2 h-36 w-52 -translate-x-1/2 rounded-full ${theme.spotGlow} blur-2xl`}
          />
          <DeptIcon
            className={`pointer-events-none absolute -bottom-3 -right-3 h-24 w-24 rotate-[-12deg] ${theme.accentText} opacity-[0.07]`}
          />
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.85),transparent_55%)]" />

          {/* Studio Pedestal Soft Floor Shadow */}
          <div className="pointer-events-none absolute bottom-2.5 left-1/2 h-3 w-3/4 -translate-x-1/2 rounded-full bg-slate-900/15 blur-md" />

          {/* Inner Matted Product Frame */}
          <div className="relative h-44 w-full overflow-hidden rounded-xl bg-white shadow-md ring-1 ring-black/5">
            {product.image_url && !imgError ? (
              <img
                src={product.image_url}
                alt={product.name}
                onError={() => setImgError(true)}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                loading="lazy"
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-white to-slate-100 text-xs text-slate-500">
                <DeptIcon className={`h-9 w-9 ${theme.accentText} opacity-75`} />
                <span className="font-semibold">{product.category}</span>
              </div>
            )}

            {/* Subtle Bottom Vignette Inside Frame */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/45 to-transparent" />

            {/* Top-Left: Flipkart/Amazon Deal & Bestseller Ribbons */}
            <div className="absolute left-2.5 top-2.5 flex flex-wrap items-center gap-1.5">
              {spotlightBadge && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#131921] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300 shadow">
                  <Flame className="h-2.5 w-2.5 text-orange-400" />
                  {spotlightBadge}
                </span>
              )}
              {product.discount > 0 && (
                <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide text-white shadow">
                  {product.discount}% OFF
                </span>
              )}
            </div>

            {/* Top-Right: Floating Circular Wishlist Button */}
            {onToggleSave && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleSave(product.product_id);
                }}
                aria-label={isSaved ? 'Remove from Wishlist' : 'Save to Wishlist'}
                title={isSaved ? 'Remove from Wishlist' : 'Save to Wishlist'}
                className={`absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full border shadow-sm backdrop-blur-md transition ${
                  isSaved
                    ? 'border-rose-300 bg-rose-500 text-white'
                    : 'border-white/80 bg-white/95 text-slate-600 hover:text-rose-600'
                }`}
              >
                <Heart className={`h-4 w-4 ${isSaved ? 'fill-white' : ''}`} />
              </button>
            )}

            {/* Bottom-Left: Myntra-Style Frosted Rating Pill */}
            <div className="absolute bottom-2 left-2.5 flex items-center gap-1 rounded-lg bg-white/95 px-2 py-0.5 text-[11px] font-bold text-slate-900 shadow-sm backdrop-blur-sm">
              <span>{product.rating.toFixed(1)}</span>
              <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
              <span className="text-slate-300">|</span>
              <span className="font-semibold text-slate-600">
                {product.review_count >= 1000
                  ? `${(product.review_count / 1000).toFixed(1)}k`
                  : product.review_count}
              </span>
            </div>

            {/* Bottom-Right: Flipkart-Style Assured Badge */}
            <span className="absolute bottom-2 right-2.5 inline-flex items-center gap-1 rounded-lg bg-[#131921]/85 px-2 py-0.5 text-[10px] font-bold text-amber-300 backdrop-blur-sm">
              <BadgeCheck className="h-3 w-3 text-emerald-400" />
              Assured
            </span>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-4 pt-3.5 pb-3">
          {/* Brand, Department & SKU */}
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <DeptIcon className={`h-3.5 w-3.5 shrink-0 ${theme.accentText}`} />
              <span className="truncate text-[11px] font-bold uppercase tracking-wider text-teal-700">
                {product.brand}
              </span>
              <span className="text-slate-300">•</span>
              <span className="truncate text-[10px] font-semibold text-slate-500">
                {product.category}
              </span>
            </div>
            <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500">
              {product.product_id}
            </span>
          </div>

          {/* Product Name */}
          <h3
            onClick={onViewDetails ? () => onViewDetails(product) : undefined}
            className={`mb-2.5 line-clamp-2 min-h-[2.5rem] font-display text-sm font-bold leading-snug text-slate-900 transition group-hover:text-orange-600 ${
              onViewDetails ? 'cursor-pointer' : ''
            }`}
          >
            {product.name}
          </h3>

          {/* Price Block */}
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <div className="flex items-baseline gap-2">
                <span className="price-tabular text-xl font-extrabold text-slate-950">
                  ₹{product.price.toLocaleString('en-IN')}
                </span>
                {mrpPrice && (
                  <span className="price-tabular text-xs text-slate-400 line-through">
                    ₹{mrpPrice.toLocaleString('en-IN')}
                  </span>
                )}
              </div>
              {savingsAmount > 0 && (
                <div className="mt-0.5 text-[11px] font-semibold text-emerald-700">
                  Save ₹{savingsAmount.toLocaleString('en-IN')}
                </div>
              )}
            </div>

            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                isInStock
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border border-amber-200'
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
            <p className="mb-3 text-xs leading-relaxed text-slate-600">{product.description}</p>
          )}

          {/* Scannable Key Specs */}
          {specEntries.length > 0 && (
            <div className="mb-3 rounded-xl border border-slate-200/80 bg-slate-50/90 p-2.5">
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Key Specifications
              </div>
              <div className="space-y-1">
                {specEntries.map(([key, val]) => (
                  <div key={key} className="flex items-start justify-between gap-2 text-[11px]">
                    <span className="shrink-0 capitalize text-slate-500">
                      {key.replace(/_/g, ' ')}
                    </span>
                    <span
                      className={`${
                        showAllDetails ? 'text-right' : 'truncate'
                      } max-w-[64%] font-semibold text-slate-800`}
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
                  className="rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-800"
                >
                  {feat}
                </span>
              ))}
            </div>
          )}

          {/* AI Recommendation Reason */}
          {product.why_recommended && (
            <div className="rounded-xl border border-orange-200 bg-orange-50/70 p-2.5 text-xs">
              <div className="mb-0.5 flex items-center gap-1.5 text-[11px] font-bold text-orange-800">
                <Bot className="h-3.5 w-3.5 text-orange-600" />
                AI Match Reason
              </div>
              <p
                className={`${
                  showAllDetails ? '' : 'line-clamp-2'
                } text-[11px] leading-relaxed text-slate-700`}
              >
                {product.why_recommended}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Action Footer */}
      <div className="flex items-center gap-2 border-t border-slate-100 bg-slate-50/80 px-4 py-3">
        {onViewDetails && (
          <button
            type="button"
            onClick={() => onViewDetails(product)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition hover:border-orange-300 hover:text-orange-700"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-600" />
            Quick View
          </button>
        )}
        {onSelectForCompare && (
          <button
            type="button"
            onClick={() => onSelectForCompare(product.product_id)}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
              isCompared
                ? 'bg-gradient-to-r from-orange-600 to-amber-500 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:border-orange-300 hover:text-orange-700'
            }`}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            {isCompared ? 'Comparing' : 'Compare'}
          </button>
        )}
        <a
          href={product.product_url || `/explorer?search=${encodeURIComponent(product.product_id)}`}
          target={product.product_url ? '_blank' : undefined}
          rel="noreferrer"
          title={`Product reference: ${product.product_id}`}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-orange-300 hover:text-orange-600"
        >
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </motion.div>
  );
};
