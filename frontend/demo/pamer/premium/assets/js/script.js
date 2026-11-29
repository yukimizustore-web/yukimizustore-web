/* ========================================
   BOOKVERSE STORE — PREMIUM PACKAGE
   Vanilla JavaScript
   ======================================== */

// Konfigurasi dari builder (assets/js/site-config.js). Array & teks bawaan di bawah
// hanya dipakai kalau config belum ada, supaya halaman template tetap utuh.
const CFG = window.YK_SITE_CONFIG || {};
const CFG_TEXT = CFG.text || {};
const CFG_LINKS = CFG.links || {};
const BRAND = String(CFG_TEXT['brand.name'] || 'BookVerse');
const BRAND_UPPER = BRAND.toUpperCase();
// Nomor bawaan BookVerse: sama dengan yang sudah tertulis di halaman Kontak dan dipakai
// checkout. Folder template murni tidak punya site-config.js, jadi tanpa angka ini form
// halaman baru hanya bisa menampilkan peringatan sementara tombolnya sudah ada di halaman.
const WA_BAWAAN = '6283832375981';
function cfgWaDigits() {
  const diisi = String(CFG_LINKS['wa.link'] || '').trim();
  if (!diisi) return WA_BAWAAN;
  return diisi.replace(/[^0-9]/g, '');
}
// Nama brand dari builder dipakai di judul tab & pesan WhatsApp. Judul halaman lain
// mengikuti pola "<Halaman> — <Brand>"; kalau sudah cocok, tidak diubah.
if (BRAND && BRAND !== 'BookVerse Store') {
  const _t = document.title;
  if (/BookVerse/i.test(_t)) document.title = _t.replace(/BookVerse Store/i, BRAND);
  else document.title = _t.replace(/\s+—.*$/, '') + ' — ' + BRAND;
}

const books = [
  { id: 'laut', title: 'Laut Bercerita', author: 'Leila S. Chudori', price: 'Rp89.000', priceNum: 89000, cat: 'fiksi', catLabel: 'Fiksi', image: 'assets/image/lautbercerita.jpg', rating: 4.9, reviews: 2341, desc: 'Kisah tentang aktivisme mahasiswa tahun 1990-an yang menghantui dan mengubah hidup. Novel yang kuat, menyentak, dan tidak bisa dilupakan.', specs: { 'ISBN': '978-602-424-275-8', 'Halaman': '400', 'Penerbit': 'KPG', 'Bahasa': 'Indonesia', 'Tanggal Terbit': '2017' }, stock: 12, isNew: false, isPromo: false },
  { id: 'filosofi', title: 'Filosofi Teras', author: 'Henry Manampiring', price: 'Rp75.000', priceNum: 75000, cat: 'nonfiksi', catLabel: 'Non-Fiksi', image: 'assets/image/filosofiteras.jpg', rating: 4.8, reviews: 1892, desc: 'Panduan praktis Stoicism untuk kehidupan modern. Cara mengatasi kecemasan, marah, dan kekecewaan dengan bijak.', specs: { 'ISBN': '978-602-412-518-1', 'Halaman': '320', 'Penerbit': 'Buku Kompas', 'Bahasa': 'Indonesia', 'Tanggal Terbit': '2018' }, stock: 8, isNew: false, isPromo: false },
  { id: 'midnight', title: 'The Midnight Library', author: 'Matt Haig', price: 'Rp95.000', priceNum: 95000, cat: 'fiksi', catLabel: 'Fiksi', image: 'assets/image/themidnightlibrary.jpg', rating: 4.7, reviews: 3104, desc: 'Perpustakaan di antara kehidupan dan kematian, tempat setiap buku mewakili satu versi hidup yang berbeda. Apa yang akan kamu pilih?', specs: { 'ISBN': '978-0-525-55948-4', 'Halaman': '304', 'Penerbit': 'Viking', 'Bahasa': 'Inggris', 'Tanggal Terbit': '2020' }, stock: 5, isNew: false, isPromo: false },
  { id: 'atomic', title: 'Atomic Habits', author: 'James Clear', price: 'Rp120.000', priceNum: 120000, cat: 'nonfiksi', catLabel: 'Non-Fiksi', image: 'assets/image/atomichabits.jpg', rating: 4.8, reviews: 5670, desc: 'Cara mudah dan terbukti membentuk kebiasaan baik dan meninggalkan kebiasaan buruk. Praktis, berbasis sains, dan powerful.', specs: { 'ISBN': '978-0-7352-1129-2', 'Halaman': '320', 'Penerbit': 'Avery', 'Bahasa': 'Inggris', 'Tanggal Terbit': '2018' }, stock: 20, isNew: false, isPromo: false },
  { id: 'bumi', title: 'Bumi Manusia', author: 'Pramoedya Ananta Toer', price: 'Rp105.000', priceNum: 105000, cat: 'fiksi', catLabel: 'Fiksi', image: 'assets/image/bumimanusia.jpg', rating: 4.9, reviews: 4210, desc: 'Karya monumental Pramoedya yang mengisahkan perjalanan Minke, pribumi yang berusaha menemukan jati diri di tengah penjajahan.', specs: { 'ISBN': '978-979-973-123-4', 'Halaman': '536', 'Penerbit': 'Hasta Mitra', 'Bahasa': 'Indonesia', 'Tanggal Terbit': '1980' }, stock: 7, isNew: false, isPromo: false },
  { id: 'cerulean', title: 'The House in the Cerulean Sea', author: 'TJ Klune', price: 'Rp98.000', priceNum: 98000, cat: 'fiksi', catLabel: 'Fiksi', image: 'assets/image/thehouse.jpg', rating: 4.8, reviews: 1240, desc: 'Seorang penyelidik pemerintah ditugaskan memeriksa panti asuhan anak-anak dengan kekuatan magis. Yang dia temukan adalah keluarga.', specs: { 'ISBN': '978-1-250-21731-8', 'Halaman': '394', 'Penerbit': 'Tor', 'Bahasa': 'Inggris', 'Tanggal Terbit': '2020' }, stock: 4, isNew: true, isPromo: false },
  { id: 'educated', title: 'Educated', author: 'Tara Westover', price: 'Rp110.000', priceNum: 110000, cat: 'nonfiksi', catLabel: 'Non-Fiksi', image: 'assets/image/educated.jpg', rating: 4.7, reviews: 3400, desc: 'Memoir perjuangan seorang wanita yang tumbuh di keluarga survivalis ekstrem dan berhasil meraih pendidikan tinggi.', specs: { 'ISBN': '978-0-399-59050-4', 'Halaman': '352', 'Penerbit': 'Random House', 'Bahasa': 'Inggris', 'Tanggal Terbit': '2018' }, stock: 9, isNew: false, isPromo: false },
  { id: 'prince', title: 'The Little Prince', author: 'Antoine de Saint-Exupéry', price: 'Rp65.000', priceNum: 65000, cat: 'anak', catLabel: 'Anak-Anak', image: 'assets/image/thelittleprince.jpg', rating: 4.9, reviews: 8900, desc: 'Klasik abadi tentang seorang pangeran dari asteroid kecil yang mengajarkan arti cinta, persahabatan, dan melihat dengan hati.', specs: { 'ISBN': '978-0-15-601219-5', 'Halaman': '96', 'Penerbit': 'Harcourt', 'Bahasa': 'Inggris', 'Tanggal Terbit': '1943' }, stock: 15, isNew: false, isPromo: false },
  { id: 'hailmary', title: 'Project Hail Mary', author: 'Andy Weir', price: 'Rp135.000', priceNum: 135000, cat: 'fiksi', catLabel: 'Fiksi', image: 'assets/image/projecthailmary.jpg', rating: 4.8, reviews: 2100, desc: 'Seorang astronaut terbangun di luar angkasa tanpa ingatan mengapa dia ada di sana. Satu-satunya harapan umat manusia ada di tangannya.', specs: { 'ISBN': '978-0-593-13520-4', 'Halaman': '496', 'Penerbit': 'Ballantine', 'Bahasa': 'Inggris', 'Tanggal Terbit': '2021' }, stock: 6, isNew: true, isPromo: false },
  { id: 'sapiens', title: 'Sapiens', author: 'Yuval Noah Harari', price: 'Rp110.000', priceNum: 110000, cat: 'nonfiksi', catLabel: 'Non-Fiksi', image: 'assets/image/sapiens.jpg', rating: 4.7, reviews: 4500, desc: 'Ringkasan sejarah umat manusia dari zaman batu sampai era digital. Mengubah cara kita memahami diri sendiri.', specs: { 'ISBN': '978-0-06-231609-7', 'Halaman': '443', 'Penerbit': 'Harper', 'Bahasa': 'Inggris', 'Tanggal Terbit': '2011' }, stock: 11, isNew: false, isPromo: false },
  { id: 'harry1', title: 'Harry Potter and the Sorcerer\'s Stone', author: 'J.K. Rowling', price: 'Rp85.000', priceNum: 85000, cat: 'anak', catLabel: 'Anak-Anak', image: 'assets/image/harrypotter.jpg', rating: 4.9, reviews: 12000, desc: 'Harry Potter menemukan bahwa dia adalah penyihir dan memulai petualangan di Hogwarts. Awal dari saga legendaris.', specs: { 'ISBN': '978-0-590-35340-3', 'Halaman': '309', 'Penerbit': 'Scholastic', 'Bahasa': 'Inggris', 'Tanggal Terbit': '1997' }, stock: 18, isNew: false, isPromo: false },
  { id: 'psychology', title: 'The Psychology of Money', author: 'Morgan Housel', price: 'Rp95.000', priceNum: 95000, cat: 'bisnis', catLabel: 'Bisnis', image: 'assets/image/thepsychology.jpg', rating: 4.8, reviews: 2800, desc: 'Mengelola uang bukan soal ilmu pasti, tapi soal perilaku. Buku ini mengajarkan 20 pelajaran tentang kekayaan, keserakahan, dan kebahagiaan.', specs: { 'ISBN': '978-0-85719-768-9', 'Halaman': '252', 'Penerbit': 'Harriman House', 'Bahasa': 'Inggris', 'Tanggal Terbit': '2020' }, stock: 10, isNew: false, isPromo: true, priceOld: 'Rp120.000' },
  { id: 'naruto1', title: 'Naruto Vol. 1', author: 'Masashi Kishimoto', price: 'Rp45.000', priceNum: 45000, cat: 'komik', catLabel: 'Komik', image: 'assets/image/narutovol1.jpg', rating: 4.7, reviews: 5600, desc: 'Awal perjalanan Naruto Uzumaki, ninja yang bercita-cita menjadi Hokage. Komik shonen yang menginspirasi generasi.', specs: { 'ISBN': '978-1-56931-900-0', 'Halaman': '192', 'Penerbit': 'Shueisha', 'Bahasa': 'Inggris', 'Tanggal Terbit': '2003' }, stock: 14, isNew: false, isPromo: false },
  { id: 'calculus', title: 'Calculus: Early Transcendentals', author: 'James Stewart', price: 'Rp250.000', priceNum: 250000, cat: 'akademik', catLabel: 'Akademik', image: 'assets/image/calculus.jpg', rating: 4.5, reviews: 890, desc: 'Buku kalkulus standar dunia untuk mahasiswa teknik dan sains. Penjelasan jelas, contoh banyak, latihan komprehensif.', specs: { 'ISBN': '978-1-285-74155-0', 'Halaman': '1368', 'Penerbit': 'Cengage', 'Bahasa': 'Inggris', 'Tanggal Terbit': '2015' }, stock: 3, isNew: false, isPromo: false },
  { id: 'silent', title: 'The Silent Patient', author: 'Alex Michaelides', price: 'Rp88.000', priceNum: 88000, cat: 'fiksi', catLabel: 'Fiksi', image: 'assets/image/thesilentpatient.jpg', rating: 4.6, reviews: 3200, desc: 'Seorang pelukis membunuh suaminya dan kemudian membisu total. Seorang psikoterapis terobsesi untuk mengungkap alasannya.', specs: { 'ISBN': '978-1-250-30169-7', 'Halaman': '336', 'Penerbit': 'Celadon', 'Bahasa': 'Inggris', 'Tanggal Terbit': '2019' }, stock: 7, isNew: false, isPromo: true, priceOld: 'Rp110.000' },
  { id: 'thinking', title: 'Thinking, Fast and Slow', author: 'Daniel Kahneman', price: 'Rp135.000', priceNum: 135000, cat: 'nonfiksi', catLabel: 'Non-Fiksi', image: 'assets/image/thinking.jpg', rating: 4.7, reviews: 3100, desc: 'Nobel laureate menjelaskan dua sistem berpikir manusia: cepat dan intuitif vs lambat dan rasional. Mengubah cara kita membuat keputusan.', specs: { 'ISBN': '978-0-374-27563-1', 'Halaman': '499', 'Penerbit': 'Farrar, Straus and Giroux', 'Bahasa': 'Inggris', 'Tanggal Terbit': '2011' }, stock: 5, isNew: true, isPromo: false }
];

const shippingRates = {
  jne: { name: 'JNE Reguler', price: 15000, eta: '2-3 hari' },
  jnt: { name: 'J&T Express', price: 14000, eta: '2-3 hari' },
  sicepat: { name: 'SiCepat', price: 12000, eta: '2-3 hari' },
  anteraja: { name: 'AnterAja', price: 14000, eta: '1-2 hari' }
};

let cart = JSON.parse(localStorage.getItem('bookverse_cart')) || [];
let currentFilter = 'all';
let currentSort = 'popular';
let currentPage = 1;
const itemsPerPage = 8;

/* ========================================
   VOUCHER POPUP MODAL
   ======================================== */

function showVoucherPopup(email, code) {
  const oldPopup = document.getElementById('voucherModal');
  if (oldPopup) oldPopup.remove();

  const modal = document.createElement('div');
  modal.id = 'voucherModal';
  modal.innerHTML = `
    <div class="voucher-overlay" onclick="closeVoucherPopup()"></div>
    <div class="voucher-modal">
      <button class="voucher-close" onclick="closeVoucherPopup()" aria-label="Tutup">×</button>
      
      <div class="voucher-icon">🎉</div>
      <h2>Selamat!</h2>
      <p class="voucher-sub">Voucher Rp25.000 sudah dikirim ke<br><strong>${email}</strong></p>
      
      <div class="voucher-card">
        <span class="voucher-label">KODE VOUCHER</span>
        <div class="voucher-code" id="voucherCodeText">${code}</div>
        <button class="voucher-copy" onclick="copyVoucherCode()">📋 Salin Kode</button>
      </div>
      
      <p class="voucher-note">Berlaku 7 hari • Minimal pembelian Rp100.000</p>
      
      <p class="voucher-hint">Cek folder Inbox atau Promosi/Spam di Gmail Anda.</p>
    </div>
  `;
  
  document.body.appendChild(modal);
  document.body.style.overflow = 'hidden';
  
  requestAnimationFrame(() => {
    modal.querySelector('.voucher-modal').classList.add('show');
  });
}

window.closeVoucherPopup = function() {
  const modal = document.getElementById('voucherModal');
  if (modal) {
    modal.querySelector('.voucher-modal').classList.remove('show');
    setTimeout(() => {
      modal.remove();
      document.body.style.overflow = '';
    }, 300);
  }
};

window.copyVoucherCode = function() {
  const code = document.getElementById('voucherCodeText')?.textContent;
  if (code && navigator.clipboard) {
    navigator.clipboard.writeText(code).then(() => {
      showToast('Kode voucher disalin!');
    });
  }
};

function formatRupiah(num) {
  return 'Rp' + num.toLocaleString('id-ID');
}

document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initNavbar();
  initNavActive();
  initHeroSlider();
  initFadeIn();
  initSearch();
  initCartBadge();
  renderHomeBooks();
  renderCatalog();
  renderProductDetail();
  renderCart();
  renderCheckout();
  initCheckoutSteps();
  initCountdown();
  initFAQ();
  initContactForm();
  initKlubForm();
  initKadoBuilder();
  initPenulisForm();
  initStickyCart();
  initMobileMenu();
  initAmbient();
  initReveal();
  initTilt();
  initCountUp();
  initHeroMotion();
});

/* ========================================
   NAVBAR ACTIVE FIX
   ======================================== */
function initNavActive() {
  const links = document.querySelectorAll('.cat-menu a');
  if (!links.length) return;

  const path = window.location.pathname;
  const search = window.location.search;
  const params = new URLSearchParams(search);
  const cat = params.get('cat');

  // Hapus semua active dulu
  links.forEach(link => link.classList.remove('active'));

  // Deteksi Homepage (index.html atau root)
  const isHome = path === '/' || path === '' || path.endsWith('/index.html') || path === 'index.html';
  if (isHome) {
    links.forEach(link => {
      if (link.getAttribute('href') === './' || link.getAttribute('href') === 'index.html') link.classList.add('active');
    });
    return;
  }

  // Catalog page: cocokkan berdasarkan kategori
  if (path.includes('catalog.html')) {
    const currentCat = cat || 'all';
    links.forEach(link => {
      const href = link.getAttribute('href');
      if (href === `catalog.html?cat=${currentCat}`) link.classList.add('active');
    });
    return;
  }

  // Other pages: cocokkan berdasarkan filename
  links.forEach(link => {
    const href = link.getAttribute('href');
    const hrefFile = href.split('?')[0];
    if (hrefFile !== 'catalog.html' && hrefFile !== 'index.html' && path.includes(hrefFile)) {
      link.classList.add('active');
    }
  });
}

/* ========================================
   CHECKOUT STEP NAVIGATION FIX
   ======================================== */
function initCheckoutSteps() {
  const steps = document.querySelectorAll('.checkout-steps .step');
  if (!steps.length) return;

  steps.forEach(step => {
    step.style.cursor = 'pointer';
    step.addEventListener('click', () => {
      const targetStep = parseInt(step.dataset.step);
      if (!targetStep) return;

      const currentContent = document.querySelector('.checkout-step-content.active');
      const currentStepNum = currentContent ? parseInt(currentContent.id.replace('step', '')) : 1;

      if (targetStep < currentStepNum) {
        goToStep(targetStep);
        return;
      }
      if (targetStep === currentStepNum) return;
      if (targetStep > currentStepNum) {
        if (validateStep(currentStepNum)) {
          goToStep(targetStep);
        }
      }
    });
  });
}

function validateStep(step) {
  if (step === 1) {
    const nama = document.getElementById('chkNama')?.value.trim();
    const wa = document.getElementById('chkWA')?.value.trim();
    if (!nama) { showToast('Mohon isi Nama Lengkap'); return false; }
    if (!wa) { showToast('Mohon isi Nomor WhatsApp'); return false; }
    return true;
  }
  if (step === 2) {
    const alamat = document.getElementById('chkAlamat')?.value.trim();
    const provinsi = document.getElementById('chkProvinsi')?.value.trim();
    const kota = document.getElementById('chkKota')?.value.trim();
    const kodepos = document.getElementById('chkKodepos')?.value.trim();
    if (!alamat) { showToast('Mohon isi Alamat Lengkap'); return false; }
    if (!provinsi) { showToast('Mohon isi Provinsi'); return false; }
    if (!kota) { showToast('Mohon isi Kota'); return false; }
    if (!kodepos) { showToast('Mohon isi Kode Pos'); return false; }
    return true;
  }
  return true;
}

window.goToStep = (step) => {
  document.querySelectorAll('.checkout-step-content').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.step').forEach(el => el.classList.remove('active'));
  const target = document.getElementById(`step${step}`);
  const stepEl = document.querySelector(`.step[data-step="${step}"]`);
  if (target) target.classList.add('active');
  if (stepEl) stepEl.classList.add('active');
};

/* ========================================
   THEME
   ======================================== */
function initTheme() {
  const toggle = document.getElementById('themeToggle');
  const saved = localStorage.getItem('bookverse_theme');
  if (saved === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
  if (toggle) {
    toggle.addEventListener('click', () => {
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      if (isDark) {
        document.documentElement.removeAttribute('data-theme');
        localStorage.setItem('bookverse_theme', 'light');
      } else {
        document.documentElement.setAttribute('data-theme', 'dark');
        localStorage.setItem('bookverse_theme', 'dark');
      }
    });
  }
}

/* ========================================
   NAVBAR
   ======================================== */
function initNavbar() {
  const navbar = document.getElementById('navbar');
  if (!navbar) return;
  // Kelas, bukan style inline: aturan .navbar.yk-scrolled di style.css yang
  // menentukan rupanya, jadi warna pilihan user tetap ikut berlaku.
  const ubah = () => navbar.classList.toggle('yk-scrolled', (window.scrollY || 0) > 60);
  window.addEventListener('scroll', ubah, { passive: true });
  ubah();
}

/* ========================================
   MOBILE MENU
   ======================================== */
function initMobileMenu() {
  const toggle = document.getElementById('navToggle');
  const menu = document.getElementById('navMenu');
  if (!toggle || !menu) return;
  toggle.addEventListener('click', () => {
    toggle.classList.toggle('active');
    menu.classList.toggle('active');
    document.body.style.overflow = menu.classList.contains('active') ? 'hidden' : '';
  });
  menu.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      toggle.classList.remove('active');
      menu.classList.remove('active');
      document.body.style.overflow = '';
    });
  });
}

/* ========================================
   HERO SLIDER
   ======================================== */
function initHeroSlider() {
  const slides = document.querySelectorAll('.hero-slide');
  const dots = document.querySelectorAll('.dot');
  if (!slides.length) return;
  let current = 0;
  let interval;

  function showSlide(index) {
    slides.forEach((s, i) => s.classList.toggle('active', i === index));
    dots.forEach((d, i) => d.classList.toggle('active', i === index));
    current = index;
  }

  function next() { showSlide((current + 1) % slides.length); }
  
  dots.forEach((dot, i) => {
    dot.addEventListener('click', () => { showSlide(i); resetInterval(); });
  });

  function resetInterval() {
    clearInterval(interval);
    interval = setInterval(next, 5000);
  }
  interval = setInterval(next, 5000);
}

/* ========================================
   FADE IN
   ======================================== */
function initFadeIn() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1 });
  document.querySelectorAll('.fade-in').forEach(el => observer.observe(el));
}

/* ========================================
   SEARCH
   ======================================== */
function initSearch() {
  const input = document.getElementById('navSearch');
  const dropdown = document.getElementById('searchDropdown');
  if (!input || !dropdown) return;

  input.addEventListener('input', (e) => {
    const val = e.target.value.toLowerCase().trim();
    if (val.length < 2) { dropdown.classList.remove('active'); return; }
    const matches = books.filter(b => b.title.toLowerCase().includes(val) || b.author.toLowerCase().includes(val)).slice(0, 5);
    if (matches.length) {
      dropdown.innerHTML = matches.map(b => `
        <a href="product-detail.html?id=${b.id}" class="search-item">
          <img src="${b.image}" alt="${b.title}">
          <div class="search-item-info"><h4>${b.title}</h4><span>${b.author} • ${b.price}</span></div>
        </a>`).join('');
      dropdown.classList.add('active');
    } else {
      dropdown.innerHTML = '<div class="search-item"><div class="search-item-info"><span>Tidak ditemukan</span></div></div>';
      dropdown.classList.add('active');
    }
  });

  document.addEventListener('click', (e) => {
    if (!input.contains(e.target) && !dropdown.contains(e.target)) dropdown.classList.remove('active');
  });
}

/* ========================================
   HOME BOOKS
   ======================================== */
function renderHomeBooks() {
  const bsTrack = document.getElementById('bsTrack');
  if (bsTrack) {
    const bestSellers = [...books].sort((a, b) => b.reviews - a.reviews).slice(0, 8);
    bsTrack.innerHTML = bestSellers.map(b => createBookCard(b)).join('');
    const prev = document.getElementById('bsPrev');
    const next = document.getElementById('bsNext');
    if (prev && next) {
      prev.addEventListener('click', () => bsTrack.scrollBy({ left: -300, behavior: 'smooth' }));
      next.addEventListener('click', () => bsTrack.scrollBy({ left: 300, behavior: 'smooth' }));
    }
  }
  const newGrid = document.getElementById('newArrivalsGrid');
  if (newGrid) {
    newGrid.innerHTML = books.filter(b => b.isNew).slice(0, 4).map(b => createBookCard(b, true)).join('');
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('visible'); observer.unobserve(entry.target); }});
  }, { threshold: 0.1 });
  document.querySelectorAll('.fade-in:not(.visible)').forEach(el => observer.observe(el));
}

function createBookCard(book, showNewBadge = false) {
  const badge = book.isPromo ? '<span class="book-badge promo">Promo</span>' : (showNewBadge || book.isNew) ? '<span class="book-badge new">Baru</span>' : '';
  const stockText = book.stock <= 5 ? `<span class="book-stock">Stok: ${book.stock}</span>` : '';
  const priceDisplay = book.priceOld ? `<span class="book-price-old">${book.priceOld}</span><span class="book-price">${book.price}</span>` : `<span class="book-price">${book.price}</span>`;
  return `
    <article class="book-card fade-in">
      <div class="book-cover">
        <img src="${book.image}" alt="${book.title}" loading="lazy">
        ${badge}${stockText}
        <button class="book-quick" onclick="addToCart('${book.id}', event)">+ Keranjang</button>
      </div>
      <div class="book-info">
        <p class="book-author">${book.author}</p>
        <h3 class="book-title">${book.title}</h3>
        <div class="book-rating">
          <span class="stars">${'★'.repeat(Math.floor(book.rating))}${'☆'.repeat(5 - Math.floor(book.rating))}</span>
          <span class="rating-count">(${book.reviews.toLocaleString('id')})</span>
        </div>
        <div class="book-price-row">${priceDisplay}</div>
      </div>
    </article>`;
}

/* ========================================
   CATALOG
   ======================================== */
function renderCatalog() {
  const grid = document.getElementById('catalogGrid');
  const pagination = document.getElementById('catalogPagination');
  if (!grid) return;

  const params = new URLSearchParams(window.location.search);
  const urlCat = params.get('cat');
  if (urlCat) currentFilter = urlCat;

  document.querySelectorAll('.filter-chip').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.filter === currentFilter);
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-chip').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.dataset.filter;
      currentPage = 1;
      updateCatalog();
    });
  });

  const sortSelect = document.getElementById('sortSelect');
  if (sortSelect) {
    // Alamat seperti catalog.html?sort=newest harus benar-benar mengubah urutan, bukan
    // hanya menempel dibilah alamat.
    const urlSort = params.get('sort');
    if (urlSort && Array.from(sortSelect.options).some((o) => o.value === urlSort)) {
      currentSort = urlSort;
      sortSelect.value = urlSort;
    }
    sortSelect.addEventListener('change', (e) => { currentSort = e.target.value; currentPage = 1; updateCatalog(); });
  }

  function updateCatalog() {
    let filtered = currentFilter === 'all' ? [...books] : books.filter(b => b.cat === currentFilter);
    if (currentSort === 'price-low') filtered.sort((a, b) => a.priceNum - b.priceNum);
    else if (currentSort === 'price-high') filtered.sort((a, b) => b.priceNum - a.priceNum);
    else if (currentSort === 'rating') filtered.sort((a, b) => b.rating - a.rating);
    else if (currentSort === 'newest') filtered.sort((a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0));
    else filtered.sort((a, b) => b.reviews - a.reviews);

    const totalPages = Math.ceil(filtered.length / itemsPerPage);
    const start = (currentPage - 1) * itemsPerPage;
    const pageItems = filtered.slice(start, start + itemsPerPage);

    grid.innerHTML = pageItems.map(b => `
      <article class="book-card fade-in visible">
        <a href="product-detail.html?id=${b.id}"><div class="book-cover"><img src="${b.image}" alt="${b.title}" loading="lazy">${b.isPromo ? '<span class="book-badge promo">Promo</span>' : ''}</div></a>
        <div class="book-info">
          <p class="book-author">${b.author}</p>
          <h3 class="book-title"><a href="product-detail.html?id=${b.id}">${b.title}</a></h3>
          <div class="book-rating"><span class="stars">${'★'.repeat(Math.floor(b.rating))}</span><span class="rating-count">(${b.reviews.toLocaleString('id')})</span></div>
          <div class="book-price-row">${b.priceOld ? `<span class="book-price-old">${b.priceOld}</span>` : ''}<span class="book-price">${b.price}</span></div>
          <button class="btn btn-primary btn-sm btn-full" onclick="addToCart('${b.id}', event)" style="margin-top:12px">Tambah ke Keranjang</button>
        </div>
      </article>`).join('');

    if (pagination) {
      let html = '';
      for (let i = 1; i <= totalPages; i++) html += `<button class="page-btn ${i === currentPage ? 'active' : ''}" onclick="changePage(${i})">${i}</button>`;
      pagination.innerHTML = html;
    }
  }

  window.changePage = (page) => { currentPage = page; updateCatalog(); grid.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  setTimeout(updateCatalog, 600);
}

/* ========================================
   PRODUCT DETAIL
   ======================================== */
function renderProductDetail() {
  const container = document.getElementById('detailContainer');
  if (!container) return;

  const params = new URLSearchParams(window.location.search);
  const id = params.get('id');
  // Ditutup tanpa parameter (tautan demo, pratinjau builder): tampilkan buku pertama supaya
  // papan tidak kosong. ID yang benar tapi tidak dikenal tetap masuk jalur "tidak ditemukan".
  const book = id ? books.find(b => b.id === id) : books[0];
  
  if (!book) {
    container.innerHTML = '<div style="text-align:center;padding:60px 0"><h2>Buku tidak ditemukan</h2><a href="catalog.html" class="btn btn-primary">Kembali ke Katalog</a></div>';
    return;
  }

  const bcTitle = document.getElementById('bcTitle');
  if (bcTitle) bcTitle.textContent = book.title;

  container.innerHTML = `
    <div class="detail-gallery"><div class="detail-main-img"><img src="${book.image}" alt="${book.title}"></div></div>
    <div class="detail-info">
      <span class="detail-cat">${book.catLabel}</span>
      <h1>${book.title}</h1>
      <p class="detail-author">oleh ${book.author}</p>
      <div class="detail-price-row"><p class="detail-price">${book.price}</p>${book.priceOld ? `<span style="text-decoration:line-through;color:var(--slate);font-size:1.2rem">${book.priceOld}</span>` : ''}</div>
      <div class="book-rating" style="margin-bottom:20px"><span class="stars">${'★'.repeat(Math.floor(book.rating))}</span><span class="rating-count">${book.rating} / 5.0 (${book.reviews.toLocaleString('id')} ulasan)</span></div>
      <p class="detail-desc">${book.desc}</p>
      <div class="detail-meta">${Object.entries(book.specs).map(([k, v]) => `<div class="meta-item"><label>${k}</label><span>${v}</span></div>`).join('')}</div>
      <div class="detail-actions"><button class="btn btn-primary btn-lg" onclick="addToCart('${book.id}', event)">Tambah ke Keranjang</button><a href="cart.html" class="btn btn-outline btn-lg">Lihat Keranjang</a></div>
      <p class="detail-note">*Stok tersedia: ${book.stock} buku. Langsung checkout sebelum kehabisan.</p>
    </div>`;

  const sticky = document.getElementById('stickyCart');
  const stickyImg = document.getElementById('stickyImg');
  if (sticky && stickyImg) {
    stickyImg.src = book.image; stickyImg.alt = book.title;
    document.getElementById('stickyTitle').textContent = book.title;
    document.getElementById('stickyPrice').textContent = book.price;
    document.getElementById('stickyAddBtn').onclick = () => addToCart(book.id);
    window.addEventListener('scroll', () => {
      sticky.classList.toggle('visible', container.getBoundingClientRect().bottom < 0);
    });
  }

  const reviewsList = document.getElementById('reviewsList');
  if (reviewsList) {
    reviewsList.innerHTML = '<p style="color:var(--slate);">Belum ada ulasan untuk buku ini.</p>';
  }

  const relatedGrid = document.getElementById('relatedGrid');
  if (relatedGrid) {
    relatedGrid.innerHTML = books.filter(b => b.cat === book.cat && b.id !== book.id).slice(0, 4).map(b => `
      <article class="book-card fade-in visible">
        <a href="product-detail.html?id=${b.id}"><div class="book-cover"><img src="${b.image}" alt="${b.title}"></div></a>
        <div class="book-info"><p class="book-author">${b.author}</p><h3 class="book-title"><a href="product-detail.html?id=${b.id}">${b.title}</a></h3><span class="book-price">${b.price}</span></div>
      </article>`).join('');
  }
}

/* ========================================
   CART SYSTEM
   ======================================== */
function addToCart(id, event) {
  const book = books.find(b => b.id === id);
  if (!book) return;
  const existing = cart.find(item => item.id === id);
  if (existing) existing.qty++; else cart.push({ id: book.id, title: book.title, author: book.author, price: book.price, priceNum: book.priceNum, image: book.image, qty: 1 });
  saveCart();
  showToast(`"${book.title}" ditambahkan ke keranjang`);
  if (event) {
    const btn = event.target;
    const rect = btn.getBoundingClientRect();
    const cartIcon = document.querySelector('.action-icon');
    const cartRect = cartIcon ? cartIcon.getBoundingClientRect() : { left: window.innerWidth - 40, top: 20 };
    const fly = document.createElement('img');
    fly.src = book.image; fly.className = 'fly-item';
    fly.style.left = rect.left + 'px'; fly.style.top = rect.top + 'px';
    document.body.appendChild(fly);
    requestAnimationFrame(() => {
      fly.style.left = cartRect.left + 'px'; fly.style.top = cartRect.top + 'px';
      fly.style.width = '30px'; fly.style.height = '40px'; fly.style.opacity = '0';
    });
    setTimeout(() => fly.remove(), 600);
  }
}

function removeFromCart(id) {
  cart = cart.filter(item => item.id !== id);
  saveCart();
  renderCart();
  renderCheckout();
}

function updateQty(id, delta) {
  const item = cart.find(i => i.id === id);
  if (!item) return;
  item.qty += delta;
  if (item.qty < 1) item.qty = 1;
  saveCart();
  renderCart();
  renderCheckout();
}

function saveCart() {
  localStorage.setItem('bookverse_cart', JSON.stringify(cart));
  initCartBadge();
}

function initCartBadge() {
  const badge = document.getElementById('cartBadge');
  if (badge) {
    const total = cart.reduce((sum, item) => sum + item.qty, 0);
    badge.textContent = total;
    badge.style.display = total > 0 ? 'flex' : 'none';
  }
}

/* ========================================
   CART PAGE
   ======================================== */
function renderCart() {
  const container = document.getElementById('cartItems');
  const summary = document.getElementById('cartSummary');
  const grid = document.querySelector('.cart-grid');
  if (!container) return;
  if (!cart.length) {
    container.innerHTML = '<p class="cart-empty">Keranjangmu masih kosong. <a href="catalog.html">Yuk, jelajahi katalog</a>.</p>';
    if (summary) summary.style.display = 'none';
    if (grid) grid.classList.add('is-empty');
    return;
  }
  if (grid) grid.classList.remove('is-empty');
  if (summary) summary.style.display = 'block';
  container.innerHTML = cart.map(item => `
    <div class="cart-item">
      <img src="${item.image}" alt="${item.title}">
      <div class="cart-item-info"><h4>${item.title}</h4><span>${item.author}</span></div>
      <div class="cart-item-price">${item.price}</div>
      <div class="cart-item-actions">
        <button class="qty-btn" onclick="updateQty('${item.id}', -1)">−</button>
        <span>${item.qty}</span>
        <button class="qty-btn" onclick="updateQty('${item.id}', 1)">+</button>
        <button class="remove-btn" onclick="removeFromCart('${item.id}')">Hapus</button>
      </div>
    </div>`).join('');

  const subtotal = cart.reduce((sum, item) => sum + (item.priceNum * item.qty), 0);
  const ongkir = subtotal >= 150000 ? 0 : 15000;
  const total = subtotal + ongkir;
  const sumSub = document.getElementById('sumSubtotal');
  const sumOng = document.getElementById('sumOngkir');
  const sumTot = document.getElementById('sumTotal');
  if (sumSub) sumSub.textContent = formatRupiah(subtotal);
  if (sumOng) sumOng.textContent = ongkir === 0 ? 'GRATIS' : formatRupiah(ongkir);
  if (sumTot) sumTot.textContent = formatRupiah(total);
}

/* ========================================
   CHECKOUT
   ======================================== */
function renderCheckout() {
  const itemsContainer = document.getElementById('checkoutItems');
  if (!itemsContainer) return;
  if (!cart.length) {
    itemsContainer.innerHTML = '<p style="color:var(--slate);font-size:0.95rem;">Keranjang kosong. <a href="catalog.html" style="color:var(--spine-red);font-weight:600;">Belanja dulu</a>.</p>';
    updateCheckoutSummary();
    return;
  }
  itemsContainer.innerHTML = cart.map(item => `
    <div class="checkout-item">
      <img src="${item.image}" alt="${item.title}">
      <div class="checkout-item-info"><strong>${item.title}</strong><span>${item.qty} x ${item.price}</span></div>
    </div>`).join('');
  updateCheckoutSummary();
}

function getSelectedShipping() {
  const selected = document.querySelector('input[name="kurir"]:checked');
  return selected ? shippingRates[selected.value] : shippingRates.jne;
}

function getSelectedPayment() {
  const selected = document.querySelector('input[name="payment"]:checked');
  return selected ? selected.value : 'transfer';
}

function updateCheckoutSummary() {
  const subtotal = cart.reduce((sum, item) => sum + (item.priceNum * item.qty), 0);
  const shipping = getSelectedShipping();
  const ongkir = subtotal >= 150000 ? 0 : shipping.price;
  const total = subtotal + ongkir;
  const chkSub = document.getElementById('chkSubtotal');
  const chkOng = document.getElementById('chkOngkir');
  const chkTot = document.getElementById('chkTotal');
  if (chkSub) chkSub.textContent = formatRupiah(subtotal);
  if (chkOng) chkOng.textContent = ongkir === 0 ? 'GRATIS' : formatRupiah(ongkir);
  if (chkTot) chkTot.textContent = formatRupiah(total);
}

function generateOrderNumber() {
  const now = new Date();
  const dateStr = now.getFullYear().toString() + String(now.getMonth() + 1).padStart(2, '0') + String(now.getDate()).padStart(2, '0');
  const random = Math.floor(Math.random() * 900) + 100;
  return `#ORD-${dateStr}-${random}`;
}

function placeOrder() {
  const nama = document.getElementById('chkNama')?.value.trim();
  const wa = document.getElementById('chkWA')?.value.trim();
  const email = document.getElementById('chkEmail')?.value.trim() || '-';
  const alamat = document.getElementById('chkAlamat')?.value.trim();
  const provinsi = document.getElementById('chkProvinsi')?.value.trim();
  const kota = document.getElementById('chkKota')?.value.trim();
  const kodepos = document.getElementById('chkKodepos')?.value.trim();
  const catatan = document.getElementById('chkCatatan')?.value.trim() || '-';

  if (!nama || !wa || !alamat || !provinsi || !kota || !kodepos) {
    showToast('Mohon lengkapi semua data yang wajib diisi');
    return;
  }
  if (!cart.length) { showToast('Keranjang masih kosong'); return; }

  const shipping = getSelectedShipping();
  const payment = getSelectedPayment();
  const paymentLabel = payment === 'transfer' ? 'Transfer Bank' : 'COD (Bayar di Tempat)';
  const orderNum = generateOrderNumber();
  const subtotal = cart.reduce((sum, item) => sum + (item.priceNum * item.qty), 0);
  const ongkir = subtotal >= 150000 ? 0 : shipping.price;
  const total = subtotal + ongkir;

  let itemsText = '';
  cart.forEach((item, index) => {
    const itemSubtotal = item.priceNum * item.qty;
    itemsText += `${index + 1}. ${item.title}\nJumlah : x${item.qty}\nHarga : ${item.price}\nSubtotal : ${formatRupiah(itemSubtotal)}\n\n`;
  });

  const message = `📚 *${BRAND_UPPER}*

━━━━━━━━━━━━━━━━━━━━

🧾 *Nomor Pesanan*
${orderNum}

━━━━━━━━━━━━━━━━━━━━

👤 *Data Pembeli*
• Nama : ${nama}
• WhatsApp : ${wa}
• Email : ${email}

━━━━━━━━━━━━━━━━━━━━

📍 *Alamat Pengiriman*
${alamat}
${kota}
${provinsi}
${kodepos}

━━━━━━━━━━━━━━━━━━━━

🚚 *Pengiriman*
Ekspedisi : ${shipping.name}
Estimasi Ongkir : ${ongkir === 0 ? 'GRATIS' : formatRupiah(ongkir)}

━━━━━━━━━━━━━━━━━━━━

💳 *Metode Pembayaran*
${paymentLabel}

━━━━━━━━━━━━━━━━━━━━

📚 *Daftar Pesanan*

${itemsText}━━━━━━━━━━━━━━━━━━━━

🧾 *Ringkasan Pembayaran*
Subtotal Produk
${formatRupiah(subtotal)}

Ongkir
${ongkir === 0 ? 'GRATIS' : formatRupiah(ongkir)}

━━━━━━━━━━━━━━━━━━━━

💰 *TOTAL*
${formatRupiah(total)}

━━━━━━━━━━━━━━━━━━━━

📝 *Catatan*
${catatan}

━━━━━━━━━━━━━━━━━━━━

Terima kasih.
Mohon konfirmasi pesanan saya 😊`;

  cart = [];
  saveCart();
  // Nomor admin dari builder; kalau belum diisi, pakai nomor bawaan BookVerse.
  const adminNumber = cfgWaDigits();
  window.open(`https://wa.me/${adminNumber}?text=${encodeURIComponent(message)}`, '_blank');
  setTimeout(() => { window.location.href = './'; }, 1500);
}

/* ========================================
   COUNTDOWN
   ======================================== */
function initCountdown() {
  const hoursEl = document.getElementById('cdHours');
  if (!hoursEl) return;
  let hours = 2, minutes = 15, seconds = 43;
  setInterval(() => {
    seconds--;
    if (seconds < 0) { seconds = 59; minutes--; }
    if (minutes < 0) { minutes = 59; hours--; }
    if (hours < 0) { hours = 23; minutes = 59; seconds = 59; }
    hoursEl.textContent = String(hours).padStart(2, '0');
    const minEl = document.getElementById('cdMinutes');
    const secEl = document.getElementById('cdSeconds');
    if (minEl) minEl.textContent = String(minutes).padStart(2, '0');
    if (secEl) secEl.textContent = String(seconds).padStart(2, '0');
  }, 1000);
}

/* ========================================
   FAQ
   ======================================== */
function initFAQ() {
  document.querySelectorAll('.faq-item').forEach(item => {
    const question = item.querySelector('.faq-question');
    if (!question) return;
    question.addEventListener('click', () => {
      const isActive = item.classList.contains('active');
      document.querySelectorAll('.faq-item').forEach(other => {
        other.classList.remove('active');
        other.querySelector('.faq-question')?.setAttribute('aria-expanded', 'false');
      });
      if (!isActive) {
        item.classList.add('active');
        question.setAttribute('aria-expanded', 'true');
      }
    });
  });
}

/* ========================================
   FORMS
   ======================================== */
function initStickyCart() {}

/* ========================================
   TOAST
   ======================================== */
function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 3000);
}

/* ========================================
   SHARE
   ======================================== */
window.shareArticle = () => {
  navigator.clipboard?.writeText(window.location.href).then(() => showToast('Link artikel sudah dicopy!'));
};

/* ========================================
   FORM KONTAK — SERAH TERIMA WHATSAPP (bukan pura-pura terkirim)
   ======================================== */
function initContactForm() {
  const form = document.getElementById('contactForm');
  if (!form) return;

  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  status.style.marginTop = '14px';
  status.style.color = 'var(--slate)';
  form.appendChild(status);

  function val(id) {
    const el = document.getElementById(id);
    return el ? String(el.value || '').trim() : '';
  }

  function showStatus(text, link) {
    status.textContent = '';
    status.appendChild(document.createTextNode(text + ' '));
    if (!link) return;
    const a = document.createElement('a');
    a.href = link;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = 'Buka WhatsApp';
    a.style.fontWeight = '700';
    status.appendChild(a);
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const digits = cfgWaDigits();
    if (digits.length < 8) {
      showStatus('Nomor WhatsApp di tab Tautan belum lengkap, jadi pesan belum bisa dikirim.', null);
      return;
    }
    const nama = val('nama') || 'calon pembeli';
    const email = val('email');
    const telepon = val('telepon');
    const subjekEl = document.getElementById('subjek');
    const subjek = subjekEl && subjekEl.selectedOptions && subjekEl.selectedOptions.length
      ? subjekEl.selectedOptions[0].textContent.trim()
      : val('subjek');
    const pesan = val('pesan');
    const draft = [
      `Halo ${BRAND}, saya ${nama}.`,
      subjek ? 'Subjek: ' + subjek : '',
      email ? 'Email: ' + email : '',
      telepon ? 'Nomor saya: ' + telepon : '',
      pesan
    ].filter(Boolean).join('\n');
    const href = 'https://wa.me/' + digits + '?text=' + encodeURIComponent(draft);
    showStatus('Pesan sudah disiapkan di WhatsApp. Kalau jendelanya tidak terbuka sendiri, pakai tautan ini:', href);
    window.open(href, '_blank', 'noopener');
    form.reset();
  });
}

/* ========================================
   HALAMAN KLUB, KADO, PENULIS — SERAH TERIMA WHATSAPP
   Sama seperti form kontak: pesan hanya disusun lalu diserahkan ke WhatsApp.
   Tidak ada pengiriman palsu, tidak ada pembayaran di halaman ini.
   ======================================== */
function ykNilai(id) {
  const el = document.getElementById(id);
  return el ? String(el.value || '').trim() : '';
}

function ykSapa(status, teks, href) {
  status.textContent = '';
  status.appendChild(document.createTextNode(teks + ' '));
  if (!href) return;
  const a = document.createElement('a');
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener';
  a.textContent = 'Buka WhatsApp';
  status.appendChild(a);
}

// Guard yang sama untuk semua formulir halaman baru.
function ykWaSiap(status) {
  const digits = cfgWaDigits();
  if (digits.length >= 8) return digits;
  ykSapa(status, 'Nomor WhatsApp di tab Tautan belum lengkap, jadi pesan belum bisa dikirim.', null);
  return null;
}

function initKlubForm() {
  const form = document.getElementById('klubForm');
  if (!form) return;

  const status = document.createElement('p');
  status.className = 'kado-status';
  status.setAttribute('role', 'status');
  form.appendChild(status);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const digits = ykWaSiap(status);
    if (!digits) return;
    const draft = [
      'Pendaftaran Klub Baca ' + BRAND,
      'Nama: ' + (ykNilai('klubNama') || '(tanpa nama)'),
      'Kota: ' + (ykNilai('klubKota') || '(belum diisi)'),
      'Putaran: ' + ykNilai('klubPutaran'),
      ykNilai('klubJudul') ? 'Sedang membaca: ' + ykNilai('klubJudul') : ''
    ].filter(Boolean).join('\n');
    const href = 'https://wa.me/' + digits + '?text=' + encodeURIComponent(draft);
    ykSapa(status, 'Pesan pendaftaran sudah disiapkan di WhatsApp. Kalau jendelanya tidak terbuka sendiri, pakai tautan ini:', href);
    window.open(href, '_blank', 'noopener');
  });
}

function initPenulisForm() {
  const form = document.getElementById('penulisForm');
  if (!form) return;

  const status = document.createElement('p');
  status.className = 'kado-status';
  status.setAttribute('role', 'status');
  form.appendChild(status);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const digits = ykWaSiap(status);
    if (!digits) return;
    const judul = ykNilai('penulisJudul');
    const draft = [
      'Pengajuan judul — ' + BRAND,
      'Penghubung: ' + (ykNilai('penulisNama') || '(tanpa nama)'),
      'Penerbit: ' + (ykNilai('penulisPenerbit') || '(belum diisi)'),
      'Judul yang diajukan:\n' + (judul || '(belum ada)'),
      'Skema: ' + ykNilai('penulisSkema'),
      'Kontak saya: ' + (ykNilai('penulisKontak') || '(belum diisi)')
    ].join('\n');
    const href = 'https://wa.me/' + digits + '?text=' + encodeURIComponent(draft);
    ykSapa(status, 'Rancangan pengajuan sudah disiapkan di WhatsApp. Belum ada kesepakatan sampai tim kami membalas:', href);
    window.open(href, '_blank', 'noopener');
  });
}

// Perakit paket kado: isian langsung terlihat sebagai pesan, tombolnya yang mengirim.
function initKadoBuilder() {
  const form = document.getElementById('kadoForm');
  const tampil = document.getElementById('kadoPratinjau');
  const tombol = document.getElementById('kadoKirim');
  const status = document.getElementById('kadoStatus');
  if (!form || !tampil || !tombol || !status) return;

  function susun() {
    const tema = form.querySelector('input[name="kadoTema"]:checked');
    return [
      'Pesanan paket kado ' + BRAND,
      'Tema penerima: ' + (tema ? tema.value : '(belum dipilih)'),
      'Anggaran: ' + (ykNilai('kadoAnggaran') || '(belum diisi)'),
      'Jumlah buku: ' + (ykNilai('kadoJumlah') || '(belum diisi)'),
      'Kartu ucapan: ' + (ykNilai('kadoPesan') || '(kosong, tulis di kartu saja)'),
      'Atas nama: ' + (ykNilai('kadoPengirim') || '(belum diisi)'),
      '',
      'Mohon usulkan judulnya beserta harga totalnya. Saya setujui lewat chat ini.'
    ].join('\n');
  }

  function perbarui() { tampil.textContent = susun(); }

  form.addEventListener('input', perbarui);
  form.addEventListener('change', perbarui);
  perbarui();

  tombol.addEventListener('click', () => {
    const digits = ykWaSiap(status);
    if (!digits) return;
    const href = 'https://wa.me/' + digits + '?text=' + encodeURIComponent(susun());
    ykSapa(status, 'Rancangan paket sudah disiapkan di WhatsApp. Tim kami yang akan mengusulkan judulnya:', href);
    window.open(href, '_blank', 'noopener');
  });
}

/* ========================================
   MOTIF GERAK (yk-motion)
   Latar hidup (berkas lampu + debu) dan gerak saat menggulir.
   Semua di sini bersifat menambah: kalau JS mati, preferensi
   "kurangi gerak" aktif, atau observer tidak ada, halaman tetap
   tampil penuh tanpa animasi dan tanpa teks yang hilang.
   ======================================== */
const YK_REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const YK_BISA_IO = typeof IntersectionObserver === 'function';

/* --- warna token untuk canvas: color-mix() tidak bisa dipakai fillStyle --- */
function ykKeRGBA(nilai, cadangan) {
  const s = String(nilai || '').trim();
  let m = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(s);
  if (m) {
    let hex = m[1];
    if (hex.length <= 4) hex = hex.split('').map((c) => c + c).join('');
    return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
  }
  m = /^color\(\s*srgb\s+([^)/]+)(?:\s*\/\s*([^)]+))?\)$/i.exec(s);
  if (m) {
    const angka = m[1].trim().split(/\s+/).map((v) => (v.endsWith('%') ? parseFloat(v) * 2.55 : parseFloat(v) * 255));
    if (angka.length >= 3 && angka.every((n) => isFinite(n))) return angka.slice(0, 3).map(Math.round);
  }
  m = /^rgba?\(([^)]+)\)$/i.exec(s);
  if (m) {
    const angka = m[1].split(/[,\s/]+/).filter(Boolean).map((v) => (v.endsWith('%') ? parseFloat(v) * 2.55 : parseFloat(v)));
    if (angka.length >= 3 && angka.every((n) => isFinite(n))) return angka.slice(0, 3).map(Math.round);
  }
  return cadangan;
}

function ykWarnaDebu() {
  const mentah = getComputedStyle(document.documentElement).getPropertyValue('--dust');
  const rgb = ykKeRGBA(mentah, [255, 224, 178]);
  return 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',ALPHA)';
}

/* --- debu: butiran hangat yang melayang pelan di berkas lampu --- */
function ykDebu(canvas) {
  const ctx = canvas.getContext && canvas.getContext('2d');
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let warna = ykWarnaDebu();
  let bagian = [];
  let w = 0;
  let h = 0;

  function aturUkuran() {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.max(22, Math.min(46, Math.round((w * h) / 34000)));
    bagian = Array.from({ length: n }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 0.6 + Math.random() * 1.7,
      vx: (Math.random() - 0.5) * 0.16,
      vy: -0.05 - Math.random() * 0.16,
      a: 0.12 + Math.random() * 0.3,
      f: 0.4 + Math.random() * 1.1,
      p: Math.random() * Math.PI * 2
    }));
  }

  function gambar(ms) {
    if (!w || !h || !bagian.length) {
      aturUkuran();
      if (!w || !h) { requestAnimationFrame(gambar); return; }
    }
    const t = ms / 1000;
    ctx.clearRect(0, 0, w, h);
    for (const b of bagian) {
      b.x += b.vx;
      b.y += b.vy;
      if (b.y < -6) { b.y = h + 6; b.x = Math.random() * w; }
      if (b.x < -6) b.x = w + 6;
      else if (b.x > w + 6) b.x = -6;
      const berkelip = 0.55 + 0.45 * Math.sin(t * b.f + b.p);
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = warna.replace('ALPHA', (b.a * berkelip).toFixed(3));
      ctx.fill();
    }
    requestAnimationFrame(gambar);
  }

  aturUkuran();
  window.addEventListener('resize', aturUkuran);
  if (typeof MutationObserver === 'function') {
    new MutationObserver(() => { warna = ykWarnaDebu(); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'style'] });
  }
  requestAnimationFrame(gambar);
}

function initAmbient() {
  if (document.querySelector('.yk-ambient')) return;
  const wadah = document.createElement('div');
  wadah.className = 'yk-ambient';
  wadah.setAttribute('aria-hidden', 'true');
  ['1', '2', '3'].forEach((nomor) => {
    const lampu = document.createElement('div');
    lampu.className = 'yk-lamp yk-lamp--' + nomor;
    wadah.appendChild(lampu);
  });
  const vignette = document.createElement('div');
  vignette.className = 'yk-vignette';
  wadah.appendChild(vignette);
  document.body.appendChild(wadah);
  if (!YK_REDUCED) {
    const kanvas = document.createElement('canvas');
    kanvas.className = 'yk-dust';
    wadah.appendChild(kanvas);
    ykDebu(kanvas);
  }
}

/* --- reveal bertingkat + kilau judul --- */
const YK_GRID = ['.carousel-track', '.book-grid', '.collection-grid', '.staff-grid', '.testi-grid', '.blog-grid', '.why-grid', '.quick-cats', '.cat-menu-grid', '.saring-grid', '.bentuk-grid', '.rak-grid', '.alur-list'];

function ykTandai(el, jeda) {
  if (el.getAttribute('data-yk-reveal') !== null) return false;
  el.setAttribute('data-yk-reveal', '');
  el.style.setProperty('--yk-delay', jeda + 'ms');
  return true;
}

function initReveal() {
  if (YK_REDUCED || !YK_BISA_IO) return;
  document.documentElement.classList.add('yk-armed');
  const menunggu = new Set();
  const pengamat = new IntersectionObserver((entries, obs) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      ykLepas(e.target, obs);
    });
  }, { threshold: 0.14, rootMargin: '0px 0px -6% 0px' });

  function ykLepas(el, obs) {
    el.classList.add('yk-in');
    (obs || pengamat).unobserve(el);
    menunggu.delete(el);
  }

  function awasi(el) {
    pengamat.observe(el);
    menunggu.add(el);
  }

  // Lompatan gulir jauh, tautan jangkar, dan posisi gulir yang dipulihkan browser bisa
  // membuat elemen lewat tanpa pernah tercatat memotong viewport satu kali pun, sehingga
  // teksnya tertinggal di opacity:0. Sapuan tiap gulir menjamin tidak ada yang tertinggal.
  function sapu() {
    const batas = innerHeight * 0.94; // selaras rootMargin -6% di atas
    menunggu.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < batas || r.bottom <= 0) ykLepas(el);
    });
    if (!menunggu.size) window.removeEventListener('scroll', sapu);
  }
  window.addEventListener('scroll', sapu, { passive: true });
  window.addEventListener('resize', sapu, { passive: true });

  // Judul hanya butuh kilau (aturannya mengunci .section-title.yk-in), tidak
  // boleh ikut reveal karena transisi background-position akan ditimpa.
  document.querySelectorAll('.section-title').forEach((el) => awasi(el));

  document.querySelectorAll('.section-header').forEach((hdr) => {
    let i = 0;
    Array.from(hdr.children).forEach((el) => {
      if (el.classList.contains('section-title')) return;
      if (ykTandai(el, i * 90)) { awasi(el); i += 1; }
    });
  });

  document.querySelectorAll(YK_GRID.join(',')).forEach((grid) => {
    Array.from(grid.children).slice(0, 18).forEach((el, i) => {
      // Kartu buku sudah punya sistem reveal sendiri (.fade-in + observer di
      // renderCatalog), jadi tidak boleh ditandai dua kali.
      if (el.classList.contains('fade-in')) return;
      if (ykTandai(el, (i % 6) * 80)) awasi(el);
    });
  });

  document.querySelectorAll('.promo-content > *, .why-us .count-item, .yk-section > *').forEach((el, i) => {
    if (ykTandai(el, (i % 4) * 90)) awasi(el);
  });

  sapu();
}

/* --- tilt 3D kartu mengikuti pointer (delegasi: kartu hasil render JS ikut) --- */
function initTilt() {
  if (YK_REDUCED) return;
  if (window.matchMedia && !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const TARGET = '.book-card, .collection-card, .staff-card, .blog-card, .why-card, .saring-card, .bentuk-card';
  let aktif = null;
  let menunggu = false;
  let pointer = { x: -1, y: -1 };

  function lepas() {
    if (!aktif) return;
    aktif.classList.remove('yk-tilt', 'yk-tilting');
    aktif.style.transform = '';
    aktif = null;
  }

  function cariKartu() {
    // Jangan bergerak di bawah popup voucher / menu mobile yang sedang terbuka.
    if (document.querySelector('.voucher-modal.show, .voucher-modal.active') || document.body.style.overflow === 'hidden') return null;
    const daftar = document.elementsFromPoint
      ? document.elementsFromPoint(pointer.x, pointer.y)
      : [];
    for (const node of daftar) {
      if (node.closest && node.closest(TARGET)) return node.closest(TARGET);
    }
    return null;
  }

  function jalankan() {
    menunggu = false;
    const target = cariKartu();
    if (!target) { lepas(); return; }
    if (target !== aktif) {
      lepas();
      aktif = target;
      target.classList.add('yk-tilt');
    }
    let kilau = target.querySelector('.yk-tilt-shine');
    if (!kilau) {
      kilau = document.createElement('span');
      kilau.className = 'yk-tilt-shine';
      target.appendChild(kilau);
    }
    const k = target.getBoundingClientRect();
    if (!k.width || !k.height) return;
    const mx = Math.min(1, Math.max(0, (pointer.x - k.left) / k.width));
    const my = Math.min(1, Math.max(0, (pointer.y - k.top) / k.height));
    const rx = (0.5 - my) * 9;
    const ry = (mx - 0.5) * 11;
    target.style.transform = 'perspective(700px) rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg) translateY(-8px)';
    kilau.style.setProperty('--yk-mx', (mx * 100).toFixed(1) + '%');
    kilau.style.setProperty('--yk-my', (my * 100).toFixed(1) + '%');
    target.classList.add('yk-tilting');
  }

  document.addEventListener('pointermove', (e) => {
    pointer = { x: e.clientX, y: e.clientY };
    if (!menunggu) { menunggu = true; requestAnimationFrame(jalankan); }
  }, { passive: true });
  document.addEventListener('pointerleave', lepas);
}

/* --- hitung-up: HANYA angka yang sudah ada di teks, tidak mengarang --- */
function initCountUp() {
  if (YK_REDUCED || !YK_BISA_IO) return;
  const calon = [];
  document.querySelectorAll('.promo-banner h2, .promo-banner p, .why-card h3, .why-card p').forEach((el) => {
    const teks = Array.from(el.childNodes).filter((n) => n.nodeType === 3 && n.nodeValue.trim());
    if (teks.length !== 1) return;
    const asli = teks[0].nodeValue;
    const ketemu = /\d/.exec(asli);
    if (!ketemu) return;
    const potongan = /^(\d{1,3})/.exec(asli.slice(ketemu.index));
    if (!potongan) return;
    const akhiran = asli.slice(ketemu.index + potongan[1].length);
    if (/\d/.test(akhiran)) return;
    calon.push({
      node: teks[0],
      el,
      awalan: asli.slice(0, ketemu.index),
      angka: parseInt(potongan[1], 10),
      akhiran
    });
  });
  if (!calon.length) return;

  const pengamat = new IntersectionObserver((entries, obs) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      obs.unobserve(e.target);
      const item = calon.find((c) => c.el === e.target);
      if (item) ykHitung(item);
    });
  }, { threshold: 0.4 });

  calon.forEach((c) => { c.el.classList.add('yk-count'); pengamat.observe(c.el); });
}

function ykHitung(item) {
  const mulai = performance.now();
  const durasi = 900;
  let tampil = item.el.textContent;
  function langkah(ms) {
    // Kalau teks berubah dari luar (mis. builder menyunting), berhenti dan
    // biarkan teks terbaru menang.
    if (item.el.textContent !== tampil || !item.el.contains(item.node)) return;
    const p = Math.min(1, (ms - mulai) / durasi);
    const maju = 1 - Math.pow(1 - p, 3);
    tampil = item.awalan + Math.round(item.angka * maju) + item.akhiran;
    item.node.nodeValue = tampil;
    if (p < 1) { requestAnimationFrame(langkah); } else { item.node.nodeValue = item.awalan + item.angka + item.akhiran; }
  }
  requestAnimationFrame(langkah);
}

/* --- hero: topeng dibuka + paralaks ringan pada foto --- */
function initHeroMotion() {
  const hero = document.querySelector('.hero-slider');
  if (!hero || YK_REDUCED) return;
  document.documentElement.classList.add('yk-armed');
  const isi = hero.querySelector('.hero-content');
  if (isi) {
    Array.from(isi.children).forEach((el, i) => {
      if (el.getAttribute('data-yk-reveal') !== null) return;
      el.setAttribute('data-yk-reveal', 'mask');
      el.style.setProperty('--yk-delay', (120 + i * 110) + 'ms');
    });
    requestAnimationFrame(() => requestAnimationFrame(() => {
      Array.from(isi.children).forEach((el) => el.classList.add('yk-in'));
    }));
  }
  const foto = hero.querySelectorAll('.hero-slide img');
  if (!foto.length) return;
  let menunggu = false;
  function geser() {
    menunggu = false;
    const y = window.scrollY || 0;
    if (y > hero.offsetHeight) return;
    foto.forEach((img) => { img.style.transform = 'translate3d(0,' + (y * 0.14).toFixed(1) + 'px,0) scale(1.06)'; });
  }
  window.addEventListener('scroll', () => {
    if (menunggu) return;
    menunggu = true;
    requestAnimationFrame(geser);
  }, { passive: true });
}
