const API = {
  async request(path, options = {}) {
    const res = await fetch(path, {
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || 'Request failed');
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  },

  getProducts(params = '') {
    return this.request(`/products${params ? '?' + params : ''}`);
  },

  getProduct(id) {
    return this.request(`/products/${id}`);
  },

  getCart() {
    return this.request('/cart');
  },

  addToCart(productId, qty = 1) {
    return this.request('/cart', {
      method: 'POST',
      body: JSON.stringify({ product_id: productId, qty }),
    });
  },

  updateCart(cartId, qty) {
    return this.request(`/cart/${cartId}`, {
      method: 'PUT',
      body: JSON.stringify({ qty }),
    });
  },

  deleteCart(cartId) {
    return this.request(`/cart/${cartId}`, { method: 'DELETE' });
  },

  createOrder(payload) {
    return this.request('/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getOrderHistory() {
    return this.request('/orders/history');
  },

  createWorkerBooking(payload) {
    return this.request('/worker', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getWorkerHistory() {
    return this.request('/worker/history');
  },

  submitReview(payload) {
    return this.request('/review', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getMe() {
    return this.request('/me');
  },

  login() {
    window.location.href = '/login/google';
  },

  logout() {
    return this.request('/logout');
  },
};

let _productCache = null;

async function loadProductMap() {
  if (_productCache) return _productCache;
  const { products } = await API.getProducts();
  _productCache = {};
  products.forEach(p => { _productCache[p.name] = p; });
  return _productCache;
}

async function getProductIdByName(name) {
  const map = await loadProductMap();
  const p = map[name];
  return p ? p.id : null;
}

function formatRp(num) {
  return 'Rp. ' + num.toLocaleString('id-ID');
}

async function updateCartBadge() {
  try {
    const { total_qty } = await API.getCart();
    document.querySelectorAll('.cart-icon-btn').forEach(btn => {
      let badge = btn.querySelector('.cart-badge');
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'cart-badge';
        badge.style.cssText = `
          position:absolute; top:-6px; right:-6px;
          background:#c0392b; color:#fff;
          font-size:11px; font-weight:700;
          min-width:18px; height:18px;
          border-radius:50%; display:flex;
          align-items:center; justify-content:center;
          pointer-events:none; font-family:sans-serif;
        `;
        btn.style.position = 'relative';
        btn.appendChild(badge);
      }
      badge.textContent = total_qty;
      badge.style.display = total_qty > 0 ? 'flex' : 'none';
    });
  } catch {
    /* guest offline – ignore */
  }
}

async function initAuth() {
  try {
    const { user } = await API.getMe();
    document.querySelectorAll('.btn-login').forEach(btn => {
      if (user) {
        btn.textContent = user.name.split(' ')[0];
        btn.title = user.email;
        btn.onclick = async () => {
          await API.logout();
          window.location.reload();
        };
      } else {
        btn.textContent = 'login';
        btn.onclick = () => API.login();
      }
    });
  } catch {
    document.querySelectorAll('.btn-login').forEach(btn => {
      btn.onclick = () => API.login();
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initAuth();
  updateCartBadge();
});
