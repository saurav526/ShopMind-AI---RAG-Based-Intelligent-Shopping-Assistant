import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { GitCompare, ArrowRight, X } from 'lucide-react';

interface CompareDockProps {
  compareList: string[];
  onToggleCompare: (productId: string) => void;
  onClearCompare: () => void;
}

export const CompareDock: React.FC<CompareDockProps> = ({
  compareList,
  onToggleCompare,
  onClearCompare,
}) => {
  const location = useLocation();
  const navigate = useNavigate();

  if (compareList.length === 0 || location.pathname === '/compare' || location.pathname === '/assistant') {
    return null;
  }

  return (
    <div className="fixed bottom-4 inset-x-0 z-40 mx-auto max-w-4xl px-4 pointer-events-none">
      <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-500/40 bg-[#0B1120]/95 px-4 py-3 shadow-2xl shadow-violet-950/50 backdrop-blur-xl">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 text-xs font-bold text-violet-300">
            <GitCompare className="h-4 w-4 text-violet-400" />
            Compare Tray ({compareList.length}/4):
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {compareList.map((id) => (
              <span
                key={id}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[11px] font-semibold text-slate-200"
              >
                {id}
                <button
                  type="button"
                  onClick={() => onToggleCompare(id)}
                  aria-label={`Remove ${id} from comparison`}
                  className="text-slate-400 transition hover:text-rose-400"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 ml-auto">
          <button
            type="button"
            onClick={onClearCompare}
            className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-400 transition hover:border-slate-600 hover:text-white"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => navigate('/compare')}
            className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-4 py-1.5 text-xs font-bold text-white shadow-lg shadow-violet-600/30 transition hover:brightness-110"
          >
            Compare {compareList.length >= 2 ? 'Now' : 'Tray'}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
