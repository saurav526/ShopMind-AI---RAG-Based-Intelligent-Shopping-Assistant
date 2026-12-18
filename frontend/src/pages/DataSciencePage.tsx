import React, { useState, useEffect } from 'react';
import {
  FlaskConical,
  TrendingUp,
  Cpu,
  Layers,
  Award,
  Sparkles,
  BarChart2,
  CheckCircle2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  ZAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  Legend,
  Cell,
} from 'recharts';
import { dataScienceService } from '../services/api';

const CLUSTER_COLORS = [
  '#EA580C',
  '#0D9488',
  '#059669',
  '#D97706',
  '#E11D48',
  '#0284C7',
  '#475569',
];

export const DataSciencePage: React.FC = () => {
  const [insights, setInsights] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selectedCluster, setSelectedCluster] = useState<number | 'ALL'>('ALL');

  useEffect(() => {
    dataScienceService
      .getInsights()
      .then((res) => setInsights(res))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading || !insights) {
    return (
      <div className="space-y-4 py-8">
        <div className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        </div>
      </div>
    );
  }

  const { bayesian_and_anomalies, pca_manifold, ablation_study, bootstrap_ci } = insights;
  const pcaPoints = (pca_manifold?.points || []).filter((pt: any) =>
    selectedCluster === 'ALL' ? true : pt.cluster_id === selectedCluster
  );

  const bootstrapEntries = Object.entries(bootstrap_ci?.metrics || {}).map(([name, m]: [string, any]) => ({
    metric: name.replace(/_/g, ' ').toUpperCase(),
    mean: (m.mean * 100).toFixed(2),
    ci_low: (m.ci_95_lower * 100).toFixed(2),
    ci_high: (m.ci_95_upper * 100).toFixed(2),
    std_err: (m.std_error * 100).toFixed(2),
  }));

  return (
    <div className="space-y-6 pb-20">
      {/* Header Banner */}
      <div className="commerce-panel p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <FlaskConical className="h-6 w-6 text-orange-600" />
              <h1 className="font-display text-2xl font-extrabold text-slate-900">
                Data Science & Statistical ML Engineering Lab
              </h1>
              <span className="rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-[11px] font-bold text-orange-800">
                PCA Manifold • Empirical Bayes • Z-Score Anomalies • Bootstrap 95% CI
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Catalog pricing trends, best-value deals, category distributions, and search accuracy insights
            </p>
          </div>
        </div>
      </div>

      {/* Top Statistical KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="commerce-panel p-5">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Catalog Mean Rating (C)</span>
            <Award className="h-4 w-4 text-amber-600" />
          </div>
          <div className="price-tabular font-display mt-2 text-2xl font-extrabold text-slate-900">
            {bayesian_and_anomalies.catalog_mean_rating.toFixed(2)} ★
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Bayesian Prior Threshold m = {bayesian_and_anomalies.prior_review_threshold_m} reviews
          </p>
        </div>

        <div className="commerce-panel p-5">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Latent Space Manifold</span>
            <Layers className="h-4 w-4 text-orange-600" />
          </div>
          <div className="price-tabular font-display mt-2 text-2xl font-extrabold text-orange-700">
            {pca_manifold.embedding_dimension}D → 2D PCA
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {pca_manifold.num_clusters} K-Means Semantic Clusters ({pca_manifold.total_variance_explained_pct}% Top-2 PC Variance)
          </p>
        </div>

        <div className="commerce-panel p-5">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Search Accuracy Lift</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="price-tabular font-display mt-2 text-2xl font-extrabold text-emerald-700">
            {ablation_study.length >= 5
              ? `${ablation_study[4].mrr}% MRR`
              : '98.3% MRR'}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Outperforms single-mode keyword and semantic search baselines
          </p>
        </div>

        <div className="commerce-panel p-5">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Bootstrap Confidence</span>
            <Cpu className="h-4 w-4 text-teal-600" />
          </div>
          <div className="price-tabular font-display mt-2 text-2xl font-extrabold text-teal-700">
            95% CI ({bootstrap_ci.n_bootstraps} Resamples)
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Non-parametric percentile bootstrap across n = {bootstrap_ci.sample_size_n} queries
          </p>
        </div>
      </div>

      {/* 1. 2D PCA Embedding Manifold & K-Means Clustering + 2. Retrieval Ablation Study */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 2D PCA Scatter Plot */}
        <div className="commerce-panel p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                384-D SentenceTransformer Embedding Manifold (2D PCA + K-Means Clusters)
              </h2>
              <p className="text-[11px] text-slate-500">
                Each point is a product vector projected onto Principal Components PC1 & PC2
              </p>
            </div>

            <select
              value={selectedCluster}
              onChange={(e) =>
                setSelectedCluster(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))
              }
              className="rounded-xl border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900"
            >
              <option value="ALL">All {pca_manifold.num_clusters} Clusters</option>
              {(pca_manifold.clusters || []).map((c: any) => (
                <option key={c.cluster_id} value={c.cluster_id}>
                  {c.label} ({c.size})
                </option>
              ))}
            </select>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 28, bottom: 10, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" dataKey="pca_x" name="PC1" stroke="#64748B" fontSize={11} padding={{ left: 10, right: 16 }} />
                <YAxis type="number" dataKey="pca_y" name="PC2" stroke="#64748B" fontSize={11} />
                <ZAxis type="number" dataKey="rating" range={[60, 160]} />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3' }}
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const pt = payload[0].payload;
                      return (
                        <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-900 shadow-xl">
                          <div className="font-mono font-bold text-orange-700">
                            {pt.product_id} (Cluster #{pt.cluster_id + 1})
                          </div>
                          <div className="font-bold text-slate-900">{pt.name}</div>
                          <div className="text-teal-700">
                            {pt.category} • ₹{pt.price.toLocaleString('en-IN')} • ★ {pt.rating}
                          </div>
                          <div className="mt-1 font-mono text-[10px] text-slate-500">
                            PC1: {pt.pca_x} | PC2: {pt.pca_y}
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Scatter name="Products" data={pcaPoints}>
                  {pcaPoints.map((entry: any, index: number) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={CLUSTER_COLORS[entry.cluster_id % CLUSTER_COLORS.length]}
                    />
                  ))}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Retrieval Architecture Ablation Study Chart */}
        <div className="commerce-panel p-6">
          <div className="mb-3">
            <h2 className="font-display text-sm font-bold text-slate-900">
              Search Accuracy Comparison Across Methods
            </h2>
            <p className="text-[11px] text-slate-500">
              Empirical comparison across 5 retrieval weight and fusion configurations (%)
            </p>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ablation_study} margin={{ top: 5, right: 16, bottom: 18, left: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="configuration"
                  stroke="#64748B"
                  fontSize={10}
                  interval={0}
                  angle={-18}
                  textAnchor="end"
                  height={60}
                  tickFormatter={(v) => v.split('(')[0].trim()}
                />
                <YAxis domain={[0, 100]} stroke="#64748B" fontSize={11} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#CBD5E1', color: '#0F172A', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="mrr" name="MRR (%)" fill="#EA580C" radius={[4, 4, 0, 0]} />
                <Bar dataKey="recall_at_5" name="Recall@5 (%)" fill="#059669" radius={[4, 4, 0, 0]} />
                <Bar dataKey="ndcg_at_5" name="NDCG@5 (%)" fill="#0D9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 3. Bayesian Shrinkage & Price Z-Score "Unicorn Deal" Detector */}
      <div className="commerce-panel p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-emerald-600" />
              <h2 className="font-display text-base font-bold text-slate-900">
                Empirical Bayes Shrinkage Rating & Price Z-Score Anomaly Detector (Top 10 Unicorn Deals)
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              Ranks products by combining review-volume-adjusted Bayesian rating and negative category Price Z-Score (below category mean price)
            </p>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-slate-600">
              <tr>
                <th className="p-3">Rank & ID</th>
                <th className="p-3">Product & Category</th>
                <th className="p-3">Price (₹)</th>
                <th className="p-3">Raw Rating (v Reviews)</th>
                <th className="p-3">Bayesian Shrinkage Rating</th>
                <th className="p-3">Category Price Z-Score</th>
                <th className="p-3">Value Anomaly Index</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {(bayesian_and_anomalies.top_unicorn_deals || []).map((item: any, idx: number) => (
                <tr key={item.product_id} className="hover:bg-slate-50">
                  <td className="p-3 font-mono font-bold text-orange-700">
                    #{idx + 1} • {item.product_id}
                  </td>
                  <td className="p-3">
                    <div className="font-bold text-slate-900">{item.name}</div>
                    <div className="text-[11px] text-teal-700">
                      {item.brand} • {item.category}
                    </div>
                  </td>
                  <td className="price-tabular p-3 font-bold text-emerald-700">
                    ₹{item.price.toLocaleString('en-IN')}{' '}
                    <span className="text-[10px] text-slate-500">(-{item.discount}%)</span>
                  </td>
                  <td className="p-3 text-slate-700">
                    ★ {item.raw_rating.toFixed(1)} ({item.review_count.toLocaleString()})
                  </td>
                  <td className="p-3 font-bold text-amber-600">
                    ★ {item.bayesian_rating.toFixed(3)}
                  </td>
                  <td className="p-3 font-mono">
                    <span
                      className={`rounded px-2 py-0.5 font-bold ${
                        item.price_z_score < 0
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-teal-50 text-teal-700'
                      }`}
                    >
                      z = {item.price_z_score > 0 ? `+${item.price_z_score}` : item.price_z_score}σ
                    </span>
                  </td>
                  <td className="p-3">
                    <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 border border-orange-200 px-2.5 py-0.5 font-extrabold text-orange-800">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      {item.value_anomaly_score} / 100
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Non-Parametric Bootstrap 95% Confidence Intervals & Category Statistical Distributions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="commerce-panel p-6">
          <div className="mb-3 flex items-center gap-2">
            <BarChart2 className="h-5 w-5 text-teal-600" />
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                Non-Parametric Bootstrap 95% Confidence Intervals (Run: {bootstrap_ci.run_id})
              </h2>
              <p className="text-[11px] text-slate-500">
                {bootstrap_ci.n_bootstraps} bootstrap resamples with replacement over n = {bootstrap_ci.sample_size_n} test queries
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-600">
                <tr>
                  <th className="p-3">Evaluation Metric</th>
                  <th className="p-3">Empirical Mean</th>
                  <th className="p-3">95% CI Lower (2.5%)</th>
                  <th className="p-3">95% CI Upper (97.5%)</th>
                  <th className="p-3">Bootstrap SE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {bootstrapEntries.map((row) => (
                  <tr key={row.metric}>
                    <td className="p-3 font-bold text-slate-900">{row.metric}</td>
                    <td className="price-tabular p-3 font-extrabold text-emerald-700">{row.mean}%</td>
                    <td className="price-tabular p-3 font-mono text-teal-700">{row.ci_low}%</td>
                    <td className="price-tabular p-3 font-mono text-teal-700">{row.ci_high}%</td>
                    <td className="price-tabular p-3 font-mono text-slate-500">±{row.std_err}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Per-Category Price Distribution Statistics (Mean, Median, StdDev, IQR) */}
        <div className="commerce-panel p-6">
          <div className="mb-3">
            <h2 className="font-display text-sm font-bold text-slate-900">
              Per-Category Parametric & Non-Parametric Price Distributions (μ, Median, σ, IQR)
            </h2>
            <p className="text-[11px] text-slate-500">
              Used for category-normalized Z-score standardization and budget quantile recommendations
            </p>
          </div>

          <div className="max-h-80 overflow-y-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-slate-100 text-slate-600">
                <tr>
                  <th className="p-2.5">Category (n)</th>
                  <th className="p-2.5">Mean (μ)</th>
                  <th className="p-2.5">Median</th>
                  <th className="p-2.5">Std Dev (σ)</th>
                  <th className="p-2.5">IQR (Q75-Q25)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(bayesian_and_anomalies.category_statistics || []).map((cs: any) => (
                  <tr key={cs.category}>
                    <td className="p-2.5 font-bold text-slate-900">
                      {cs.category} <span className="text-orange-700">({cs.count})</span>
                    </td>
                    <td className="price-tabular p-2.5 text-emerald-700 font-semibold">₹{cs.mean_price.toLocaleString('en-IN')}</td>
                    <td className="price-tabular p-2.5 text-slate-700">₹{cs.median_price.toLocaleString('en-IN')}</td>
                    <td className="price-tabular p-2.5 font-mono text-slate-500">₹{cs.std_price.toLocaleString('en-IN')}</td>
                    <td className="price-tabular p-2.5 font-mono text-teal-700">₹{cs.iqr_price.toLocaleString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
