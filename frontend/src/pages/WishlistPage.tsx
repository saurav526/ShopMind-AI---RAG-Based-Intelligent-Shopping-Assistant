import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, GitCompare, Trash2, Lock, Sparkles, ArrowRight, BellRing, CheckCircle2 } from 'lucide-react';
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

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <div className="rounded-2xl border border-slate-800 bg-[#0B1120] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Heart className="h-5 w-5 fill-rose-400 text-rose-400" />
              <h1 className="text-2xl font-extrabold text-white">Saved Wishlist & Comparison Vault</h1>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Manage your persisted shopping shortlist and saved multi-product comparisons across sessions.
            </p>
          </div>
          {!user && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-950/30 px-3.5 py-2 text-xs text-amber-200">
              <Lock className="h-4 w-4 text-amber-400" />
              <span>Sign in from the top bar to persist wishlists & saved comparisons in the database.</span>
            </div>
          )}
        </div>
      </div>

      {/* Wishlist Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">
            Saved Products ({user ? wishlistItems.length : localProducts.length})
          </h2>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-slate-800 bg-[#0B1120] p-10 text-center text-sm text-slate-400">
            Loading persisted wishlist...
          </div>
        ) : user ? (
          wishlistItems.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1120] p-10 text-center">
              <Sparkles className="mx-auto mb-2 h-8 w-8 text-violet-400" />
              <p className="text-sm text-slate-300">Your persisted wishlist is empty.</p>
              <p className="mt-1 text-xs text-slate-500">
                Click the heart button on any product in Assistant or Explorer to save it here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {wishlistItems.map((item) =>
                item.product ? (
                  <div key={item.product_id} className="flex flex-col gap-2">
                    <ProductCard
                      product={item.product}
                      onSelectForCompare={onToggleCompare}
                      isCompared={compareList.includes(item.product_id)}
                      onToggleSave={handleRemoveWishlist}
                      isSaved={true}
                    />
                    <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3 text-xs space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 font-semibold text-slate-300">
                          <BellRing className="h-3.5 w-3.5 text-amber-400" />
                          Price-Drop Target (₹)
                        </span>
                        {item.alert_triggered && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" />
                            Drop Triggered!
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
                          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-violet-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleSetTargetPrice(item.product_id)}
                          className="shrink-0 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-violet-500"
                        >
                          Set Alert
                        </button>
                      </div>
                      {alertFeedback[item.product_id] && (
                        <div className="text-[11px] text-emerald-300">{alertFeedback[item.product_id]}</div>
                      )}
                    </div>
                  </div>
                ) : null,
              )}
            </div>
          )
        ) : localProducts.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-[#0B1120] p-10 text-center text-sm text-slate-400">
            No shortlisted products yet. Save items using the heart icon on any product card.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {localProducts.map((p) => (
              <ProductCard
                key={p.product_id}
                product={p}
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
          <GitCompare className="h-5 w-5 text-violet-400" />
          <h2 className="text-lg font-bold text-white">Saved Comparisons ({savedComparisons.length})</h2>
        </div>

        {!user ? (
          <div className="rounded-2xl border border-slate-800 bg-[#0B1120] p-8 text-center text-xs text-slate-400">
            Sign in with Demo Shopper or Admin to save and revisit comparison snapshots.
          </div>
        ) : savedComparisons.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-[#0B1120] p-8 text-center text-xs text-slate-400">
            No saved comparisons yet. Select 2–4 products in Compare and click &ldquo;Save Comparison&rdquo;.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {savedComparisons.map((cmp) => (
              <div
                key={cmp.comparison_uid}
                className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0B1120] p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 text-[10px] font-bold text-violet-300">
                        {cmp.comparison_uid}
                      </span>
                      <h3 className="mt-2 text-base font-bold text-white">{cmp.title}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteComparison(cmp.comparison_uid)}
                      title="Delete saved comparison"
                      className="rounded-lg border border-slate-800 p-2 text-slate-400 hover:border-rose-500/40 hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {cmp.product_ids.map((pid) => (
                      <span
                        key={pid}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-200"
                      >
                        {pid}
                      </span>
                    ))}
                  </div>
                  {cmp.notes && <p className="mt-2 text-xs text-slate-400">{cmp.notes}</p>}
                </div>
                <div className="mt-4 flex items-center justify-end border-t border-slate-800 pt-3">
                  <button
                    type="button"
                    onClick={() => handleOpenComparison(cmp.product_ids)}
                    className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-3.5 py-2 text-xs font-bold text-white transition hover:brightness-110"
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
