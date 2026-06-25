let cartItems = [];

async function loadCart() {
  try {
    const data = await API.getCart();
    cartItems = data.items || [];
    renderCart();
  } catch (e) {
    console.error(e);
    cartItems = [];
    renderCart();
  }
}

function renderCart() {
  const list = document.getElementById('cartList');
  list.innerHTML = '';

  cartItems.forEach(item => {
    const row = document.createElement('div');
    row.className = 'cart-item';
    row.dataset.id = item.id;
    row.dataset.price = item.price;
    row.dataset.name = item.name;
    row.dataset.productId = item.product_id;
    row.innerHTML = `
      <div class="item-check">
        <input type="checkbox" class="item-checkbox" checked onchange="updateTotal()"/>
      </div>
      <div class="item-info">
        <div class="item-img">
          <img src="${item.img || ''}" alt="${item.name}" onerror="this.style.display='none'"/>
        </div>
        <div class="item-name">${item.name}</div>
      </div>
      <div class="item-price">${formatRp(item.price)}</div>
      <div class="item-qty">
        <div class="qty-control">
          <button class="qty-btn" onclick="changeQty(this, -1)">-</button>
          <input class="qty-val" type="text" value="${item.qty}" readonly/>
          <button class="qty-btn" onclick="changeQty(this, 1)">+</button>
        </div>
      </div>
      <div class="item-total">${formatRp(item.price * item.qty)}</div>
      <button class="item-delete" onclick="removeItem(this)" title="Hapus">✕</button>
    `;
    list.appendChild(row);
  });

  updateTotal();
}

async function changeQty(btn, delta) {
  const row = btn.closest('.cart-item');
  const cartId = parseInt(row.dataset.id);
  const input = row.querySelector('.qty-val');
  let val = parseInt(input.value) + delta;
  if (val < 1) val = 1;
  try {
    await API.updateCart(cartId, val);
    input.value = val;
    updateItemTotal(row);
    updateTotal();
    updateCartBadge();
  } catch (e) {
    alert(e.message || 'Gagal update qty');
  }
}

function updateItemTotal(row) {
  const price = parseInt(row.dataset.price);
  const qty = parseInt(row.querySelector('.qty-val').value);
  row.querySelector('.item-total').textContent = formatRp(price * qty);
}

function getItems() {
  return document.querySelectorAll('.cart-item');
}

function updateTotal() {
  const items = getItems();
  let selectedCount = 0;
  let total = 0;

  items.forEach(item => {
    const cb = item.querySelector('.item-checkbox');
    if (cb.checked) {
      selectedCount++;
      const price = parseInt(item.dataset.price);
      const qty = parseInt(item.querySelector('.qty-val').value);
      total += price * qty;
    }
  });

  document.getElementById('footerTotal').textContent = formatRp(total);
  document.getElementById('checkoutBtn').disabled = selectedCount === 0;

  document.getElementById('selectAllLabel').textContent =
    `Pilih semua ( ${selectedCount} )`;

  const allCbs = document.querySelectorAll('.item-checkbox');
  const allChecked = [...allCbs].every(c => c.checked);
  document.getElementById('selectAll').checked = allChecked && allCbs.length > 0;

  checkEmpty();
}

function toggleSelectAll(master) {
  document.querySelectorAll('.item-checkbox').forEach(cb => {
    cb.checked = master.checked;
  });
  updateTotal();
}

async function removeItem(btn) {
  const row = btn.closest('.cart-item');
  const cartId = parseInt(row.dataset.id);
  row.style.transition = 'opacity .25s, transform .25s';
  row.style.opacity = '0';
  row.style.transform = 'translateX(20px)';
  try {
    await API.deleteCart(cartId);
    setTimeout(async () => {
      await loadCart();
      updateCartBadge();
    }, 260);
  } catch (e) {
    row.style.opacity = '1';
    row.style.transform = '';
    alert(e.message || 'Gagal hapus item');
  }
}

function checkEmpty() {
  const items = getItems();
  const empty = document.getElementById('emptyCart');
  const head = document.querySelector('.cart-table-head');
  const footer = document.querySelector('.cart-footer');
  if (items.length === 0) {
    empty.style.display = 'flex';
    if (head) head.style.display = 'none';
    if (footer) footer.style.display = 'none';
  } else {
    empty.style.display = 'none';
    if (head) head.style.display = '';
    if (footer) footer.style.display = '';
  }
}

function goCheckout() {
  const selected = [];
  const cartIds = [];
  document.querySelectorAll('.cart-item').forEach(item => {
    const cb = item.querySelector('.item-checkbox');
    if (cb.checked) {
      const img = item.querySelector('.item-img img');
      selected.push({
        product_id: parseInt(item.dataset.productId),
        name: item.dataset.name,
        price: parseInt(item.dataset.price),
        qty: parseInt(item.querySelector('.qty-val').value),
        img: img ? img.src : '',
      });
      cartIds.push(parseInt(item.dataset.id));
    }
  });
  sessionStorage.setItem('akiaOrder', JSON.stringify(selected));
  sessionStorage.setItem('akiaCartIds', JSON.stringify(cartIds));
  window.location.href = '/static/pembayaran.html';
}

loadCart();
