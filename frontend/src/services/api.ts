import axios from 'axios';

const isLocalCustomPort =
  typeof window !== 'undefined' &&
  Boolean(window.location.port) &&
  !['5173', '4173', '80', '443'].includes(window.location.port);

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (isLocalCustomPort ? 'http://127.0.0.1:8000/api' : '/api');

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('shopmind_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function formatApiError(err: any, fallback = 'Request failed.'): string {
  const detail = err?.response?.data?.detail;
  if (typeof detail === 'string' && detail.trim()) {
    return detail;
  }
  if (Array.isArray(detail) && detail.length > 0) {
    return detail
      .map((item: any) => {
        if (typeof item === 'string') return item;
        const loc = Array.isArray(item?.loc) ? item.loc[item.loc.length - 1] : '';
        const msg = item?.msg || 'Invalid input';
        return loc && loc !== 'body' ? `${String(loc).replace('_', ' ')}: ${msg}` : msg;
      })
      .join(' • ');
  }
  return err?.response?.data?.message || err?.message || fallback;
}

export const authService = {
  login: async (email: string, password: string) => {
    const res = await api.post('/auth/login', { email: email.trim(), password });
    localStorage.setItem('shopmind_token', res.data.access_token);
    localStorage.setItem('shopmind_user', JSON.stringify(res.data.user));
    return res.data;
  },
  register: async (email: string, full_name: string, password: string) => {
    const res = await api.post('/auth/register', {
      email: email.trim(),
      full_name: full_name.trim(),
      password,
    });
    localStorage.setItem('shopmind_token', res.data.access_token);
    localStorage.setItem('shopmind_user', JSON.stringify(res.data.user));
    return res.data;
  },
  getMe: async () => {
    const res = await api.get('/auth/me');
    localStorage.setItem('shopmind_user', JSON.stringify(res.data));
    return res.data;
  },
  logout: () => {
    localStorage.removeItem('shopmind_token');
    localStorage.removeItem('shopmind_user');
  },
  getStoredUser: () => {
    try {
      const raw = localStorage.getItem('shopmind_user');
      const token = localStorage.getItem('shopmind_token');
      if (!raw || !token) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },
};

export const chatService = {
  sendMessage: async (message: string, conversation_id?: string | null) => {
    const res = await api.post('/chat', { message, conversation_id });
    return res.data;
  },
  streamMessage: async (
    message: string,
    conversation_id: string | null | undefined,
    handlers: {
      onMetadata?: (meta: any) => void;
      onToken?: (token: string) => void;
      onDone?: (payload: any) => void;
    },
  ) => {
    const token = localStorage.getItem('shopmind_token');
    const resp = await fetch(`${API_BASE_URL}/chat/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ message, conversation_id }),
    });
    if (!resp.ok || !resp.body) {
      throw new Error(`SSE stream failed with HTTP ${resp.status}`);
    }
    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let receivedDone = false;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split('\n\n');
      buffer = blocks.pop() || '';
      for (const block of blocks) {
        if (!block.trim()) continue;
        let eventName = 'message';
        let dataLine = '';
        for (const line of block.split('\n')) {
          if (line.startsWith('event:')) eventName = line.slice(6).trim();
          else if (line.startsWith('data:')) dataLine += line.slice(5).trim();
        }
        if (!dataLine) continue;
        const parsed = JSON.parse(dataLine);
        if (eventName === 'metadata') handlers.onMetadata?.(parsed);
        else if (eventName === 'token') handlers.onToken?.(parsed.token || '');
        else if (eventName === 'done') {
          receivedDone = true;
          handlers.onDone?.(parsed);
        }
      }
    }
    if (!receivedDone) {
      throw new Error('SSE stream terminated before completion event.');
    }
  },
  getHistory: async (conversation_id?: string) => {
    const res = await api.get('/chat/history', { params: conversation_id ? { conversation_id } : {} });
    return res.data;
  },
  deleteConversation: async (conversation_id: string) => {
    const res = await api.delete(`/chat/${conversation_id}`);
    return res.data;
  },
};

export const productService = {
  listProducts: async (params?: Record<string, any>) => {
    const res = await api.get('/products', { params });
    return res.data;
  },
  getProduct: async (productId: string) => {
    const res = await api.get(`/products/${productId}`);
    return res.data;
  },
  compareProducts: async (product_ids: string[], focus_criteria?: string[]) => {
    const res = await api.post('/products/compare', { product_ids, focus_criteria });
    return res.data;
  },
  compareExternalUrls: async (
    urls: string[],
    manual_snippets?: (string | null)[],
    focus_criteria?: string[],
  ) => {
    const res = await api.post('/products/compare-urls', {
      urls,
      manual_snippets,
      focus_criteria,
    });
    return res.data;
  },
  recommendProducts: async (payload: Record<string, any>) => {
    const res = await api.post('/products/recommend', payload);
    return res.data;
  },
};

export const ragService = {
  search: async (payload: Record<string, any>) => {
    const res = await api.post('/rag/search', payload);
    return res.data;
  },
  getStatus: async () => {
    const res = await api.get('/rag/status');
    return res.data;
  },
  reindex: async () => {
    const res = await api.post('/rag/reindex');
    return res.data;
  },
};

export const evaluationService = {
  runEvaluation: async (sample_size?: number) => {
    const res = await api.post('/evaluation/run', { sample_size });
    return res.data;
  },
  getLatestResults: async () => {
    const res = await api.get('/evaluation/results');
    return res.data;
  },
  getHistory: async () => {
    const res = await api.get('/evaluation/history');
    return res.data;
  },
  getReportDownloadUrl: (runId: string, format: 'json' | 'csv') => {
    return `${API_BASE_URL}/evaluation/report/${runId}?format=${format}`;
  },
};

export const wishlistService = {
  list: async () => {
    const res = await api.get('/wishlist');
    return res.data;
  },
  add: async (product_id: string, payload?: { notes?: string; target_price?: number | null }) => {
    const res = await api.post('/wishlist', { product_id, ...payload });
    return res.data;
  },
  remove: async (productId: string) => {
    const res = await api.delete(`/wishlist/${productId}`);
    return res.data;
  },
  setTargetPrice: async (productId: string, target_price: number | null) => {
    const res = await api.patch(`/wishlist/${productId}/target-price`, { target_price });
    return res.data;
  },
  getAlerts: async () => {
    const res = await api.get('/wishlist/alerts');
    return res.data;
  },
  checkAlerts: async () => {
    const res = await api.post('/wishlist/alerts/check');
    return res.data;
  },
  listSavedComparisons: async () => {
    const res = await api.get('/comparisons/saved');
    return res.data;
  },
  saveComparison: async (title: string, product_ids: string[], notes?: string) => {
    const res = await api.post('/comparisons/saved', { title, product_ids, notes });
    return res.data;
  },
  deleteSavedComparison: async (comparisonUid: string) => {
    const res = await api.delete(`/comparisons/saved/${comparisonUid}`);
    return res.data;
  },
};

export const securityService = {
  getStatus: async () => {
    const res = await api.get('/security/status');
    return res.data;
  },
  getEvents: async (limit = 50) => {
    const res = await api.get('/security/events', { params: { limit } });
    return res.data;
  },
  runSecurityTests: async () => {
    const res = await api.post('/security/test');
    return res.data;
  },
};

export const adminService = {
  uploadDataset: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await api.post('/admin/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },
  addManualProduct: async (payload: Record<string, any>) => {
    const res = await api.post('/admin/products', payload);
    return res.data;
  },
  getAnalytics: async () => {
    const res = await api.get('/admin/analytics');
    return res.data;
  },
  getSystemHealth: async () => {
    const res = await api.get('/admin/system-health');
    return res.data;
  },
  getMetrics: async () => {
    const res = await api.get('/metrics');
    return res.data;
  },
};

export const dataScienceService = {
  getInsights: async () => {
    const res = await api.get('/datascience/insights');
    return res.data;
  },
};
