const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '');
const TOKEN_KEY = 'library.token';
const GUEST_KEY = 'library.guestId';

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

// A random id per browser, sent as X-Guest-Id, so the server can keep a cart before login.
export function guestId() {
  let id = localStorage.getItem(GUEST_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(GUEST_KEY, id);
  }
  return id;
}

export function assetUrl(path) {
  return path ? `${API_URL}${path}` : null;
}

async function request(path, { method = 'GET', body, form, guest = false } = {}) {
  const headers = {};
  const token = tokenStore.get();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (guest) {
    headers['X-Guest-Id'] = guestId();
  }

  let payload = form;
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, { method, headers, body: payload });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Is the API running?');
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, data?.error?.message || `Request failed (${response.status})`, data?.error?.details);
  }
  return data;
}

function queryString(params) {
  const filled = Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '');
  return new URLSearchParams(filled).toString();
}

export const api = {
  register: (body) => request('/api/auth/register', { method: 'POST', body }),
  login: (body) => request('/api/auth/login', { method: 'POST', body }),
  me: () => request('/api/auth/me'),

  listBooks: (params) => request(`/api/books?${queryString(params)}`),
  getBook: (id) => request(`/api/books/${id}`),
  addBook: (form) => request('/api/books', { method: 'POST', form }),

  getCart: () => request('/api/cart', { guest: true }),
  addToCart: (body) => request('/api/cart/items', { method: 'POST', body, guest: true }),
  updateCartItem: (itemId, quantity) =>
    request(`/api/cart/items/${itemId}`, { method: 'PATCH', body: { quantity }, guest: true }),
  removeCartItem: (itemId) => request(`/api/cart/items/${itemId}`, { method: 'DELETE', guest: true }),
  mergeCart: () => request('/api/cart/merge', { method: 'POST', guest: true }),

  checkout: () => request('/api/orders', { method: 'POST' }),
  listOrders: () => request('/api/orders'),
  getOrder: (id) => request(`/api/orders/${id}`),
};
