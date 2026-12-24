import React, { useState, useEffect } from 'react';
import {
  ArrowLeftRight,
  Bot,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Plus,
  Star,
  Award,
  Link2,
  Globe,
  ExternalLink,
  BadgeCheck,
  Trophy,
  ChevronDown,
  ChevronUp,
  Bookmark,
  X,
  RotateCcw,
} from 'lucide-react';
import { authService, formatApiError, productService, wishlistService } from '../services/api';
import { ComparisonRow, ExternalCompareResponse, Product } from '../types';
import { FormattedMarkdown } from '../components/FormattedMarkdown';
import { getCategoryTheme } from '../utils/commerceTheme';

const SPEC_ACRONYMS = new Set([
  'ram', 'gpu', 'cpu', 'os', 'anc', 'dpi', 'usb', 'hdr', 'ssd', 'hdd',
  'led', 'oled', 'ips', 'rgb', 'otg', 'ac', 'dc', 'sku', 'mpn',
]);

function formatSpecLabel(key: string): string {
  return key
    .replace(/_/g, ' ')
    .split(' ')
    .map((word) =>
      SPEC_ACRONYMS.has(word.toLowerCase())
        ? word.toUpperCase()
        : word.charAt(0).toUpperCase() + word.slice(1)
    )
    .join(' ');
}

interface ComparisonPageProps {
  compareList: string[];
  setCompareList: React.Dispatch<React.SetStateAction<string[]>>;
}

export const ComparisonPage: React.FC<ComparisonPageProps> = ({ compareList, setCompareList }) => {
  const [mode, setMode] = useState<'catalog' | 'urls'>('urls');

  // Catalog Comparison State
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [comparisonRows, setComparisonRows] = useState<ComparisonRow[]>([]);
  const [specKeys, setSpecKeys] = useState<string[]>([]);
  const [aiSummary, setAiSummary] = useState('');
  const [llmProvider, setLlmProvider] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedAddId, setSelectedAddId] = useState('');
  const [saveTitle, setSaveTitle] = useState('');
  const [saveMessage, setSaveMessage] = useState('');

  // External Website URL Comparison State
  const [urlInputs, setUrlInputs] = useState<string[]>(['', '']);
  const [snippets, setSnippets] = useState<string[]>(['', '']);
  const [showSnippets, setShowSnippets] = useState(false);
  const [focusCriteria, setFocusCriteria] = useState('');
  const [extLoading, setExtLoading] = useState(false);
  const [extError, setExtError] = useState('');
  const [extResult, setExtResult] = useState<ExternalCompareResponse | null>(null);

  useEffect(() => {
    productService
      .listProducts()
      .then((res) => setAllProducts(res.products || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (compareList.length >= 2) {
      runComparison(compareList);
    } else {
      setComparisonRows([]);
      setAiSummary('');
    }
  }, [compareList]);

  const runComparison = async (ids: string[]) => {
    setLoading(true);
    try {
      const data = await productService.compareProducts(ids.slice(0, 4));
      setComparisonRows(data.comparison_table || []);
      setSpecKeys(data.spec_keys || []);
      setAiSummary(data.ai_summary || '');
      setLlmProvider(data.llm_provider || '');
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  const handleAddProduct = () => {
    if (!selectedAddId) return;
    if (compareList.includes(selectedAddId)) return;
    if (compareList.length >= 4) return;
    setCompareList((prev) => [...prev, selectedAddId]);
    setSelectedAddId('');
  };

  const loadPresetComparison = (ids: string[]) => {
    setMode('catalog');
    setCompareList(ids);
  };

  // External URL handlers
  const handleUrlChange = (idx: number, val: string) => {
    setUrlInputs((prev) => prev.map((u, i) => (i === idx ? val : u)));
  };

  const handleSnippetChange = (idx: number, val: string) => {
    setSnippets((prev) => prev.map((s, i) => (i === idx ? val : s)));
  };

  const handleClearSlot = (idx: number) => {
    setUrlInputs((prev) => prev.map((u, i) => (i === idx ? '' : u)));
    setSnippets((prev) => prev.map((s, i) => (i === idx ? '' : s)));
    setExtError('');
  };

  const handleClearAllLinks = () => {
    setUrlInputs(['', '']);
    setSnippets(['', '']);
    setFocusCriteria('');
    setExtResult(null);
    setExtError('');
    setShowSnippets(false);
  };

  const handleAddUrlSlot = () => {
    if (urlInputs.length >= 4) return;
    setUrlInputs((prev) => [...prev, '']);
    setSnippets((prev) => [...prev, '']);
  };

  const handleRemoveUrlSlot = (idx: number) => {
    if (urlInputs.length <= 2) return;
    setUrlInputs((prev) => prev.filter((_, i) => i !== idx));
    setSnippets((prev) => prev.filter((_, i) => i !== idx));
  };

  const executeCompareExternal = async (
    nextUrls: string[] = urlInputs,
    nextSnippets: string[] = snippets
  ) => {
    const activeIndices = nextUrls
      .map((_, i) => i)
      .filter((i) => Boolean(nextUrls[i]?.trim() || nextSnippets[i]?.trim()));

    if (activeIndices.length < 2) {
      setExtError('Please enter at least 2 products (a website link and/or pasted product details) to compare.');
      return;
    }

    const cleanedUrls = activeIndices.map((i) => (nextUrls[i] || '').trim());
    const cleanedSnippets = activeIndices.map((i) => (nextSnippets[i] || '').trim() || null);
    const criteriaList = focusCriteria
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);

    setExtError('');
    setExtLoading(true);
    try {
      const res: ExternalCompareResponse = await productService.compareExternalUrls(
        cleanedUrls,
        cleanedSnippets.some(Boolean) ? cleanedSnippets : undefined,
        criteriaList.length > 0 ? criteriaList : undefined
      );
      setExtResult(res);
      if (
        res.comparison_table?.some(
          (row) => row.fetch_status === 'BLOCKED_BY_SITE' || row.fetch_status === 'UNREACHABLE'
        )
      ) {
        setShowSnippets(true);
      }
    } catch (err: any) {
      setExtError(
        formatApiError(
          err,
          'Could not extract or compare the pasted URLs. Check the links and try again.'
        )
      );
    } finally {
      setExtLoading(false);
    }
  };

  const handleCompareUrls = async (e: React.FormEvent) => {
    e.preventDefault();
    await executeCompareExternal();
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Header & Mode Switcher */}
      <div className="commerce-panel p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex items-center gap-2">
              <ArrowLeftRight className="h-5 w-5 text-orange-600" />
              <h1 className="font-display text-2xl font-extrabold text-slate-900">
                Universal Product Comparison & Grounded Conclusion
              </h1>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Paste product links from any website to extract & compare everything side-by-side, or compare verified catalog items
            </p>
          </div>

          {/* Mode Toggle */}
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 text-xs">
            <button
              type="button"
              onClick={() => setMode('urls')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 font-bold transition ${
                mode === 'urls'
                  ? 'bg-gradient-to-r from-orange-600 to-amber-500 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Link2 className="h-3.5 w-3.5" />
              Compare by Website Links (Any URL)
            </button>
            <button
              type="button"
              onClick={() => setMode('catalog')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 font-bold transition ${
                mode === 'catalog'
                  ? 'bg-gradient-to-r from-orange-600 to-amber-500 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              Compare from Catalog ({compareList.length})
            </button>
          </div>
        </div>

        {/* MODE 1: PASTE EXTERNAL WEBSITE PRODUCT LINKS */}
        {mode === 'urls' ? (
          <form onSubmit={handleCompareUrls} className="mt-5 space-y-4 border-t border-slate-200 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <Globe className="h-4 w-4 text-teal-600" />
                <span>
                  Paste <strong className="text-slate-900">2 to 4 product URLs</strong> from any website (Schema.org JSON-LD, OpenGraph, and HTML spec tables are extracted automatically).
                </span>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                <BadgeCheck className="h-3.5 w-3.5" />
                SSRF & Indirect Injection Protected
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {urlInputs.map((urlVal, idx) => {
                const matchedRow = extResult?.comparison_table?.[idx];
                const isBlockedSlot =
                  matchedRow &&
                  (matchedRow.fetch_status === 'BLOCKED_BY_SITE' ||
                    matchedRow.fetch_status === 'UNREACHABLE');
                return (
                  <div
                    key={idx}
                    className={`rounded-xl border p-3 space-y-2 transition ${
                      isBlockedSlot
                        ? 'border-amber-300 bg-amber-50/70'
                        : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-orange-700">
                        Product #{idx + 1} (Link or Details)
                      </label>
                      <div className="flex items-center gap-1.5">
                        {isBlockedSlot && (
                          <span className="rounded-full bg-amber-100 border border-amber-300 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            Paste details from {matchedRow.source_domain} below
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleClearSlot(idx)}
                          disabled={!urlVal && !snippets[idx]}
                          title={`Clear Product #${idx + 1} link and details`}
                          className="inline-flex items-center gap-0.5 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 transition hover:border-rose-300 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          <X className="h-3 w-3" />
                          Clear
                        </button>
                        {urlInputs.length > 2 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveUrlSlot(idx)}
                            className="text-slate-400 hover:text-rose-600"
                            title="Remove product slot"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center rounded-lg border border-slate-300 bg-white px-3 py-2 focus-within:border-orange-500">
                      <Link2 className="mr-2 h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <input
                        type="url"
                        value={urlVal}
                        onChange={(e) => handleUrlChange(idx, e.target.value)}
                        placeholder={`Paste product URL #${idx + 1} (or toggle Paste Details below)...`}
                        className="w-full bg-transparent text-xs text-slate-900 placeholder-slate-400 focus:outline-none"
                      />
                      {urlVal && (
                        <button
                          type="button"
                          onClick={() => handleUrlChange(idx, '')}
                          aria-label={`Clear URL #${idx + 1}`}
                          className="ml-1.5 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    {(showSnippets || isBlockedSlot) && (
                      <div className="space-y-1.5">
                        {isBlockedSlot && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-medium text-amber-800">
                              Copy title, price &amp; specs from your browser tab, then click:
                            </span>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  const txt = await navigator.clipboard.readText();
                                  if (txt) handleSnippetChange(idx, txt);
                                } catch {
                                  setExtError('Browser clipboard access was denied—press Ctrl+V inside the box instead.');
                                }
                              }}
                              className="shrink-0 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[10px] font-bold text-amber-800 hover:bg-amber-100"
                            >
                              Paste from Clipboard
                            </button>
                          </div>
                        )}
                        <textarea
                          rows={3}
                          value={snippets[idx] || ''}
                          onChange={(e) => handleSnippetChange(idx, e.target.value)}
                          placeholder={
                            isBlockedSlot
                              ? `${matchedRow.source_domain} blocked server fetch. Copy & paste title, ₹price, rating, and specs from your browser tab here, then click Fetch & Compare.`
                              : 'Optional fallback: paste copied product title, ₹price, rating, or specs from any tab...'
                          }
                          className={`w-full rounded-lg border bg-white p-2 text-[11px] text-slate-800 placeholder-slate-400 focus:border-orange-500 focus:outline-none ${
                            isBlockedSlot ? 'border-amber-300' : 'border-slate-300'
                          }`}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {urlInputs.length < 4 && (
                  <button
                    type="button"
                    onClick={handleAddUrlSlot}
                    className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-orange-300 hover:text-orange-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Another Link ({urlInputs.length}/4)
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowSnippets((prev) => !prev)}
                  className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  {showSnippets ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  {showSnippets ? 'Hide Product Details Boxes' : 'Paste Product Details (Direct / Fallback)'}
                </button>

                <button
                  type="button"
                  onClick={handleClearAllLinks}
                  title="Clear all product links and start a new comparison"
                  className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Clear All Links
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={focusCriteria}
                  onChange={(e) => setFocusCriteria(e.target.value)}
                  placeholder="Focus criteria (e.g., camera, battery, price)"
                  className="w-64 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-orange-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={extLoading}
                  className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:brightness-105 disabled:opacity-50"
                >
                  <Bot className="h-4 w-4" />
                  {extLoading ? 'Fetching & Comparing Links...' : 'Fetch & Compare Products'}
                </button>
              </div>
            </div>

            {extError && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {extError}
              </div>
            )}
          </form>
        ) : (
          /* MODE 2: COMPARE FROM INTERNAL CATALOG */
          <div className="mt-5 border-t border-slate-200 pt-4">
            <div className="mb-3 flex flex-wrap gap-2">
              <button
                onClick={() => loadPresetComparison(['PROD-LAP-001', 'PROD-LAP-002', 'PROD-LAP-007'])}
                className="rounded-xl border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-bold text-orange-800 hover:bg-orange-100"
              >
                Preset: ML Laptops (3)
              </button>
              <button
                onClick={() => loadPresetComparison(['PROD-PHN-001', 'PROD-PHN-002', 'PROD-PHN-006', 'PROD-PHN-003'])}
                className="rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-800 hover:bg-teal-100"
              >
                Preset: Flagship Phones (4)
              </button>
              <button
                onClick={() => loadPresetComparison(['PROD-AUD-001', 'PROD-AUD-002', 'PROD-AUD-003'])}
                className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
              >
                Preset: Premium ANC Headphones (3)
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <select
                value={selectedAddId}
                onChange={(e) => setSelectedAddId(e.target.value)}
                className="flex-1 min-w-[260px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-orange-500 focus:outline-none"
              >
                <option value="">
                  Select a product from catalog to add to comparison ({compareList.length}/4)...
                </option>
                {allProducts.map((p) => (
                  <option
                    key={p.product_id}
                    value={p.product_id}
                    disabled={compareList.includes(p.product_id)}
                  >
                    [{p.category}] {p.name} ({p.product_id}) — ₹{p.price.toLocaleString('en-IN')}
                  </option>
                ))}
              </select>
              <button
                onClick={handleAddProduct}
                disabled={!selectedAddId || compareList.length >= 4}
                className="flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-xs font-bold text-white hover:bg-orange-500 disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
                Add to Matrix
              </button>

              {compareList.length > 0 && (
                <button
                  onClick={() => setCompareList([])}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600 hover:text-rose-600"
                >
                  Clear All
                </button>
              )}
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {compareList.map((id) => {
                const p = allProducts.find((item) => item.product_id === id);
                return (
                  <span
                    key={id}
                    className="flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-900"
                  >
                    {p ? p.name : id} ({id})
                    <button
                      onClick={() => setCompareList((prev) => prev.filter((item) => item !== id))}
                      className="text-slate-500 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </span>
                );
              })}
            </div>
            {compareList.length >= 2 && (
              <div className="flex flex-wrap items-center gap-2 pt-3">
                <input
                  type="text"
                  value={saveTitle}
                  onChange={(e) => setSaveTitle(e.target.value)}
                  placeholder="Optional comparison title (e.g. Gaming Laptops Shootout)"
                  className="w-72 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-orange-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!authService.getStoredUser()) {
                      setSaveMessage('Please sign in first to save comparisons.');
                      return;
                    }
                    try {
                      const title = saveTitle.trim() || `Comparison (${compareList.join(' vs ')})`;
                      const saved = await wishlistService.saveComparison(title, compareList);
                      setSaveMessage(`Saved comparison ${saved.comparison_uid}! View it in Wishlist.`);
                      setSaveTitle('');
                    } catch (err: any) {
                      setSaveMessage(err?.response?.data?.detail || 'Could not save comparison.');
                    }
                  }}
                  className="flex items-center gap-1.5 rounded-xl border border-orange-200 bg-orange-50 px-3.5 py-2 text-xs font-bold text-orange-800 transition hover:bg-orange-100"
                >
                  <Bookmark className="h-3.5 w-3.5" />
                  Save Comparison
                </button>
                {saveMessage && <span className="text-xs font-semibold text-emerald-700">{saveMessage}</span>}
              </div>
            )}
          </div>
        )}
      </div>

      {/* RESULTS AREA: EXTERNAL URL COMPARISON */}
      {mode === 'urls' && (
        <>
          {extLoading ? (
            <div className="commerce-panel p-12 text-center text-sm text-slate-600">
              Validating URLs against SSRF guardrails, fetching product pages, extracting specifications, and synthesizing grounded conclusion...
            </div>
          ) : !extResult ? (
            <div className="commerce-panel p-12 text-center">
              <Link2 className="mx-auto mb-3 h-10 w-10 text-orange-600" />
              <h3 className="font-display text-base font-bold text-slate-900">
                Paste any 2 to 4 product links above to compare everything
              </h3>
              <p className="mx-auto mt-1 max-w-lg text-xs text-slate-500">
                ShopMind AI extracts prices, ratings, descriptions, and specification tables from external websites, aligns every attribute side-by-side, and generates a grounded final buying conclusion.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Final Verdict & Conclusion Banner */}
              <div
                className={`rounded-2xl border p-6 shadow-sm ${
                  extResult.conclusion.best_overall
                    ? 'border-emerald-200 bg-gradient-to-br from-emerald-50 to-white'
                    : 'border-amber-200 bg-gradient-to-br from-amber-50 to-white'
                }`}
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {extResult.conclusion.best_overall ? (
                      <Trophy className="h-5 w-5 text-emerald-600" />
                    ) : (
                      <AlertCircle className="h-5 w-5 text-amber-600" />
                    )}
                    <h2 className="font-display text-lg font-extrabold text-slate-900">
                      {extResult.conclusion.verdict_headline}
                    </h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border bg-white px-3 py-0.5 text-[11px] font-semibold ${
                        extResult.conclusion.best_overall
                          ? 'border-emerald-200 text-emerald-700'
                          : 'border-amber-200 text-amber-800'
                      }`}
                    >
                      Grounded Web Comparison • {extResult.llm_provider}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        handleClearAllLinks();
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-[11px] font-bold text-rose-700 transition hover:bg-rose-100"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Clear &amp; Compare Others
                    </button>
                  </div>
                </div>

                <div className="mb-4 text-sm leading-relaxed text-slate-700">
                  <FormattedMarkdown content={extResult.conclusion.conclusion_text} />
                </div>

                {extResult.conclusion.key_differences.length > 0 && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {extResult.conclusion.key_differences.map((kd, i) => (
                      <div
                        key={i}
                        className="rounded-xl border border-slate-200 bg-white p-3 text-xs"
                      >
                        <div className="font-bold text-teal-700">{kd.dimension}</div>
                        <div className="mt-1 text-slate-600">{kd.summary}</div>
                      </div>
                    ))}
                  </div>
                )}

                {extResult.conclusion.best_overall && extResult.conclusion.caveats.length > 0 && (
                  <div className="mt-4 space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                    {extResult.conclusion.caveats.map((cav, i) => (
                      <div key={i} className="flex items-center gap-1.5">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        <span>{cav}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* AI Grounded Narrative Summary (skip duplicate if identical to verdict) */}
              {extResult.ai_summary &&
                extResult.ai_summary.trim() !== extResult.conclusion.conclusion_text.trim() && (
                  <div className="rounded-2xl border border-orange-200 bg-gradient-to-br from-orange-50/70 to-white p-6 shadow-sm">
                    <div className="mb-3 flex items-center gap-2">
                      <Bot className="h-5 w-5 text-orange-600" />
                      <h2 className="font-display text-base font-bold text-slate-900">
                        Detailed Comparison Analysis
                      </h2>
                    </div>
                    <FormattedMarkdown content={extResult.ai_summary} />
                  </div>
                )}

              {/* External Products Side-by-Side Matrix */}
              <div className="commerce-panel overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50">
                      <th className="w-44 p-4 font-bold uppercase tracking-wider text-slate-500">
                        Dimension
                      </th>
                      {extResult.comparison_table.map((row, colIdx) => (
                        <th key={row.product_id} className="p-4 align-top">
                          <div className="mb-2 flex h-32 w-full items-center justify-center overflow-hidden rounded-xl bg-white border border-slate-200">
                            {row.image_url ? (
                              <img
                                src={row.image_url}
                                alt={row.name}
                                className="h-full w-full object-contain"
                              />
                            ) : (
                              <Globe className="h-10 w-10 text-slate-300" />
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                              {row.source_domain}
                            </span>
                            {row.source_url && (
                              <a
                                href={row.source_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[10px] text-orange-600 hover:underline"
                              >
                                Open Link <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                          <div className="font-display mt-1 text-sm font-extrabold text-slate-900">{row.name}</div>
                          <div className="text-[11px] font-semibold text-teal-700">{row.brand}</div>
                          {(row.fetch_status === 'BLOCKED_BY_SITE' || row.fetch_status === 'UNREACHABLE') && (
                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    const txt = await navigator.clipboard.readText();
                                    if (!txt || !txt.trim()) {
                                      setExtError('Clipboard is empty — copy product title, price & specs from your browser tab first.');
                                      return;
                                    }
                                    const updatedSnippets = snippets.map((s, i) => (i === colIdx ? txt : s));
                                    setSnippets(updatedSnippets);
                                    setShowSnippets(true);
                                    await executeCompareExternal(urlInputs, updatedSnippets);
                                  } catch {
                                    setShowSnippets(true);
                                    window.scrollTo({ top: 0, behavior: 'smooth' });
                                  }
                                }}
                                className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-800 hover:bg-amber-100"
                              >
                                Paste from Clipboard &amp; Compare
                              </button>
                            </div>
                          )}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <td className="p-4 font-bold text-slate-700">Price</td>
                      {extResult.comparison_table.map((row) => (
                        <td key={row.product_id} className="p-4">
                          {row.price !== null ? (
                            <span className="price-tabular text-base font-extrabold text-emerald-700">
                              {row.currency_symbol}
                              {row.price.toLocaleString('en-IN')}
                            </span>
                          ) : (
                            <span className="text-slate-400">Not exposed on page</span>
                          )}
                        </td>
                      ))}
                    </tr>

                    <tr>
                      <td className="p-4 font-bold text-slate-700">Rating</td>
                      {extResult.comparison_table.map((row) => (
                        <td key={row.product_id} className="p-4">
                          {row.rating !== null ? (
                            <div className="flex items-center gap-1 font-bold text-amber-600">
                              <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                              {row.rating} / 5.0
                              {row.review_count > 0 && (
                                <span className="font-normal text-slate-500">
                                  ({row.review_count.toLocaleString()} reviews)
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">Not listed</span>
                          )}
                        </td>
                      ))}
                    </tr>

                    <tr>
                      <td className="p-4 font-bold text-slate-700">Value Score</td>
                      {extResult.comparison_table.map((row) => (
                        <td key={row.product_id} className="p-4">
                          {row.fetch_status === 'BLOCKED_BY_SITE' || row.fetch_status === 'UNREACHABLE' ? (
                            <span className="text-xs font-medium text-amber-700">Pending details</span>
                          ) : (
                            <div className="flex items-center gap-2">
                              <Award className="h-4 w-4 text-teal-600" />
                              <span className="price-tabular text-sm font-extrabold text-teal-700">
                                {row.value_for_money_score} / 100
                              </span>
                            </div>
                          )}
                        </td>
                      ))}
                    </tr>

                    <tr>
                      <td className="p-4 font-bold text-slate-700">Extraction Status</td>
                      {extResult.comparison_table.map((row) => (
                        <td key={row.product_id} className="p-4 text-[11px] text-slate-600">
                          <span
                            className={`rounded px-2 py-0.5 font-bold ${
                              row.fetch_status === 'FETCHED_LIVE'
                                ? 'bg-emerald-50 text-emerald-700'
                                : row.fetch_status === 'SNIPPET_FALLBACK'
                                ? 'bg-teal-50 text-teal-700'
                                : 'bg-amber-50 text-amber-800'
                            }`}
                          >
                            {row.fetch_status}
                          </span>
                          <div className="mt-1 text-slate-500">{row.extraction_method}</div>
                        </td>
                      ))}
                    </tr>

                    {extResult.spec_keys.map((specKey) => (
                      <tr key={specKey}>
                        <td className="p-4 font-semibold text-slate-600">
                          {formatSpecLabel(specKey)}
                        </td>
                        {extResult.comparison_table.map((row) => (
                          <td key={row.product_id} className="p-4 font-medium text-slate-800">
                            {row.specifications?.[specKey] || '—'}
                          </td>
                        ))}
                      </tr>
                    ))}

                    <tr>
                      <td className="p-4 font-bold text-emerald-700">Advantages (Pros)</td>
                      {extResult.comparison_table.map((row) => (
                        <td key={row.product_id} className="p-4 align-top">
                          <ul className="space-y-1.5">
                            {row.pros.map((pro, i) => (
                              <li key={i} className="flex items-start gap-1.5 text-slate-700">
                                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                                <span>{pro}</span>
                              </li>
                            ))}
                          </ul>
                        </td>
                      ))}
                    </tr>

                    <tr>
                      <td className="p-4 font-bold text-amber-700">Trade-offs (Cons)</td>
                      {extResult.comparison_table.map((row) => (
                        <td key={row.product_id} className="p-4 align-top">
                          <ul className="space-y-1.5">
                            {row.cons.map((con, i) => (
                              <li key={i} className="flex items-start gap-1.5 text-slate-600">
                                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                                <span>{con}</span>
                              </li>
                            ))}
                          </ul>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* RESULTS AREA: INTERNAL CATALOG COMPARISON */}
      {mode === 'catalog' && (
        <>
          {loading ? (
            <div className="commerce-panel p-12 text-center text-sm text-slate-600">
              Retrieving specification documents and generating grounded AI comparison summary...
            </div>
          ) : comparisonRows.length < 2 ? (
            <div className="commerce-panel p-12 text-center">
              <ArrowLeftRight className="mx-auto mb-3 h-10 w-10 text-slate-400" />
              <h3 className="font-display text-base font-bold text-slate-900">
                Select at least 2 products (up to 4) to compare
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Use the dropdown above or click any of the 3 preset comparison bundles to inspect the side-by-side matrix.
              </p>
            </div>
          ) : (
            <>
              {/* AI-Generated Grounded Comparison Summary */}
              <div className="rounded-2xl border border-orange-200 bg-gradient-to-br from-orange-50/70 to-white p-6 shadow-sm">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Bot className="h-5 w-5 text-orange-600" />
                    <h2 className="font-display text-base font-bold text-slate-900">
                      AI-Generated Grounded Comparison Summary
                    </h2>
                  </div>
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-0.5 text-[11px] font-semibold text-emerald-700">
                    100% Grounded in Catalog Specs • {llmProvider}
                  </span>
                </div>
                <FormattedMarkdown content={aiSummary} />
              </div>

              {/* Side-by-Side Matrix Table */}
              {(() => {
                const lowestPrice = Math.min(...comparisonRows.map((r) => r.price));
                const highestRating = Math.max(...comparisonRows.map((r) => r.rating));
                const bestValueScore = Math.max(...comparisonRows.map((r) => r.value_for_money_score));
                return (
              <div className="commerce-panel overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50">
                      <th className="w-44 p-4 font-bold uppercase tracking-wider text-slate-500">
                        Dimension
                      </th>
                      {comparisonRows.map((row) => {
                        const rowTheme = getCategoryTheme(row.category);
                        return (
                        <th key={row.product_id} className="p-4 align-top">
                          <div className={`relative mb-2 rounded-xl bg-gradient-to-br ${rowTheme.stageGradient} p-2`}>
                            <div className="relative h-28 w-full overflow-hidden rounded-lg bg-white shadow-sm">
                              <img src={row.image_url} alt={row.name} className="h-full w-full object-cover" />
                              {row.value_for_money_score === bestValueScore && (
                                <span className="absolute left-2 top-2 rounded-full bg-[#131921] px-2 py-0.5 text-[10px] font-bold text-amber-300 shadow">
                                  Top Value Pick
                                </span>
                              )}
                            </div>
                          </div>
                          <span className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                            {row.product_id}
                          </span>
                          <div className="font-display mt-1 text-sm font-extrabold text-slate-900">{row.name}</div>
                          <div className="text-[11px] font-semibold text-teal-700">{row.brand}</div>
                        </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <td className="p-4 font-bold text-slate-700">Price & Discount</td>
                      {comparisonRows.map((row) => (
                        <td key={row.product_id} className="p-4">
                          <span className="price-tabular text-base font-extrabold text-emerald-700">
                            ₹{row.price.toLocaleString('en-IN')}
                          </span>
                          <span className="ml-2 rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                            {row.discount}% OFF
                          </span>
                          {row.price === lowestPrice && (
                            <span className="ml-2 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                              Lowest Price
                            </span>
                          )}
                        </td>
                      ))}
                    </tr>

                    <tr>
                      <td className="p-4 font-bold text-slate-700">Customer Rating</td>
                      {comparisonRows.map((row) => (
                        <td key={row.product_id} className="p-4">
                          <div className="flex flex-wrap items-center gap-1.5 font-bold text-amber-600">
                            <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                            <span>{row.rating} / 5.0</span>
                            <span className="font-normal text-slate-500">
                              ({row.review_count.toLocaleString()} reviews)
                            </span>
                            {row.rating === highestRating && (
                              <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                Highest Rated
                              </span>
                            )}
                          </div>
                        </td>
                      ))}
                    </tr>

                    <tr>
                      <td className="p-4 font-bold text-slate-700">Value for Money Score</td>
                      {comparisonRows.map((row) => (
                        <td key={row.product_id} className="p-4">
                          <div className="flex items-center gap-2">
                            <Award className="h-4 w-4 text-teal-600" />
                            <span className="price-tabular text-sm font-extrabold text-teal-700">
                              {row.value_for_money_score} / 100
                            </span>
                          </div>
                        </td>
                      ))}
                    </tr>

                    {specKeys.map((specKey) => (
                      <tr key={specKey}>
                        <td className="p-4 font-semibold text-slate-600">
                          {formatSpecLabel(specKey)}
                        </td>
                        {comparisonRows.map((row) => (
                          <td key={row.product_id} className="p-4 font-medium text-slate-800">
                            {row.specifications?.[specKey] || '—'}
                          </td>
                        ))}
                      </tr>
                    ))}

                    <tr>
                      <td className="p-4 font-bold text-emerald-700">Advantages (Pros)</td>
                      {comparisonRows.map((row) => (
                        <td key={row.product_id} className="p-4 align-top">
                          <ul className="space-y-1.5">
                            {row.pros.map((pro, i) => (
                              <li key={i} className="flex items-start gap-1.5 text-slate-700">
                                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                                <span>{pro}</span>
                              </li>
                            ))}
                          </ul>
                        </td>
                      ))}
                    </tr>

                    <tr>
                      <td className="p-4 font-bold text-amber-700">Trade-offs (Cons)</td>
                      {comparisonRows.map((row) => (
                        <td key={row.product_id} className="p-4 align-top">
                          <ul className="space-y-1.5">
                            {row.cons.map((con, i) => (
                              <li key={i} className="flex items-start gap-1.5 text-slate-600">
                                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                                <span>{con}</span>
                              </li>
                            ))}
                          </ul>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
                );
              })()}
            </>
          )}
        </>
      )}
    </div>
  );
};
