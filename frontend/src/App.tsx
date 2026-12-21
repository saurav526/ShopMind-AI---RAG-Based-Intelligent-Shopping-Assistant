import React, { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { CompareDock } from './components/CompareDock';
import { authService, wishlistService } from './services/api';
import { User } from './types';

const LandingPage = lazy(() => import('./pages/LandingPage').then((m) => ({ default: m.LandingPage })));
const AssistantPage = lazy(() => import('./pages/AssistantPage').then((m) => ({ default: m.AssistantPage })));
const ExplorerPage = lazy(() => import('./pages/ExplorerPage').then((m) => ({ default: m.ExplorerPage })));
const ComparisonPage = lazy(() => import('./pages/ComparisonPage').then((m) => ({ default: m.ComparisonPage })));
const WishlistPage = lazy(() => import('./pages/WishlistPage').then((m) => ({ default: m.WishlistPage })));
const EvaluationPage = lazy(() => import('./pages/EvaluationPage').then((m) => ({ default: m.EvaluationPage })));
const DataSciencePage = lazy(() => import('./pages/DataSciencePage').then((m) => ({ default: m.DataSciencePage })));
const SecurityPage = lazy(() => import('./pages/SecurityPage').then((m) => ({ default: m.SecurityPage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));

const PageLoader: React.FC = () => (
  <div className="space-y-4 py-10">
    <div className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white" />
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <div className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      <div className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      <div className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white" />
    </div>
  </div>
);

export const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(() => authService.getStoredUser());
  const [compareList, setCompareList] = useState<string[]>(['PROD-LAP-001', 'PROD-LAP-002']);
  const [savedList, setSavedList] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('shopmind_saved');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const handleToggleSave = async (productId: string) => {
    const alreadySaved = savedList.includes(productId);
    setSavedList((prev) => {
      const next = alreadySaved ? prev.filter((id) => id !== productId) : [...prev, productId];
      try {
        localStorage.setItem('shopmind_saved', JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
    if (user) {
      try {
        if (alreadySaved) {
          await wishlistService.remove(productId);
        } else {
          await wishlistService.add(productId);
        }
        window.dispatchEvent(new Event('shopmind-alerts-updated'));
      } catch {
        // preserve local state even if backend call fails transiently
      }
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('shopmind_token');
    if (!token) {
      setUser(null);
      return;
    }
    authService
      .getMe()
      .then((me) => setUser(me))
      .catch((err) => {
        if (err?.response?.status === 401) {
          authService.logout();
          setUser(null);
        }
      });
  }, []);

  useEffect(() => {
    if (!user) return;
    wishlistService
      .list()
      .then((res) => {
        const remoteIds: string[] = (res.items || []).map((i: any) => i.product_id);
        setSavedList(remoteIds);
        localStorage.setItem('shopmind_saved', JSON.stringify(remoteIds));
      })
      .catch(() => {});
  }, [user]);

  const handleToggleCompare = (productId: string) => {
    setCompareList((prev) => {
      if (prev.includes(productId)) {
        return prev.filter((id) => id !== productId);
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), productId];
      }
      return [...prev, productId];
    });
  };

  return (
    <BrowserRouter>
      <div className="flex min-h-screen flex-col text-slate-900">
        <Navbar user={user} setUser={setUser} compareList={compareList} savedCount={savedList.length} />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 sm:px-6">
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route
                path="/"
                element={
                  <LandingPage
                    compareList={compareList}
                    onToggleCompare={handleToggleCompare}
                    savedList={savedList}
                    onToggleSave={handleToggleSave}
                  />
                }
              />
              <Route
                path="/assistant"
                element={
                  <AssistantPage
                    compareList={compareList}
                    onToggleCompare={handleToggleCompare}
                    savedList={savedList}
                    onToggleSave={handleToggleSave}
                  />
                }
              />
              <Route
                path="/explorer"
                element={
                  <ExplorerPage
                    compareList={compareList}
                    onToggleCompare={handleToggleCompare}
                    savedList={savedList}
                    onToggleSave={handleToggleSave}
                    onClearSaved={() => {
                      setSavedList([]);
                      localStorage.removeItem('shopmind_saved');
                    }}
                  />
                }
              />
              <Route
                path="/compare"
                element={
                  <ComparisonPage
                    compareList={compareList}
                    setCompareList={setCompareList}
                  />
                }
              />
              <Route
                path="/wishlist"
                element={
                  <WishlistPage
                    user={user}
                    savedList={savedList}
                    onToggleSave={handleToggleSave}
                    compareList={compareList}
                    onToggleCompare={handleToggleCompare}
                    setCompareList={setCompareList}
                  />
                }
              />
              <Route path="/evaluation" element={<EvaluationPage />} />
              <Route path="/datascience" element={<DataSciencePage />} />
              <Route path="/security" element={<SecurityPage />} />
              <Route path="/admin" element={<AdminPage user={user} />} />
            </Routes>
          </Suspense>
        </main>
        <CompareDock
          compareList={compareList}
          onToggleCompare={handleToggleCompare}
          onClearCompare={() => setCompareList([])}
        />
        <Footer />
      </div>
    </BrowserRouter>
  );
};

export default App;
