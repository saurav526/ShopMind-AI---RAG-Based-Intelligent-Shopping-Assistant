import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Send,
  PlusCircle,
  Trash2,
  Bot,
  BadgeCheck,
  ShieldAlert,
  ThumbsUp,
  ThumbsDown,
  Clock,
  SlidersHorizontal,
  CheckCircle2,
  Layers,
  Copy,
  Check,
  Download,
  Award,
  Laptop,
  Headphones,
  Gift,
  LayoutGrid,
  ArrowLeftRight,
  HelpCircle,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { chatService } from '../services/api';
import { ChatResponseData, Citation, ComparisonRow, Product } from '../types';
import { ProductCard } from '../components/ProductCard';
import { FormattedMarkdown } from '../components/FormattedMarkdown';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  recommended_products?: Product[];
  comparison_table?: ComparisonRow[] | null;
  citations?: Citation[];
  intent?: string;
  constraints?: Record<string, any>;
  rewritten_query?: string;
  confidence_score?: number;
  grounding_verified?: boolean;
  security_status?: {
    safe: boolean;
    reason: string;
    risk_category: string;
    severity: string;
  };
  latency_ms?: number;
  llm_provider?: string;
  feedback?: 'up' | 'down';
  retryPrompt?: string;
}

interface AssistantPageProps {
  compareList: string[];
  onToggleCompare: (productId: string) => void;
  savedList?: string[];
  onToggleSave?: (productId: string) => void;
}

const INTENT_LABELS: Record<string, string> = {
  product_discovery: 'Product Discovery',
  catalog_overview: 'Catalog Overview',
  product_comparison: 'Side-by-Side Comparison',
  similar_product: 'Similar Alternatives',
  gift_occasion: 'Gift & Occasion Concierge',
  technical_specification: 'Spec Verification',
  recommendation_explanation: 'Recommendation Reasoning',
  why_not_product: 'Filter Exclusion Audit',
  insufficient_evidence: 'Catalog Boundary',
  out_of_scope: 'Out of Scope',
  small_talk: 'Friendly Chat',
  greeting: 'Welcome',
  adversarial_security: 'Security Guardrail',
};

const SMALL_TALK_CHIPS = [
  'Laptops under ₹60k',
  'Running shoes',
  'Compare phones',
];

const QUICK_FOLLOWUPS = [
  'Compare the top two',
  'Cheaper than the first one',
  'Highest rated option',
  'What categories do you sell?',
  'What can you do?',
];

export const AssistantPage: React.FC<AssistantPageProps> = ({
  compareList,
  onToggleCompare,
  savedList = [],
  onToggleSave,
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [conversations, setConversations] = useState<any[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedTurnId, setCopiedTurnId] = useState<string | null>(null);
  const [activeConstraints, setActiveConstraints] = useState<Record<string, any>>({});
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const latestTurnRef = useRef<HTMLDivElement>(null);
  const isSendingRef = useRef(false);
  const prevTurnCountRef = useRef(0);

  const suggestedPrompts = [
    { tag: 'Laptops · ML', prompt: 'Suggest the best laptop under ₹80,000 for machine learning and programming.' },
    { tag: 'Footwear', prompt: 'Recommend comfortable running shoes under ₹11,000.' },
    { tag: 'Fashion', prompt: 'Show me the best winter jacket and cotton hoodie in Clothing.' },
    { tag: 'Room Decor', prompt: 'Suggest aesthetic room decor items under ₹7,000 like smart lamps or diffusers.' },
    { tag: 'Kitchen', prompt: 'Recommend tri-ply stainless steel or cast iron kitchen utensils for healthy cooking.' },
    { tag: 'Audio ANC', prompt: 'Which headphones are best for noise cancellation?' },
    { tag: 'Compare', prompt: 'Compare Galaxy S24 and OnePlus 12' },
    { tag: 'Gift Mode', prompt: 'Gift for my mom under ₹3,000.' },
    { tag: 'Catalog', prompt: 'What categories and types of products do you sell?' },
    { tag: 'Guide', prompt: 'What can you do & how do you work?' },
  ];

  const loadConversationList = async () => {
    try {
      const data = await chatService.getHistory();
      setConversations(data.conversations || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const initialQ = searchParams.get('q')?.trim();
    const timer = window.setTimeout(() => {
      loadConversationList();
      if (initialQ) {
        setSearchParams({}, { replace: true });
        handleSendMessage(initialQ);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    // Only scroll when a brand-new turn is added, and align to the TOP of the new turn inside the chat container
    // so product cards and top recommendations stay visible instead of jumping to the bottom on every streamed token.
    if (turns.length > prevTurnCountRef.current) {
      const container = messagesContainerRef.current;
      const target = latestTurnRef.current;
      if (container && target) {
        const offsetTop = target.offsetTop - container.offsetTop - 12;
        container.scrollTo({ top: Math.max(0, offsetTop), behavior: 'smooth' });
      }
    }
    prevTurnCountRef.current = turns.length;
  }, [turns.length]);

  const handleSelectConversation = async (convId: string) => {
    try {
      const data = await chatService.getHistory(convId);
      setActiveConversationId(data.conversation_id);
      setActiveConstraints(data.active_constraints || {});
      const loadedTurns: ChatTurn[] = (data.messages || []).map((m: any) => ({
        id: String(m.id),
        role: m.role,
        content: m.content,
        recommended_products: m.recommended_products || [],
        citations: m.citations || [],
        intent: m.retrieval_metadata?.intent,
        constraints: m.retrieval_metadata?.constraints,
        rewritten_query: m.retrieval_metadata?.rewritten_query,
        comparison_table: m.retrieval_metadata?.comparison_table,
        latency_ms: m.retrieval_metadata?.latency_ms,
        llm_provider: m.retrieval_metadata?.llm_provider,
        confidence_score: m.confidence_score,
        grounding_verified: true,
      }));
      setTurns(loadedTurns);
    } catch {
      // ignore
    }
  };

  const handleNewConversation = () => {
    setActiveConversationId(null);
    setTurns([]);
    setActiveConstraints({});
  };

  const handleDeleteConversation = async (convId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await chatService.deleteConversation(convId);
      if (activeConversationId === convId) {
        handleNewConversation();
      }
      loadConversationList();
    } catch {
      // ignore
    }
  };

  const handleSendMessage = async (textOverride?: string) => {
    const msg = (textOverride ?? input).trim();
    if (!msg || loading || isSendingRef.current) return;
    isSendingRef.current = true;
    if (!textOverride) setInput('');

    const userTurn: ChatTurn = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: msg,
    };
    const streamId = `assistant-${Date.now()}`;
    const toAssistantTurn = (res: Partial<ChatResponseData>, contentText: string): ChatTurn => ({
      id: streamId,
      role: 'assistant',
      content: contentText,
      recommended_products: res.recommended_products,
      comparison_table: res.comparison_table,
      citations: res.citations,
      intent: res.intent,
      constraints: res.extracted_constraints,
      rewritten_query: res.rewritten_query,
      confidence_score: res.confidence_score,
      grounding_verified: res.grounding_verified,
      security_status: res.security_status,
      latency_ms: res.latency_ms,
      llm_provider: res.llm_provider,
    });

    setTurns((prev) => [...prev, userTurn]);
    setLoading(true);

    let streamTurnInserted = false;
    let streamDone = false;
    try {
      await chatService.streamMessage(msg, activeConversationId, {
        onMetadata: (meta) => {
          streamTurnInserted = true;
          setActiveConversationId(meta.conversation_id);
          setActiveConstraints(meta.extracted_constraints || {});
          setTurns((prev) => [...prev, toAssistantTurn(meta, '')]);
        },
        onToken: (tok) => {
          if (!streamTurnInserted) {
            streamTurnInserted = true;
            setTurns((prev) => [...prev, { id: streamId, role: 'assistant', content: tok }]);
          } else {
            setTurns((prev) =>
              prev.map((t) => (t.id === streamId ? { ...t, content: t.content + tok } : t)),
            );
          }
        },
        onDone: () => {
          streamDone = true;
        },
      });
      loadConversationList();
    } catch {
      if (streamDone) {
        loadConversationList();
        return;
      }
      if (streamTurnInserted) {
        setTurns((prev) => prev.filter((t) => t.id !== streamId));
      }
      try {
        const res: ChatResponseData = await chatService.sendMessage(msg, activeConversationId);
        setActiveConversationId(res.conversation_id);
        setActiveConstraints(res.extracted_constraints || {});
        setTurns((prev) => [...prev, toAssistantTurn(res, res.answer)]);
        loadConversationList();
      } catch {
        // Brief automatic retry for transient backend hiccups or restarts
        await new Promise((r) => window.setTimeout(r, 650));
        try {
          const retryRes: ChatResponseData = await chatService.sendMessage(msg, activeConversationId);
          setActiveConversationId(retryRes.conversation_id);
          setActiveConstraints(retryRes.extracted_constraints || {});
          setTurns((prev) => [...prev, toAssistantTurn(retryRes, retryRes.answer)]);
          loadConversationList();
        } catch (err: any) {
          setTurns((prev) => [
            ...prev,
            {
              id: `err-${Date.now()}`,
              role: 'assistant',
              content:
                err?.response?.data?.detail ||
                'Unable to reach the ShopMind AI shopping assistant. Please click Retry below.',
              retryPrompt: msg,
            },
          ]);
        }
      }
    } finally {
      isSendingRef.current = false;
      setLoading(false);
    }
  };

  const handleFeedback = (turnId: string, vote: 'up' | 'down') => {
    setTurns((prev) => prev.map((t) => (t.id === turnId ? { ...t, feedback: vote } : t)));
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Sidebar: Chat History & Active Constraints */}
      <aside className="space-y-4 lg:col-span-3">
        <div className="commerce-panel p-4">
          <button
            onClick={handleNewConversation}
            className="mb-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:brightness-105"
          >
            <PlusCircle className="h-4 w-4" />
            New Shopping Session
          </button>

          <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Recent Conversations ({conversations.length})
          </div>
          <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
            {conversations.length === 0 ? (
              <p className="py-3 text-xs text-slate-400">No saved conversations yet.</p>
            ) : (
              conversations.map((c) => (
                <div
                  key={c.conversation_id}
                  onClick={() => handleSelectConversation(c.conversation_id)}
                  className={`group flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-xs transition ${
                    activeConversationId === c.conversation_id
                      ? 'border border-orange-200 bg-orange-50 text-orange-900 font-semibold'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="truncate pr-2">{c.title}</span>
                  <button
                    onClick={(e) => handleDeleteConversation(c.conversation_id, e)}
                    title="Delete Conversation"
                    className="opacity-60 hover:text-rose-600 hover:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Active Extracted Constraints Panel */}
        <div className="commerce-panel p-4">
          <div className="mb-2.5 flex items-center gap-2 text-xs font-bold text-orange-700">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Conversation State Constraints
          </div>
          {Object.keys(activeConstraints).length === 0 ? (
            <p className="text-xs text-slate-500">
              Ask a shopping question to see dynamically extracted budget, category, brand, and spec filters preserved across turns.
            </p>
          ) : (
            <div className="space-y-1.5 text-xs">
              {Object.entries(activeConstraints).map(([k, v]) => (
                <div
                  key={k}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5"
                >
                  <span className="font-medium capitalize text-slate-500">{k.replace(/_/g, ' ')}:</span>
                  <span className="font-bold text-teal-700">
                    {Array.isArray(v) ? v.join(', ') : String(v)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Suggested Shopping Prompts */}
        <div className="commerce-panel p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900">Quick Shopping Prompts</span>
            <span className="rounded-full bg-orange-50 px-2 py-0.5 text-[10px] font-bold text-orange-700">
              {suggestedPrompts.length} Ready
            </span>
          </div>
          <div className="space-y-1.5">
            {suggestedPrompts.map((item) => (
              <button
                key={item.prompt}
                type="button"
                disabled={loading}
                onClick={() => handleSendMessage(item.prompt)}
                className="group w-full rounded-xl border border-slate-200 bg-slate-50/80 p-2.5 text-left transition hover:border-orange-300 hover:bg-orange-50/60 disabled:opacity-50"
              >
                <div className="mb-1 flex items-center justify-between">
                  <span className="rounded-md bg-white px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-orange-700 ring-1 ring-orange-200/80">
                    {item.tag}
                  </span>
                  <ArrowRight className="h-3 w-3 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-orange-600" />
                </div>
                <div className="text-[11px] leading-snug text-slate-700 group-hover:text-slate-950">
                  {item.prompt}
                </div>
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Main Conversational Interface */}
      <div className="commerce-panel flex flex-col lg:col-span-9 min-h-[75vh]">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-orange-200 bg-orange-50 text-orange-600">
              <Bot className="h-4 w-4" />
            </div>
            <div>
              <h1 className="font-display text-sm font-bold text-slate-900">ShopMind AI Shopping Concierge</h1>
              <p className="text-[11px] text-slate-500">
                Verified Catalog Specs • Real-Time Price & Feature Matching • Single-Winner Verdict
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {turns.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const md = turns
                    .map((t) => `## ${t.role === 'user' ? 'You' : 'ShopMind AI'}\n\n${t.content}`)
                    .join('\n\n---\n\n');
                  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `shopmind-chat-${activeConversationId || 'session'}.md`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-orange-300 hover:text-orange-700"
              >
                <Download className="h-3.5 w-3.5 text-teal-600" />
                Export .md
              </button>
            )}
            {activeConversationId && (
              <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-mono text-slate-500">
                Session: {activeConversationId}
              </span>
            )}
          </div>
        </div>

        {/* Messages Stream */}
        <div ref={messagesContainerRef} className="relative flex-1 space-y-6 overflow-y-auto p-5 max-h-[65vh]">
          {turns.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.38 }}
              className="mx-auto my-4 max-w-3xl text-center"
            >
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-orange-200 bg-gradient-to-br from-orange-50 to-amber-50 text-orange-600 shadow-sm">
                <Bot className="h-7 w-7" />
              </div>
              <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[#131921] px-3 py-1 text-[10px] font-bold text-amber-300">
                <Sparkles className="h-3 w-3 text-amber-400" />
                Grounded Catalog Concierge • Multi-Turn Memory • Zero Hallucinations
              </div>
              <h2 className="font-display mb-2 text-2xl font-extrabold text-slate-900">
                How Can I Help You Shop Today?
              </h2>
              <p className="mx-auto mb-6 max-w-xl text-xs leading-relaxed text-slate-500">
                Ask for product matches by budget, exclusions (&ldquo;not ASUS&rdquo;), gifts, side-by-side comparisons, catalog departments, or concierge capabilities.
              </p>
              <div className="grid grid-cols-1 gap-3 text-left sm:grid-cols-2 lg:grid-cols-3">
                {[
                  {
                    title: 'ML & Coding Laptops',
                    sub: 'Best laptop under ₹80,000 for machine learning and programming.',
                    icon: Laptop,
                    badge: 'bg-orange-50 text-orange-600 border-orange-200',
                  },
                  {
                    title: 'Noise Cancelling Audio',
                    sub: 'Which headphones are best for noise cancellation?',
                    icon: Headphones,
                    badge: 'bg-indigo-50 text-indigo-600 border-indigo-200',
                  },
                  {
                    title: 'Head-to-Head Compare',
                    sub: 'Compare Galaxy S24 and OnePlus 12',
                    icon: ArrowLeftRight,
                    badge: 'bg-teal-50 text-teal-600 border-teal-200',
                  },
                  {
                    title: 'Gift & Occasion Concierge',
                    sub: 'Gift for my mom under ₹3,000.',
                    icon: Gift,
                    badge: 'bg-rose-50 text-rose-600 border-rose-200',
                  },
                  {
                    title: 'Browse Store Departments',
                    sub: 'What categories and types of products do you sell?',
                    icon: LayoutGrid,
                    badge: 'bg-emerald-50 text-emerald-600 border-emerald-200',
                  },
                  {
                    title: 'Assistant Capabilities',
                    sub: 'What can you do & how do you work?',
                    icon: HelpCircle,
                    badge: 'bg-amber-50 text-amber-700 border-amber-200',
                  },
                ].map((card, idx) => {
                  const CardIcon = card.icon;
                  return (
                    <motion.button
                      key={card.title}
                      type="button"
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      whileHover={{ y: -3, scale: 1.01 }}
                      transition={{ duration: 0.25, delay: idx * 0.04 }}
                      onClick={() => handleSendMessage(card.sub)}
                      className="group rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-orange-300 hover:bg-orange-50/40 hover:shadow-md"
                    >
                      <div className="mb-2 flex items-center justify-between">
                        <span className={`flex h-8 w-8 items-center justify-center rounded-xl border ${card.badge}`}>
                          <CardIcon className="h-4 w-4" />
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-orange-600" />
                      </div>
                      <div className="font-display text-xs font-bold text-slate-900 group-hover:text-orange-700">
                        {card.title}
                      </div>
                      <div className="mt-1 text-[11px] leading-relaxed text-slate-500">{card.sub}</div>
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          ) : (
            turns.map((turn, idx) => (
              <motion.div
                key={turn.id}
                ref={idx === turns.length - 1 ? latestTurnRef : undefined}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24 }}
                className={`flex flex-col ${turn.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-4xl rounded-2xl p-4 ${
                    turn.role === 'user'
                      ? 'bg-[#131921] text-white shadow-md'
                      : 'w-full border border-slate-200 bg-slate-50/60 text-slate-900'
                  }`}
                >
                  {/* Security & RAG Telemetry Badges for Assistant */}
                  {turn.role === 'assistant' && (
                    <div className="mb-3 flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2.5 text-[11px]">
                      {turn.security_status && !turn.security_status.safe ? (
                        <span className="flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 font-bold text-rose-700 border border-rose-200">
                          <ShieldAlert className="h-3.5 w-3.5" />
                          Security Block ({turn.security_status.risk_category})
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700 border border-emerald-200">
                          <BadgeCheck className="h-3.5 w-3.5" />
                          Safe Query
                        </span>
                      )}

                      {turn.grounding_verified !== undefined && turn.intent !== 'small_talk' && (
                        <span className="flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 font-semibold text-teal-800 border border-teal-200">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Verified Catalog Data
                        </span>
                      )}

                      {turn.intent && (
                        <span className="rounded-full bg-orange-50 px-2.5 py-0.5 font-semibold text-orange-800 border border-orange-200">
                          {INTENT_LABELS[turn.intent] || turn.intent}
                        </span>
                      )}

                      {turn.confidence_score !== undefined && turn.intent !== 'small_talk' && (
                        <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 font-semibold text-slate-700">
                          Evidence Confidence: {(turn.confidence_score * 100).toFixed(0)}%
                        </span>
                      )}

                      {turn.latency_ms !== undefined && (
                        <span className="flex items-center gap-1 text-slate-500">
                          <Clock className="h-3 w-3" /> {turn.latency_ms.toFixed(0)} ms
                        </span>
                      )}
                    </div>
                  )}

                  {/* 1st: Product Cards (Image First, All Product Info Below) */}
                  {turn.recommended_products && turn.recommended_products.length > 0 && (
                    <div className="mb-5">
                      <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                        <Layers className="h-3.5 w-3.5 text-orange-600" />
                        Recommended Products ({turn.recommended_products.length})
                      </div>
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        {turn.recommended_products.map((prod) => (
                          <ProductCard
                            key={prod.product_id}
                            product={prod}
                            showAllDetails
                            onSelectForCompare={onToggleCompare}
                            isCompared={compareList.includes(prod.product_id)}
                            onToggleSave={onToggleSave}
                            isSaved={savedList.includes(prod.product_id)}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 2nd: Inline Comparison Table when intent is product_comparison */}
                  {turn.comparison_table && turn.comparison_table.length >= 2 && (
                    <div className="mb-4 overflow-x-auto rounded-xl border border-slate-200 bg-white p-3">
                      <div className="mb-2 text-xs font-bold text-orange-700">
                        Structured Specification & Value Comparison Matrix
                      </div>
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-500">
                            <th className="py-2 pr-3">Product</th>
                            <th className="py-2 px-3">Price</th>
                            <th className="py-2 px-3">Rating</th>
                            <th className="py-2 px-3">Key Specs</th>
                            <th className="py-2 pl-3">Value Score</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {turn.comparison_table.map((row) => (
                            <tr key={row.product_id}>
                              <td className="py-2.5 pr-3 font-bold text-slate-900">
                                {row.name}{' '}
                                <span className="text-[11px] font-mono text-orange-600">({row.product_id})</span>
                              </td>
                              <td className="price-tabular py-2.5 px-3 font-bold text-emerald-700">
                                ₹{row.price.toLocaleString('en-IN')}
                              </td>
                              <td className="py-2.5 px-3 text-amber-600 font-semibold">
                                {row.rating}/5 ({row.review_count})
                              </td>
                              <td className="py-2.5 px-3 text-slate-600">
                                {Object.entries(row.specifications || {})
                                  .slice(0, 3)
                                  .map(([k, v]) => `${k}: ${v}`)
                                  .join(' | ')}
                              </td>
                              <td className="price-tabular py-2.5 pl-3 font-bold text-teal-700">
                                {row.value_for_money_score}/100
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* 3rd: Concise Final AI Verdict */}
                  {turn.role === 'user' ? (
                    <p className="text-sm font-medium leading-relaxed text-white">{turn.content}</p>
                  ) : turn.recommended_products && turn.recommended_products.length > 0 ? (
                    <div className="rounded-2xl border border-orange-200 border-l-4 border-l-orange-500 bg-gradient-to-br from-orange-50/60 via-white to-amber-50/35 p-4 shadow-sm">
                      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-orange-600 text-white shadow-sm">
                            <Award className="h-3.5 w-3.5" />
                          </span>
                          <span className="font-display text-xs font-extrabold uppercase tracking-wider text-orange-800">
                            ShopMind Concierge Verdict
                          </span>
                        </div>
                        {turn.recommended_products.length >= 2 && (
                          <button
                            type="button"
                            onClick={() => {
                              turn.recommended_products!.slice(0, 2).forEach((p) => {
                                if (!compareList.includes(p.product_id)) {
                                  onToggleCompare(p.product_id);
                                }
                              });
                            }}
                            className="rounded-lg border border-orange-200 bg-white px-2.5 py-1 text-[11px] font-bold text-orange-700 transition hover:bg-orange-50"
                          >
                            + Pin Top 2 to Compare
                          </button>
                        )}
                      </div>
                      <FormattedMarkdown content={turn.content} />
                      {loading && idx === turns.length - 1 && (
                        <span className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-orange-600">
                          <span className="h-2 w-2 animate-ping rounded-full bg-orange-500" />
                          Streaming verified verdict...
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                      <FormattedMarkdown content={turn.content} />
                      {turn.intent === 'small_talk' && !loading && (
                        <div className="mt-3 flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Quick actions:
                          </span>
                          {SMALL_TALK_CHIPS.map((chip) => (
                            <button
                              key={chip}
                              type="button"
                              onClick={() => handleSendMessage(chip)}
                              className="rounded-full border border-orange-200 bg-orange-50/70 px-3 py-1 text-[11px] font-semibold text-orange-800 transition hover:bg-orange-100"
                            >
                              {chip}
                            </button>
                          ))}
                        </div>
                      )}
                      {turn.retryPrompt && !loading && (
                        <button
                          type="button"
                          onClick={() => handleSendMessage(turn.retryPrompt)}
                          className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-orange-600 to-amber-500 px-3 py-1.5 text-[11px] font-bold text-white shadow-sm hover:brightness-105"
                        >
                          Retry Prompt
                        </button>
                      )}
                      {loading && idx === turns.length - 1 && (
                        <span className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-orange-600">
                          <span className="h-2 w-2 animate-ping rounded-full bg-orange-500" />
                          Streaming response...
                        </span>
                      )}
                    </div>
                  )}

                  {/* Assistant Footer: Provider & Feedback Buttons */}
                  {turn.role === 'assistant' && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2.5 text-[11px] text-slate-500">
                      <span>
                        {turn.intent === 'small_talk'
                          ? 'ShopMind Friendly Assistant'
                          : 'Verified against ShopMind Catalog'}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(turn.content);
                            setCopiedTurnId(turn.id);
                            setTimeout(() => setCopiedTurnId(null), 1800);
                          }}
                          className="flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 transition hover:border-orange-300 hover:text-orange-700"
                        >
                          {copiedTurnId === turn.id ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-600" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" /> Copy
                            </>
                          )}
                        </button>
                        <span>Helpful?</span>
                        <button
                          onClick={() => handleFeedback(turn.id, 'up')}
                          className={`rounded p-1 ${
                            turn.feedback === 'up' ? 'bg-emerald-100 text-emerald-700' : 'hover:text-slate-900'
                          }`}
                        >
                          <ThumbsUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleFeedback(turn.id, 'down')}
                          className={`rounded p-1 ${
                            turn.feedback === 'down' ? 'bg-rose-100 text-rose-700' : 'hover:text-slate-900'
                          }`}
                        >
                          <ThumbsDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            ))
          )}

          {loading && (
            <div className="flex items-center gap-3 rounded-2xl border border-orange-200 bg-orange-50/70 p-4 text-xs font-medium text-orange-900">
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-orange-600 border-t-transparent" />
              Searching verified catalog, comparing specs & prices, and preparing recommendations...
            </div>
          )}
        </div>

        {/* Prompt Composer & Contextual Follow-Ups */}
        <div className="border-t border-slate-200 bg-slate-50/80 p-4 rounded-b-2xl space-y-2.5">
          {turns.length > 0 && !loading && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
                Follow up:
              </span>
              {QUICK_FOLLOWUPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleSendMessage(chip)}
                  className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-orange-300 hover:bg-orange-50 hover:text-orange-800"
                >
                  {chip}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
          >
            <div className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 shadow-sm focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-500/20">
              <Bot className="h-4 w-4 shrink-0 text-orange-600" />
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about products, budgets, comparisons, or follow up (e.g. 'not ASUS', 'cheaper')..."
                className="w-full bg-transparent text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="flex shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-r from-orange-600 to-amber-500 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:brightness-105 disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" />
                Ask Concierge
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
