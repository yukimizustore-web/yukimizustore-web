/* ========================================
   CAHAYA KERJA — SCRIPT UTAMA (arsip firma)
   Daftar dibaca dari window.YK_SITE_CONFIG.
   Array di bawah hanya dipakai kalau config belum ada.
   ======================================== */

document.addEventListener('DOMContentLoaded', () => {

  const cfg = window.YK_SITE_CONFIG || {};

  // ===== DATA LAYANAN BAWAAN (FALLBACK) =====
  const FALLBACK_PRODUCTS = [
    { id: 'audit', name: 'Audit & Strategi Bisnis', cat: 'konsultasi', catLabel: 'Konsultasi Bisnis', price: 'Mulai Rp4.500.000', badge: 'Tersedia', image: 'assets/images/a-1.jpg', desc: 'Pemetaan kondisi dan arah perusahaan: membedah proses, membaca data, lalu menyusun prioritas 12 bulan yang realistis. Cocok untuk Anda yang merasa sibuk tapi sulit maju.', specs: ['Sesi penggalian masalah', 'Audit alur kerja dan data', 'Pemetaan kompetitor & peluang', 'Prioritas dan quick win', 'Rencana kerja 12 bulan', 'Rapat peninjauan berkala'] },
    { id: 'sistem', name: 'Sistem & Aplikasi Internal', cat: 'teknologi', catLabel: 'Sistem & Aplikasi', price: 'Mulai Rp18.000.000', badge: 'Tersedia', image: 'assets/images/a-2.jpg', desc: 'Merapikan pekerjaan yang masih manual ke dalam satu sistem: keuangan, stok, dan laporan berjalan dalam satu tempat. Termasuk migrasi data lama dan pelatihan tim.', specs: ['Analisis proses & kebutuhan', 'Pemilihan platform yang pas', 'Konfigurasi & integrasi data', 'Migrasi data lama', 'Uji coba bersama tim', 'Dukungan setelah go-live'] },
    { id: 'pertumbuhan', name: 'Pertumbuhan Pemasaran', cat: 'pemasaran', catLabel: 'Pemasaran', price: 'Mulai Rp7.000.000/bln', badge: 'Tersedia', image: 'assets/images/a-3.jpg', desc: 'Menata branding, konten, dan iklan supaya mendatangkan pembeli yang tepat, bukan sekadar dilihat. Diukur dari konversi dan biaya akuisisi, bukan likes semata.', specs: ['Tinjauan kanal & aset yang ada', 'Perumusan pesan & positioning', 'Pemasangan iklan & penargetan', 'Produksi konten rutin', 'Dasbor metrik sederhana', 'Optimasi tiap bulan'] },
    { id: 'operasional', name: 'Penataan Operasional & Gudang', cat: 'operasi', catLabel: 'Operasional', price: 'Sesuai kebutuhan', badge: 'Slot Terbatas', image: 'assets/images/a-4.jpg', desc: 'Menata ulang alur kerja harian, gudang, dan distribusi supaya lebih hemat dan bisa dilacak. Termasuk penyusunan SOP dan cara cek stok yang konsisten.', specs: ['Peninjauan alur kerja saat ini', 'Pemetaan kendala & biaya', 'Tata letak gudang & alur barang', 'SOP & prosedur cek stok', 'Seleksi mitra/vendor', 'Pendampingan penerapan'] },
    { id: 'sumberdaya', name: 'Pelatihan & Pengembangan SDM', cat: 'orang', catLabel: 'Orang & Pelatihan', price: 'Mulai Rp3.000.000', badge: 'Tersedia', image: 'assets/images/a-5.jpg', desc: 'Menaikkan kapasitas tim lewat pelatihan yang bisa langsung dipakai: kepemimpinan, kemampuan teknis, sampai budaya kerja. Disusun sesuai kondisi lapangan, bukan teori umum.', specs: ['Pemetaan kompetensi tim', 'Penyusunan materi', 'Sesi kelas & lokakarya', 'Alat ukur hasil pelatihan', 'Sertifikasi bersama mitra', 'Laporan & tindak lanjut'] },
    { id: 'pendampingan', name: 'Dukungan Teknis Berkelanjutan', cat: 'teknologi', catLabel: 'Sistem & Aplikasi', price: 'Mulai Rp2.500.000/bln', badge: 'Tersedia', image: 'assets/images/a-6.jpg', desc: 'Tim yang tetap standby setelah sistem berjalan: memantau, memperbaiki, dan mendampingi saat ada kendala. Anda punya tempat bertanya, bukan ditinggal setelah proyek selesai.', specs: ['Pantau kesehatan sistem', 'Perbaikan bug & penanganan insiden', 'Pembaruan & penambalan berkala', 'Kanal bantuan prioritas', 'Laporan kondisi bulanan', 'Konsultasi penyesuaian fitur'] }
  ];

  // ===== DATA DARI BUILDER =====
  const products = Array.isArray(cfg.products) ? cfg.products : FALLBACK_PRODUCTS;
  // Kategori dan testimoni tidak punya array cadangan di sini: kalau config belum ada,
  // konten statis hasil cetakan HTML dibiarkan apa adanya.
  const categories = Array.isArray(cfg.categories) ? cfg.categories : null;
  const testimonials = Array.isArray(cfg.testimonials) ? cfg.testimonials : null;
  const brandName = String((cfg.text || {})['brand.name'] || 'Cahaya Kerja');
  // Daftar halaman dari builder: null kalau config belum punya (proyek lama).
  const pageEntries = Array.isArray(cfg.pages) && cfg.pages.length ? cfg.pages : null;

  function isPageActive(file) {
    if (!pageEntries) return true;
    const entry = pageEntries.find((page) => page.file === file);
    return !entry || entry.active !== false;
  }

  const PLACEHOLDER_IMAGE = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300">' +
    '<rect width="400" height="300" fill="#ECECEC"/>' +
    '<text x="200" y="156" font-family="sans-serif" font-size="18" fill="#8A8A8A" text-anchor="middle">Foto belum tersedia</text>' +
    '</svg>'
  );

  function esc(value) {
    return String(value === undefined || value === null ? '' : value).replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }

  function waDigits() {
    return String((cfg.links || {})['wa.link'] || '').replace(/[^0-9]/g, '');
  }

  function waHref(message) {
    const digits = waDigits();
    if (digits.length < 8) return 'contact.html';
    return 'https://wa.me/' + digits + '?text=' + encodeURIComponent(message);
  }

  function ratingStars(value) {
    const score = Math.min(5, Math.max(0, Math.round(Number(value) || 0)));
    return '★★★★★'.slice(0, score) + '☆☆☆☆☆'.slice(0, 5 - score);
  }

  function pad2(value) {
    return (value < 10 ? '0' : '') + String(value);
  }

  function attachImageFallback(root) {
    root.querySelectorAll('img[data-fallback]').forEach((img) => {
      img.addEventListener('error', () => {
        img.removeAttribute('data-fallback');
        img.src = PLACEHOLDER_IMAGE;
      }, { once: true });
    });
  }

  // Setiap layanan punya berkas HTML sendiri yang dibuat builder saat menyimpan.
  function productPageUrl(id) {
    return 'produk-' + id + '.html';
  }

  // Lencana "tersedia" kecuali badge yang terang-terangan berarti belum siap.
  function isPreorderBadge(badge) {
    return /^(pre.?order|waitlist|slot terbatas|back.?order|habis|limit)$/i.test(String(badge || '').trim());
  }

  function productCard(p) {
    return `
      <article class="product-card fade-in visible">
        <div class="product-img">
          <img src="${esc(p.image) || PLACEHOLDER_IMAGE}" alt="${esc(p.name)}" loading="lazy" data-fallback>
          <span class="badge badge-${isPreorderBadge(p.badge) ? 'preorder' : 'ready'}">${esc(p.badge)}</span>
      </div>
        <div class="product-info">
          <span class="product-cat">${esc(p.catLabel)}</span>
          <h3>${esc(p.name)}</h3>
          <p class="product-price">${esc(p.price)}</p>
          <a href="${productPageUrl(esc(p.id))}" class="btn btn-outline btn-sm">Detail Layanan</a>
        </div>
      </article>
    `;
  }

  function matchesQuery(product, query) {
    const q = query.toLowerCase();
    return [product.name, product.catLabel, product.desc].some(
      (field) => String(field || '').toLowerCase().includes(q)
    ) || (Array.isArray(product.specs) && product.specs.some(
      (spec) => String(spec).toLowerCase().includes(q)
    ));
  }

  // Ringkasan cakupan kerja untuk baris indeks layanan: dua butir pertama specs.
  function scopeSummary(p) {
    const specs = Array.isArray(p.specs) ? p.specs.filter(Boolean) : [];
    if (!specs.length) return String(p.desc || '').split(/[.;]/)[0];
    return specs.slice(0, 2).join(' · ');
  }

  // Label bidang untuk baris indeks; ikut daftar kategori kalau config ada.
  function categoryLabel(catId, fallback) {
    if (categories) {
      const found = categories.find((cat) => cat.id === catId);
      if (found && found.label) return found.label;
    }
    return fallback;
  }

  // ===== ELEMENTS =====
  const navbar = document.getElementById('navbar');
  const navToggle = document.getElementById('navToggle');
  const navMenu = document.getElementById('navMenu');
  const fadeElements = document.querySelectorAll('.fade-in');
  const faqItems = document.querySelectorAll('.faq-item');
  const contactForm = document.getElementById('contactForm');
  const productSearch = document.getElementById('productSearch');
  const navSearch = document.getElementById('navSearch');
  const productGrid = document.getElementById('productGrid');
  const siRows = document.getElementById('siRows');
  const pagination = document.getElementById('pagination');
  const filterGroup = document.getElementById('filterGroup');
  const searchDropdown = document.getElementById('searchDropdown');

  // ===== NAVBAR SCROLL =====
  function handleScroll() {
    if (!navbar) return;
    navbar.classList.toggle('is-scrolled', window.scrollY > 60);
  }
  window.addEventListener('scroll', handleScroll);
  handleScroll();

  // ===== MOBILE MENU =====
  if (navToggle) {
    navToggle.addEventListener('click', () => {
      navToggle.classList.toggle('active');
      navMenu.classList.toggle('active');
      document.body.style.overflow = navMenu.classList.contains('active') ? 'hidden' : '';
    });

    // Delegasi, supaya tautan hasil render ulang (Tahap 3) ikut menutup menu mobile.
    if (navMenu) {
      navMenu.addEventListener('click', (event) => {
        if (!event.target.closest('.nav-link')) return;
        navToggle.classList.remove('active');
        navMenu.classList.remove('active');
        document.body.style.overflow = '';
      });
    }
  }

  // ===== ACTIVE NAV LINK =====
  const currentPageFile = window.location.pathname.split('/').pop() || 'index.html';
  // URL bersih (tanpa .html) membuat segmen terakhir kosong atau 'index'.
  const diBeranda = currentPageFile === 'index.html' || currentPageFile === 'index';
  document.querySelectorAll('.nav-link').forEach(link => {
    const href = link.getAttribute('href');
    if (href === currentPageFile || (diBeranda && (href === 'index.html' || href === './'))) {
      link.classList.add('active');
    } else {
      link.classList.remove('active');
    }
  });

  // ===== FADE IN ON SCROLL =====
  if ('IntersectionObserver' in window) {
    const fadeObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });
    fadeElements.forEach(el => fadeObserver.observe(el));
  } else {
    fadeElements.forEach(el => el.classList.add('visible'));
  }

  // ===== FAQ ACCORDION =====
  faqItems.forEach(item => {
    const question = item.querySelector('.faq-question');
    if (!question) return;
    question.addEventListener('click', () => {
      const isActive = item.classList.contains('active');
      faqItems.forEach(other => {
        if (other !== item) {
          other.classList.remove('active');
          const q = other.querySelector('.faq-question');
          if (q) q.setAttribute('aria-expanded', 'false');
        }
      });
      item.classList.toggle('active');
      question.setAttribute('aria-expanded', !isActive);
    });
  });

  // ===== CONTACT FORM: serah terima WhatsApp, bukan pura-pura berhasil =====
  if (contactForm) {
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    status.style.marginTop = '14px';
    status.style.fontSize = '0.9rem';
    status.style.color = 'var(--coral)';
    contactForm.appendChild(status);

    function formValue(selector) {
      const field = contactForm.querySelector(selector);
      return field ? String(field.value || '').trim() : '';
    }

    function contactDraft() {
      const subjekField = contactForm.querySelector('#subjek');
      const subjek =
        subjekField && subjekField.selectedOptions.length
          ? subjekField.selectedOptions[0].textContent.trim()
          : formValue('#subjek');
      return [
        'Halo ' + brandName + ', saya ' + (formValue('#nama') || 'calon klien') + '.',
        formValue('#nama-usaha') ? 'Usaha: ' + formValue('#nama-usaha') : '',
        'Perihal: ' + subjek,
        formValue('#telepon') ? 'Nomor saya: ' + formValue('#telepon') : '',
        formValue('#email') ? 'Pos-el: ' + formValue('#email') : '',
        formValue('#pesan')
      ]
        .filter(Boolean)
        .join('\n');
    }

    function showStatus(message, link) {
      status.textContent = '';
      status.appendChild(document.createTextNode(message + ' '));
      if (!link) return;
      const a = document.createElement('a');
      a.href = link;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = 'Buka WhatsApp';
      a.style.fontWeight = '700';
      status.appendChild(a);
    }

    contactForm.addEventListener('submit', (event) => {
      event.preventDefault();
      if (waDigits().length < 8) {
        showStatus('Nomor WhatsApp firma belum diisi di builder, jadi pesan belum bisa dikirim ke mana-mana. Isi nomornya di tab Tautan.', null);
        return;
      }
      const href = waHref(contactDraft());
      showStatus('Pesan sudah disiapkan di WhatsApp. Kalau jendelanya tidak terbuka sendiri, pakai tautan ini:', href);
      window.open(href, '_blank', 'noopener');
    });
  }

  // ===== STATE KATALOG =====
  let currentFilter = 'all';
  let currentPageNum = 1;
  let searchQuery = '';
  const itemsPerPage = 6;

  // Check URL parameter ?cat=... for auto-filter
  const urlParams = new URLSearchParams(window.location.search);
  const catParam = urlParams.get('cat');
  const knownCats = categories
    ? categories.map(cat => cat.id)
    : Array.from(new Set(products.map(p => p.cat)));
  if (catParam && knownCats.includes(catParam)) {
    currentFilter = catParam;
  }

  // ===== SEARCH FUNCTION =====
  function performSearch(query) {
    searchQuery = query.trim();
    currentPageNum = 1;
    renderCatalog();
    // If on index or other page and using navSearch, redirect to products page
    if (window.location.pathname.indexOf('products.html') === -1 && searchQuery.length > 0) {
      window.location.href = `products.html?search=${encodeURIComponent(searchQuery)}`;
    }
  }

  // Check if redirected with ?search=...
  const searchParam = urlParams.get('search');
  if (searchParam) {
    searchQuery = searchParam;
    if (productSearch) productSearch.value = searchQuery;
    if (navSearch) navSearch.value = searchQuery;
  }

  // Bind search inputs
  if (productSearch) {
    productSearch.addEventListener('input', (e) => {
      performSearch(e.target.value);
    });
    productSearch.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') performSearch(e.target.value);
    });
  }

  if (navSearch) {
    navSearch.addEventListener('input', (e) => {
      // Live dropdown suggestions
      const val = e.target.value.trim().toLowerCase();
      if (val.length < 2) {
        if (searchDropdown) searchDropdown.style.display = 'none';
        return;
      }
      const matches = products.filter(p =>
        String(p.name || '').toLowerCase().includes(val) ||
        String(p.catLabel || '').toLowerCase().includes(val)
      ).slice(0, 5);

      if (searchDropdown) {
        if (matches.length > 0) {
          searchDropdown.innerHTML = matches.map(p => `
            <a href="${productPageUrl(esc(p.id))}" style="display:flex;align-items:center;gap:12px;padding:10px 16px;text-decoration:none;color:inherit;border-bottom:1px solid #E2DCD0;">
              <img src="${esc(p.image) || PLACEHOLDER_IMAGE}" alt="${esc(p.name)}" style="width:40px;height:40px;object-fit:cover;border-radius:2px;" data-fallback>
              <div>
                <div style="font-weight:600;font-size:14px;">${esc(p.name)}</div>
                <div style="font-size:12px;color:#857A69;">${esc(p.catLabel)} · ${esc(p.price)}</div>
              </div>
            </a>
          `).join('');
        } else {
          searchDropdown.innerHTML = '<div style="padding:12px 16px;color:#857A69;font-size:14px;">Layanan tidak ditemukan</div>';
        }
        attachImageFallback(searchDropdown);
        searchDropdown.style.display = 'block';
      }
    });

    navSearch.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        if (searchDropdown) searchDropdown.style.display = 'none';
        performSearch(e.target.value);
      }
    });

    // Hide dropdown when clicking outside
    document.addEventListener('click', (e) => {
      if (searchDropdown && !navSearch.contains(e.target) && !searchDropdown.contains(e.target)) {
        searchDropdown.style.display = 'none';
      }
    });
  }

  // ===== DAFTAR YANG LOLOS FILTER & PENCARIAN =====
  function currentList() {
    let filtered = [...products];
    if (currentFilter !== 'all') {
      filtered = filtered.filter(p => p.cat === currentFilter);
    }
    if (searchQuery) {
      filtered = filtered.filter(p => matchesQuery(p, searchQuery));
    }
    const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
    if (currentPageNum > totalPages) currentPageNum = totalPages;
    const start = (currentPageNum - 1) * itemsPerPage;
    return { items: filtered.slice(start, start + itemsPerPage), total: filtered.length, totalPages };
  }

  function emptyMessage(title, text) {
    return `
      <div class="si-empty">
        <h3>${esc(title)}</h3>
        <p>${esc(text)}</p>
        ${searchQuery ? `<button class="btn btn-outline btn-sm" onclick="window.location.href='products.html'" style="margin-top:16px;">Reset Pencarian</button>` : ''}
      </div>
    `;
  }

  // ===== INDEKS LAYANAN (products.html) — baris, bukan kartu =====
  function serviceRow(p, index) {
    return `
      <a class="si-row fade-in visible" href="${productPageUrl(esc(p.id))}">
        <span class="si-no">${pad2(index + 1)}</span>
        <span class="si-plate"><img src="${esc(p.image) || PLACEHOLDER_IMAGE}" alt="${esc(p.name)}" loading="lazy" data-fallback></span>
        <span class="si-name">${esc(p.name)}<small class="si-cat">${esc(categoryLabel(p.cat, p.catLabel))}</small></span>
        <span class="si-scope">${esc(scopeSummary(p))}</span>
        <span class="si-est">${esc(p.price)}<small class="si-mark">${esc(p.badge)} · buka lembar kerja</small></span>
      </a>
    `;
  }

  function renderServiceIndex() {
    if (!siRows) return;
    const { items, total } = currentList();
    siRows.innerHTML = total
      ? items.map(serviceRow).join('')
      : emptyMessage('Tidak ada layanan ditemukan', 'Coba kata kunci lain atau pilih bidang yang berbeda.');
    attachImageFallback(siRows);
  }

  // ===== GRID KARTU (dipakai halaman hasil generator & related) =====
  function renderProducts() {
    if (!productGrid) return;
    const { items, total } = currentList();
    productGrid.innerHTML = total
      ? items.map(productCard).join('')
      : emptyMessage('Tidak ada layanan ditemukan', 'Coba kata kunci lain atau pilih bidang yang berbeda.');
    attachImageFallback(productGrid);

    if (!pagination) return;
    const totalPages = Math.max(1, currentList().totalPages);
    if (totalPages > 1) {
      let pagesHtml = '';
      for (let i = 1; i <= totalPages; i += 1) {
        pagesHtml += `<button class="page-btn ${i === currentPageNum ? 'active' : ''}" data-page="${i}">${i}</button>`;
      }
      pagination.innerHTML = pagesHtml;
      pagination.style.display = 'flex';
      pagination.querySelectorAll('.page-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          currentPageNum = parseInt(btn.dataset.page, 10);
          renderCatalog();
          const anchor = productGrid || siRows;
          if (anchor) anchor.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      });
    } else {
      pagination.innerHTML = '';
      pagination.style.display = 'none';
    }
  }

  function renderCatalog() {
    renderServiceIndex();
    renderProducts();
  }

  // ===== FILTER CHIPS (dibangun dari daftar kategori) =====
  function renderFilterChips() {
    if (!filterGroup) return;
    if (categories) {
      filterGroup.innerHTML = [{ id: 'all', label: 'Semua' }].concat(categories).map((cat) => `
        <button class="filter-btn" data-filter="${esc(cat.id)}">${esc(cat.label)}</button>
      `).join('');
    }
    const chips = filterGroup.querySelectorAll('.filter-btn');
    chips.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.filter === currentFilter);
      btn.addEventListener('click', () => {
        chips.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentFilter = btn.dataset.filter;
        currentPageNum = 1;
        renderCatalog();
      });
    });
  }

  // ===== WILAYAH YANG DIRENDER DARI DATA BUILDER =====
  function fillLinkList(ul, entries) {
    ul.textContent = '';
    entries.forEach((item) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = item.href;
      a.textContent = item.label;
      li.appendChild(a);
      ul.appendChild(li);
    });
  }

  // Menu atas dibangun dari daftar halaman: halaman yang dimatikan hilang dari navigasi.
  function renderNav() {
    if (!navMenu || !pageEntries) return;
    const waAnchor = navMenu.querySelector('a.btn');
    const waItem = waAnchor ? waAnchor.closest('li') : null;
    const frag = document.createDocumentFragment();
    pageEntries
      .filter((page) => page.nav && page.active)
      .forEach((page) => {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.className = 'nav-link';
        a.href = page.file === 'index.html' ? './' : page.file;
        a.textContent = page.label;
        const sedangHalamanProduk = currentPageFile.indexOf('produk-') === 0 && page.file === 'products.html';
        if (page.file === currentPageFile || sedangHalamanProduk) a.classList.add('active');
        li.appendChild(a);
        frag.appendChild(li);
      });
    navMenu.textContent = '';
    navMenu.appendChild(frag);
    if (waItem) {
      navMenu.appendChild(waItem);
      if (waAnchor) waAnchor.href = waHref('Halo ' + brandName + ', saya mau konsultasi...');
    }
  }

  // Kolom Bidang/Informasi di footer ikut daftar, bukan daftar yang ikut footer.
  function renderFooterLinks() {
    const columns = document.querySelectorAll('.footer .footer-links');
    if (!columns.length) return;
    const katalogHidup = isPageActive('products.html');
    columns.forEach((column) => {
      const heading = column.querySelector('h4');
      const ul = column.querySelector('ul');
      if (!heading || !ul) return;
      const judul = heading.textContent.trim().toLowerCase();
      if (judul === 'kategori' || judul === 'bidang') {
        if (!categories || !katalogHidup) {
          column.style.display = 'none';
          return;
        }
        fillLinkList(
          ul,
          categories.map((cat) => ({
            href: 'products.html?cat=' + encodeURIComponent(cat.id),
            label: cat.label
          }))
        );
      }
      if (judul === 'informasi' && pageEntries) {
        const items = pageEntries
          .filter((page) => page.active && page.file !== 'index.html')
          .map((page) => ({ href: page.file, label: page.label }));
        if (pageEntries.some((page) => page.file === 'contact.html' && page.active)) {
          items.push({ href: 'contact.html#faq', label: 'FAQ' });
        }
        fillLinkList(ul, items);
      }
    });
  }

  // Tahun footer mengikuti tanggal hari ini, bukan angka yang diketik saat template dibuat.
  function refreshFooterYear() {
    document.querySelectorAll('.footer-bottom p').forEach((paragraph) => {
      Array.from(paragraph.childNodes).forEach((node) => {
        if (node.nodeType === 3 && /©\s*\d{4}/.test(node.nodeValue || '')) {
          node.nodeValue = node.nodeValue.replace(/©\s*\d{4}/, '© ' + new Date().getFullYear());
        }
      });
    });
  }

  // Tautan di dalam konten (tombol hero, band ajakan, dst.) yang menunjuk halaman mati dibuat
  // tidak aktif dan diberi alasan — tidak dibelokkan ke halaman lain.
  function deadLinkGuard() {
    if (!pageEntries) return;
    document.querySelectorAll('a[href]').forEach((link) => {
      if (link.closest('.nav-menu') || link.closest('footer')) return;
      const href = link.getAttribute('href') || '';
      if (/^(https?:|mailto:|tel:|#)/.test(href)) return;
      const target = href.split('?')[0].split('#')[0];
      const entry = pageEntries.find((page) => page.file === target);
      if (!entry || entry.active !== false) return;
      link.removeAttribute('href');
      link.setAttribute('aria-disabled', 'true');
      link.title = 'Halaman ' + entry.label + ' sedang dimatikan.';
      link.style.opacity = '0.5';
      link.style.cursor = 'not-allowed';
    });
  }

  // ===== BERANDA — indeks bidang di kanan hero (.brief-index) =====
  function renderBriefIndex() {
    const list = document.querySelector('.brief-index .index-list');
    if (!list || !categories) return;
    list.innerHTML = categories.map((cat, index) => {
      const total = products.filter(p => p.cat === cat.id).length;
      return `
        <div class="index-row">
          <span class="row-no">${pad2(index + 1)}</span>
          <span class="row-name">${esc(cat.label)}</span>
          <span class="row-meta">${total} lembar</span>
        </div>
      `;
    }).join('');
  }

  // ===== BERANDA — bidang kerja (.practice-row) =====
  function renderPracticeRows() {
    const section = document.querySelector('.practice');
    const list = section ? section.querySelector('.practice-list') : null;
    if (!list || !categories) return;
    // Tanpa halaman katalog, baris bidang cuma jadi pintu ke alamat yang mati.
    if (!isPageActive('products.html')) {
      section.style.display = 'none';
      return;
    }
    list.innerHTML = categories.map((cat, index) => {
      const items = products.filter(p => p.cat === cat.id);
      const scope = items.length
        ? items.slice(0, 2).map(p => p.name).join(' · ')
        : 'Lembar kerja disusun menyusul';
      return `
        <a class="practice-row" href="products.html?cat=${esc(cat.id)}">
          <span class="pr-no">${pad2(index + 1)}</span>
          <span class="pr-name">${esc(cat.label)}</span>
          <span class="pr-scope">${esc(scope)}</span>
          <span class="pr-arrow">&rarr;</span>
        </a>
      `;
    }).join('');
  }

  // ===== BERANDA — arsip pekerjaan (.proof-entry, maksimal tiga) =====
  function renderProofEntries() {
    const list = document.querySelector('.proof-list');
    if (!list) return;
    const picked = products.slice(0, 3);
    list.innerHTML = picked.length
      ? picked.map((p, index) => `
        <article class="proof-entry fade-in visible">
          <div class="proof-plate">
            <img src="${esc(p.image) || PLACEHOLDER_IMAGE}" alt="${esc(p.name)}" loading="lazy" data-fallback>
          </div>
          <div class="proof-body">
            <span class="proof-cat">${esc(categoryLabel(p.cat, p.catLabel))} · Arsip ${pad2(index + 1)}</span>
            <h3 class="proof-name">${esc(p.name)}</h3>
            <p class="proof-desc">${esc(String(p.desc || '').split(/[.;]/)[0])}.</p>
            <p class="proof-price">${esc(p.price)} · ${esc(p.badge)}</p>
            <a class="proof-link" href="${productPageUrl(esc(p.id))}">Buka lembar layanan <span aria-hidden="true">&rarr;</span></a>
          </div>
        </article>
      `).join('')
      : '<p class="si-empty">Belum ada layanan yang ditampilkan di beranda.</p>';
    attachImageFallback(list);
  }

  // ===== HALAMAN KLIEN — dinding kutipan (.wall-entry) =====
  function wallMeta(item) {
    return `
      <div class="wall-meta">
        <div>
          <strong>${esc(item.name)}</strong>
          <span>${esc(item.kota)}${item.produk ? ' — ' + esc(item.produk) : ''}</span>
        </div>
        <img src="${esc(item.image) || PLACEHOLDER_IMAGE}" alt="${esc(item.name)}" loading="lazy" data-fallback>
      </div>
    `;
  }

  function renderCaseWall() {
    const wall = document.querySelector('.case-wall');
    if (!wall || !testimonials) return;
    wall.innerHTML = testimonials.length
      ? testimonials.map((item) => `
        <article class="wall-entry fade-in visible">
          <p class="wall-head">
            <span class="testi-stars">${ratingStars(item.rating)}</span>
            <span>${esc(item.judul)}</span>
          </p>
          <p class="wall-quote">${esc(item.teks)}</p>
          ${wallMeta(item)}
        </article>
      `).join('')
      : '<p class="si-empty">Belum ada catatan klien yang ditampilkan.</p>';
    attachImageFallback(wall);

    const tally = document.querySelector('.wall-tally');
    if (!tally) return;
    const total = testimonials.length;
    const average = total ? testimonials.reduce((sum, item) => sum + Number(item.rating || 0), 0) / total : 0;
    const bars = [5, 4, 3, 2, 1].map((score) => {
      const share = total ? (testimonials.filter(item => Number(item.rating) === score).length / total) * 100 : 0;
      const label = String(Math.round(share * 10) / 10);
      return `
        <div class="rating-bar">
          <span>${score}★</span>
          <div class="bar"><div style="width:${share}%"></div></div>
          <span>${label}%</span>
        </div>
      `;
    }).join('');
    tally.innerHTML = `
      <div class="rating-big">
        <span class="rating-number">${average.toFixed(1)}</span>
        <span class="rating-stars">${ratingStars(Math.round(average))}</span>
        <span class="rating-count">${total ? 'Dari ' + total + ' catatan klien' : 'Belum ada catatan'}</span>
      </div>
      <div class="rating-bars">${bars}</div>
    `;
  }

  // ===== RINGKASAN BIDANG di samping indeks layanan =====
  function renderAsideFields() {
    const list = document.querySelector('.si-fields');
    if (!list || !categories) return;
    if (!isPageActive('products.html')) return;
    list.innerHTML = categories.map((cat) => {
      const total = products.filter(p => p.cat === cat.id).length;
      return `
        <li>
          <a href="products.html?cat=${esc(cat.id)}">${esc(cat.label)}</a>
          <span>${total} lembar</span>
        </li>
      `;
    }).join('');
  }

  renderFilterChips();
  renderCatalog();
  renderNav();
  renderFooterLinks();
  refreshFooterYear();
  renderBriefIndex();
  renderPracticeRows();
  renderProofEntries();
  renderAsideFields();
  renderCaseWall();
  deadLinkGuard();

  // ===== PRODUCT DETAIL =====
  function loadProductDetail() {
    const detailName = document.getElementById('detailName');
    if (!detailName) return; // Not on detail page

    const detailParams = new URLSearchParams(window.location.search);
    const productId = detailParams.get('id');

    if (!productId) {
      showProductNotFound();
      return;
    }

    const product = products.find(p => p.id === productId);
    if (!product) {
      showProductNotFound();
      return;
    }

    // Fill detail
    document.getElementById('breadcrumbName').textContent = product.name;
    const detailImage = document.getElementById('detailImage');
    detailImage.src = product.image || PLACEHOLDER_IMAGE;
    detailImage.alt = product.name;
    detailImage.addEventListener('error', () => {
      detailImage.src = PLACEHOLDER_IMAGE;
    }, { once: true });
    const sheetNo = document.getElementById('sheetNo');
    if (sheetNo) {
      const order = products.findIndex(p => p.id === product.id);
      sheetNo.textContent = 'Lembar ' + pad2(order + 1) + ' / ' + pad2(products.length);
    }
    document.getElementById('detailCat').textContent = categoryLabel(product.cat, product.catLabel);
    document.getElementById('detailName').textContent = product.name;
    document.getElementById('detailPrice').textContent = product.price;
    document.getElementById('detailDesc').textContent = product.desc;

    const badgeEl = document.getElementById('detailBadge');
    badgeEl.textContent = product.badge;
    badgeEl.className = `badge badge-${isPreorderBadge(product.badge) ? 'preorder' : 'ready'}`;

    const specsEl = document.getElementById('detailSpecs');
    if (specsEl) {
      specsEl.innerHTML = (Array.isArray(product.specs) ? product.specs : [])
        .map(s => `<li>${esc(s)}</li>`).join('');
    }

    const waLink = document.getElementById('waLink');
    if (waLink) {
      waLink.href = waHref(`Halo ${brandName}, saya mau tanya soal layanan ${product.name}. Boleh kita bahas singkat dulu?`);
    }

    document.title = `${product.name} — ${brandName}`;

    // Related products
    const related = products.filter(p => p.cat === product.cat && p.id !== product.id).slice(0, 3);
    const relatedGrid = document.getElementById('relatedGrid');
    if (relatedGrid) {
      if (related.length > 0) {
        relatedGrid.innerHTML = related.map(productCard).join('');
        attachImageFallback(relatedGrid);
      } else {
        relatedGrid.innerHTML = '<p class="si-empty">Tidak ada layanan lain pada bidang ini.</p>';
      }
    }
  }

  function showProductNotFound() {
    const detailName = document.getElementById('detailName');
    if (detailName) detailName.textContent = 'Layanan Tidak Ditemukan';
    const detailDesc = document.getElementById('detailDesc');
    if (detailDesc) detailDesc.textContent = 'Maaf, layanan yang Anda cari tidak ada di arsip katalog kami. Silakan kembali ke halaman layanan atau hubungi kami via WhatsApp.';
    const detailPrice = document.getElementById('detailPrice');
    if (detailPrice) detailPrice.style.display = 'none';
    const detailBadge = document.getElementById('detailBadge');
    if (detailBadge) detailBadge.style.display = 'none';
    const detailSpecs = document.getElementById('detailSpecs');
    if (detailSpecs && detailSpecs.parentElement) detailSpecs.parentElement.style.display = 'none';
    const detailImage = document.getElementById('detailImage');
    if (detailImage) detailImage.style.display = 'none';
    const breadcrumbName = document.getElementById('breadcrumbName');
    if (breadcrumbName) breadcrumbName.textContent = 'Tidak Ditemukan';
    const waLink = document.getElementById('waLink');
    if (waLink) {
      waLink.textContent = 'Chat WhatsApp';
      waLink.href = waHref(`Halo ${brandName}, saya mau konsultasi...`);
    }
    const relatedGrid = document.getElementById('relatedGrid');
    if (relatedGrid) relatedGrid.innerHTML = '<p class="si-empty">Tidak ada layanan terkait.</p>';
  }

  loadProductDetail();

});
