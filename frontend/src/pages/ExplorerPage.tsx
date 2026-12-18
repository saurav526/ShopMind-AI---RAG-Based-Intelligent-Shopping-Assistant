import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  Filter,
  RotateCcw,
  Star,
  X,
  CheckCircle2,
  ArrowLeftRight,
  Bot,
  Heart,
  SlidersHorizontal,
  ExternalLink,
  ShoppingBag,
  BadgeCheck,
  AlertTriangle,
} from 'lucide-react';
import { productService } from '../services/api';
import { Product } from '../types';
import { ProductCard } from '../components/ProductCard';
import { getCategoryTheme } from '../utils/commerceTheme';

interface ExplorerPageProps {
  compareList: string[];
  onToggleCompare: (productId: string) => void;
  savedList?: string[];
  onToggleSave?: (productId: string) => void;
  onClearSaved?: () => void;
}

export const ExplorerPage: React.FC<ExplorerPageProps> = ({
  compareList,
  onToggleCompare,
  savedList = [],
  onToggleSave,
  onClearSaved,
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [products, setProducts] = useState<Product[]>([]);
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [categories, setCategories] = useState<string[]>([]);
  const [brands, setBrands] = useState<string[]>([]);
  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [selectedCategory, setSelectedCategory] = useState(() => searchParams.get('category') || 'All');
  const [selectedBrand, setSelectedBrand] = useState('All');
  const [maxPrice, setMaxPrice] = useState<number>(125000);
  const [minRating, setMinRating] = useState<number>(0);
  const [sortBy, setSortBy] = useState('rating_desc');
  const [loading, setLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [similarProducts, setSimilarProducts] = useState<Product[]>([]);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    const paramCat = searchParams.get('category');
    const paramSearch = searchParams.get('search');
    if (paramCat !== null && paramCat !== selectedCategory) {
      setSelectedCategory(paramCat || 'All');
    }
    if (paramSearch !== null && paramSearch !== search) {
      setSearch(paramSearch);
    }
  }, [searchParams]);

  const fetchCatalog = async (
    overrides?: {
      search?: string;
      category?: string;
      brand?: string;
      maxPrice?: number;
      minRating?: number;
      sortBy?: string;
    },
    retryCount = 0,
  ) => {
    const reqId = ++requestSeqRef.current;
    setLoading(true);
    setCatalogError(null);
    const activeSearch = overrides?.search !== undefined ? overrides.search : search;
    const activeCategory = overrides?.category !== undefined ? overrides.category : selectedCategory;
    const activeBrand = overrides?.brand !== undefined ? overrides.brand : selectedBrand;
    const activeMaxPrice = overrides?.maxPrice !== undefined ? overrides.maxPrice : maxPrice;
    const activeMinRating = overrides?.minRating !== undefined ? overrides.minRating : minRating;
    const activeSortBy = overrides?.sortBy !== undefined ? overrides.sortBy : sortBy;

    try {
      const data = await productService.listProducts({
        search: activeSearch || undefined,
        category: activeCategory !== 'All' ? activeCategory : undefined,
        brand: activeBrand !== 'All' ? activeBrand : undefined,
        max_price: activeMaxPrice,
        min_rating: activeMinRating > 0 ? activeMinRating : undefined,
        sort_by: activeSortBy,
      });
      if (reqId !== requestSeqRef.current) return;
      setProducts(data.products || []);
      if (data.categories?.length) setCategories(data.categories);
      if (data.brands?.length) setBrands(data.brands);
      setLoading(false);
    } catch {
      if (reqId !== requestSeqRef.current) return;
      if (retryCount < 1) {
        window.setTimeout(() => {
          if (reqId === requestSeqRef.current) {
            fetchCatalog(overrides, retryCount + 1);
          }
        }, 900);
        return;
      }
      setCatalogError('Unable to reach the ShopMind Catalog service. Verify the backend is running and retry.');
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCatalog();
  }, [selectedCategory, selectedBrand, maxPrice, minRating, sortBy]);

  const handleCategoryPick = (cat: string) => {
    setSelectedCategory(cat);
    const next = new URLSearchParams(searchParams);
    if (cat === 'All') next.delete('category');
    else next.set('category', cat);
    setSearchParams(next, { replace: true });
  };

  const handleOpenProductModal = async (product: Product) => {
    setActiveProduct(product);
    try {
      const simRes = await productService.recommendProducts({
        similar_to_product_id: product.product_id,
        top_k: 3,
      });
      setSimilarProducts(simRes.recommendations || []);
    } catch {
      setSimilarProducts([]);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setSelectedCategory('All');
    setSelectedBrand('All');
    setMaxPrice(125000);
    setMinRating(0);
    setSortBy('rating_desc');
    setShowSavedOnly(false);
    setSearchParams({}, { replace: true });
    fetchCatalog({
      search: '',
      category: 'All',
      brand: 'All',
      maxPrice: 125000,
      minRating: 0,
      sortBy: 'rating_desc',
    });
  };

  const visibleProducts = useMemo(() => {
    return showSavedOnly ? products.filter((p) => savedList.includes(p.product_id)) : products;
  }, [products, showSavedOnly, savedList]);

  const activeFilterCount =
    (selectedCategory !== 'All' ? 1 : 0) +
    (selectedBrand !== 'All' ? 1 : 0) +
    (maxPrice < 125000 ? 1 : 0) +
    (minRating > 0 ? 1 : 0) +
    (search.trim() ? 1 : 0) +
    (showSavedOnly ? 1 : 0);

  return (
    <div className="space-y-6 pb-20">
      {/* Storefront Catalog Banner */}
      <div className="commerce-panel p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="mb-1 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-orange-600">
              <ShoppingBag className="h-3.5 w-3.5" /> Grounded Store Catalog
            </div>
            <h1 className="font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Explore Verified Products
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Browse live inventory across {categories.length || 11} departments with complete specifications and instant comparison
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchCatalog();
            }}
            className="flex w-full max-w-lg items-center gap-2"
          >
            <div className="flex flex-1 items-center rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 focus-within:border-orange-500 focus-within:bg-white">
              <Search className="mr-2.5 h-4 w-4 shrink-0 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search product name, brand, spec, or SKU..."
                className="w-full bg-transparent text-xs text-slate-900 placeholder-slate-400 focus:outline-none sm:text-sm"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    fetchCatalog({ search: '' });
                  }}
                  className="ml-1 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="shrink-0 rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:brightness-105"
            >
              Search
            </button>
          </form>
        </div>

        {/* Category Quick-Pills */}
        <div className="mt-5 flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => handleCategoryPick('All')}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              selectedCategory === 'All'
                ? 'bg-[#131921] text-amber-300 shadow-sm'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:border-orange-300 hover:text-orange-700'
            }`}
          >
            All Departments
          </button>
          {categories.map((cat) => {
            const cTheme = getCategoryTheme(cat);
            const CIcon = cTheme.icon;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => handleCategoryPick(cat)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  selectedCategory === cat
                    ? 'bg-[#131921] text-amber-300 shadow-sm'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:border-orange-300 hover:text-orange-700'
                }`}
              >
                <CIcon className="h-3.5 w-3.5" />
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Saved Shortlist & Budget Estimator Bar */}
      {savedList.length > 0 && (() => {
        const savedProducts = products.filter((p) => savedList.includes(p.product_id));
        const totalSavedPrice = savedProducts.reduce((sum, p) => sum + p.price, 0);
        return (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="flex items-center gap-1.5 font-bold text-rose-700">
                <Heart className="h-4 w-4 fill-rose-500 text-rose-500" />
                Shortlisted: {savedList.length} item{savedList.length > 1 ? 's' : ''}
              </span>
              {savedProducts.length > 0 && (
                <span className="price-tabular rounded-lg border border-emerald-200 bg-white px-2.5 py-1 font-mono text-[11px] font-bold text-emerald-700">
                  Visible Total: ₹{totalSavedPrice.toLocaleString('en-IN')}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowSavedOnly((prev) => !prev)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  showSavedOnly
                    ? 'bg-rose-600 text-white'
                    : 'border border-rose-200 bg-white text-rose-700 hover:bg-rose-100'
                }`}
              >
                {showSavedOnly ? 'Showing Saved Only' : 'Filter Saved'}
              </button>
              {onClearSaved && (
                <button
                  type="button"
                  onClick={() => {
                    onClearSaved();
                    setShowSavedOnly(false);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {/* Main Faceted Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Faceted Sidebar */}
        <aside className="lg:col-span-3">
          <div className="lg:sticky lg:top-20 space-y-4">
            <div className="flex items-center justify-between lg:hidden">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen((prev) => !prev)}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-bold text-slate-900 shadow-sm"
              >
                <span className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-orange-600" />
                  Filters {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}
                </span>
                <span className="text-orange-600">{mobileFiltersOpen ? 'Hide' : 'Show'}</span>
              </button>
            </div>

            <div
              className={`${
                mobileFiltersOpen ? 'block' : 'hidden'
              } lg:block commerce-panel space-y-5 p-5`}
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-900">
                  <SlidersHorizontal className="h-4 w-4 text-orange-600" />
                  Refine Catalog
                </div>
                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="flex items-center gap-1 text-[11px] font-semibold text-orange-600 hover:text-orange-700"
                  >
                    <RotateCcw className="h-3 w-3" /> Reset
                  </button>
                )}
              </div>

              {/* Brand Filter */}
              <div>
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Brand
                </label>
                <select
                  value={selectedBrand}
                  onChange={(e) => setSelectedBrand(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-orange-500 focus:bg-white focus:outline-none"
                >
                  <option value="All">All Brands</option>
                  {brands.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              {/* Budget Slider + Quick Presets */}
              <div>
                <label className="mb-1.5 flex justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <span>Max Budget</span>
                  <span className="price-tabular font-mono font-bold text-orange-700">
                    ₹{maxPrice.toLocaleString('en-IN')}
                  </span>
                </label>
                <input
                  type="range"
                  min={2000}
                  max={125000}
                  step={1000}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(Number(e.target.value))}
                  className="w-full accent-orange-600"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[
                    { label: '≤ ₹5k', val: 5000 },
                    { label: '≤ ₹15k', val: 15000 },
                    { label: '≤ ₹50k', val: 50000 },
                    { label: '≤ ₹80k', val: 80000 },
                    { label: 'All', val: 125000 },
                  ].map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => setMaxPrice(chip.val)}
                      className={`rounded-lg px-2 py-1 text-[10px] font-bold transition ${
                        maxPrice === chip.val
                          ? 'bg-orange-600 text-white'
                          : 'border border-slate-200 bg-slate-50 text-slate-600 hover:border-orange-300 hover:text-orange-700'
                      }`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Rating Pills */}
              <div>
                <label className="mb-2 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Customer Rating
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { label: 'All Ratings', val: 0 },
                    { label: '4.5 ★ & up', val: 4.5 },
                    { label: '4.7 ★ & up', val: 4.7 },
                    { label: '4.8 ★ & up', val: 4.8 },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setMinRating(opt.val)}
                      className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                        minRating === opt.val
                          ? 'border border-amber-300 bg-amber-50 text-amber-800'
                          : 'border border-slate-200 bg-slate-50 text-slate-600 hover:border-amber-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Ask AI Helper CTA */}
              <div className="rounded-xl border border-orange-200 bg-orange-50/80 p-3.5">
                <div className="mb-1 flex items-center gap-1.5 text-xs font-bold text-orange-800">
                  <Bot className="h-3.5 w-3.5 text-orange-600" /> Need buying advice?
                </div>
                <p className="mb-2.5 text-[11px] leading-relaxed text-slate-600">
                  Tell our AI Concierge your exact use case and exclusions.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      selectedCategory !== 'All'
                        ? `/assistant?q=${encodeURIComponent(
                            `Recommend best ${selectedCategory} under ₹${maxPrice}`
                          )}`
                        : '/assistant'
                    )
                  }
                  className="w-full rounded-lg bg-gradient-to-r from-orange-600 to-amber-500 py-1.5 text-[11px] font-bold text-white shadow-sm hover:brightness-105 transition"
                >
                  Ask AI Concierge
                </button>
              </div>
            </div>
          </div>
        </aside>

        {/* Right Catalog Results */}
        <section className="lg:col-span-9 space-y-4">
          {/* Toolbar */}
          <div className="commerce-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <span>
                Showing <strong className="text-slate-900">{visibleProducts.length}</strong> product
                {visibleProducts.length === 1 ? '' : 's'}
              </span>
              {selectedCategory !== 'All' && (
                <span className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-[11px] font-semibold text-orange-700">
                  {selectedCategory}
                  <button type="button" onClick={() => handleCategoryPick('All')}>
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}
              {selectedBrand !== 'All' && (
                <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-700">
                  {selectedBrand}
                  <button type="button" onClick={() => setSelectedBrand('All')}>
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-slate-500">Sort:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 focus:border-orange-500 focus:outline-none"
              >
                <option value="rating_desc">Highest Rated</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="reviews_desc">Most Reviewed</option>
              </select>
            </div>
          </div>

          {/* Product Grid */}
          {loading ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white"
                />
              ))}
            </div>
          ) : catalogError ? (
            <div className="commerce-panel border-rose-200 bg-rose-50/50 py-14 text-center">
              <AlertTriangle className="mx-auto mb-3 h-8 w-8 text-rose-500" />
              <p className="font-display text-base font-bold text-slate-900">
                Catalog Connection Issue
              </p>
              <p className="mx-auto mt-1 max-w-md text-xs text-slate-600">
                {catalogError}
              </p>
              <button
                type="button"
                onClick={() => fetchCatalog()}
                className="mt-4 rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 px-5 py-2 text-xs font-bold text-white shadow-sm hover:brightness-105"
              >
                Retry Loading Catalog
              </button>
            </div>
          ) : visibleProducts.length === 0 ? (
            <div className="commerce-panel py-16 text-center">
              <Filter className="mx-auto mb-3 h-8 w-8 text-slate-400" />
              <p className="font-display text-base font-bold text-slate-900">
                No products match these filters
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Try widening your max budget or clearing brand/rating constraints.
              </p>
              <button
                onClick={resetFilters}
                className="mt-4 rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 px-5 py-2 text-xs font-bold text-white"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {visibleProducts.map((prod) => (
                <ProductCard
                  key={prod.product_id}
                  product={prod}
                  compact
                  onSelectForCompare={onToggleCompare}
                  isCompared={compareList.includes(prod.product_id)}
                  onToggleSave={onToggleSave}
                  isSaved={savedList.includes(prod.product_id)}
                  onViewDetails={handleOpenProductModal}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Product Quick-View & Similar Products Modal */}
      {activeProduct && (
        <div
          onClick={() => setActiveProduct(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl"
          >
            <button
              onClick={() => setActiveProduct(null)}
              aria-label="Close modal"
              className="absolute right-5 top-5 rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
              {(() => {
                const modalTheme = getCategoryTheme(activeProduct.category);
                const ModalIcon = modalTheme.icon;
                return (
                  <div className={`md:col-span-5 relative overflow-hidden rounded-2xl bg-gradient-to-br ${modalTheme.stageGradient} p-4`}>
                    <ModalIcon className={`pointer-events-none absolute -bottom-3 -right-3 h-24 w-24 ${modalTheme.accentText} opacity-[0.08]`} />
                    <div className="relative overflow-hidden rounded-xl bg-white shadow-md ring-1 ring-black/5">
                      <img
                        src={activeProduct.image_url}
                        alt={activeProduct.name}
                        className="h-72 w-full object-cover"
                      />
                      <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-lg bg-[#131921]/85 px-2.5 py-1 text-[10px] font-bold text-amber-300">
                        <BadgeCheck className="h-3.5 w-3.5 text-emerald-400" /> Assured
                      </span>
                    </div>
                  </div>
                );
              })()}

              <div className="md:col-span-7">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                    {activeProduct.product_id}
                  </span>
                  <span className="rounded-md bg-orange-50 border border-orange-200 px-2 py-0.5 text-[11px] font-bold text-orange-700">
                    {activeProduct.category}
                  </span>
                  <span className="text-xs font-bold uppercase tracking-wider text-teal-700">
                    {activeProduct.brand}
                  </span>
                </div>

                <h2 className="font-display mb-2 pr-8 text-xl font-extrabold text-slate-900">
                  {activeProduct.name}
                </h2>

                <div className="mb-3 flex flex-wrap items-center gap-4">
                  <div>
                    <span className="price-tabular text-2xl font-extrabold text-slate-950">
                      ₹{activeProduct.price.toLocaleString('en-IN')}
                    </span>
                    {activeProduct.discount > 0 && (
                      <>
                        <span className="ml-2 price-tabular text-xs text-slate-400 line-through">
                          ₹
                          {Math.round(
                            activeProduct.price / (1 - activeProduct.discount / 100)
                          ).toLocaleString('en-IN')}
                        </span>
                        <span className="ml-2 rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-bold text-white">
                          {activeProduct.discount}% OFF
                        </span>
                      </>
                    )}
                  </div>
                  <span className="flex items-center gap-1 text-xs font-bold text-amber-600">
                    <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                    {activeProduct.rating} ({activeProduct.review_count.toLocaleString()} reviews)
                  </span>
                  <span className="flex items-center gap-1 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {activeProduct.availability}
                  </span>
                </div>

                <p className="mb-4 text-xs leading-relaxed text-slate-600">
                  {activeProduct.description}
                </p>

                <div className="mb-5 flex flex-wrap gap-1.5">
                  {(activeProduct.features || []).map((f) => (
                    <span
                      key={f}
                      className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800"
                    >
                      {f}
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    onClick={() => onToggleCompare(activeProduct.product_id)}
                    className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                      compareList.includes(activeProduct.product_id)
                        ? 'bg-emerald-600 text-white'
                        : 'bg-gradient-to-r from-orange-600 to-amber-500 text-white'
                    }`}
                  >
                    <ArrowLeftRight className="h-4 w-4" />
                    {compareList.includes(activeProduct.product_id)
                      ? 'In Comparison Tray'
                      : 'Add to Compare'}
                  </button>

                  {onToggleSave && (
                    <button
                      type="button"
                      onClick={() => onToggleSave(activeProduct.product_id)}
                      className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-bold transition ${
                        savedList.includes(activeProduct.product_id)
                          ? 'border-rose-300 bg-rose-50 text-rose-700'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-rose-300'
                      }`}
                    >
                      <Heart
                        className={`h-4 w-4 ${
                          savedList.includes(activeProduct.product_id)
                            ? 'fill-rose-500 text-rose-500'
                            : ''
                        }`}
                      />
                      {savedList.includes(activeProduct.product_id) ? 'Saved' : 'Save'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      const q = `Explain why you recommend ${activeProduct.name} (${activeProduct.product_id}) and find alternatives`;
                      setActiveProduct(null);
                      navigate(`/assistant?q=${encodeURIComponent(q)}`);
                    }}
                    className="flex items-center gap-1.5 rounded-xl border border-orange-200 bg-orange-50 px-3.5 py-2.5 text-xs font-bold text-orange-800 hover:bg-orange-100"
                  >
                    <Bot className="h-3.5 w-3.5" /> Ask AI Concierge
                  </button>

                  {activeProduct.product_url && (
                    <a
                      href={activeProduct.product_url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700 hover:text-slate-950"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Source
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Complete Specifications Table */}
            <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-600">
                Complete Technical Specifications
              </h3>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {Object.entries(activeProduct.specifications || {}).map(([k, v]) => (
                  <div
                    key={k}
                    className="flex justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                  >
                    <span className="font-semibold capitalize text-slate-500">
                      {k.replace(/_/g, ' ')}
                    </span>
                    <span className="max-w-[65%] text-right font-bold text-slate-900">
                      {String(v)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Similar Products */}
            {similarProducts.length > 0 && (
              <div className="mt-6">
                <div className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-orange-700">
                  <ShoppingBag className="h-3.5 w-3.5" />
                  Similar Products in {activeProduct.category}
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {similarProducts.map((sim) => (
                    <div
                      key={sim.product_id}
                      onClick={() => handleOpenProductModal(sim)}
                      className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 p-3 transition hover:border-orange-300 hover:bg-white"
                    >
                      <div className="font-mono text-[11px] text-orange-700">{sim.product_id}</div>
                      <div className="line-clamp-1 text-xs font-bold text-slate-900">{sim.name}</div>
                      <div className="mt-1 flex items-center justify-between text-xs">
                        <span className="price-tabular font-bold text-emerald-700">
                          ₹{sim.price.toLocaleString('en-IN')}
                        </span>
                        <span className="text-amber-600">★ {sim.rating}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
