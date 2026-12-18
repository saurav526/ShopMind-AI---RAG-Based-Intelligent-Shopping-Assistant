import React from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  ShieldCheck,
  BarChart3,
  Lock,
  Layers,
  GitCompare,
  Compass,
  Heart,
  MessageSquare,
} from 'lucide-react';

const SHOP_CATEGORIES = [
  'Laptops',
  'Smartphones',
  'Headphones',
  'Shoes',
  'Clothing',
  'Room Decor',
  'Utensils',
  'Smartwatches',
];

export const Footer: React.FC = () => {
  return (
    <footer className="mt-16 border-t border-slate-800/80 bg-[#050811]">
      {/* Trust Pillars Bar */}
      <div className="border-b border-slate-800/60 bg-[#090F1E]/70">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-4 px-4 py-6 sm:grid-cols-2 lg:grid-cols-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-500/30 bg-violet-500/10 text-violet-300">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-white">100% Grounded Catalog</div>
              <div className="text-[11px] text-slate-400">Zero fabricated specs, prices, or SKUs</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-500/30 bg-blue-500/10 text-blue-300">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-white">Hybrid Semantic + BM25 Search</div>
              <div className="text-[11px] text-slate-400">FAISS + RRF reranking across 11 categories</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-white">Continuously Evaluated RAG</div>
              <div className="text-[11px] text-slate-400">136-query quality & hallucination gate</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-300">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-white">OWASP LLM01 Hardened</div>
              <div className="text-[11px] text-slate-400">Prompt-injection & SSRF URL guardrails</div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Grid */}
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4 sm:px-6">
        <div>
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-blue-600 shadow-lg shadow-violet-600/25">
              <Sparkles className="h-4 w-4 text-white" />
            </div>
            <div>
              <span className="font-display text-base font-extrabold tracking-tight text-white">
                ShopMind AI
              </span>
              <p className="text-[10px] font-medium uppercase tracking-wider text-violet-400">
                Intelligent Commerce
              </p>
            </div>
          </Link>
          <p className="mt-3 text-xs leading-relaxed text-slate-400">
            Production RAG shopping storefront combining curated multi-category product discovery,
            live price-drop alerts, any-URL product comparison, and auditable AI quality.
          </p>
        </div>

        <div>
          <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-300">
            Shop Departments
          </h3>
          <div className="grid grid-cols-2 gap-y-2 gap-x-3 text-xs">
            {SHOP_CATEGORIES.map((cat) => (
              <Link
                key={cat}
                to={`/explorer?category=${encodeURIComponent(cat)}`}
                className="text-slate-400 transition hover:text-violet-300"
              >
                {cat}
              </Link>
            ))}
          </div>
        </div>

        <div>
          <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-300">
            Shopping Experience
          </h3>
          <ul className="space-y-2 text-xs text-slate-400">
            <li>
              <Link to="/explorer" className="inline-flex items-center gap-1.5 hover:text-white">
                <Compass className="h-3.5 w-3.5 text-violet-400" />
                Catalog Explorer
              </Link>
            </li>
            <li>
              <Link to="/assistant" className="inline-flex items-center gap-1.5 hover:text-white">
                <MessageSquare className="h-3.5 w-3.5 text-blue-400" />
                AI Shopping Concierge
              </Link>
            </li>
            <li>
              <Link to="/compare" className="inline-flex items-center gap-1.5 hover:text-white">
                <GitCompare className="h-3.5 w-3.5 text-cyan-400" />
                Side-by-Side & URL Compare
              </Link>
            </li>
            <li>
              <Link to="/wishlist" className="inline-flex items-center gap-1.5 hover:text-white">
                <Heart className="h-3.5 w-3.5 text-rose-400" />
                Wishlist & Price Alerts
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-300">
            AI Studio & Governance
          </h3>
          <ul className="space-y-2 text-xs text-slate-400">
            <li>
              <Link to="/evaluation" className="hover:text-white">
                RAG Evaluation Benchmark
              </Link>
            </li>
            <li>
              <Link to="/datascience" className="hover:text-white">
                Data Science & Embeddings Lab
              </Link>
            </li>
            <li>
              <Link to="/security" className="hover:text-white">
                OWASP LLM Security Scanner
              </Link>
            </li>
            <li>
              <Link to="/admin" className="hover:text-white">
                Admin Ingestion & Health Console
              </Link>
            </li>
          </ul>
        </div>
      </div>

      {/* Bottom Copyright */}
      <div className="border-t border-slate-800/60 px-4 py-4 text-center text-[11px] text-slate-500 sm:px-6">
        ShopMind AI • Grounded E-Commerce Intelligence • Built with FastAPI, LangGraph, FAISS & React
      </div>
    </footer>
  );
};
