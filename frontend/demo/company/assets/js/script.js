/* ========================================
   KATALOG LAYANAN — SCRIPT UTAMA
   Daftar dibaca dari window.YK_SITE_CONFIG.
   Array di bawah hanya dipakai kalau config belum ada.
   ======================================== */

document.addEventListener('DOMContentLoaded', () => {

  const cfg = window.YK_SITE_CONFIG || {};

  // ===== DATA LAYANAN BAWAAN (FALLBACK) =====
  const FALLBACK_PRODUCTS = [
    { id: 'strategi', name: 'Konsultasi Strategi Bisnis', cat: 'konsultasi', catLabel: 'Konsultasi Bisnis', price: 'Mulai Rp5.000.000', badge: 'Tersedia', image: 'assets/images/p-1.jpg', desc: 'Pemetaan arah dan prioritas bisnis: audit kondisi, analisis pasar, dan rencana 12 bulan yang konkret. Cocok untuk Anda yang bingung harus mulai dari mana.', specs: ['Diskusi awal & pembingkaian masalah', 'Audit proses dan data internal', 'Riset pasar & pembanding kompetitor', 'Peta prioritas dan quick win', 'Roadmap 12 bulan', 'Rapat evaluasi berkala'] },
    { id: 'erp', name: 'Implementasi Sistem ERP', cat: 'teknologi', catLabel: 'Solusi Teknologi', price: 'Mulai Rp25.000.000', badge: 'Tersedia', image: 'assets/images/p-2.jpg', desc: 'Digitalisasi alur kerja utama (keuangan, inventori, procurement) dalam satu sistem terintegrasi, plus migrasi data dan pelatihan tim.', specs: ['Analisis proses & kesenjangan', 'Pemilihan platform/stack', 'Konfigurasi & integrasi data', 'Migrasi data lama', 'Uji penerimaan (UAT)', 'Dukungan pasca-go-live'] },
    { id: 'aplikasi', name: 'Pengembangan Web & Aplikasi', cat: 'teknologi', catLabel: 'Solusi Teknologi', price: 'Mulai Rp15.000.000', badge: 'Tersedia', image: 'assets/images/p-3.jpg', desc: 'Membangun aplikasi web atau mobile yang menyesuaikan cara kerja tim Anda, bukan sebaliknya. Dari MVP sampai sistem produksi yang tahan pakai.', specs: ['Discovery & alur pengguna', 'Desain antarmuka', 'Pengembangan & integrasi API', 'Pengujian QA', 'Deployment & monitoring', 'Pemeliharaan berkala'] },
    { id: 'marketing', name: 'Kampanye Digital Marketing', cat: 'marketing', catLabel: 'Digital Marketing', price: 'Mulai Rp8.000.000/bln', badge: 'Tersedia', image: 'assets/images/p-4.jpg', desc: 'Perencanaan dan eksekusi kampanye yang terukur: branding, iklan berbayar, dan konten. Fokus pada konversi, bukan sekadar impressions.', specs: ['Audit kanal & aset yang ada', 'Strategi pesan & positioning', 'Setup iklan & penargetan', 'Produksi konten', 'Dashboard metrik', 'Optimasi bulanan'] },
    { id: 'logistik', name: 'Manajemen Rantai Pasok', cat: 'logistik', catLabel: 'Logistik', price: 'Sesuai kebutuhan', badge: 'Slot Terbatas', image: 'assets/images/p-5.jpg', desc: 'Menata ulang alur pasok, gudang, dan distribusi agar lebih hemat dan bisa dilacak. Termasuk penataan SOP dan sistem pelacakan stok.', specs: ['Asesmen rantai pasok eksisting', 'Pemetaan hambatan & biaya', 'Desain tata letak gudang', 'SOP & pelacakan stok', 'Seleksi vendor/mitra', 'Pendampingan implementasi'] },
    { id: 'sdm', name: 'Pelatihan & Sertifikasi SDM', cat: 'sdm', catLabel: 'SDM & Pelatihan', price: 'Mulai Rp3.500.000', badge: 'Tersedia', image: 'assets/images/p-6.jpg', desc: 'Program pelatihan dan sertifikasi untuk menaikkan kapasitas tim: kepemimpinan, teknis, hingga budaya kerja, disusun sesuai kebutuhan lapangan.', specs: ['Asesmen kompetensi tim', 'Desain kurikulum', 'Sesi pelatihan (kelas/lokakarya)', 'Instrumen evaluasi', 'Sertifikasi mitra', 'Laporan & rekomendasi lanjutan'] }
  ];

  // ===== DATA DARI BUILDER =====
  const products = Array.isArray(cfg.products) ? cfg.products : FALLBACK_PRODUCTS;
  // Kategori dan testimoni tidak punya fallback di sini: kalau config belum ada,
  // konten statis hasil cetakan HTML dibiarkan apa adanya.
  const categories = Array.isArray(cfg.categories) ? cfg.categories : null;
  const testimonials = Array.isArray(cfg.testimonials) ? cfg.testimonials : null;
  const brandName = String((cfg.text || {})['brand.name'] || 'Karya Nusantara');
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

  function attachImageFallback(root) {
    root.querySelectorAll('img[data-fallback]').forEach((img) => {
      img.addEventListener('error', () => {
        img.removeAttribute('data-fallback');
        img.src = PLACEHOLDER_IMAGE;
      }, { once: true });
    });
  }

  // Setiap produk punya berkas HTML sendiri yang dibuat builder saat menyimpan.
  function productPageUrl(id) {
    return 'produk-' + id + '.html';
  }

  // Lencana "siap pesan" kecuali badge yang terang-terangan berarti belum tersedia.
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
  const pagination = document.getElementById('pagination');
  const filterGroup = document.getElementById('filterGroup');
  const searchDropdown = document.getElementById('searchDropdown');

  // ===== NAVBAR SCROLL =====
  function handleScroll() {
    if (window.scrollY > 60) {
      navbar.style.boxShadow = '0 4px 24px rgba(0,0,0,0.15)';
    } else {
      navbar.style.boxShadow = 'none';
    }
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

  // ===== CONTACT FORM: serah terima WhatsApp, bukan pura-pura terkirim =====
  if (contactForm) {
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    status.style.marginTop = '14px';
    status.style.color = '#5B6570';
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
        'Subjek: ' + subjek,
        formValue('#telepon') ? 'Nomor saya: ' + formValue('#telepon') : '',
        formValue('#email') ? 'Email: ' + formValue('#email') : '',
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
        showStatus('Nomor WhatsApp toko belum diisi di builder, jadi pesan belum bisa dikirim ke mana-mana. Isi nomornya di tab Tautan.', null);
        return;
      }
      const href = waHref(contactDraft());
      showStatus('Pesan sudah disiapkan di WhatsApp. Kalau jendelanya tidak terbuka sendiri, pakai tautan ini:', href);
      window.open(href, '_blank', 'noopener');
    });
  }

  // ===== PRODUCT CATALOG STATE =====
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

  // ===== SEARCH FUNCTION (IMPROVED) =====
  function performSearch(query) {
    searchQuery = query.trim();
    currentPageNum = 1;
    renderProducts();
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
            <a href="product-detail.html?id=${esc(p.id)}" style="display:flex;align-items:center;gap:12px;padding:10px 16px;text-decoration:none;color:inherit;border-bottom:1px solid #f0f0f0;">
              <img src="${esc(p.image) || PLACEHOLDER_IMAGE}" alt="${esc(p.name)}" style="width:40px;height:40px;object-fit:cover;border-radius:6px;" data-fallback>
              <div>
                <div style="font-weight:600;font-size:14px;">${esc(p.name)}</div>
                <div style="font-size:12px;color:#888;">${esc(p.catLabel)} · ${esc(p.price)}</div>
              </div>
            </a>
          `).join('');
        } else {
          searchDropdown.innerHTML = '<div style="padding:12px 16px;color:#888;font-size:14px;">Layanan tidak ditemukan</div>';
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

  // ===== RENDER PRODUCTS =====
  function renderProducts() {
    if (!productGrid) return;

    let filtered = [...products];

    // Filter by category
    if (currentFilter !== 'all') {
      filtered = filtered.filter(p => p.cat === currentFilter);
    }

    // Filter by search (name, catLabel, desc, specs)
    if (searchQuery) {
      filtered = filtered.filter(p => matchesQuery(p, searchQuery));
    }

    // Pagination
    const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
    if (currentPageNum > totalPages) currentPageNum = totalPages;
    const start = (currentPageNum - 1) * itemsPerPage;
    const paginated = filtered.slice(start, start + itemsPerPage);

    // Render grid
    if (paginated.length === 0) {
      productGrid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 60px 20px; color: #888;">
          <h3 style="margin-bottom: 8px; color: #333;">Tidak ada layanan ditemukan</h3>
          <p>Coba kata kunci lain atau pilih sektor berbeda.</p>
          ${searchQuery ? `<button class="btn btn-outline btn-sm" onclick="window.location.href='products.html'" style="margin-top:16px;">Reset Pencarian</button>` : ''}
        </div>
      `;
    } else {
      productGrid.innerHTML = paginated.map(productCard).join('');
      attachImageFallback(productGrid);
    }

    // Render pagination
    if (pagination) {
      if (totalPages > 1) {
        let pagesHtml = '';
        for (let i = 1; i <= totalPages; i++) {
          pagesHtml += `<button class="page-btn ${i === currentPageNum ? 'active' : ''}" data-page="${i}">${i}</button>`;
        }
        pagination.innerHTML = pagesHtml;
        pagination.style.display = 'flex';

        pagination.querySelectorAll('.page-btn').forEach(btn => {
          btn.addEventListener('click', () => {
            currentPageNum = parseInt(btn.dataset.page);
            renderProducts();
            if (productGrid) productGrid.scrollIntoView({ behavior: 'smooth', block: 'start' });
          });
        });
      } else {
        pagination.innerHTML = '';
        pagination.style.display = 'none';
      }
    }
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
        renderProducts();
      });
    });
  }

  renderFilterChips();

  // Initial render
  renderProducts();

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
      if (waAnchor) waAnchor.href = waHref('Halo ' + brandName + ', saya mau tanya tentang layanan...');
    }
  }

  // Kolom Kategori/Informasi di footer ikut daftar, bukan daftar yang ikut footer.
  function renderFooterLinks() {
    const columns = document.querySelectorAll('.footer .footer-links');
    if (!columns.length) return;
    const katalogHidup = isPageActive('products.html');
    columns.forEach((column) => {
      const heading = column.querySelector('h4');
      const ul = column.querySelector('ul');
      if (!heading || !ul) return;
      const judul = heading.textContent.trim().toLowerCase();
      if (judul === 'kategori') {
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

  // Tautan di dalam konten (tombol hero, banner, dst.) yang menunjuk halaman mati dibuat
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

  function renderCategoryCards() {
    const section = document.querySelector('.categories');
    const grid = section ? section.querySelector('.category-grid') : null;
    if (!grid || !categories) return;
    // Tanpa halaman katalog, kartu kategori cuma jadi pintu ke alamat yang mati.
    if (!isPageActive('products.html')) {
      section.style.display = 'none';
      return;
    }
    grid.innerHTML = categories.map((cat) => {
      const total = products.filter(p => p.cat === cat.id).length;
      return `
        <a href="products.html?cat=${esc(cat.id)}" class="category-card fade-in visible">
          <div class="cat-icon">${esc(cat.icon)}</div>
          <h3>${esc(cat.label)}</h3>
          <span class="cat-count">${total} item</span>
        </a>
      `;
    }).join('');
  }

  function renderFeaturedProducts() {
    const grid = document.querySelector('.featured .product-grid');
    if (!grid) return;
    const featured = products.slice(0, 6);
    grid.innerHTML = featured.length
      ? featured.map(productCard).join('')
      : '<p style="grid-column:1/-1;text-align:center;color:#888;">Belum ada layanan yang ditampilkan.</p>';
    attachImageFallback(grid);
  }

  function testimonialHead(item) {
    return `
      <div class="testi-stars">${ratingStars(item.rating)}</div>
      <p class="testi-text">“${esc(item.teks)}”</p>
      <div class="testi-author">
        <img src="${esc(item.image) || PLACEHOLDER_IMAGE}" alt="${esc(item.name)}" loading="lazy" data-fallback>
        <div>
          <strong>${esc(item.name)}</strong>
          <span>${esc(item.kota)}</span>
        </div>
      </div>
    `;
  }

  function renderTestimonialCarousel() {
    const track = document.querySelector('#testiCarousel .testi-track');
    if (!track || !testimonials) return;
    const picked = testimonials.slice(0, 3);
    track.innerHTML = picked.length
      ? picked.map(item => `<div class="testi-card fade-in visible">${testimonialHead(item)}</div>`).join('')
      : '<p style="color:#888;">Belum ada testimoni yang ditampilkan.</p>';
    attachImageFallback(track);
  }

  function renderTestimonialPage() {
    const list = document.querySelector('.testimonials-page .testi-list');
    if (!list || !testimonials) return;
    list.innerHTML = testimonials.length
      ? testimonials.map((item) => `
        <div class="testi-item fade-in visible">
          <div class="testi-stars">${ratingStars(item.rating)}</div>
          <h4>“${esc(item.judul)}”</h4>
          <p>${esc(item.teks)}</p>
          <div class="testi-meta">
            <img src="${esc(item.image) || PLACEHOLDER_IMAGE}" alt="${esc(item.name)}" loading="lazy" data-fallback>
            <div>
              <strong>${esc(item.name)}</strong>
              <span>${esc(item.kota)}${item.produk ? ' — ' + esc(item.produk) : ''}</span>
            </div>
          </div>
        </div>
      `).join('')
      : '<p style="text-align:center;color:#888;">Belum ada testimoni yang ditampilkan.</p>';
    attachImageFallback(list);

    const summary = document.querySelector('.testimonials-page .rating-summary');
    if (!summary) return;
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
    summary.innerHTML = `
      <div class="rating-big">
        <span class="rating-number">${average.toFixed(1)}</span>
        <div class="rating-stars">${ratingStars(Math.round(average))}</div>
        <span class="rating-count">${total ? 'Dari ' + total + ' ulasan' : 'Belum ada ulasan'}</span>
      </div>
      <div class="rating-bars">${bars}</div>
    `;
  }

  renderNav();
  renderFooterLinks();
  refreshFooterYear();
  renderCategoryCards();
  renderFeaturedProducts();
  renderTestimonialCarousel();
  renderTestimonialPage();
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
    document.getElementById('detailCat').textContent = product.catLabel;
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
      waLink.href = waHref(`Halo ${brandName}, saya tertarik dengan layanan ${product.name}. Bisa dijadwalkan pembahasan?`);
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
        relatedGrid.innerHTML = '<p style="grid-column:1/-1;text-align:center;color:#888;">Tidak ada layanan terkait.</p>';
      }
    }
  }

  function showProductNotFound() {
    const detailName = document.getElementById('detailName');
    if (detailName) detailName.textContent = 'Layanan Tidak Ditemukan';
    const detailDesc = document.getElementById('detailDesc');
    if (detailDesc) detailDesc.textContent = 'Maaf, layanan yang Anda cari tidak tersedia di katalog kami. Silakan kembali ke halaman layanan atau hubungi kami via WhatsApp.';
    const detailPrice = document.getElementById('detailPrice');
    if (detailPrice) detailPrice.style.display = 'none';
    const detailBadge = document.getElementById('detailBadge');
    if (detailBadge) detailBadge.style.display = 'none';
    const detailSpecs = document.getElementById('detailSpecs');
    if (detailSpecs) detailSpecs.parentElement.style.display = 'none';
    const detailImage = document.getElementById('detailImage');
    if (detailImage) detailImage.style.display = 'none';
    const breadcrumbName = document.getElementById('breadcrumbName');
    if (breadcrumbName) breadcrumbName.textContent = 'Tidak Ditemukan';
    const waLink = document.getElementById('waLink');
    if (waLink) {
      waLink.textContent = 'Chat WhatsApp';
      waLink.href = waHref(`Halo ${brandName}, saya mau tanya tentang layanan...`);
    }
    const relatedGrid = document.getElementById('relatedGrid');
    if (relatedGrid) relatedGrid.innerHTML = '<p style="grid-column:1/-1;text-align:center;color:#888;">Tidak ada layanan terkait.</p>';
  }

  loadProductDetail();

});