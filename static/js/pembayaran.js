const SHIPPING = 5000;
const DISCOUNT = 5000;

let items = [];

async function loadOrderItems() {
  try {
    const saved = sessionStorage.getItem('akiaOrder');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed.length > 0) {
        items = parsed;
        return;
      }
    }
  } catch (e) {}

  items = [];
}

const defaultImg = '/static/images/hero.png';

function renderItems() {
  const tbody = document.getElementById('orderItems');
  let subtotal = 0;
  tbody.innerHTML = '';
  items.forEach(item => {
    const sub = item.price * item.qty;
    subtotal += sub;
    const img = item.img || defaultImg;
    tbody.innerHTML += `
      <tr>
        <td>
          <div class="prod-cell">
            <div class="prod-thumb">
              <img src="${img}" alt="${item.name}" onerror="this.src='${defaultImg}'"/>
            </div>
            <div class="prod-name">${item.name}</div>
          </div>
        </td>
        <td class="td-center">${formatRp(item.price)}</td>
        <td class="td-center">${item.qty}</td>
        <td class="td-right">${formatRp(sub)}</td>
      </tr>`;
  });

  const total = subtotal + SHIPPING - DISCOUNT;
  document.getElementById('subtotalPesanan').textContent = formatRp(subtotal);
  document.getElementById('totalBayar').textContent = formatRp(total);
}

function openModal() {
  document.getElementById('modalOverlay').classList.add('open');
}
function closeModal() {
  document.getElementById('modalOverlay').classList.remove('open');
}
function closeModalOutside(e) {
  if (e.target === document.getElementById('modalOverlay')) closeModal();
}
function saveAlamat() {
  document.getElementById('dispName').textContent = document.getElementById('inputNama').value;
  document.getElementById('dispAlamat').textContent = document.getElementById('inputAlamat').value;
  closeModal();
}

async function confirmOrder() {
  const shippingName = document.getElementById('dispName').textContent.trim();
  const shippingAddress = document.getElementById('dispAlamat').textContent.trim();

  if (!shippingName || shippingName === 'Nama & No.Telp' || !shippingAddress || shippingAddress === 'Alamat lengkap...') {
    alert('Silakan isi alamat pengiriman terlebih dahulu');
    openModal();
    return;
  }

  try {
    const { user } = await API.getMe();
    if (!user) {
      if (confirm('Anda harus login untuk checkout. Login dengan Google?')) {
        API.login();
      }
      return;
    }

    const payload = {
      shipping_name: shippingName,
      shipping_address: shippingAddress,
      items: items.map(i => ({
        product_id: i.product_id,
        qty: i.qty,
      })),
    };

    const cartIdsRaw = sessionStorage.getItem('akiaCartIds');
    if (cartIdsRaw) {
      payload.cart_ids = JSON.parse(cartIdsRaw);
    }

    const result = await API.createOrder(payload);

    sessionStorage.removeItem('akiaOrder');
    sessionStorage.removeItem('akiaCartIds');

    const toast = document.getElementById('toast');
    toast.textContent = `✓ Pesanan #${result.order.id} dikonfirmasi! Silakan kirim bukti pembayaran.`;
    toast.classList.add('show');
    setTimeout(() => {
      toast.classList.remove('show');
      if (result.whatsapp) {
        window.open(result.whatsapp, '_blank');
      }
    }, 2000);
  } catch (e) {
    if (e.status === 401) {
      if (confirm('Anda harus login untuk checkout. Login dengan Google?')) {
        API.login();
      }
    } else {
      alert(e.message || 'Gagal membuat pesanan');
    }
  }
}

loadOrderItems().then(renderItems);
