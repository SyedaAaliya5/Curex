const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  getPharmacies: () => request('/pharmacies'),
  updatePharmacy: (id, payload) =>
    request(`/pharmacies/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  getMedicines: () => request('/medicines'),
  createMedicine: (payload) =>
    request('/medicines', { method: 'POST', body: JSON.stringify(payload) }),
  updateMedicine: (id, payload) =>
    request(`/medicines/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteMedicine: (id) => request(`/medicines/${id}`, { method: 'DELETE' }),

  getBasket: () => request('/basket'),
  addToBasket: (medicineId, quantity = 1) =>
    request('/basket/items', { method: 'POST', body: JSON.stringify({ medicineId, quantity }) }),
  updateBasketItem: (basketItemId, payload) =>
    request(`/basket/items/${basketItemId}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  removeFromBasket: (basketItemId) =>
    request(`/basket/items/${basketItemId}`, { method: 'DELETE' }),
  applyOptimization: () =>
    request('/basket/apply-optimization', { method: 'POST' }),

  getSettings: () => request('/settings'),
  updateSettings: (payload) =>
    request('/settings', { method: 'PATCH', body: JSON.stringify(payload) }),

  getOrders: () => request('/orders'),
  placeOrder: (payload) =>
    request('/orders', { method: 'POST', body: JSON.stringify(payload) }),
  updateOrderStatus: (orderId, status) =>
    request(`/orders/${orderId}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
};

export function subscribeToLiveEvents(onEvent) {
  const source = new EventSource(`${API_BASE}/events`);
  const handler = (eventName) => (e) => {
    let parsed = {};
    try {
      parsed = JSON.parse(e.data || '{}');
    } catch {
      parsed = {};
    }
    onEvent(eventName, parsed);
  };
  source.addEventListener('inventory_updated', handler('inventory_updated'));
  source.addEventListener('basket_updated', handler('basket_updated'));
  source.addEventListener('orders_updated', handler('orders_updated'));
  source.addEventListener('connected', handler('connected'));
  return () => source.close();
}
