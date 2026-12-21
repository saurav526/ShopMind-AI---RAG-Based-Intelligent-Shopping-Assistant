import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Bot,
  Home,
  ArrowLeftRight,
  BarChart3,
  ShieldAlert,
  Settings,
  FlaskConical,
  LogIn,
  LogOut,
  X,
  Lock,
  Menu,
  Heart,
  Bell,
  Search,
  ChevronDown,
  BadgeCheck,
  Eye,
  EyeOff,
} from 'lucide-react';
import { authService, formatApiError, wishlistService } from '../services/api';
import { PriceDropAlertData, User } from '../types';

interface NavbarProps {
  user: User | null;
  setUser: (u: User | null) => void;
  compareList: string[];
  savedCount?: number;
}

export const Navbar: React.FC<NavbarProps> = ({ user, setUser, compareList, savedCount = 0 }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [alerts, setAlerts] = useState<PriceDropAlertData[]>([]);
  const [showAlertsDropdown, setShowAlertsDropdown] = useState(false);
  const [showStudioMenu, setShowStudioMenu] = useState(false);
  const [headerQuery, setHeaderQuery] = useState('');
  const studioMenuRef = useRef<HTMLDivElement>(null);

  const loadPriceAlerts = async () => {
    if (!user) {
      setAlerts([]);
      return;
    }
    try {
      const res = await wishlistService.getAlerts();
      setAlerts(res.alerts || []);
    } catch {
      // ignore transient errors
    }
  };

  useEffect(() => {
    loadPriceAlerts();
    if (!user) return;
    const onRefresh = () => loadPriceAlerts();
    window.addEventListener('shopmind-alerts-updated', onRefresh);
    const timer = window.setInterval(loadPriceAlerts, 60000);
    return () => {
      window.removeEventListener('shopmind-alerts-updated', onRefresh);
      window.clearInterval(timer);
    };
  }, [user]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (studioMenuRef.current && !studioMenuRef.current.contains(e.target as Node)) {
        setShowStudioMenu(false);
      }
    };
    const handleOpenAuth = (e: Event) => {
      const custom = e as CustomEvent<{ mode?: 'login' | 'register' }>;
      setIsLogin(custom?.detail?.mode !== 'register');
      setAuthError('');
      setShowAuthModal(true);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('shopmind-open-auth', handleOpenAuth);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('shopmind-open-auth', handleOpenAuth);
    };
  }, []);

  const primaryShopNav = [
    { path: '/', label: 'Home', icon: Home },
    { path: '/explorer', label: 'Catalog', icon: ShoppingBag },
    { path: '/assistant', label: 'AI Concierge', icon: Bot },
    {
      path: '/compare',
      label: 'Compare',
      icon: ArrowLeftRight,
      badge: compareList.length > 0 ? compareList.length : undefined,
    },
    {
      path: '/wishlist',
      label: 'Wishlist',
      icon: Heart,
      badge: savedCount > 0 ? savedCount : undefined,
    },
  ];

  const studioOpsItems = [
    {
      path: '/evaluation',
      label: 'RAG Evaluation',
      desc: 'Precision, MRR & hallucination benchmark',
      icon: BarChart3,
    },
    {
      path: '/datascience',
      label: 'Data Science Lab',
      desc: '384D PCA manifold & bootstrap CI',
      icon: FlaskConical,
    },
    {
      path: '/security',
      label: 'OWASP Security',
      desc: 'Prompt injection & red-team audit',
      icon: ShieldAlert,
    },
    {
      path: '/admin',
      label: 'Admin Ops',
      desc: 'CSV/JSON ingestion, FAISS reindex & health',
      icon: Settings,
    },
  ];

  const isStudioActive = studioOpsItems.some((item) => location.pathname === item.path);

  const handleHeaderSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = headerQuery.trim();
    if (!trimmed) {
      navigate('/explorer');
      return;
    }
    navigate(`/explorer?search=${encodeURIComponent(trimmed)}`);
  };

  const handleAskAIQuick = () => {
    const trimmed = headerQuery.trim();
    if (!trimmed) {
      navigate('/assistant');
      return;
    }
    navigate(`/assistant?q=${encodeURIComponent(trimmed)}`);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const trimmedEmail = email.trim();
    const trimmedName = fullName.trim();
    if (!trimmedEmail) {
      setAuthError('Please enter your email address.');
      return;
    }
    if (!isLogin) {
      if (trimmedName.length < 2) {
        setAuthError('Full name must be at least 2 characters.');
        return;
      }
      if (password.length < 8) {
        setAuthError('Password must be at least 8 characters long.');
        return;
      }
    }
    setLoading(true);
    try {
      const data = isLogin
        ? await authService.login(trimmedEmail, password)
        : await authService.register(trimmedEmail, trimmedName, password);
      setUser(data.user);
      setPassword('');
      setAuthError('');
      setShowAuthModal(false);
    } catch (err: any) {
      setAuthError(formatApiError(err, 'Authentication failed. Please check your credentials and try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Storefront Trust Announcement Strip */}
      <div className="bg-[#0D1117] px-4 py-1.5 text-[11px] text-slate-300 border-b border-slate-800">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 sm:px-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
              <BadgeCheck className="h-3 w-3" /> Verified Storefront
            </span>
            <span className="text-slate-300">
              115+ grounded catalog products across 11 departments • Live INR price-drop alerts
            </span>
          </div>
          <div className="hidden md:flex items-center gap-4 text-[11px] text-slate-400">
            <Link to="/compare" className="hover:text-amber-300 transition">
              Compare Any Store URL
            </Link>
            <span className="text-slate-700">•</span>
            <Link to="/evaluation" className="hover:text-amber-300 transition">
              Live Quality Benchmark
            </Link>
          </div>
        </div>
      </div>

      {/* Main E-Commerce Navigation Header (Amazon / Flipkart Dark Graphite) */}
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-[#131921] text-white shadow-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand Logo */}
          <Link to="/" className="flex shrink-0 items-center gap-2 group">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 shadow-lg shadow-orange-600/30 transition group-hover:scale-105">
              <ShoppingBag className="h-4 w-4 text-white" />
            </div>
            <div>
              <span className="font-display block whitespace-nowrap text-base font-extrabold tracking-tight text-white sm:text-lg">
                ShopMind<span className="text-amber-400">AI</span>
              </span>
              <span className="hidden 2xl:block whitespace-nowrap text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                Smart Retail Store
              </span>
            </div>
          </Link>

          {/* Primary Shopper Navigation */}
          <nav className="hidden lg:flex shrink-0 items-center gap-0.5 xl:gap-1">
            {primaryShopNav.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`relative flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-1.5 xl:px-2.5 xl:py-2 text-xs font-semibold transition-all ${
                    active
                      ? 'bg-[#232F3E] text-amber-300 border border-amber-400/40'
                      : 'text-slate-200 hover:bg-[#232F3E] hover:text-white'
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-amber-400' : 'text-slate-300'}`} />
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="ml-0.5 rounded-full bg-orange-600 px-1.5 py-0.2 text-[10px] font-bold text-white">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}

            {/* AI Studio & Ops Dropdown */}
            <div ref={studioMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setShowStudioMenu((prev) => !prev)}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-1.5 xl:px-2.5 xl:py-2 text-xs font-semibold transition-all ${
                  isStudioActive || showStudioMenu
                    ? 'border border-teal-400/40 bg-[#232F3E] text-teal-300'
                    : 'text-slate-300 hover:bg-[#232F3E] hover:text-white'
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5 text-teal-400" />
                <span>AI Studio</span>
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showStudioMenu ? 'rotate-180' : ''}`} />
              </button>

              {showStudioMenu && (
                <div className="absolute left-0 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-2 text-slate-900 shadow-2xl z-50">
                  <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Evaluation, Security & Ops
                  </div>
                  <div className="space-y-1">
                    {studioOpsItems.map((op) => {
                      const OpIcon = op.icon;
                      const active = location.pathname === op.path;
                      return (
                        <Link
                          key={op.path}
                          to={op.path}
                          onClick={() => setShowStudioMenu(false)}
                          className={`flex items-start gap-2.5 rounded-xl p-2.5 transition ${
                            active
                              ? 'border border-orange-200 bg-orange-50 text-orange-950'
                              : 'hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <OpIcon className={`mt-0.5 h-4 w-4 shrink-0 ${active ? 'text-orange-600' : 'text-teal-600'}`} />
                          <div>
                            <div className="text-xs font-bold text-slate-900">{op.label}</div>
                            <div className="text-[11px] text-slate-500">{op.desc}</div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </nav>

          {/* Compact White E-Commerce Search Box (Desktop XL+) */}
          <form
            onSubmit={handleHeaderSearch}
            className="hidden xl:flex flex-1 min-w-[170px] max-w-[220px] items-center overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200 focus-within:ring-2 focus-within:ring-orange-500"
          >
            <Search className="ml-2.5 mr-1.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <input
              type="text"
              value={headerQuery}
              onChange={(e) => setHeaderQuery(e.target.value)}
              placeholder="Search products..."
              className="min-w-0 flex-1 bg-transparent py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none"
            />
            {headerQuery.trim() && (
              <button
                type="button"
                onClick={handleAskAIQuick}
                title="Ask AI Concierge instead"
                className="mx-1 shrink-0 rounded-md bg-teal-50 px-1.5 py-0.5 text-[10px] font-bold text-teal-700 hover:bg-teal-600 hover:text-white transition"
              >
                AI
              </button>
            )}
            <button
              type="submit"
              aria-label="Search store"
              className="shrink-0 bg-orange-600 px-2.5 py-2 text-white hover:bg-orange-500 transition"
            >
              <Search className="h-3.5 w-3.5" />
            </button>
          </form>

          {/* Auth Status, Notifications & Mobile Toggle */}
          <div className="flex shrink-0 items-center gap-2">
            {user && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowAlertsDropdown((prev) => !prev)}
                  title="Price-Drop Notifications"
                  className="relative flex items-center justify-center rounded-xl border border-slate-700 bg-[#232F3E] p-2 text-slate-200 transition hover:border-amber-400 hover:text-amber-300"
                >
                  <Bell className="h-4 w-4" />
                  {alerts.length > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-500 px-1 text-[10px] font-extrabold text-slate-950">
                      {alerts.length}
                    </span>
                  )}
                </button>
                {showAlertsDropdown && (
                  <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-3 text-slate-900 shadow-2xl z-50">
                    <div className="mb-2 flex items-center justify-between text-xs font-bold text-slate-900">
                      <span>Price-Drop Alerts ({alerts.length})</span>
                      <Link
                        to="/wishlist"
                        onClick={() => setShowAlertsDropdown(false)}
                        className="text-[11px] font-semibold text-orange-600 hover:text-orange-700"
                      >
                        Manage
                      </Link>
                    </div>
                    {alerts.length === 0 ? (
                      <p className="py-3 text-center text-[11px] text-slate-500">
                        No triggered price drops yet. Set target prices in Wishlist.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-60 overflow-y-auto">
                        {alerts.map((a) => (
                          <Link
                            key={a.product_id}
                            to="/wishlist"
                            onClick={() => setShowAlertsDropdown(false)}
                            className="block rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-[11px] hover:border-emerald-400"
                          >
                            <div className="font-bold text-emerald-900 truncate">{a.product_name}</div>
                            <div className="mt-0.5 text-slate-700">
                              Now <strong>₹{a.current_price.toLocaleString('en-IN')}</strong> (Target: ₹
                              {a.target_price.toLocaleString('en-IN')})
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {user ? (
              <div className="flex items-center gap-2">
                <div className="hidden md:flex flex-col items-end max-w-[130px]">
                  <span className="truncate w-full text-right text-xs font-bold text-white">{user.full_name}</span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                    {user.role}
                  </span>
                </div>
                <button
                  onClick={() => {
                    authService.logout();
                    setUser(null);
                  }}
                  title={`Signed in as ${user.full_name} (${user.role})`}
                  className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-700 bg-[#232F3E] px-2.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-rose-400 hover:text-rose-300"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                onClick={() => {
                  setAuthError('');
                  setShowAuthModal(true);
                }}
                className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-orange-950/30 transition hover:brightness-110"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign In
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="flex lg:hidden items-center justify-center rounded-xl border border-slate-700 bg-[#232F3E] p-2 text-slate-200 hover:border-amber-400 hover:text-white"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet collapsible navigation drawer */}
        {mobileMenuOpen && (
          <div className="space-y-3 border-t border-slate-800 bg-[#1A222D] px-4 py-3 lg:hidden">
            <form onSubmit={handleHeaderSearch} className="flex items-center gap-2">
              <div className="flex flex-1 items-center rounded-xl bg-white px-3 py-2">
                <Search className="mr-2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={headerQuery}
                  onChange={(e) => setHeaderQuery(e.target.value)}
                  placeholder="Search catalog products..."
                  className="w-full bg-transparent text-xs text-slate-900 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl bg-orange-600 px-3 py-2 text-xs font-bold text-white"
              >
                Search
              </button>
            </form>

            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
              {[...primaryShopNav, ...studioOpsItems].map((item) => {
                const Icon = item.icon;
                const active = location.pathname === item.path;
                const badge = 'badge' in item ? item.badge : undefined;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2 text-xs font-semibold ${
                      active
                        ? 'bg-[#232F3E] text-amber-300 border border-amber-400/40'
                        : 'text-slate-300 hover:bg-[#232F3E] hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{item.label}</span>
                    {badge !== undefined && (
                      <span className="ml-auto rounded-full bg-orange-600 px-1.5 py-0.2 text-[10px] font-bold text-white">
                        {badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </header>

      {/* Authentication Modal (Crisp Commerce Card) */}
      {showAuthModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl">
            <button
              onClick={() => setShowAuthModal(false)}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mb-4 flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-orange-600 border border-orange-200">
                <Lock className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  {isLogin ? 'Sign In to ShopMind AI' : 'Create ShopMind Account'}
                </h2>
                <p className="text-xs text-slate-500">
                  One account for your wishlist, price alerts & saved comparisons
                </p>
              </div>
            </div>

            {authError && (
              <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
                {authError}
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-3.5">
              {!isLogin && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Full Name</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your full name"
                    autoComplete="name"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={isLogin ? 1 : 8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={isLogin ? 'Enter your password' : 'Minimum 8 characters'}
                    autoComplete={isLogin ? 'current-password' : 'new-password'}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {!isLogin && (
                  <p className="mt-1 text-[11px] text-slate-500">
                    Use at least 8 characters.
                  </p>
                )}
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 py-2.5 text-sm font-bold text-white shadow-md transition hover:brightness-105 disabled:opacity-50"
              >
                {loading ? 'Please wait...' : isLogin ? 'Sign In' : 'Create Account'}
              </button>
            </form>

            <div className="mt-4 text-center text-xs text-slate-500">
              {isLogin ? "Don't have an account?" : 'Already have an account?'}{' '}
              <button
                type="button"
                onClick={() => {
                  setIsLogin(!isLogin);
                  setAuthError('');
                }}
                className="font-bold text-orange-600 hover:underline"
              >
                {isLogin ? 'Create one' : 'Sign In'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
