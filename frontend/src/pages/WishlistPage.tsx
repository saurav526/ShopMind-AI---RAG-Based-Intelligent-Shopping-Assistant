import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Heart,
  ArrowLeftRight,
  Trash2,
  Lock,
  ShoppingBag,
  ArrowRight,
  BellRing,
  CheckCircle2,
  Wallet,
  Tag,
} from 'lucide-react';
import { wishlistService, productService } from '../services/api';
import { Product, SavedComparisonData, User, WishlistItemData } from '../types';
import { ProductCard } from '../components/ProductCard';

interface WishlistPageProps {
  user: User | null;
  savedList: string[];
  onToggleSave: (productId: string) => void;
  compareList: string[];
  onToggleCompare: (productId: string) => void;
  setCompareList: React.Dispatch<React.SetStateAction<string[]>>;
}

export const WishlistPage: React.FC<WishlistPageProps> = ({
  user,
  savedList,
  onToggleSave,
  compareList,
  onToggleCompare,
  setCompareList,
}) => {
  const navigate = useNavigate();
  const [wishlistItems, setWishlistItems] = useState<WishlistItemData[]>([]);
  const [savedComparisons, setSavedComparisons] = useState<SavedComparisonData[]>([]);
  const [localProducts, setLocalProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [targetInputs, setTargetInputs] = useState<Record<string, string>>({});
  const [alertFeedback, setAlertFeedback] = useState<Record<string, string>>({});

  const fetchAuthenticatedData = async () => {
    setLoading(true);
    try {
      const [wRes, cRes] = await Promise.all([
        wishlistService.list(),
        wishlistService.listSavedComparisons(),
      ]);
      const items: WishlistItemData[] = wRes.items || [];
      setWishlistItems(items);
      const inputs: Record<string, string> = {};
      for (const it of items) {
        if (it.target_price !== null && it.target_price !== undefined) {
          inputs[it.product_id] = String(it.target_price);
        }
      }
      setTargetInputs(inputs);
      setSavedComparisons(cRes.comparisons || []);
    } catch {
      // ignore if token expired
    } finally {
      setLoading(false);
    }
  };

  const handleSetTargetPrice = async (productId: string) => {
    const raw = (targetInputs[productId] || '').trim();
    const numeric = raw === '' ? null : Number(raw);
    if (numeric !== null && (Number.isNaN(numeric) || numeric < 0)) {
      setAlertFeedback((prev) => ({ ...prev, [productId]: 'Enter a valid positive INR price.' }));
      return;
    }
    try {
      const updated: WishlistItemData = await wishlistService.setTargetPrice(productId, numeric);
      setWishlistItems((prev) => prev.map((it) => (it.product_id === productId ? updated : it)));
      setAlertFeedback((prev) => ({
        ...prev,
        [productId]: updated.alert_triggered
          ? `Price-drop alert triggered now at ₹${updated.triggered_price?.toLocaleString('en-IN')}!`
          : numeric === null
          ? 'Target price alert cleared.'
          : `Target price alert active at ₹${numeric.toLocaleString('en-IN')}.`,
      }));
      window.dispatchEvent(new Event('shopmind-alerts-updated'));
    } catch {
      setAlertFeedback((prev) => ({ ...prev, [productId]: 'Failed to update target price.' }));
    }
  };

  useEffect(() => {
    if (user) {
      fetchAuthenticatedData();
    } else if (savedList.length > 0) {
      productService
        .listProducts()
        .then((res) => {
          const all: Product[] = res.products || [];
          setLocalProducts(all.filter((p) => savedList.includes(p.product_id)));
        })
        .catch(() => {});
    } else {
      setLocalProducts([]);
    }
  }, [user, savedList]);

  const handleRemoveWishlist = async (productId: string) => {
    await onToggleSave(productId);
    if (user) {
      setWishlistItems((prev) => prev.filter((item) => item.product_id !== productId));
    }
  };

  const handleDeleteComparison = async (uid: string) => {
    try {
      await wishlistService.deleteSavedComparison(uid);
      setSavedComparisons((prev) => prev.filter((c) => c.comparison_uid !== uid));
    } catch {
      // ignore
    }
  };

  const handleOpenComparison = (productIds: string[]) => {
    setCompareList(productIds.slice(0, 4));
    navigate('/compare');
  };

  const vaultStats = useMemo(() => {
    const activeProducts = user
      ? (wishlistItems.map((w) => w.product).filter(Boolean) as Product[])
      : localProducts;
    const totalValue = activeProducts.reduce((sum, p) => sum + p.price, 0);
    const totalSavings = activeProducts.reduce((sum, p) => {
      if (p.discount <= 0) return sum;
      const mrp = Math.round(p.price / (1 - p.discount / 100));
      return sum + Math.max(0, mrp - p.price);
    }, 0);
    const triggeredAlerts = user ? wishlistItems.filter((w) => w.alert_triggered).length : 0;
    return {
      count: activeProducts.length,
      totalValue,
      totalSavings,
      triggeredAlerts,
    };
  }, [user, wishlistItems, localProducts]);

  return (
    <div className="space-y-8 pb-20">
      {/* Header Banner */}
      <div className="commerce-panel p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-1 flex items-center gap-2">
              <Heart className="h-5 w-5 fill-rose-500 text-rose-500" />
              <h1 className="font-display text-2xl font-extrabold text-slate-900">
                Wishlist, Price Alerts & Comparison Vault
              </h1>
            </div>
            <p className="text-xs text-slate-500">
              Track favorite products, configure automatic target price-drop alerts, and revisit saved comparisons.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!user && (
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event('shopmind-open-auth'))}
                className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:border-amber-300 hover:bg-amber-100 transition"
              >
                <Lock className="h-4 w-4 text-amber-600" />
                <span>Sign in to sync wishlist & target alerts across sessions.</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/explorer')}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-800 hover:border-orange-300 hover:text-orange-700"
            >
              <ShoppingBag className="h-3.5 w-3.5 text-orange-600" />
              Browse Catalog
            </button>
          </div>
        </div>

        {/* Vault Summary KPIs */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase text-slate-500">
              <span>Saved Items</span>
              <Heart className="h-3.5 w-3.5 text-rose-500" />
            </div>
            <div className="price-tabular font-display mt-1 text-xl font-extrabold text-slate-900">
              {vaultStats.count}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase text-slate-500">
              <span>Total Cart Value</span>
              <Wallet className="h-3.5 w-3.5 text-orange-600" />
            </div>
            <div className="price-tabular font-display mt-1 text-xl font-extrabold text-slate-900">
              ₹{vaultStats.totalValue.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase text-slate-500">
              <span>Active Discounts</span>
              <Tag className="h-3.5 w-3.5 text-emerald-600" />
            </div>
            <div className="price-tabular font-display mt-1 text-xl font-extrabold text-emerald-700">
              Save ₹{vaultStats.totalSavings.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase text-slate-500">
              <span>Price Drops Hit</span>
              <BellRing className="h-3.5 w-3.5 text-amber-600" />
            </div>
            <div className="price-tabular font-display mt-1 text-xl font-extrabold text-amber-700">
              {vaultStats.triggeredAlerts} Triggered
            </div>
          </div>
        </div>
      </div>

      {/* Wishlist Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Saved Products ({user ? wishlistItems.length : localProducts.length})
          </h2>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            ))}
          </div>
        ) : user ? (
          wishlistItems.length === 0 ? (
            <div className="commerce-panel p-12 text-center">
              <ShoppingBag className="mx-auto mb-2.5 h-8 w-8 text-orange-500" />
              <p className="font-display text-sm font-bold text-slate-900">Your persisted wishlist is empty.</p>
              <p className="mt-1 text-xs text-slate-500">
                Click the heart icon on any product in Catalog or AI Concierge to save and set price alerts.
              </p>
              <button
                type="button"
                onClick={() => navigate('/explorer')}
                className="mt-4 rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 px-5 py-2 text-xs font-bold text-white"
              >
                Explore Products
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {wishlistItems.map((item) =>
                item.product ? (
                  <div key={item.product_id} className="flex flex-col gap-2.5">
                    <ProductCard
                      product={item.product}
                      compact
                      onSelectForCompare={onToggleCompare}
                      isCompared={compareList.includes(item.product_id)}
                      onToggleSave={handleRemoveWishlist}
                      isSaved={true}
                    />
                    <div className="commerce-panel space-y-2 p-3.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 font-semibold text-slate-700">
                          <BellRing className="h-3.5 w-3.5 text-amber-600" />
                          Price-Drop Target (₹)
                        </span>
                        {item.alert_triggered && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" />
                            Drop Hit!
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          placeholder={`e.g. ${Math.round(item.product.price * 0.9)}`}
                          value={targetInputs[item.product_id] ?? ''}
                          onChange={(e) =>
                            setTargetInputs((prev) => ({ ...prev, [item.product_id]: e.target.value }))
                          }
                          className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 focus:border-orange-500 focus:bg-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleSetTargetPrice(item.product_id)}
                          className="shrink-0 rounded-xl bg-orange-600 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-orange-500"
                        >
                          Set Alert
                        </button>
                      </div>
                      {alertFeedback[item.product_id] && (
                        <div className="text-[11px] font-medium text-emerald-700">{alertFeedback[item.product_id]}</div>
                      )}
                    </div>
                  </div>
                ) : null
              )}
            </div>
          )
        ) : localProducts.length === 0 ? (
          <div className="commerce-panel p-12 text-center">
            <Heart className="mx-auto mb-2.5 h-8 w-8 text-slate-300" />
            <p className="font-display text-sm font-bold text-slate-900">No shortlisted products yet.</p>
            <p className="mt-1 text-xs text-slate-500">
              Save items using the heart icon on any product card across the store.
            </p>
            <button
              type="button"
              onClick={() => navigate('/explorer')}
              className="mt-4 rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 px-5 py-2 text-xs font-bold text-white"
            >
              Start Shopping
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {localProducts.map((p) => (
              <ProductCard
                key={p.product_id}
                product={p}
                compact
                onSelectForCompare={onToggleCompare}
                isCompared={compareList.includes(p.product_id)}
                onToggleSave={handleRemoveWishlist}
                isSaved={true}
              />
            ))}
          </div>
        )}
      </section>

      {/* Saved Comparisons */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <ArrowLeftRight className="h-5 w-5 text-orange-600" />
          <h2 className="font-display text-lg font-bold text-slate-900">
            Saved Comparisons ({savedComparisons.length})
          </h2>
        </div>

        {!user ? (
          <div className="commerce-panel p-8 text-center text-xs text-slate-500">
            <p>Sign in to save and revisit comparison snapshots across devices.</p>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event('shopmind-open-auth'))}
              className="mt-3 rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 px-4 py-2 text-xs font-bold text-white shadow-sm hover:brightness-105"
            >
              Sign In
            </button>
          </div>
        ) : savedComparisons.length === 0 ? (
          <div className="commerce-panel p-8 text-center text-xs text-slate-500">
            No saved comparisons yet. Select 2–4 products in Compare and click &ldquo;Save Comparison&rdquo;.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {savedComparisons.map((cmp) => (
              <div
                key={cmp.comparison_uid}
                className="commerce-card flex flex-col justify-between p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="rounded-full border border-orange-200 bg-orange-50 px-2 py-0.5 font-mono text-[10px] font-bold text-orange-700">
                        {cmp.comparison_uid}
                      </span>
                      <h3 className="font-display mt-2 text-base font-bold text-slate-900">
                        {cmp.title}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteComparison(cmp.comparison_uid)}
                      title="Delete saved comparison"
                      className="rounded-lg border border-slate-200 p-2 text-slate-400 hover:border-rose-300 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {cmp.product_ids.map((pid) => (
                      <span
                        key={pid}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-700"
                      >
                        {pid}
                      </span>
                    ))}
                  </div>
                  {cmp.notes && <p className="mt-2 text-xs text-slate-500">{cmp.notes}</p>}
                </div>
                <div className="mt-4 flex items-center justify-end border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => handleOpenComparison(cmp.product_ids)}
                    className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 px-3.5 py-2 text-xs font-bold text-white transition hover:brightness-105"
                  >
                    Open Comparison Matrix
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
