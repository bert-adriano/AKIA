// ── FILTER LOGIC ──
const tabs = document.querySelectorAll('.filter-tab');
const cards = document.querySelectorAll('.product-card');
const emptyState = document.getElementById('emptyState');

tabs.forEach(tab => {
  tab.addEventListener('click', () => {
    tabs.forEach(t => t.classList.remove('active'));
    tab.classList.add('active');

    const filter = tab.dataset.filter;
    let visible = 0;

    cards.forEach((card) => {
      const match = filter === 'all' || card.dataset.category === filter;
      card.classList.toggle('hidden', !match);
      if (match) {
        visible++;
        card.style.animation = 'none';
        card.offsetHeight;
        card.style.animation = '';
        card.style.animationDelay = (visible * 0.07) + 's';
      }
    });

    emptyState.classList.toggle('visible', visible === 0);
  });
});

// ── ADD TO CART ──
document.querySelectorAll('.btn-cart').forEach(btn => {
  btn.addEventListener('click', async function () {
    const card = this.closest('.product-card');
    const name = card.querySelector('.product-name').textContent.trim();
    const productId = await getProductIdByName(name);
    if (!productId) {
      alert('Produk tidak ditemukan di server');
      return;
    }
    try {
      await API.addToCart(productId, 1);
      updateCartBadge();
      const orig = this.textContent;
      this.textContent = '✓ Added!';
      this.style.background = '#e8f5e9';
      this.style.borderColor = '#4caf50';
      this.style.color = '#2e7d32';
      setTimeout(() => {
        this.textContent = orig;
        this.style.background = '';
        this.style.borderColor = '';
        this.style.color = '';
      }, 1500);
    } catch (e) {
      alert(e.message || 'Gagal menambah ke keranjang');
    }
  });
});

// ── BUY NOW ──
document.querySelectorAll('.btn-buy').forEach(btn => {
  btn.addEventListener('click', async function () {
    const card = this.closest('.product-card');
    const name = card.querySelector('.product-name').textContent.trim();
    const priceText = card.querySelector('.product-price').textContent.trim();
    const price = parseInt(priceText.replace(/[^\d]/g, ''));
    const imgEl = card.querySelector('.product-img img');
    const img = imgEl ? imgEl.src : '';
    const productId = await getProductIdByName(name);
    sessionStorage.setItem('akiaOrder', JSON.stringify([{
      product_id: productId, name, price, img, qty: 1
    }]));
    window.location.href = '/static/pembayaran.html';
  });
});

// ── SCROLL ANIMATION ──
const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.style.animationPlayState = 'running';
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.08 });

cards.forEach(card => {
  card.style.animationPlayState = 'paused';
  observer.observe(card);
});
