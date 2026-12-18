import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeftRight, ArrowRight, X } from 'lucide-react';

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
      <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange-200 bg-white/95 px-4 py-3 text-slate-900 shadow-2xl shadow-slate-900/20 backdrop-blur-xl">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 text-xs font-bold text-orange-700">
            <ArrowLeftRight className="h-4 w-4 text-orange-600" />
            Compare Tray ({compareList.length}/4):
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {compareList.map((id) => (
              <span
                key={id}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] font-semibold text-slate-700"
              >
                {id}
                <button
                  type="button"
                  onClick={() => onToggleCompare(id)}
                  aria-label={`Remove ${id} from comparison`}
                  className="text-slate-400 transition hover:text-rose-600"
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
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => navigate('/compare')}
            className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 px-4 py-1.5 text-xs font-bold text-white shadow-md shadow-orange-500/20 transition hover:brightness-105"
          >
            Compare {compareList.length >= 2 ? 'Now' : 'Tray'}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
