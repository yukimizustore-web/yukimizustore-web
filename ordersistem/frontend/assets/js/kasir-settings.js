// Pengaturan Kasir — V8 spec §16–§17.
// Pengaturan bersama (nama restoran, telepon, alamat, jam buka, toggle tipe order)
// disimpan di backend SQLite via API /api/settings.
// Preferensi lokal (notifikasi order, suara chime, density tampilan) disimpan di localStorage.
// Menggunakan Web Audio API untuk nada notifikasi agar tidak memerlukan dependensi file suara luar.

const MONTHS_FULL = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const DAYS_FULL = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

// Web Audio API Chime Synthesizer
function playChime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    // Ding-dong chord
    osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15); // A5

    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.6);
  } catch (err) {
    console.warn('Web Audio API not supported or blocked:', err);
  }
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function showToast(message, type) {
  let toast = document.getElementById('pos-toast');
  if (!toast) {
    toast = el('div', 'toast');
    toast.id = 'pos-toast';
    document.body.appendChild(toast);
  }
  toast.className = 'toast' + (type ? ' ' + type : '');
  toast.textContent = message;
  toast.classList.remove('show');
  void toast.offsetWidth;
  toast.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove('show'), 2800);
}

function tickClock() {
  const now = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const time = document.getElementById('clock-time');
  const date = document.getElementById('clock-date');
  if (time) {
    time.textContent = `${String(now.getUTCHours()).padStart(2, '0')}:${String(now.getUTCMinutes()).padStart(2, '0')}:${String(now.getUTCSeconds()).padStart(2, '0')}`;
  }
  if (date) {
    date.textContent = `${DAYS_FULL[now.getUTCDay()]}, ${now.getUTCDate()} ${MONTHS_FULL[now.getUTCMonth()]} ${now.getUTCFullYear()}`;
  }
}

// Inisialisasi pengaturan
async function initSettings() {
  tickClock();
  setInterval(tickClock, 1000);

  // 1. Muat preferensi lokal dari localStorage
  const prefNotifyOrder = localStorage.getItem('mizu_pref_notify_order') !== 'false';
  const prefNotifySound = localStorage.getItem('mizu_pref_notify_sound') === 'true';
  const prefDensity = localStorage.getItem('mizu_pref_density') || 'comfortable';

  const chkOrder = document.getElementById('pref-notify-order');
  const chkSound = document.getElementById('pref-notify-sound');
  const selDensity = document.getElementById('pref-density');

  if (chkOrder) chkOrder.checked = prefNotifyOrder;
  if (chkSound) chkSound.checked = prefNotifySound;
  if (selDensity) selDensity.value = prefDensity;

  // Tombol tes audio
  const btnTestSound = document.getElementById('btn-test-sound');
  if (btnTestSound) {
    btnTestSound.addEventListener('click', () => {
      playChime();
      showToast('Memutar contoh suara notifikasi pesanan baru.');
    });
  }

  // 2. Muat pengaturan restoran dari backend.
  // api.getSettings() sudah mengembalikan data.data = { settings, payment }.
  try {
    const data = await api.getSettings();
    if (data) {
      const { settings, payment } = data;

      if (settings) {
        const setVal = (id, val) => {
          const input = document.getElementById(id);
          if (input) input.value = val || '';
        };
        const setChk = (id, val) => {
          const input = document.getElementById(id);
          if (input) input.checked = Boolean(val);
        };

        setVal('set-restaurant-name', settings.restaurant_name);
        setVal('set-restaurant-phone', settings.restaurant_phone);
        setVal('set-restaurant-address', settings.restaurant_address);
        setVal('set-opening-hours', settings.opening_hours);

        setChk('set-dine-in', settings.order_dine_in_enabled);
        setChk('set-takeaway', settings.order_takeaway_enabled);
        setChk('set-delivery', settings.order_delivery_enabled);
      }

      // Render status pembayaran jujur (spec §16)
      if (payment) {
        const qBadge = document.getElementById('qris-badge');
        const qDesc = document.getElementById('qris-desc');
        if (qBadge && qDesc) {
          qBadge.innerHTML = '';
          const b = el('span', 'badge');
          if (payment.qris_status === 'active') {
            b.className = 'badge badge-success';
            b.textContent = MizuSite.text('staff.aturanSistem.aktifGatewayResmi', 'Aktif (Gateway Resmi)');
            qDesc.textContent = MizuSite.text('staff.aturanSistem.kredensialProviderQrisResmi', 'Kredensial provider QRIS resmi terverifikasi dan aktif di server.');
          } else if (payment.qris_status === 'demo') {
            b.className = 'badge badge-warning';
            b.textContent = MizuSite.text('staff.aturanSistem.modeDemo', 'Mode Demo');
            qDesc.textContent = MizuSite.text('staff.aturanSistem.sistemBerjalanDalamMode', 'Sistem berjalan dalam mode simulasi/demo tanpa payment gateway live. QR tidak palsu dan pesanan diverifikasi manual oleh kasir.');
          } else {
            b.className = 'badge badge-neutral';
            b.textContent = MizuSite.text('staff.aturanSistem.belumDikonfigurasi', 'Belum Dikonfigurasi');
            qDesc.textContent = MizuSite.text('staff.aturanSistem.kredensialProviderQrisBelum', 'Kredensial provider QRIS belum diatur di file .env backend.');
          }
          qBadge.appendChild(b);
        }
      }
    }
  } catch (err) {
    console.error('Gagal memuat pengaturan:', err);
    showToast('Gagal memuat pengaturan dari server.', 'error');
  }

  // 3. Tangani submit form
  const form = document.getElementById('settings-form');
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const saveBtn = document.getElementById('btn-save');
      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = MizuSite.text('staff.aturanSistem.menyimpan', 'Menyimpan…');
      }

      try {
        // Simpan preferensi lokal
        if (chkOrder) localStorage.setItem('mizu_pref_notify_order', chkOrder.checked ? 'true' : 'false');
        if (chkSound) localStorage.setItem('mizu_pref_notify_sound', chkSound.checked ? 'true' : 'false');
        if (selDensity) localStorage.setItem('mizu_pref_density', selDensity.value);

        // Simpan ke backend
        const payload = {
          restaurant_name: (document.getElementById('set-restaurant-name')?.value || '').trim(),
          restaurant_phone: (document.getElementById('set-restaurant-phone')?.value || '').trim(),
          restaurant_address: (document.getElementById('set-restaurant-address')?.value || '').trim(),
          opening_hours: (document.getElementById('set-opening-hours')?.value || '').trim(),
          order_dine_in_enabled: Boolean(document.getElementById('set-dine-in')?.checked),
          order_takeaway_enabled: Boolean(document.getElementById('set-takeaway')?.checked),
          order_delivery_enabled: Boolean(document.getElementById('set-delivery')?.checked),
        };

        // api.updateSettings() melempar error bila gagal; sukses bila resolve.
        await api.updateSettings(payload);
        showToast('Pengaturan berhasil disimpan dan diperbarui.');
      } catch (err) {
        console.error('Gagal menyimpan:', err);
        showToast(err.message || 'Terjadi kesalahan saat menyimpan pengaturan.', 'error');
      } finally {
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path><polyline points="17 21 17 13 7 13 7 21"></polyline><polyline points="7 3 7 8 15 8"></polyline>
            </svg>
            Simpan Semua Pengaturan
          `;
        }
      }
    });
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  await MizuSite.ready; initSettings();
});
