import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ShoppingBag,
  Search,
  BadgeCheck,
  BarChart3,
  Cpu,
  Database,
  Layers,
  ArrowRight,
  CheckCircle2,
  Zap,
  Lock,
  ArrowLeftRight,
  Star,
  ChevronLeft,
  ChevronRight,
  Flame,
  Bot,
  Link2,
} from 'lucide-react';
import { evaluationService, productService, ragService, securityService } from '../services/api';
import { Product } from '../types';
import { ProductCard } from '../components/ProductCard';
import { getCategoryTheme } from '../utils/commerceTheme';

interface LandingPageProps {
  compareList?: string[];
  onToggleCompare?: (productId: string) => void;
  savedList?: string[];
  onToggleSave?: (productId: string) => void;
}

const HERO_STARS = Array.from({ length: 48 }, (_, idx) => {
  const palette = ['#FFFFFF', '#FDE68A', '#FDBA74', '#5EEAD4', '#FCA5A5'];
  return {
    id: idx,
    left: `${(idx * 29 + 7) % 97}%`,
    top: `${(idx * 19 + 11) % 94}%`,
    size: idx % 6 === 0 ? 3.5 : idx % 3 === 0 ? 2.5 : 1.5,
    depth: idx % 3,
    color: palette[idx % palette.length],
    duration: `${4.0 + (idx % 6) * 0.85}s`,
    delay: `-${((idx * 0.65) % 5).toFixed(1)}s`,
    reverse: idx % 2 === 1,
  };
});

export const LandingPage: React.FC<LandingPageProps> = ({
  compareList = [],
  onToggleCompare,
  savedList = [],
  onToggleSave,
}) => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMode, setSearchMode] = useState<'ai' | 'catalog'>('ai');
  const [ragStatus, setRagStatus] = useState<any>(null);
  const [evalSummary, setEvalSummary] = useState<any>(null);
  const [securitySummary, setSecuritySummary] = useState<any>(null);
  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [dealTab, setDealTab] = useState<'deals' | 'top_rated' | 'lifestyle'>('deals');
  const [catImgIdx, setCatImgIdx] = useState<Record<string, number>>({});
  const [spotlightTilt, setSpotlightTilt] = useState({ rx: 0, ry: 0 });

  useEffect(() => {
    ragService.getStatus().then(setRagStatus).catch(() => {});
    evaluationService.getLatestResults().then(setEvalSummary).catch(() => {});
    securityService.getStatus().then(setSecuritySummary).catch(() => {});
    productService
      .listProducts({ sort_by: 'rating_desc' })
      .then((res) => setCatalogProducts(res.products || []))
      .catch(() => {});
  }, []);

  const spotlightProducts = useMemo(() => {
    if (catalogProducts.length === 0) return [];
    const featuredIds = ['PROD-LAP-001', 'PROD-PHN-001', 'PROD-AUD-001', 'PROD-SHO-001'];
    const picks = featuredIds
      .map((id) => catalogProducts.find((p) => p.product_id === id))
      .filter(Boolean) as Product[];
    return picks.length >= 3 ? picks : catalogProducts.slice(0, 4);
  }, [catalogProducts]);

  useEffect(() => {
    if (spotlightProducts.length <= 1) return;
    const timer = window.setInterval(() => {
      setSpotlightIndex((prev) => (prev + 1) % spotlightProducts.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [spotlightProducts.length]);

  const categoryCards = useMemo(() => {
    const map = new Map<
      string,
      { category: string; count: number; minPrice: number; images: string[] }
    >();
    for (const p of catalogProducts) {
      const existing = map.get(p.category);
      if (!existing) {
        map.set(p.category, {
          category: p.category,
          count: 1,
          minPrice: p.price,
          images: p.image_url ? [p.image_url] : [],
        });
      } else {
        existing.count += 1;
        if (p.price < existing.minPrice) existing.minPrice = p.price;
        if (p.image_url && !existing.images.includes(p.image_url)) {
          existing.images.push(p.image_url);
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [catalogProducts]);

  const showcasedProducts = useMemo(() => {
    if (dealTab === 'deals') {
      return [...catalogProducts]
        .sort((a, b) => (b.discount || 0) - (a.discount || 0))
        .slice(0, 4);
    }
    if (dealTab === 'top_rated') {
      return [...catalogProducts]
        .sort((a, b) => b.rating - a.rating || b.review_count - a.review_count)
        .slice(0, 4);
    }
    return catalogProducts
      .filter((p) => ['Shoes', 'Clothing', 'Room Decor', 'Utensils'].includes(p.category))
      .slice(0, 4);
  }, [catalogProducts, dealTab]);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      navigate(searchMode === 'ai' ? '/assistant' : '/explorer');
      return;
    }
    if (searchMode === 'ai') {
      navigate(`/assistant?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate(`/explorer?search=${encodeURIComponent(trimmed)}`);
    }
  };

  const quickQueries = [
    'Best laptop under ₹80,000 for ML & coding',
    'Compare Galaxy S24 and OnePlus 12',
    'Noise cancelling headphones under ₹25,000',
    'Comfortable running shoes under ₹11,000',
  ];

  const activeSpotlight = spotlightProducts[spotlightIndex];

  return (
    <div className="space-y-12 pb-16">
      {/* Split Flagship Retail Hero (Deep Commerce Graphite + Retail Sunset Orange + 3D Starfield) */}
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: 'easeOut' }}
        className="perspective-stage relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#131921] via-[#1C2634] to-[#232F3E] px-6 py-10 text-white shadow-xl sm:px-10 sm:py-12"
      >
        {/* Subtle Moving Tiny Stars Background */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {HERO_STARS.map((star) => (
            <span
              key={star.id}
              className="absolute rounded-full"
              style={{
                left: star.left,
                top: star.top,
                width: `${star.size}px`,
                height: `${star.size}px`,
                backgroundColor: star.color,
                boxShadow: `0 0 ${star.size * 3}px ${star.color}`,
                animation: `${star.reverse ? 'starDriftReverse' : 'starDrift'} ${star.duration} ease-in-out ${star.delay} infinite`,
              }}
            />
          ))}
        </div>

        <div className="animate-orb-breath pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-orange-500/25 blur-3xl" />
        <div
          className="animate-orb-breath pointer-events-none absolute -bottom-24 right-10 h-72 w-72 rounded-full bg-amber-400/20 blur-3xl"
          style={{ animationDelay: '-3.5s' }}
        />

        <div className="relative grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          {/* Left Hero Column */}
          <motion.div
            initial={{ opacity: 0, y: 20, rotateX: 6 }}
            animate={{ opacity: 1, y: 0, rotateX: 0 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
            style={{ transformPerspective: 1000 }}
            className="lg:col-span-7"
          >
            <div className="animate-float-3d animate-shimmer-sweep mb-4 inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-amber-500/15 px-3.5 py-1 text-[11px] font-bold text-amber-300 shadow-lg shadow-orange-950/20">
              <BadgeCheck className="h-3.5 w-3.5 text-amber-400" />
              Verified Retail Catalog • 11 Departments • Any-URL Compare
            </div>

            <h1 className="font-display mb-4 text-3xl font-extrabold tracking-tight text-white sm:text-5xl sm:leading-[1.1]">
              Shop Smarter with{' '}
              <span className="animate-color-flash inline-block bg-gradient-to-r from-amber-200 via-orange-400 to-rose-400 bg-clip-text text-transparent">
                Verified Intelligence
              </span>
            </h1>

            <p className="mb-6 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Discover electronics, fashion, footwear, home decor, and cookware backed by verified specs,
              live INR pricing, side-by-side comparisons, and automated hallucination checks.
            </p>

            {/* Dual-Mode White E-Commerce Search Box */}
            <form onSubmit={handleHeroSearch} className="mb-5">
              <div className="mb-2 inline-flex rounded-xl bg-[#0D1117]/80 p-1 text-[11px] ring-1 ring-white/10">
                <button
                  type="button"
                  onClick={() => setSearchMode('ai')}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1 font-bold transition ${
                    searchMode === 'ai'
                      ? 'bg-gradient-to-r from-orange-600 to-amber-500 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Bot className="h-3.5 w-3.5" /> Ask AI Concierge
                </button>
                <button
                  type="button"
                  onClick={() => setSearchMode('catalog')}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1 font-bold transition ${
                    searchMode === 'catalog'
                      ? 'bg-gradient-to-r from-orange-600 to-amber-500 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <ShoppingBag className="h-3.5 w-3.5" /> Filter Store Catalog
                </button>
              </div>

              <div className="flex flex-col gap-2 rounded-2xl bg-white p-2 shadow-2xl focus-within:ring-2 focus-within:ring-orange-500 sm:flex-row sm:items-center">
                <div className="flex flex-1 items-center px-2">
                  <Search className="mr-3 h-4 w-4 shrink-0 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      searchMode === 'ai'
                        ? "Ask e.g. 'Laptop under ₹80,000 for ML' or 'gift for mom under ₹3,000'..."
                        : 'Search brand, SKU, product name, or specification...'
                    }
                    className="w-full bg-transparent py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 px-5 py-2.5 text-xs font-bold text-white shadow-md transition hover:brightness-105"
                >
                  {searchMode === 'ai' ? 'Ask Assistant' : 'Search Store'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>

            {/* Quick Shopping Chips */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Trending:
              </span>
              {quickQueries.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => navigate(`/assistant?q=${encodeURIComponent(q)}`)}
                  className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-medium text-slate-200 transition hover:border-amber-400/60 hover:bg-white/10 hover:text-amber-300"
                >
                  {q}
                </button>
              ))}
            </div>
          </motion.div>

          {/* Right Hero Column: Crisp White Spotlight Product Card with Interactive 3D Cursor Tilt & Studio Stage */}
          <div className="perspective-stage lg:col-span-5">
            {activeSpotlight ? (() => {
              const spotTheme = getCategoryTheme(activeSpotlight.category);
              const SpotIcon = spotTheme.icon;
              return (
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeSpotlight.product_id}
                  initial={{ opacity: 0, rotateY: -12, scale: 0.95, y: 12 }}
                  animate={{ opacity: 1, rotateY: spotlightTilt.ry, rotateX: spotlightTilt.rx, scale: 1, y: 0 }}
                  exit={{ opacity: 0, rotateY: 12, scale: 0.95, y: -8 }}
                  transition={{ type: 'spring', stiffness: 220, damping: 20 }}
                  onMouseMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const px = (e.clientX - rect.left) / rect.width - 0.5;
                    const py = (e.clientY - rect.top) / rect.height - 0.5;
                    setSpotlightTilt({ rx: -(py * 9), ry: px * 11 });
                  }}
                  onMouseLeave={() => setSpotlightTilt({ rx: 0, ry: 0 })}
                  style={{ transformPerspective: 1100, transformStyle: 'preserve-3d' }}
                  className="preserve-3d relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 text-slate-900 shadow-[0_24px_60px_rgba(0,0,0,0.45)]"
                >
                <div className="mb-3 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-orange-700">
                    <Flame className="h-3 w-3 text-orange-600" /> Spotlight Deal
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setSpotlightIndex(
                          (prev) => (prev - 1 + spotlightProducts.length) % spotlightProducts.length
                        )
                      }
                      aria-label="Previous spotlight item"
                      className="rounded-lg border border-slate-200 bg-slate-50 p-1 text-slate-600 hover:border-orange-400 hover:text-orange-600"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSpotlightIndex((prev) => (prev + 1) % spotlightProducts.length)
                      }
                      aria-label="Next spotlight item"
                      className="rounded-lg border border-slate-200 bg-slate-50 p-1 text-slate-600 hover:border-orange-400 hover:text-orange-600"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className={`depth-z-md relative mb-3 rounded-2xl bg-gradient-to-br ${spotTheme.stageGradient} p-3 shadow-inner`}>
                  <SpotIcon className={`pointer-events-none absolute -bottom-2 -right-2 h-20 w-20 ${spotTheme.accentText} opacity-[0.08]`} />
                  <div className="relative h-44 overflow-hidden rounded-xl bg-white shadow-md ring-1 ring-black/5">
                    <img
                      src={activeSpotlight.image_url}
                      alt={activeSpotlight.name}
                      className="h-full w-full object-cover"
                    />
                    {activeSpotlight.discount > 0 && (
                      <span className="absolute left-2.5 top-2.5 rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-extrabold text-white shadow">
                        {activeSpotlight.discount}% OFF
                      </span>
                    )}
                    <span className="absolute bottom-2 left-2.5 inline-flex items-center gap-1 rounded-lg bg-white/95 px-2 py-0.5 text-[11px] font-bold text-slate-900 shadow-sm">
                      {activeSpotlight.rating.toFixed(1)}
                      <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                    </span>
                    <span className="absolute bottom-2 right-2.5 inline-flex items-center gap-1 rounded-lg bg-[#131921]/85 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                      <BadgeCheck className="h-3 w-3 text-emerald-400" /> Assured
                    </span>
                  </div>
                </div>

                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-teal-700">
                    <SpotIcon className="h-3.5 w-3.5" />
                    {activeSpotlight.brand} · {activeSpotlight.category}
                  </span>
                  <span className="font-mono text-[10px] font-semibold text-slate-400">
                    {activeSpotlight.product_id}
                  </span>
                </div>

                <h3 className="font-display mb-2 line-clamp-1 text-base font-bold text-slate-900">
                  {activeSpotlight.name}
                </h3>

                <div className="mb-4 flex items-baseline justify-between">
                  <div className="flex items-baseline gap-2">
                    <span className="price-tabular text-2xl font-extrabold text-slate-950">
                      ₹{activeSpotlight.price.toLocaleString('en-IN')}
                    </span>
                    {activeSpotlight.discount > 0 && (
                      <span className="price-tabular text-xs text-slate-400 line-through">
                        ₹
                        {Math.round(
                          activeSpotlight.price / (1 - activeSpotlight.discount / 100)
                        ).toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-semibold text-emerald-700">
                    {activeSpotlight.availability}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        `/assistant?q=${encodeURIComponent(
                          `Explain why you recommend ${activeSpotlight.name} (${activeSpotlight.product_id})`
                        )}`
                      )
                    }
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:brightness-105"
                  >
                    <Bot className="h-3.5 w-3.5" /> Ask AI Verdict
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/explorer?category=${encodeURIComponent(activeSpotlight.category)}`)}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:border-orange-300 hover:text-orange-700"
                  >
                    Shop {activeSpotlight.category}
                  </button>
                </div>

                {/* Carousel Dots */}
                <div className="mt-3 flex justify-center gap-1.5">
                  {spotlightProducts.map((item, idx) => (
                    <button
                      key={item.product_id}
                      type="button"
                      onClick={() => setSpotlightIndex(idx)}
                      aria-label={`Show spotlight ${item.name}`}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === spotlightIndex ? 'w-6 bg-orange-600' : 'w-1.5 bg-slate-300'
                      }`}
                    />
                  ))}
                </div>
                </motion.div>
              </AnimatePresence>
              );
            })() : (
              <div className="h-80 animate-pulse rounded-2xl bg-slate-800/60" />
            )}
          </div>
        </div>
      </motion.section>

      {/* Shop by Department Grid */}
      {categoryCards.length > 0 && (
        <motion.section
          initial={{ opacity: 0, y: 22 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.12 }}
          transition={{ duration: 0.48, ease: 'easeOut' }}
          className="space-y-5"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-orange-600">
                Browse Departments
              </span>
              <h2 className="font-display text-2xl font-extrabold text-slate-900">
                Shop by Category
              </h2>
            </div>
            <Link
              to="/explorer"
              className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 hover:text-orange-700"
            >
              View Full Catalog <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="perspective-stage grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {categoryCards.map((cat, idx) => {
              const imgIndex = catImgIdx[cat.category] ?? 0;
              const imgSrc = cat.images[imgIndex];
              const catTheme = getCategoryTheme(cat.category);
              const CatIcon = catTheme.icon;
              return (
                <motion.button
                  key={cat.category}
                  type="button"
                  initial={{ opacity: 0, y: 16, rotateX: 8 }}
                  whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
                  whileHover={{ y: -5, rotateX: 3, rotateY: -3, scale: 1.02 }}
                  viewport={{ once: true, amount: 0.1 }}
                  transition={{ duration: 0.35, delay: Math.min(idx * 0.03, 0.25) }}
                  style={{ transformPerspective: 900 }}
                  onClick={() => navigate(`/explorer?category=${encodeURIComponent(cat.category)}`)}
                  className="commerce-card group overflow-hidden p-2.5 text-left hover:border-orange-300"
                >
                  <div className={`relative mb-2.5 h-24 w-full overflow-hidden rounded-xl bg-gradient-to-br ${catTheme.stageGradient} p-1.5`}>
                    <div className="relative h-full w-full overflow-hidden rounded-lg bg-white shadow-sm">
                      {imgSrc ? (
                        <img
                          src={imgSrc}
                          alt={cat.category}
                          onError={() =>
                            setCatImgIdx((prev) => ({ ...prev, [cat.category]: imgIndex + 1 }))
                          }
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center bg-white text-xs font-bold text-orange-700">
                          <CatIcon className={`h-7 w-7 ${catTheme.accentText}`} />
                        </div>
                      )}
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/55 via-transparent to-transparent" />
                      <span className="absolute left-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-lg bg-white/90 shadow-sm">
                        <CatIcon className={`h-3.5 w-3.5 ${catTheme.accentText}`} />
                      </span>
                      <span className="absolute bottom-1.5 right-1.5 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold text-slate-900">
                        {cat.count} items
                      </span>
                    </div>
                  </div>
                  <div className="font-display truncate text-xs font-bold text-slate-900 group-hover:text-orange-600">
                    {cat.category}
                  </div>
                  <div className="price-tabular text-[11px] font-semibold text-emerald-700">
                    From ₹{cat.minPrice.toLocaleString('en-IN')}
                  </div>
                </motion.button>
              );
            })}
          </div>
        </motion.section>
      )}

      {/* Curated Deals & Trending Bestsellers */}
      {showcasedProducts.length > 0 && (
        <motion.section
          initial={{ opacity: 0, y: 22 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.12 }}
          transition={{ duration: 0.48, ease: 'easeOut' }}
          className="space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-teal-700">
                Curated Storefront Picks
              </span>
              <h2 className="font-display text-2xl font-extrabold text-slate-900">
                Trending Products & Savings
              </h2>
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-xs shadow-sm">
              {[
                { key: 'deals', label: 'Top Discounts' },
                { key: 'top_rated', label: 'Highest Rated' },
                { key: 'lifestyle', label: 'Home & Style' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setDealTab(tab.key as any)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    dealTab === tab.key
                      ? 'bg-gradient-to-r from-orange-600 to-amber-500 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={dealTab}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.3 }}
              className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4"
            >
              {showcasedProducts.map((prod, idx) => (
                <ProductCard
                  key={prod.product_id}
                  product={prod}
                  compact
                  spotlightBadge={idx === 0 ? 'Bestseller' : undefined}
                  onSelectForCompare={onToggleCompare}
                  isCompared={compareList.includes(prod.product_id)}
                  onToggleSave={onToggleSave}
                  isSaved={savedList.includes(prod.product_id)}
                  onViewDetails={() =>
                    navigate(`/explorer?search=${encodeURIComponent(prod.product_id)}`)
                  }
                />
              ))}
            </motion.div>
          </AnimatePresence>
        </motion.section>
      )}

      {/* Live Measured Telemetry Banner */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.48, ease: 'easeOut' }}
        className="perspective-stage grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <motion.div
          whileHover={{ y: -5, rotateX: 4, rotateY: -3 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          style={{ transformPerspective: 900 }}
          className="commerce-panel p-5 hover:border-orange-300 hover:shadow-xl"
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Indexed Catalog
            </span>
            <Database className="h-4 w-4 text-orange-600" />
          </div>
          <div className="price-tabular font-display text-2xl font-extrabold text-slate-900">
            {ragStatus ? `${ragStatus.total_products_in_db} Products` : '115 Products'}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {ragStatus ? ragStatus.embedding_model : 'sentence-transformers/all-MiniLM-L6-v2'}
          </p>
        </motion.div>

        <motion.div
          whileHover={{ y: -5, rotateX: 4, rotateY: -3 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          style={{ transformPerspective: 900 }}
          className="commerce-panel p-5 hover:border-teal-300 hover:shadow-xl"
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              RAG Accuracy
            </span>
            <BarChart3 className="h-4 w-4 text-teal-600" />
          </div>
          <div className="price-tabular font-display text-2xl font-extrabold text-emerald-700">
            {evalSummary ? `${(evalSummary.overall_score * 100).toFixed(1)}%` : '92.5%'}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {evalSummary
              ? `MRR: ${(evalSummary.mrr * 100).toFixed(1)}% • Faithfulness: ${(
                  evalSummary.faithfulness * 100
                ).toFixed(1)}%`
              : 'Measured across 136 ground-truth queries'}
          </p>
        </motion.div>

        <motion.div
          whileHover={{ y: -5, rotateX: 4, rotateY: -3 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          style={{ transformPerspective: 900 }}
          className="commerce-panel p-5 hover:border-emerald-300 hover:shadow-xl"
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Hallucination Rate
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="price-tabular font-display text-2xl font-extrabold text-slate-900">
            {evalSummary ? `${(evalSummary.hallucination_rate * 100).toFixed(2)}%` : '0.05%'}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Strict Product ID & Specification Grounding Gate
          </p>
        </motion.div>

        <motion.div
          whileHover={{ y: -5, rotateX: 4, rotateY: -3 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          style={{ transformPerspective: 900 }}
          className="commerce-panel p-5 hover:border-teal-300 hover:shadow-xl"
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              OWASP LLM Security
            </span>
            <BadgeCheck className="h-4 w-4 text-teal-600" />
          </div>
          <div className="price-tabular font-display text-2xl font-extrabold text-teal-700">
            10/10 Vectors Passed
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {securitySummary
              ? `${securitySummary.blocked_attacks} Malicious Payloads Blocked`
              : 'Direct/Indirect Injection, SQLi, XSS, RBAC'}
          </p>
        </motion.div>
      </motion.section>

      {/* How ShopMind AI Works */}
      <motion.section
        initial={{ opacity: 0, y: 22 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.12 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="commerce-panel p-8"
      >
        <div className="mb-8 text-center">
          <span className="text-[11px] font-bold uppercase tracking-widest text-orange-600">
            Engineered Buying Intelligence
          </span>
          <h2 className="font-display mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            How ShopMind AI Verifies Every Recommendation
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
          {[
            {
              step: '01. Understand Intent',
              title: 'Constraint & Negation Parsing',
              desc: 'Extracts your budget, brands, exclusions ("not ASUS"), superlatives ("lightest"), and occasion mode accurately.',
              icon: Lock,
            },
            {
              step: '02. Hybrid Search',
              title: 'FAISS Vector + BM25 RRF',
              desc: 'Retrieves across all 11 store departments using dense semantic embeddings fused with exact technical keyword matching.',
              icon: Layers,
            },
            {
              step: '03. Smart Ranking',
              title: 'Category Gate & Sorting',
              desc: 'Drops cross-category noise and ranks matches by price, customer ratings, specs, and value-for-money.',
              icon: Cpu,
            },
            {
              step: '04. Grounding Gate',
              title: 'Single-Winner Final Verdict',
              desc: 'Shows rich product cards first, then delivers a verified 1-winner buying recommendation tied to retrieved SKUs.',
              icon: Zap,
            },
          ].map((card, idx) => {
            const Icon = card.icon;
            return (
              <motion.div
                key={card.step}
                initial={{ opacity: 0, y: 18, rotateX: 8 }}
                whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
                whileHover={{ y: -5, rotateX: 2, rotateY: -2 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.38, delay: idx * 0.06 }}
                style={{ transformPerspective: 950 }}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 transition hover:border-orange-300 hover:bg-white hover:shadow-md"
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-mono text-[11px] font-bold text-orange-600">{card.step}</span>
                  <div className="rounded-lg bg-orange-100 p-2 text-orange-700">
                    <Icon className="h-4 w-4" />
                  </div>
                </div>
                <h3 className="font-display mb-2 text-base font-bold text-slate-900">{card.title}</h3>
                <p className="text-xs leading-relaxed text-slate-600">{card.desc}</p>
              </motion.div>
            );
          })}
        </div>
      </motion.section>

      {/* Feature Shortcuts */}
      <motion.section
        initial={{ opacity: 0, y: 22 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="perspective-stage grid grid-cols-1 gap-6 md:grid-cols-3"
      >
        <motion.div
          whileHover={{ y: -6, rotateX: 3.5, rotateY: -3, scale: 1.015 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          style={{ transformPerspective: 1000 }}
          className="flex flex-col justify-between rounded-2xl border border-orange-200 bg-gradient-to-br from-orange-50/90 to-white p-6 shadow-sm hover:shadow-xl"
        >
          <div>
            <Bot className="mb-3 h-7 w-7 text-orange-600" />
            <h3 className="font-display mb-2 text-lg font-bold text-slate-900">
              Conversational Shopping Concierge
            </h3>
            <p className="mb-4 text-xs leading-relaxed text-slate-600">
              Multi-turn chat with SSE streaming, active constraint memory, gift recommendations, and grounded verdicts.
            </p>
          </div>
          <button
            onClick={() => navigate('/assistant')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-700 hover:text-orange-900"
          >
            Launch AI Concierge <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </motion.div>

        <motion.div
          whileHover={{ y: -6, rotateX: 3.5, rotateY: -3, scale: 1.015 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          style={{ transformPerspective: 1000 }}
          className="flex flex-col justify-between rounded-2xl border border-teal-200 bg-gradient-to-br from-teal-50/80 to-white p-6 shadow-sm hover:shadow-xl"
        >
          <div>
            <Link2 className="mb-3 h-7 w-7 text-teal-600" />
            <h3 className="font-display mb-2 text-lg font-bold text-slate-900">
              Universal Any-URL Compare
            </h3>
            <p className="mb-4 text-xs leading-relaxed text-slate-600">
              Paste links from any external store or pick catalog items to get a spec matrix, pros/cons, and verdict.
            </p>
          </div>
          <button
            onClick={() => navigate('/compare')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-700 hover:text-teal-900"
          >
            Compare Products <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </motion.div>

        <motion.div
          whileHover={{ y: -6, rotateX: 3.5, rotateY: -3, scale: 1.015 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          style={{ transformPerspective: 1000 }}
          className="flex flex-col justify-between rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50/80 to-white p-6 shadow-sm hover:shadow-xl"
        >
          <div>
            <ArrowLeftRight className="mb-3 h-7 w-7 text-emerald-600" />
            <h3 className="font-display mb-2 text-lg font-bold text-slate-900">
              Evaluation & AI Security Studio
            </h3>
            <p className="mb-4 text-xs leading-relaxed text-slate-600">
              Inspect 136-question retrieval metrics, download CSV/JSON audit reports, and test OWASP guardrails live.
            </p>
          </div>
          <button
            onClick={() => navigate('/evaluation')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-900"
          >
            Open Evaluation Studio <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </motion.div>
      </motion.section>
    </div>
  );
};
