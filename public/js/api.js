/* ═══════════════════════════════════════
   TradeFlow API Client
   ═══════════════════════════════════════ */

const BASE = '/api/v1';

function getToken() {
  return localStorage.getItem('tf_token');
}
function setToken(t) {
  localStorage.setItem('tf_token', t);
}
function clearToken() {
  localStorage.removeItem('tf_token');
  localStorage.removeItem('tf_user');
}

function getUser() {
  try { return JSON.parse(localStorage.getItem('tf_user') || 'null'); } catch { return null; }
}
function setUser(u) {
  localStorage.setItem('tf_user', JSON.stringify(u));
}

async function request(method, path, body, extraHeaders = {}) {
  const token = getToken();
  const headers = { 'Content-Type': 'application/json', ...extraHeaders };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error?.message || `HTTP ${res.status}`);
    err.code = data?.error?.code || 'UNKNOWN';
    err.status = res.status;
    throw err;
  }
  return data;
}

const api = {
  async register(email, password) {
    const data = await request('POST', '/auth/register', { email, password });
    setToken(data.token);
    setUser(data.user);
    return data;
  },

  async login(email, password) {
    const data = await request('POST', '/auth/login', { email, password });
    setToken(data.token);
    setUser(data.user);
    return data;
  },

  async getAccount() {
    return request('GET', '/account');
  },

  async getInstruments() {
    return request('GET', '/instruments');
  },

  async submitOrder(payload, idempotencyKey) {
    return request('POST', '/orders', payload, { 'Idempotency-Key': idempotencyKey });
  },

  async listOrders(limit = 50, cursor = null) {
    const params = new URLSearchParams({ limit });
    if (cursor) params.set('cursor', cursor);
    return request('GET', `/orders?${params}`);
  },

  async getOrder(orderId) {
    return request('GET', `/orders/${orderId}`);
  },

  async cancelOrder(orderId) {
    return request('POST', `/orders/${orderId}/cancel`);
  }
};
