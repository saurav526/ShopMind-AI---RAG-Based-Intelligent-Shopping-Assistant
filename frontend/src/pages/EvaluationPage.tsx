import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  Play,
  Download,
  CheckCircle2,
  XCircle,
  Clock,
  Cpu,
  History,
  AlertTriangle,
  Search,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LineChart,
  Line,
  Legend,
} from 'recharts';
import { evaluationService } from '../services/api';
import { EvaluationRunData } from '../types';

export const EvaluationPage: React.FC = () => {
  const [currentRun, setCurrentRun] = useState<EvaluationRunData | null>(null);
  const [history, setHistory] = useState<EvaluationRunData[]>([]);
  const [running, setRunning] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PASSED' | 'FAILED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const loadEvaluationData = async () => {
    try {
      const [latest, hist] = await Promise.all([
        evaluationService.getLatestResults(),
        evaluationService.getHistory(),
      ]);
      setCurrentRun(latest);
      setHistory(hist.runs || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadEvaluationData();
  }, []);

  const handleRunEvaluation = async () => {
    setRunning(true);
    try {
      const res = await evaluationService.runEvaluation();
      setCurrentRun(res);
      const hist = await evaluationService.getHistory();
      setHistory(hist.runs || []);
    } catch {
      // ignore
    } finally {
      setRunning(false);
    }
  };

  if (!currentRun) {
    return (
      <div className="space-y-4 py-8">
        <div className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
      </div>
    );
  }

  const retrievalChartData = [
    { name: 'Precision@K', score: Number((currentRun.precision_at_k * 100).toFixed(1)), threshold: (currentRun.thresholds?.precision_at_k || 0.65) * 100 },
    { name: 'Recall@K', score: Number((currentRun.recall_at_k * 100).toFixed(1)), threshold: (currentRun.thresholds?.recall_at_k || 0.75) * 100 },
    { name: 'MRR', score: Number((currentRun.mrr * 100).toFixed(1)), threshold: (currentRun.thresholds?.mrr || 0.75) * 100 },
    { name: 'Hit Rate@K', score: Number((currentRun.hit_rate_at_k * 100).toFixed(1)), threshold: 80 },
    { name: 'NDCG@K', score: Number((currentRun.ndcg_at_k * 100).toFixed(1)), threshold: (currentRun.thresholds?.ndcg_at_k || 0.75) * 100 },
  ];

  const generationChartData = [
    { name: 'Faithfulness', score: Number((currentRun.faithfulness * 100).toFixed(1)) },
    { name: 'Answer Relevancy', score: Number((currentRun.answer_relevancy * 100).toFixed(1)) },
    { name: 'Context Precision', score: Number((currentRun.context_precision * 100).toFixed(1)) },
    { name: 'Context Recall', score: Number((currentRun.context_recall * 100).toFixed(1)) },
    { name: 'Correctness', score: Number((currentRun.response_correctness * 100).toFixed(1)) },
  ];

  const categoryChartData = Object.entries(currentRun.category_breakdown || {}).map(([cat, stats]) => ({
    category: cat.replace(/_/g, ' '),
    passRate: Number((stats.pass_rate * 100).toFixed(1)),
    mrr: Number((stats.mrr * 100).toFixed(1)),
    faithfulness: Number((stats.faithfulness * 100).toFixed(1)),
  }));

  const historyLineData = [...history]
    .reverse()
    .map((r, idx) => ({
      run: `#${idx + 1} (${r.run_id.slice(-4)})`,
      overall: Number((r.overall_score * 100).toFixed(1)),
      mrr: Number((r.mrr * 100).toFixed(1)),
      faithfulness: Number((r.faithfulness * 100).toFixed(1)),
    }));

  const previousRun = history.length > 1 ? history[1] : currentRun;

  const filteredQuestions = (currentRun.question_results || []).filter((q) => {
    if (categoryFilter !== 'ALL' && q.category !== categoryFilter) return false;
    if (statusFilter === 'PASSED' && !q.passed) return false;
    if (statusFilter === 'FAILED' && q.passed) return false;
    if (searchQuery && !q.query.toLowerCase().includes(searchQuery.toLowerCase()) && !q.question_id.toLowerCase().includes(searchQuery.toLowerCase())) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-6 pb-20">
      {/* Header Banner */}
      <div className="commerce-panel flex flex-col justify-between gap-4 p-6 lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <BarChart3 className="h-6 w-6 text-orange-600" />
            <h1 className="font-display text-2xl font-extrabold text-slate-900">
              Quality & Accuracy Evaluation Dashboard
            </h1>
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
              Synthetic Labeled Ground-Truth Benchmark ({currentRun.total_questions} Queries)
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Run ID: <span className="font-mono font-bold text-orange-700">{currentRun.run_id}</span> • Dataset:{' '}
            {currentRun.dataset_name} • Actual Measured Pipeline Telemetry
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-nowrap">
          <button
            onClick={handleRunEvaluation}
            disabled={running}
            className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:brightness-105 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            {running ? 'Running Evaluation Suite...' : 'Run Evaluation Suite'}
          </button>

          <a
            href={evaluationService.getReportDownloadUrl(currentRun.run_id, 'csv')}
            target="_blank"
            rel="noreferrer"
            className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:border-orange-300"
          >
            <Download className="h-3.5 w-3.5 text-emerald-600" />
            Download CSV
          </a>

          <a
            href={evaluationService.getReportDownloadUrl(currentRun.run_id, 'json')}
            target="_blank"
            rel="noreferrer"
            className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:border-teal-300"
          >
            <Download className="h-3.5 w-3.5 text-teal-600" />
            Download JSON
          </a>
        </div>
      </div>

      {/* Primary KPI Metric Cards with Pass/Fail Threshold Badges */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {[
          {
            label: 'Overall Quality Score',
            val: `${(currentRun.overall_score * 100).toFixed(1)}%`,
            sub: `${currentRun.passed_questions}/${currentRun.total_questions} Passed`,
            passed: currentRun.overall_score >= 0.80,
          },
          {
            label: 'Precision@K / Recall@K',
            val: `${(currentRun.precision_at_k * 100).toFixed(1)}% / ${(currentRun.recall_at_k * 100).toFixed(1)}%`,
            sub: `Threshold: >=${((currentRun.thresholds?.recall_at_k || 0.75) * 100).toFixed(0)}%`,
            passed: currentRun.metric_pass_status?.recall_at_k ?? true,
          },
          {
            label: 'MRR & NDCG@K',
            val: `${(currentRun.mrr * 100).toFixed(1)}% / ${(currentRun.ndcg_at_k * 100).toFixed(1)}%`,
            sub: `Hit Rate: ${(currentRun.hit_rate_at_k * 100).toFixed(1)}%`,
            passed: currentRun.metric_pass_status?.mrr ?? true,
          },
          {
            label: 'Faithfulness Score',
            val: `${(currentRun.faithfulness * 100).toFixed(1)}%`,
            sub: `Threshold: >=${((currentRun.thresholds?.faithfulness || 0.85) * 100).toFixed(0)}%`,
            passed: currentRun.metric_pass_status?.faithfulness ?? true,
          },
          {
            label: 'Answer Relevancy',
            val: `${(currentRun.answer_relevancy * 100).toFixed(1)}%`,
            sub: `Correctness: ${(currentRun.response_correctness * 100).toFixed(1)}%`,
            passed: currentRun.metric_pass_status?.answer_relevancy ?? true,
          },
          {
            label: 'Hallucination Rate',
            val: `${(currentRun.hallucination_rate * 100).toFixed(1)}%`,
            sub: `Max Allowed: <=${((currentRun.thresholds?.max_hallucination_rate || 0.10) * 100).toFixed(0)}%`,
            passed: currentRun.metric_pass_status?.hallucination_rate ?? true,
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="commerce-panel p-4"
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {kpi.label}
              </span>
              {kpi.passed ? (
                <span className="rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                  PASS
                </span>
              ) : (
                <span className="rounded bg-rose-50 border border-rose-200 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                  FAIL
                </span>
              )}
            </div>
            <div className="price-tabular font-display text-xl font-extrabold text-slate-900">{kpi.val}</div>
            <div className="mt-1 text-[11px] text-slate-500">{kpi.sub}</div>
          </div>
        ))}
      </div>

      {/* Latency, Token Usage & Before/After Run Comparison */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="commerce-panel p-5">
          <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-700">
            <Clock className="h-4 w-4" />
            Latency & Performance Telemetry
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs text-slate-500">Avg Total</div>
              <div className="price-tabular mt-1 text-base font-extrabold text-slate-900">
                {currentRun.avg_latency_ms.toFixed(1)} ms
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs text-slate-500">Retrieval</div>
              <div className="price-tabular mt-1 text-base font-extrabold text-orange-700">
                {currentRun.avg_retrieval_latency_ms.toFixed(1)} ms
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs text-slate-500">Generation</div>
              <div className="price-tabular mt-1 text-base font-extrabold text-teal-700">
                {currentRun.avg_generation_latency_ms.toFixed(1)} ms
              </div>
            </div>
          </div>
        </div>

        <div className="commerce-panel p-5">
          <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-orange-700">
            <Cpu className="h-4 w-4" />
            Token Usage & Estimated Cost
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs text-slate-500">Total Tokens</div>
              <div className="price-tabular mt-1 text-base font-extrabold text-slate-900">
                {currentRun.total_tokens.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs text-slate-500">Est. Cost</div>
              <div className="price-tabular mt-1 text-base font-extrabold text-emerald-700">
                ${currentRun.estimated_cost_usd.toFixed(4)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs text-slate-500">Hit Success</div>
              <div className="price-tabular mt-1 text-base font-extrabold text-teal-700">
                {(currentRun.retrieval_success_rate * 100).toFixed(1)}%
              </div>
            </div>
          </div>
        </div>

        <div className="commerce-panel p-5">
          <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700">
            <History className="h-4 w-4" />
            Before vs After Run Comparison ({previousRun.run_id} → {currentRun.run_id})
          </div>
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-slate-500">Overall Score</div>
              <div className="price-tabular mt-1 font-bold text-slate-900">
                {(previousRun.overall_score * 100).toFixed(1)}% →{' '}
                <span className="text-emerald-700">{(currentRun.overall_score * 100).toFixed(1)}%</span>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-slate-500">MRR</div>
              <div className="price-tabular mt-1 font-bold text-slate-900">
                {(previousRun.mrr * 100).toFixed(1)}% →{' '}
                <span className="text-orange-700">{(currentRun.mrr * 100).toFixed(1)}%</span>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-slate-500">Faithfulness</div>
              <div className="price-tabular mt-1 font-bold text-slate-900">
                {(previousRun.faithfulness * 100).toFixed(1)}% →{' '}
                <span className="text-teal-700">{(currentRun.faithfulness * 100).toFixed(1)}%</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recharts Visualizations */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="commerce-panel p-5">
          <h3 className="font-display mb-4 text-sm font-bold text-slate-900">
            Retrieval Quality Metrics vs Configured Pass Thresholds (%)
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={retrievalChartData} margin={{ top: 5, right: 12, bottom: 5, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" stroke="#64748B" fontSize={11} interval={0} />
                <YAxis domain={[0, 100]} stroke="#64748B" fontSize={11} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#CBD5E1', color: '#0F172A', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="score" name="Measured Score (%)" fill="#EA580C" radius={[6, 6, 0, 0]} />
                <Bar dataKey="threshold" name="Min Threshold (%)" fill="#CBD5E1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="commerce-panel p-5">
          <h3 className="font-display mb-4 text-sm font-bold text-slate-900">
            RAGAS / DeepEval Generation Grounding Metrics (%)
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={generationChartData} margin={{ top: 5, right: 12, bottom: 5, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" stroke="#64748B" fontSize={10} interval={0} />
                <YAxis domain={[0, 100]} stroke="#64748B" fontSize={11} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#CBD5E1', color: '#0F172A', fontSize: '12px' }}
                />
                <Bar dataKey="score" name="Measured Score (%)" fill="#0D9488" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Category Breakdown & Run History Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="commerce-panel p-5">
          <h3 className="font-display mb-4 text-sm font-bold text-slate-900">
            Performance Across All Benchmark Categories (%)
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryChartData} margin={{ top: 5, right: 16, bottom: 16, left: 32 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="category" stroke="#64748B" fontSize={10} interval={0} angle={-22} textAnchor="end" height={64} />
                <YAxis domain={[0, 100]} stroke="#64748B" fontSize={11} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#CBD5E1', color: '#0F172A', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="passRate" name="Pass Rate (%)" fill="#059669" radius={[4, 4, 0, 0]} />
                <Bar dataKey="faithfulness" name="Faithfulness (%)" fill="#0D9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="commerce-panel p-5">
          <h3 className="font-display mb-4 text-sm font-bold text-slate-900">
            Evaluation Run History Over Time ({history.length} Stored Runs)
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={historyLineData} margin={{ top: 5, right: 16, bottom: 5, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="run" stroke="#64748B" fontSize={10} interval="preserveStartEnd" />
                <YAxis domain={[75, 100]} stroke="#64748B" fontSize={11} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#CBD5E1', color: '#0F172A', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line type="monotone" dataKey="overall" name="Overall Score (%)" stroke="#EA580C" strokeWidth={2.5} />
                <Line type="monotone" dataKey="mrr" name="MRR (%)" stroke="#059669" strokeWidth={2} />
                <Line type="monotone" dataKey="faithfulness" name="Faithfulness (%)" stroke="#0D9488" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Question-Level Results & Failed Test Case Inspector */}
      <div className="commerce-panel p-6">
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Detailed Question-Level Evaluation Explorer ({filteredQuestions.length} Shown)
            </h2>
            <p className="text-xs text-slate-500">
              Filter by category or inspect any failed test cases with expected vs retrieved product IDs
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5">
              <Search className="mr-1.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search question..."
                className="bg-transparent text-xs text-slate-900 focus:outline-none"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
            >
              <option value="ALL">All Categories</option>
              {Object.keys(currentRun.category_breakdown || {}).map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <div className="flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs">
              {(['ALL', 'PASSED', 'FAILED'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-lg px-2.5 py-1 font-bold ${
                    statusFilter === st ? 'bg-orange-600 text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="max-h-[520px] overflow-y-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-slate-100 text-slate-600">
              <tr>
                <th className="p-3">ID & Category</th>
                <th className="p-3">Query</th>
                <th className="p-3">Expected IDs</th>
                <th className="p-3">Retrieved Top-K IDs</th>
                <th className="p-3">MRR / Recall</th>
                <th className="p-3">Faithfulness</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredQuestions.map((q) => (
                <tr key={q.question_id} className="hover:bg-slate-50">
                  <td className="p-3 align-top">
                    <div className="font-mono font-bold text-orange-700">{q.question_id}</div>
                    <div className="text-[10px] text-slate-500">{q.category}</div>
                  </td>
                  <td className="p-3 align-top max-w-xs">
                    <div className="font-semibold text-slate-900">{q.query}</div>
                    {q.failure_reason && (
                      <div className="mt-1 flex items-center gap-1 text-[11px] text-rose-600">
                        <AlertTriangle className="h-3 w-3" /> {q.failure_reason}
                      </div>
                    )}
                  </td>
                  <td className="p-3 align-top font-mono text-[11px] text-emerald-700">
                    {q.expected_product_ids.length > 0 ? q.expected_product_ids.join(', ') : 'NONE (Boundary)'}
                  </td>
                  <td className="p-3 align-top font-mono text-[11px] text-teal-700">
                    {q.retrieved_product_ids.length > 0 ? q.retrieved_product_ids.slice(0, 3).join(', ') : 'NONE'}
                  </td>
                  <td className="p-3 align-top text-slate-800">
                    <div>MRR: {(q.mrr * 100).toFixed(0)}%</div>
                    <div className="text-slate-500">Rec: {(q.recall_at_k * 100).toFixed(0)}%</div>
                  </td>
                  <td className="p-3 align-top">
                    <div className="font-bold text-teal-700">{(q.faithfulness * 100).toFixed(0)}%</div>
                    <div className="text-[10px] text-slate-500">
                      Halluc: {(q.hallucination_rate * 100).toFixed(0)}%
                    </div>
                  </td>
                  <td className="p-3 align-top">
                    {q.passed ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> PASS
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                        <XCircle className="h-3.5 w-3.5" /> FAIL
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
