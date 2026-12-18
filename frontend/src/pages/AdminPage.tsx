import React, { useState, useEffect } from 'react';
import {
  Settings,
  Upload,
  RefreshCw,
  PlusCircle,
  Activity,
  Database,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Lock,
} from 'lucide-react';
import { adminService, authService, ragService } from '../services/api';
import { User } from '../types';

interface AdminPageProps {
  user: User | null;
  setUser: (u: User | null) => void;
}

export const AdminPage: React.FC<AdminPageProps> = ({ user, setUser }) => {
  const [health, setHealth] = useState<any>(null);
  const [metrics, setMetrics] = useState<any>(null);
  const [analytics, setAnalytics] = useState<any>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [loading, setLoading] = useState(false);

  // Manual product creation form state
  const [prodName, setProdName] = useState('');
  const [prodBrand, setProdBrand] = useState('');
  const [prodCategory, setProdCategory] = useState('Laptops');
  const [prodPrice, setProdPrice] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodSpecs, setProdSpecs] = useState('processor: AMD Ryzen 7; ram: 16GB DDR5; storage: 1TB SSD');
  const [prodFeatures, setProdFeatures] = useState('16GB DDR5 RAM, 1TB NVMe SSD, AI Ready');

  const loadAdminData = async () => {
    try {
      const [h, m] = await Promise.all([
        adminService.getSystemHealth(),
        adminService.getMetrics().catch(() => null),
      ]);
      setHealth(h);
      if (m) setMetrics(m);
      if (user?.role === 'admin') {
        const a = await adminService.getAnalytics();
        setAnalytics(a);
      }
    } catch (err: any) {
      // ignore if not signed in as admin yet
    }
  };

  useEffect(() => {
    loadAdminData();
  }, [user]);

  const handleQuickAdminLogin = async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const res = await authService.login('admin@shopmind.ai', 'Admin@ShopMind2026!');
      setUser(res.user);
      setStatusMessage('Authenticated as Administrator (admin@shopmind.ai).');
    } catch (err: any) {
      setErrorMessage(err?.response?.data?.detail || 'Admin login failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleReindex = async () => {
    setLoading(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const res = await ragService.reindex();
      setStatusMessage(
        `Re-indexed ${res.indexed_count} products into ${res.vector_store} (${res.vector_dimension}D) in ${res.elapsed_ms} ms.`
      );
      loadAdminData();
    } catch (err: any) {
      setErrorMessage(err?.response?.data?.detail || 'Vector re-indexing failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const res = await adminService.uploadDataset(file);
      const job = res.ingestion_job;
      setStatusMessage(
        `Uploaded ${job.filename}: ${job.ingested_count} added, ${job.updated_count} updated, ${job.failed_count} failed. Vector store re-indexed!`
      );
      loadAdminData();
    } catch (err: any) {
      setErrorMessage(err?.response?.data?.detail || 'Dataset upload rejected by security validator.');
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const specsObj: Record<string, string> = {};
      prodSpecs.split(';').forEach((part) => {
        if (part.includes(':')) {
          const [k, v] = part.split(':');
          specsObj[k.trim()] = v.trim();
        }
      });
      const created = await adminService.addManualProduct({
        name: prodName,
        brand: prodBrand,
        category: prodCategory,
        price: Number(prodPrice),
        description: prodDesc,
        specifications: specsObj,
        features: prodFeatures.split(',').map((s) => s.trim()).filter(Boolean),
      });
      setStatusMessage(`Added & indexed product: ${created.name} (${created.product_id})`);
      setProdName('');
      setProdBrand('');
      setProdPrice('');
      setProdDesc('');
      loadAdminData();
    } catch (err: any) {
      setErrorMessage(err?.response?.data?.detail || 'Failed to create product.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="commerce-panel flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <Settings className="h-6 w-6 text-orange-600" />
            <h1 className="font-display text-2xl font-extrabold text-slate-900">
              Admin Operations, Data Ingestion & MLOps Control Center
            </h1>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Manage product datasets (CSV/JSON/Manual), trigger vector store re-indexing, inspect ingestion jobs, and review audit logs
          </p>
        </div>

        <div className="flex items-center gap-3">
          {user?.role !== 'admin' ? (
            <button
              onClick={handleQuickAdminLogin}
              disabled={loading}
              className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 px-4 py-2.5 text-xs font-bold text-white shadow-sm"
            >
              <Lock className="h-4 w-4" />
              Authenticate as Admin Architect
            </button>
          ) : (
            <button
              onClick={handleReindex}
              disabled={loading}
              className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 px-4 py-2.5 text-xs font-bold text-white shadow-sm"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Re-Index Vector Knowledge Base
            </button>
          )}
        </div>
      </div>

      {statusMessage && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-700">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {errorMessage}
        </div>
      )}

      {/* System Health Overview */}
      {health && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="commerce-panel p-5">
            <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
              <span>Database Engine</span>
              <Database className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="font-display mt-2 text-lg font-extrabold text-slate-900">
              {health.components.database.status} ({health.components.database.engine})
            </div>
          </div>

          <div className="commerce-panel p-5">
            <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
              <span>Vector Index</span>
              <Activity className="h-4 w-4 text-orange-600" />
            </div>
            <div className="price-tabular font-display mt-2 text-lg font-extrabold text-slate-900">
              {health.components.vector_store.indexed_vectors} Vectors ({health.components.vector_store.dimension}D)
            </div>
            <div className="mt-1 truncate text-[11px] text-slate-500">
              {health.components.vector_store.embedding_backend}
            </div>
          </div>

          <div className="commerce-panel p-5">
            <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
              <span>Gemini LLM Config</span>
              <Settings className="h-4 w-4 text-teal-600" />
            </div>
            <div className="font-display mt-2 text-lg font-extrabold text-slate-900">
              {health.components.llm_provider.configured_model}
            </div>
            <div className="mt-1 line-clamp-1 text-[11px] text-slate-500" title={health.components.llm_provider.mode}>
              {health.components.llm_provider.mode}
            </div>
          </div>

          <div className="commerce-panel p-5">
            <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
              <span>Security Guardrails</span>
              <Lock className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="font-display mt-2 text-lg font-extrabold text-emerald-700">
              {health.components.security_guardrails.status}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Rate Limit: {health.components.security_guardrails.rate_limit_per_minute} req/min
            </div>
          </div>
        </div>
      )}

      {/* Live API Observability & Latency Telemetry */}
      {metrics && (
        <div className="commerce-panel p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-teal-600" />
              <h2 className="font-display text-sm font-bold text-slate-900">Live API Observability & Latency Telemetry</h2>
            </div>
            <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 font-mono text-[11px] text-teal-800">
              Prometheus Ready • /api/metrics/prometheus
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-[10px] font-bold uppercase text-slate-500">HTTP Requests</div>
              <div className="price-tabular mt-1 text-lg font-extrabold text-slate-900">{metrics.total_requests}</div>
              <div className="text-[10px] text-slate-500">5xx Errors: {metrics.error_requests_5xx}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-[10px] font-bold uppercase text-slate-500">Latency p50 / p95</div>
              <div className="price-tabular mt-1 text-lg font-extrabold text-emerald-700">
                {metrics.latency_ms?.p50 ?? 0} / {metrics.latency_ms?.p95 ?? 0} ms
              </div>
              <div className="text-[10px] text-slate-500">Avg: {metrics.latency_ms?.avg ?? 0} ms</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-[10px] font-bold uppercase text-slate-500">Query Cache Hit Rate</div>
              <div className="price-tabular mt-1 text-lg font-extrabold text-orange-700">
                {metrics.cache?.hit_rate_pct ?? 0}%
              </div>
              <div className="text-[10px] text-slate-500">
                {metrics.cache?.hits ?? 0} hits / {metrics.query_cache_entries ?? 0} cached
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-[10px] font-bold uppercase text-slate-500">Gemini Live Calls</div>
              <div className="price-tabular mt-1 text-lg font-extrabold text-teal-700">
                {metrics.llm_calls?.gemini_live ?? 0}
              </div>
              <div className="text-[10px] text-slate-500">
                Fallback: {metrics.llm_calls?.deterministic_fallback ?? 0}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-[10px] font-bold uppercase text-slate-500">Server Uptime</div>
              <div className="price-tabular mt-1 text-lg font-extrabold text-slate-900">
                {Math.floor((metrics.uptime_seconds ?? 0) / 60)}m {Math.round((metrics.uptime_seconds ?? 0) % 60)}s
              </div>
              <div className="text-[10px] text-slate-500">X-Process-Time-Ms active</div>
            </div>
          </div>
        </div>
      )}

      {/* RBAC Gate Notice if not Admin */}
      {user?.role !== 'admin' ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center">
          <Lock className="mx-auto mb-3 h-8 w-8 text-amber-600" />
          <h3 className="font-display text-base font-bold text-slate-900">
            Administrator Role Required for Dataset Ingestion & Audit Logs
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-600">
            Administrative endpoints enforce strict JWT Role-Based Access Control.
            Click below to sign in with the pre-seeded Admin Architect credentials.
          </p>
          <button
            onClick={handleQuickAdminLogin}
            className="mt-4 rounded-xl bg-orange-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-orange-500"
          >
            Sign In as Admin (admin@shopmind.ai)
          </button>
        </div>
      ) : (
        <>
          {/* Upload Dataset & Add Manual Product */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* CSV / JSON File Upload */}
            <div className="commerce-panel p-6">
              <div className="font-display mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
                <Upload className="h-5 w-5 text-orange-600" />
                Upload Product Dataset (.CSV or .JSON)
              </div>
              <p className="mb-4 text-xs leading-relaxed text-slate-500">
                Files are validated for extension (.csv, .json), UTF-8 encoding, maximum size (10MB), price bounds, duplicate detection, and indirect prompt injection sanitization before incremental vector indexing.
              </p>

              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-8 text-center transition hover:border-orange-400 hover:bg-orange-50/40">
                <Upload className="mb-2 h-8 w-8 text-orange-600" />
                <span className="text-xs font-bold text-slate-900">
                  Click to select a .CSV or .JSON product file
                </span>
                <span className="mt-1 text-[11px] text-slate-500">
                  Executables or malformed schemas are automatically blocked and logged
                </span>
                <input
                  type="file"
                  accept=".csv,.json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>

              {analytics?.kpis && (
                <div className="mt-5 grid grid-cols-3 gap-3 text-center text-xs">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="text-slate-500">Catalog Size</div>
                    <div className="price-tabular mt-1 text-base font-extrabold text-slate-900">
                      {analytics.kpis.total_products}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="text-slate-500">Eval Runs</div>
                    <div className="price-tabular mt-1 text-base font-extrabold text-orange-700">
                      {analytics.kpis.total_evaluation_runs}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="text-slate-500">Security Events</div>
                    <div className="price-tabular mt-1 text-base font-extrabold text-teal-700">
                      {analytics.kpis.total_security_events}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Manual Product Entry Form */}
            <div className="commerce-panel p-6">
              <div className="font-display mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
                <PlusCircle className="h-5 w-5 text-teal-600" />
                Add New Product to Catalog
              </div>

              <form onSubmit={handleManualSubmit} className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Product Name</label>
                    <input
                      type="text"
                      required
                      value={prodName}
                      onChange={(e) => setProdName(e.target.value)}
                      placeholder="ASUS ROG Zephyrus G14"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Brand</label>
                    <input
                      type="text"
                      required
                      value={prodBrand}
                      onChange={(e) => setProdBrand(e.target.value)}
                      placeholder="ASUS"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Category</label>
                    <select
                      value={prodCategory}
                      onChange={(e) => setProdCategory(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900"
                    >
                      <option value="Laptops">Laptops</option>
                      <option value="Smartphones">Smartphones</option>
                      <option value="Headphones">Headphones</option>
                      <option value="Smartwatches">Smartwatches</option>
                      <option value="Tablets">Tablets</option>
                      <option value="Monitors">Monitors</option>
                      <option value="Accessories">Accessories</option>
                      <option value="Shoes">Shoes</option>
                      <option value="Clothing">Clothing</option>
                      <option value="Room Decor">Room Decor</option>
                      <option value="Utensils">Utensils</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Price (₹ INR)</label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={prodPrice}
                      onChange={(e) => setProdPrice(e.target.value)}
                      placeholder="89990"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Description</label>
                  <textarea
                    required
                    rows={2}
                    value={prodDesc}
                    onChange={(e) => setProdDesc(e.target.value)}
                    placeholder="Verified product overview and primary engineering/shopping use cases..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">
                      Specifications (key: value; ...)
                    </label>
                    <input
                      type="text"
                      value={prodSpecs}
                      onChange={(e) => setProdSpecs(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">
                      Features (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={prodFeatures}
                      onChange={(e) => setProdFeatures(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 py-2.5 font-bold text-white shadow-sm"
                >
                  Ingest & Index Product
                </button>
              </form>
            </div>
          </div>

          {/* Ingestion Jobs & Audit Logs */}
          {analytics && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="commerce-panel p-6">
                <h3 className="font-display mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Database className="h-4 w-4 text-orange-600" />
                  Ingestion Job History & Failure Inspector
                </h3>
                <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1 text-xs">
                  {(analytics.ingestion_jobs || []).map((job: any) => (
                    <div
                      key={job.job_id}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3"
                    >
                      <div className="flex items-center justify-between font-bold text-slate-900">
                        <span>
                          {job.job_id} ({job.source_type}: {job.filename})
                        </span>
                        <span className="rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] text-emerald-700">
                          {job.status}
                        </span>
                      </div>
                      <div className="mt-1 flex gap-4 text-[11px] text-slate-500">
                        <span>Total: {job.total_records}</span>
                        <span className="text-emerald-700">Ingested: {job.ingested_count}</span>
                        <span className="text-teal-700">Updated: {job.updated_count}</span>
                        <span className="text-rose-600">Failed: {job.failed_count}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="commerce-panel p-6">
                <h3 className="font-display mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                  <FileText className="h-4 w-4 text-teal-600" />
                  Administrative Audit Trail
                </h3>
                <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1 text-xs">
                  {(analytics.audit_logs || []).map((log: any) => (
                    <div
                      key={log.id}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3"
                    >
                      <div className="flex items-center justify-between font-bold text-slate-900">
                        <span className="text-orange-700">{log.action}</span>
                        <span className="text-[11px] text-slate-500">{log.actor_email}</span>
                      </div>
                      <div className="mt-1 text-[11px] text-slate-600">
                        Resource: {log.resource_type} ({log.resource_id})
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
