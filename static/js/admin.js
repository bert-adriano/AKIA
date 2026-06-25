/**
 * AKIA Admin Dashboard
 * Modular vanilla JS – consumes existing /admin/* API endpoints.
 */

const STORAGE_KEY = 'admin_key';

/* ── DOM refs ── */
const $ = (sel) => document.querySelector(sel);

const loginScreen    = $('#loginScreen');
const dashboardShell = $('#dashboardShell');
const loginForm      = $('#loginForm');
const loginError     = $('#loginError');
const adminPassword  = $('#adminPassword');
const logoutBtn      = $('#logoutBtn');
const loadingOverlay = $('#loadingOverlay');
const headerDate     = $('#headerDate');
const pageTitle      = $('#pageTitle');

const viewDashboard  = $('#viewDashboard');
const viewOrders     = $('#viewOrders');
const viewBookings   = $('#viewBookings');

const ordersBody     = $('#ordersBody');
const bookingsBody   = $('#bookingsBody');

const confirmDialog  = $('#confirmDialog');
const confirmTitle   = $('#confirmTitle');
const confirmMessage = $('#confirmMessage');
const confirmOk      = $('#confirmOk');
const confirmCancel  = $('#confirmCancel');

/* ── Cached data for dashboard stats ── */
let cachedOrders   = [];
let cachedBookings = [];

/* ══════════════════════════════════════
   API MODULE – all requests use relative URLs
   ══════════════════════════════════════ */
const AdminAPI = {
  /** Read admin key from sessionStorage (never hardcoded). */
  getKey() {
    return sessionStorage.getItem(STORAGE_KEY) || '';
  },

  /** Generic fetch wrapper with X-Admin-Key header. */
  async request(path, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      'X-Admin-Key': this.getKey(),
      ...(options.headers || {}),
    };

    const res = await fetch(path, { ...options, headers });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return data;
  },

  /** Verify stored key by hitting the orders endpoint. */
  async verifyKey() {
    return this.request('/admin/orders');
  },

  getOrders() {
    return this.request('/admin/orders');
  },

  updateOrderPayment(orderId, paymentStatus) {
    return this.request(`/admin/orders/${orderId}/payment`, {
      method: 'PUT',
      body: JSON.stringify({ payment_status: paymentStatus }),
    });
  },

  getBookings() {
    return this.request('/admin/worker');
  },

  updateBookingStatus(workerId, status) {
    return this.request(`/admin/worker/${workerId}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
  },
};

/* ══════════════════════════════════════
   UI HELPERS
   ══════════════════════════════════════ */
const UI = {
  showLoading(show = true) {
    loadingOverlay.hidden = !show;
  },

  showToast(message, type = 'success') {
    const el = type === 'success' ? $('#toastSuccess') : $('#toastError');
    el.textContent = message;
    el.hidden = false;
    clearTimeout(el._timer);
    el._timer = setTimeout(() => { el.hidden = true; }, 3500);
  },

  /** Promise-based confirmation dialog. */
  confirm(title, message) {
    return new Promise((resolve) => {
      confirmTitle.textContent = title;
      confirmMessage.textContent = message;
      confirmDialog.hidden = false;

      const cleanup = (result) => {
        confirmDialog.hidden = true;
        confirmOk.onclick = null;
        confirmCancel.onclick = null;
        resolve(result);
      };

      confirmOk.onclick = () => cleanup(true);
      confirmCancel.onclick = () => cleanup(false);
    });
  },

  formatRp(num) {
    return 'Rp ' + Number(num).toLocaleString('id-ID');
  },

  formatDate(dateStr) {
    if (!dateStr) return '–';
    const d = new Date(dateStr);
    if (isNaN(d)) return dateStr;
    return d.toLocaleDateString('id-ID', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  },

  badgeClass(status) {
    const map = {
      pending: 'badge-pending',
      lunas: 'badge-lunas',
      verified: 'badge-verified',
      cancelled: 'badge-cancelled',
    };
    return map[status?.toLowerCase()] || 'badge-pending';
  },

  setTodayDate() {
    headerDate.textContent = new Date().toLocaleDateString('id-ID', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    });
  },
};

/* ══════════════════════════════════════
   AUTH – login / logout / session check
   ══════════════════════════════════════ */
const Auth = {
  showLogin(showError = false) {
    loginScreen.hidden = false;
    dashboardShell.hidden = true;
    loginError.hidden = !showError;
    if (showError) adminPassword.value = '';
  },

  showDashboard() {
    loginScreen.hidden = true;
    dashboardShell.hidden = false;
    loginError.hidden = true;
    UI.setTodayDate();
  },

  async tryRestoreSession() {
    if (!AdminAPI.getKey()) {
      this.showLogin();
      return;
    }
    try {
      UI.showLoading(true);
      const data = await AdminAPI.verifyKey();
      cachedOrders = data.orders || [];
      this.showDashboard();
      Router.navigate('dashboard');
    } catch (err) {
      if (err.status === 403) {
        sessionStorage.removeItem(STORAGE_KEY);
        this.showLogin(true);
      } else {
        UI.showToast(err.message, 'error');
        this.showLogin();
      }
    } finally {
      UI.showLoading(false);
    }
  },

  async login(password) {
    // Store user-provided password as admin key (not hardcoded)
    sessionStorage.setItem(STORAGE_KEY, password);

    try {
      UI.showLoading(true);
      const data = await AdminAPI.verifyKey();
      cachedOrders = data.orders || [];
      this.showDashboard();
      Router.navigate('dashboard');
      UI.showToast('Login berhasil!');
    } catch (err) {
      sessionStorage.removeItem(STORAGE_KEY);
      if (err.status === 403) {
        this.showLogin(true);
      } else {
        UI.showToast(err.message || 'Gagal login', 'error');
      }
    } finally {
      UI.showLoading(false);
    }
  },

  logout() {
    sessionStorage.removeItem(STORAGE_KEY);
    cachedOrders = [];
    cachedBookings = [];
    adminPassword.value = '';
    this.showLogin();
  },
};

/* ══════════════════════════════════════
   ORDERS MODULE
   ══════════════════════════════════════ */
const Orders = {
  async load() {
    try {
      UI.showLoading(true);
      const data = await AdminAPI.getOrders();
      cachedOrders = data.orders || [];
      this.render(cachedOrders);
      Dashboard.updateStats();
    } catch (err) {
      if (err.status === 403) { Auth.logout(); Auth.showLogin(true); return; }
      ordersBody.innerHTML = `<tr><td colspan="7" class="empty-row">Gagal memuat: ${err.message}</td></tr>`;
      UI.showToast(err.message, 'error');
    } finally {
      UI.showLoading(false);
    }
  },

  render(orders) {
    if (!orders.length) {
      ordersBody.innerHTML = '<tr><td colspan="7" class="empty-row">Belum ada pesanan.</td></tr>';
      return;
    }

    ordersBody.innerHTML = orders.map((order) => {
      const itemsText = (order.items || [])
        .map((i) => `${i.name} x${i.qty}`)
        .join(', ');
      const currentStatus = order.payment_status || 'pending';

      return `
        <tr data-order-id="${order.id}">
          <td><strong>#${order.id}</strong></td>
          <td>${escapeHtml(order.shipping_name || '–')}</td>
          <td>${UI.formatDate(order.created_at)}</td>
          <td><div class="items-list">${escapeHtml(itemsText)}</div></td>
          <td>${UI.formatRp(order.total)}</td>
          <td><span class="badge ${UI.badgeClass(currentStatus)}">${currentStatus}</span></td>
          <td>
            <div class="action-cell">
              <select class="status-select" data-order-id="${order.id}">
                <option value="pending" ${currentStatus === 'pending' ? 'selected' : ''}>Pending</option>
                <option value="lunas"   ${currentStatus === 'lunas'   ? 'selected' : ''}>Lunas</option>
              </select>
              <button class="btn-update" data-action="update-order" data-order-id="${order.id}">Update</button>
            </div>
          </td>
        </tr>`;
    }).join('');
  },

  async handleUpdate(orderId) {
    const select = document.querySelector(`.status-select[data-order-id="${orderId}"]`);
    if (!select) return;

    const newStatus = select.value;
    const confirmed = await UI.confirm(
      'Update Status Pembayaran',
      `Ubah status pesanan #${orderId} menjadi "${newStatus}"?`
    );
    if (!confirmed) return;

    try {
      UI.showLoading(true);
      await AdminAPI.updateOrderPayment(orderId, newStatus);
      UI.showToast(`Pesanan #${orderId} diperbarui ke ${newStatus}`);
      await this.load(); // auto refresh
    } catch (err) {
      if (err.status === 403) { Auth.logout(); Auth.showLogin(true); return; }
      UI.showToast(err.message || 'Gagal update', 'error');
    } finally {
      UI.showLoading(false);
    }
  },
};

/* ══════════════════════════════════════
   BOOKINGS MODULE
   ══════════════════════════════════════ */
const Bookings = {
  async load() {
    try {
      UI.showLoading(true);
      const data = await AdminAPI.getBookings();
      cachedBookings = data.bookings || [];
      this.render(cachedBookings);
      Dashboard.updateStats();
    } catch (err) {
      if (err.status === 403) { Auth.logout(); Auth.showLogin(true); return; }
      bookingsBody.innerHTML = `<tr><td colspan="7" class="empty-row">Gagal memuat: ${err.message}</td></tr>`;
      UI.showToast(err.message, 'error');
    } finally {
      UI.showLoading(false);
    }
  },

  render(bookings) {
    if (!bookings.length) {
      bookingsBody.innerHTML = '<tr><td colspan="7" class="empty-row">Belum ada booking.</td></tr>';
      return;
    }

    bookingsBody.innerHTML = bookings.map((b) => {
      const currentStatus = b.status || 'pending';
      const statuses = ['pending', 'lunas', 'verified', 'cancelled'];

      const options = statuses.map((s) =>
        `<option value="${s}" ${currentStatus === s ? 'selected' : ''}>${capitalize(s)}</option>`
      ).join('');

      return `
        <tr data-booking-id="${b.id}">
          <td><strong>#${b.id}</strong></td>
          <td>${escapeHtml(b.name || '–')}</td>
          <td>${escapeHtml(b.booking_date || '–')}</td>
          <td>${escapeHtml(b.address || '–')}</td>
          <td>${escapeHtml(b.needs || '–')}</td>
          <td><span class="badge ${UI.badgeClass(currentStatus)}">${currentStatus}</span></td>
          <td>
            <div class="action-cell">
              <select class="status-select" data-booking-id="${b.id}">${options}</select>
              <button class="btn-update" data-action="update-booking" data-booking-id="${b.id}">Update</button>
            </div>
          </td>
        </tr>`;
    }).join('');
  },

  async handleUpdate(bookingId) {
    const select = document.querySelector(`.status-select[data-booking-id="${bookingId}"]`);
    if (!select) return;

    const newStatus = select.value;
    const confirmed = await UI.confirm(
      'Update Status Booking',
      `Ubah status booking #${bookingId} menjadi "${newStatus}"?`
    );
    if (!confirmed) return;

    try {
      UI.showLoading(true);
      await AdminAPI.updateBookingStatus(bookingId, newStatus);
      UI.showToast(`Booking #${bookingId} diperbarui ke ${newStatus}`);
      await this.load(); // auto refresh
    } catch (err) {
      if (err.status === 403) { Auth.logout(); Auth.showLogin(true); return; }
      UI.showToast(err.message || 'Gagal update', 'error');
    } finally {
      UI.showLoading(false);
    }
  },
};

/* ══════════════════════════════════════
   DASHBOARD STATS
   ══════════════════════════════════════ */
const Dashboard = {
  updateStats() {
    $('#statTotalOrders').textContent    = cachedOrders.length;
    $('#statPendingOrders').textContent  = cachedOrders.filter(o => o.payment_status === 'pending').length;
    $('#statTotalBookings').textContent  = cachedBookings.length;
    $('#statPendingBookings').textContent = cachedBookings.filter(b => b.status === 'pending').length;
  },

  async loadAll() {
    UI.showLoading(true);
    try {
      const [ordersData, bookingsData] = await Promise.all([
        AdminAPI.getOrders(),
        AdminAPI.getBookings(),
      ]);
      cachedOrders   = ordersData.orders   || [];
      cachedBookings = bookingsData.bookings || [];
      this.updateStats();
    } catch (err) {
      if (err.status === 403) { Auth.logout(); Auth.showLogin(true); }
    } finally {
      UI.showLoading(false);
    }
  },
};

/* ══════════════════════════════════════
   ROUTER – sidebar navigation
   ══════════════════════════════════════ */
const Router = {
  navigate(view) {
    // Update sidebar active state
    document.querySelectorAll('.nav-item[data-view]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === view);
    });

    viewDashboard.hidden  = view !== 'dashboard';
    viewOrders.hidden     = view !== 'orders';
    viewBookings.hidden   = view !== 'bookings';

    const titles = {
      dashboard: 'AKIA Admin Dashboard',
      orders:    'Kelola Pesanan',
      bookings:  'Booking Tukang',
    };
    pageTitle.textContent = titles[view] || 'AKIA Admin';

    if (view === 'dashboard') Dashboard.loadAll();
    if (view === 'orders')    Orders.load();
    if (view === 'bookings')  Bookings.load();
  },
};

/* ══════════════════════════════════════
   UTILITIES
   ══════════════════════════════════════ */
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/* ══════════════════════════════════════
   EVENT BINDINGS
   ══════════════════════════════════════ */
loginForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const password = adminPassword.value.trim();
  if (!password) return;
  Auth.login(password);
});

logoutBtn.addEventListener('click', () => Auth.logout());

document.querySelectorAll('.nav-item[data-view]').forEach((btn) => {
  btn.addEventListener('click', () => Router.navigate(btn.dataset.view));
});

$('#refreshOrders').addEventListener('click', () => Orders.load());
$('#refreshBookings').addEventListener('click', () => Bookings.load());

// Event delegation for update buttons
document.addEventListener('click', (e) => {
  const orderBtn = e.target.closest('[data-action="update-order"]');
  if (orderBtn) {
    Orders.handleUpdate(parseInt(orderBtn.dataset.orderId));
    return;
  }
  const bookingBtn = e.target.closest('[data-action="update-booking"]');
  if (bookingBtn) {
    Bookings.handleUpdate(parseInt(bookingBtn.dataset.bookingId));
  }
});

/* ══════════════════════════════════════
   INIT
   ══════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  Auth.tryRestoreSession();
});
