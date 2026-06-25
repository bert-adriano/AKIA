/**
 * AKIA History – unified orders & booking tabs
 */

const SERVICE_LABEL = 'Tukang Harian';

let currentRating = 0;
let currentProductId = null;
let currentOrderId = null;
let currentUser = null;
let bookingsLoaded = false;

/* ── DOM refs ── */
const loginCard         = document.getElementById('loginCard');
const historyApp        = document.getElementById('historyApp');
const ordersLoading     = document.getElementById('ordersLoading');
const ordersError       = document.getElementById('ordersError');
const ordersErrorMsg    = document.getElementById('ordersErrorMsg');
const ordersEmpty       = document.getElementById('ordersEmpty');
const ordersContainer   = document.getElementById('ordersContainer');
const bookingsLoading   = document.getElementById('bookingsLoading');
const bookingsError     = document.getElementById('bookingsError');
const bookingsErrorMsg  = document.getElementById('bookingsErrorMsg');
const bookingsEmpty     = document.getElementById('bookingsEmpty');
const bookingsContainer = document.getElementById('bookingsContainer');
const panelOrders       = document.getElementById('panelOrders');
const panelBookings     = document.getElementById('panelBookings');

/* ── Utilities ── */
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str || '';
  return div.innerHTML;
}

function bookingBadgeClass(status) {
  const map = {
    pending: 'badge-pending',
    verified: 'badge-verified',
    lunas: 'badge-lunas',
    cancelled: 'badge-cancelled',
  };
  return map[(status || 'pending').toLowerCase()] || 'badge-pending';
}

function formatBookingStatus(status) {
  const labels = { pending: 'Pending', verified: 'Verified', lunas: 'Lunas', cancelled: 'Cancelled' };
  return labels[(status || 'pending').toLowerCase()] || status;
}

function formatBookingDate(dateStr) {
  if (!dateStr) return '–';
  const parts = dateStr.split('-');
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return dateStr;
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3000);
}

/* ── Visibility helpers ──
   CSS (.state-loading, .empty-booking) sets display:flex which overrides
   the [hidden] attribute — always set style.display explicitly. ── */
function hideEl(el) {
  if (!el) return;
  el.hidden = true;
  el.style.display = 'none';
}

function showEl(el, display) {
  if (!el) return;
  el.hidden = false;
  el.style.display = display;
}

function showLoading(el) {
  showEl(el, 'flex');
}

function hideLoading(el) {
  hideEl(el);
}

/** Mutual-exclusive view: only one of loading | error | empty | data visible */
function setOrdersView(view) {
  hideEl(ordersLoading);
  hideEl(ordersError);
  hideEl(ordersEmpty);
  hideEl(ordersContainer);

  switch (view) {
    case 'loading': showLoading(ordersLoading); break;
    case 'error':   showEl(ordersError, 'block'); break;
    case 'empty':   showEl(ordersEmpty, 'block'); break;
    case 'data':    showEl(ordersContainer, 'block'); break;
  }
}

function setBookingsView(view) {
  hideEl(bookingsLoading);
  hideEl(bookingsError);
  hideEl(bookingsEmpty);
  hideEl(bookingsContainer);

  switch (view) {
    case 'loading': showLoading(bookingsLoading); break;
    case 'error':   showEl(bookingsError, 'block'); break;
    case 'empty':   showEl(bookingsEmpty, 'flex'); break;
    case 'data':    showEl(bookingsContainer, 'block'); break;
  }
}

function showLoginView() {
  loginCard.hidden = false;
  loginCard.style.display = 'block';
  historyApp.hidden = true;
  historyApp.style.display = 'none';
}

function showAppView() {
  loginCard.hidden = true;
  loginCard.style.display = 'none';
  historyApp.hidden = false;
  historyApp.style.display = 'block';
}

/* ── loadOrders ── */
async function loadOrders() {
  if (!currentUser) return;

  ordersContainer.innerHTML = '';
  setOrdersView('loading');

  try {
    const { orders } = await API.getOrderHistory();
    renderOrders(orders || []);
  } catch (err) {
    ordersErrorMsg.textContent = err.message || 'Gagal mengambil data pesanan.';
    setOrdersView('error');
  } finally {
    hideLoading(ordersLoading);
  }
}

/* ── renderOrders ── */
function renderOrders(orders) {
  ordersContainer.innerHTML = '';

  if (!orders.length) {
    setOrdersView('empty');
    return;
  }

  orders.forEach((order) => {
    const firstItem = order.items[0];
    if (!firstItem) return;

    const statusClass = order.payment_status === 'lunas' ? 'status-lunas' : 'status-pending';
    const statusLabel = order.payment_status === 'lunas' ? 'Lunas' : 'Menunggu Pembayaran';
    const totalQty = order.items.reduce((s, i) => s + i.qty, 0);
    const safeName = firstItem.name.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

    const card = document.createElement('div');
    card.className = 'order-card';
    card.innerHTML = `
      <div class="card-top">
        <div class="prod-thumb">
          <img src="${firstItem.img || '/static/images/hero.png'}" alt="${escapeHtml(firstItem.name)}"/>
        </div>
        <div class="prod-info">
          <div class="prod-name">${escapeHtml(firstItem.name)}${order.items.length > 1 ? ' +' + (order.items.length - 1) + ' lainnya' : ''}</div>
          <div class="prod-qty">x${totalQty}</div>
        </div>
        <div class="price-col">
          <div class="unit-price">${formatRp(firstItem.price)}</div>
          <div class="total-label">Total Pesanan:</div>
          <div class="total-price">${formatRp(order.total)}</div>
        </div>
      </div>
      <div class="card-bottom">
        <div class="status-block">
          <div class="status-label">Status Pembayaran</div>
          <div class="status-value ${statusClass}">${statusLabel}</div>
        </div>
        <div class="card-actions">
          <button class="btn-nilai" onclick="openRating(${firstItem.product_id}, ${order.id}, '${safeName}')">Nilai</button>
          <button class="btn-beli" onclick="beliLagi(${firstItem.product_id}, '${safeName}')">Beli Lagi</button>
        </div>
      </div>`;
    ordersContainer.appendChild(card);
  });

  setOrdersView('data');
}

/* ── loadBookings ── */
async function loadBookings() {
  if (!currentUser) return;

  bookingsContainer.innerHTML = '';
  setBookingsView('loading');

  try {
    const { bookings } = await API.getWorkerHistory();
    renderBookings(bookings || []);
    bookingsLoaded = true;
  } catch (err) {
    bookingsErrorMsg.textContent = err.message || 'Gagal mengambil data booking.';
    setBookingsView('error');
    bookingsLoaded = false;
  } finally {
    hideLoading(bookingsLoading);
  }
}

/* ── renderBookings ── */
function renderBookings(bookings) {
  bookingsContainer.innerHTML = '';

  if (bookings.length === 0) {
    setBookingsView('empty');
    return;
  }

  bookings.forEach((b, i) => {
    const status = (b.status || 'pending').toLowerCase();
    const card = document.createElement('div');
    card.className = 'booking-card';
    card.style.animationDelay = `${i * 0.06}s`;
    card.innerHTML = `
      <div class="booking-card-header">
        <div>
          <div class="booking-label">Nama Tukang / Jenis Jasa</div>
          <div class="booking-service">${escapeHtml(SERVICE_LABEL)}</div>
        </div>
        <span class="badge ${bookingBadgeClass(status)}">${formatBookingStatus(status)}</span>
      </div>
      <div class="booking-grid">
        <div class="booking-field">
          <div class="booking-label">Tanggal Booking</div>
          <div class="booking-value">${escapeHtml(formatBookingDate(b.booking_date))}</div>
        </div>
        <div class="booking-field">
          <div class="booking-label">Alamat</div>
          <div class="booking-value">${escapeHtml(b.address)}</div>
        </div>
        <div class="booking-field full">
          <div class="booking-label">Catatan</div>
          <div class="booking-value muted">${escapeHtml(b.needs)}</div>
        </div>
      </div>`;
    bookingsContainer.appendChild(card);
  });

  setBookingsView('data');
}

/* ── Tab switching ── */
function switchTab(tab) {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    const isActive = btn.dataset.tab === tab;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', isActive);
  });

  panelOrders.hidden = tab !== 'orders';
  panelOrders.classList.toggle('active', tab === 'orders');
  panelBookings.hidden = tab !== 'bookings';
  panelBookings.classList.toggle('active', tab === 'bookings');

  if (tab === 'bookings' && !bookingsLoaded) {
    loadBookings();
  }
}

function setupTabs() {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
}

/* ── Rating modal ── */
function openRating(productId, orderId, name) {
  currentProductId = productId;
  currentOrderId = orderId;
  document.getElementById('modalProductName').textContent = name;
  currentRating = 0;
  setRating(0);
  document.querySelector('.modal-box textarea').value = '';
  document.getElementById('modalOverlay').classList.add('open');
}

function closeModal() {
  document.getElementById('modalOverlay').classList.remove('open');
}

function closeModalOutside(e) {
  if (e.target === document.getElementById('modalOverlay')) closeModal();
}

function setRating(val) {
  currentRating = val;
  document.querySelectorAll('.star-btn').forEach((btn) => {
    btn.classList.toggle('active', parseInt(btn.dataset.val) <= val);
  });
}

async function submitRating() {
  if (currentRating === 0) {
    showToast('Pilih bintang terlebih dahulu ⭐');
    return;
  }
  try {
    await API.submitReview({
      product_id: currentProductId,
      order_id: currentOrderId,
      rating: currentRating,
      comment: document.querySelector('.modal-box textarea').value.trim(),
    });
    closeModal();
    showToast('✓ Ulasan berhasil dikirim! Terima kasih.');
  } catch (e) {
    showToast(e.message || 'Gagal kirim ulasan');
  }
}

async function beliLagi(productId, name) {
  try {
    await API.addToCart(productId, 1);
    updateCartBadge();
    showToast(`"${name}" ditambahkan ke keranjang 🛒`);
  } catch (e) {
    showToast(e.message || 'Gagal menambah ke keranjang');
  }
}

/* ── Init ── */
async function initHistory() {
  try {
    const { user } = await API.getMe();
    if (!user) {
      showLoginView();
      return;
    }

    currentUser = user;
    showAppView();
    setupTabs();
    await loadOrders();
  } catch {
    showLoginView();
  }
}

document.addEventListener('DOMContentLoaded', initHistory);
