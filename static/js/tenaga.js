let currentStep = 1;

function goToStep(step) {
  if (step === 2 && currentStep === 1) {
    const nama = document.getElementById('nama').value.trim();
    const telepon = document.getElementById('telepon').value.trim();
    const alamat = document.getElementById('alamat').value.trim();
    if (!nama || !telepon || !alamat) {
      highlight(!nama ? 'nama' : !telepon ? 'telepon' : 'alamat');
      return;
    }
    const tgl = document.getElementById('tanggal').value;
    document.getElementById('conf-nama').textContent = nama;
    document.getElementById('conf-tanggal').textContent = tgl ? formatDate(tgl) : '–';
    document.getElementById('conf-telepon').textContent = telepon;
    document.getElementById('conf-alamat').textContent = alamat;
    document.getElementById('conf-kebutuhan').textContent = document.getElementById('kebutuhan').value.trim() || '–';
  }

  currentStep = step;
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
  const panel = document.getElementById('panel-' + step);
  if (panel) panel.classList.add('active');

  document.querySelectorAll('.step-btn').forEach(btn => {
    const s = parseInt(btn.dataset.step);
    btn.classList.remove('active', 'done', 'pending');
    if (s === step) btn.classList.add('active');
    else if (s < step) btn.classList.add('done');
    else btn.classList.add('pending');
  });
}

async function submitOrder() {
  const payload = {
    name: document.getElementById('nama').value.trim(),
    phone: document.getElementById('telepon').value.trim(),
    address: document.getElementById('alamat').value.trim(),
    booking_date: document.getElementById('tanggal').value,
    needs: document.getElementById('kebutuhan').value.trim(),
  };

  try {
    const result = await API.createWorkerBooking(payload);
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.step-btn').forEach(btn => btn.classList.add('done'));
    document.getElementById('success-screen').classList.add('visible');
    if (result.whatsapp) {
      setTimeout(() => window.open(result.whatsapp, '_blank'), 1500);
    }
  } catch (e) {
    alert(e.message || 'Gagal membuat booking');
  }
}

function highlight(id) {
  const el = document.getElementById(id);
  el.style.borderColor = '#e53e3e';
  el.focus();
  setTimeout(() => el.style.borderColor = '', 2000);
}

function formatDate(val) {
  const [y, m, d] = val.split('-');
  return `${d}/${m}/${y}`;
}

function selectPayment(radio) {
  document.querySelectorAll('.payment-option').forEach(o => o.classList.remove('selected'));
  radio.closest('.payment-option').classList.add('selected');
}

document.querySelectorAll('.step-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const target = parseInt(btn.dataset.step);
    if (target < currentStep) goToStep(target);
  });
});
