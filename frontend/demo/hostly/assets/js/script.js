/* ========================================
   NUSACLOUD — PAPAN OPERASI
   Skrip utama gaya hostly.
   Daftar paket, kategori, dan ulasan dibaca dari
   window.YK_SITE_CONFIG; array di bawah hanya dipakai
   kalau config dari builder belum ada.
   ======================================== */

document.addEventListener('DOMContentLoaded', () => {

  const cfg = window.YK_SITE_CONFIG || {};

  // ===== DATA PAKET BAWAAN (FALLBACK) =====
  const FALLBACK_PRODUCTS = [
    { id: 'nano', name: 'VPS Nano', cat: 'kvm', catLabel: 'VPS KVM', price: 'Mulai Rp79.000/bln', badge: 'Tersedia', image: 'assets/images/h-1.jpg', desc: 'Server KVM kecil buat proyek sampingan, portofolio, atau eksperimen. Resource kamu sendiri, bukan node shared yang oversold — dan akses root penuh sejak hari pertama.', specs: ['1 vCPU dedicated', '1 GB RAM', '20 GB NVMe SSD', 'Port 1 Gbps, traffic 5 TB', 'Lokasi: Jakarta & Singapore', 'Akses root penuh'] },
    { id: 'bisnis', name: 'VPS Bisnis', cat: 'cloud', catLabel: 'Cloud Elastis', price: 'Mulai Rp199.000/bln', badge: 'Tersedia', image: 'assets/images/h-2.jpg', desc: 'Paket cloud untuk aplikasi operasional kantor — CRM, toko online, SaaS internal. Bisa upgrade resource kapan pun tanpa kehilangan data, dan ada snapshot buat balik kalau salah konfigurasi.', specs: ['2 vCPU, bisa naik bertahap', '4 GB RAM', '50 GB NVMe SSD', 'Snapshot harian otomatis', 'Network privat & firewall', 'SLA uptime 99,95%'] },
    { id: 'turbo', name: 'Cloud Turbo', cat: 'cloud', catLabel: 'Cloud Elastis', price: 'Mulai Rp449.000/bln', badge: 'Tersedia', image: 'assets/images/h-3.jpg', desc: 'Buat traffic yang susah ditebak: lonjakan datang, tapi kamu tidak harus bayar untuk puncaknya 24 jam. Auto-scaling aktif dan dashboard monitoring bisa kamu buka sendiri.', specs: ['4 vCPU dengan burst', '8 GB RAM', '100 GB NVMe SSD', 'Auto-scaling sampai 3 node', 'Load balancer termasuk', 'Metrik real-time & alert'] },
    { id: 'dedicated-jkt', name: 'Dedicated Server Jakarta', cat: 'dedicated', catLabel: 'Dedicated Server', price: 'Mulai Rp1.250.000/bln', badge: 'Slot Terbatas', image: 'assets/images/h-4.jpg', desc: 'Mesin fisik utuh di data center Jakarta, bukan berbagi dengan siapa pun. Cocok untuk beban kerja berat dan kebutuhan compliance yang minta isolasi fisik.', specs: ['Intel Xeon 8 core', '32 GB RAM ECC', '2 x 1 TB NVMe (RAID 1)', 'Port 1 Gbps unmetered', 'Akses IPMI & KVM over IP', 'Data center Tier III, Jakarta'] },
    { id: 'object-storage', name: 'Object Storage Nusa', cat: 'storage', catLabel: 'Storage & Backup', price: 'Mulai Rp450.000/bln', badge: 'Tersedia', image: 'assets/images/h-5.jpg', desc: 'Penyimpanan kompatibel S3 untuk arsip, gambar, dan backup. Bayar sesuai pemakaian, data direplikasi ke dua zona, dan egress lokal tidak bikin kaget di tagihan.', specs: ['Mulai 1 TB kapasitas', 'API kompatibel S3', 'Replikasi dua zona', 'Versioning & lifecycle policy', 'Egress lokal gratis', 'Durabilitas 11 angka sembilan'] },
    { id: 'hardening', name: 'Hardening & Proteksi', cat: 'keamanan', catLabel: 'Keamanan', price: 'Sesuai kebutuhan', badge: 'Slot Terbatas', image: 'assets/images/h-6.jpg', desc: 'Buat server yang sudah jalan tapi kamu tidak yakin mengamankannya. Audit konfigurasi, hardening, mitigasi DDoS, sampai playbook kalau suatu saat insiden terjadi.', specs: ['Audit konfigurasi & port', 'Hardening berbasis CIS', 'Mitigasi DDoS s.d. 100 Gbps', 'WAF terkelola', 'Monitoring & alert anomali', 'Playbook respons insiden'] }
  ];

  // ===== DATA KATEGORI BAWAAN (FALLBACK) =====
  const FALLBACK_CATEGORIES = [
    { id: 'kvm', label: 'VPS KVM', icon: '🖥️' },
    { id: 'cloud', label: 'Cloud Elastis', icon: '☁️' },
    { id: 'dedicated', label: 'Dedicated Server', icon: '🗄️' },
    { id: 'storage', label: 'Storage & Backup', icon: '📦' },
    { id: 'keamanan', label: 'Keamanan', icon: '🛡️' }
  ];

  // ===== DATA ULASAN BAWAAN (FALLBACK) =====
  const FALLBACK_TESTIMONIALS = [
    { id: 'bagas', name: 'Bagas W.', kota: 'Backend Developer, startup fintech', produk: 'VPS Bisnis', rating: 5, judul: 'Migrasi selesai dalam satu malam', teks: 'Pindah dari provider luar, dikerjakan semalam sampai tuntas, dari DNS sampai rencana rollback. Tidak ada drama, semua diupdate dengan bahasa yang jujur.', image: 'assets/images/h-av1.jpg' },
    { id: 'cindy', name: 'Cindy H.', kota: 'Owner, toko online', produk: 'Cloud Turbo', rating: 5, judul: 'Traffic kampanye naik tiga kali lipat, tetap aman', teks: 'Waktu promo besar, traffic naik drastis dan servernya tetap berdiri. Auto-scaling-nya kerja, tagihannya masih masuk akal — tidak bikin kaget di akhir bulan.', image: 'assets/images/h-av2.jpg' },
    { id: 'fery', name: 'Fery S.', kota: 'Manager IT, perusahaan logistik', produk: 'Dedicated Server Jakarta', rating: 5, judul: 'Butuh server terisolasi, dapat beneran', teks: 'Kami butuh mesin fisik terpisah untuk kebutuhan audit, dan itu dipenuhi persis. Laporan bulanannya jujur — kalau ada insiden ditulis, bukan disembunyikan.', image: 'assets/images/h-av3.jpg' },
    { id: 'gita', name: 'Gita R.', kota: 'Freelance developer', produk: 'VPS Nano', rating: 5, judul: 'Paket kecil, dilayani serius', teks: 'Pakai paket paling kecil tetap ditanya baik-baik soal kebutuhan jaringannya. Rasanya ngobrol sama sesama engineer, bukan script penjualan.', image: 'assets/images/h-av4.jpg' },
    { id: 'yoga', name: 'Yoga P.', kota: 'DevOps, instansi daerah', produk: 'Object Storage Nusa', rating: 4, judul: 'Kompatibel S3, minim perubahan kode', teks: 'API-nya kompatibel S3 jadi aplikasi nyaris tidak diubah, dan latency ke Jakarta bagus. Semoga region storage-nya cepat nambah, itu satu-satunya yang kurang.', image: 'assets/images/h-av5.jpg' },
    { id: 'ratih', name: 'Ratih A.', kota: 'Founder, edtech', produk: 'Hardening & Proteksi', rating: 5, judul: 'Responsnya cepat dan sampai akar', teks: 'Habis kejadian pembobolan di provider lama, audit dan hardening di sini terasa bedanya. Dijelasin sampai ke akar masalahnya, bukan cuma ditambal.', image: 'assets/images/h-av6.jpg' }
  ];

  // ===== DATA YANG DIPAKAI =====
  const products = Array.isArray(cfg.products) ? cfg.products : FALLBACK_PRODUCTS;
  const categories = Array.isArray(cfg.categories) ? cfg.categories : FALLBACK_CATEGORIES;
  const testimonials = Array.isArray(cfg.testimonials) ? cfg.testimonials : FALLBACK_TESTIMONIALS;
  const brandName = String((cfg.text || {})['brand.name'] || cfg.brand || 'NusaCloud');
  const pageEntries = Array.isArray(cfg.pages) && cfg.pages.length ? cfg.pages : null;

  function isPageActive(file) {
    if (!pageEntries) return true;
    const entry = pageEntries.find((page) => page.file === file);
    return !entry || entry.active !== false;
  }

  const PLACEHOLDER_IMAGE = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300">' +
    '<rect width="400" height="300" fill="#14181A"/>' +
    '<text x="200" y="156" font-family="sans-serif" font-size="16" fill="#F1F4EC" text-anchor="middle">Plat foto belum diisi</text>' +
    '</svg>'
  );

  function esc(value) {
    return String(value === undefined || value === null ? '' : value).replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }

  function pad2(value) {
    return (value < 10 ? '0' : '') + String(value);
  }

  // Nomor WhatsApp: dibaca dari konfigurasi builder, dengan cadangan nomor layanan.
  const WA_NUMBER_DEFAULT = '6283832375981';
  const WA_KEY = ['links.wa', 'wa.link', 'wa', 'contact.wa'];
  function nomorDariDasbor() {
    const links = cfg.links || {};
    for (let i = 0; i < WA_KEY.length; i += 1) {
      const digit = String(links[WA_KEY[i]] || '').replace(/[^0-9]/g, '');
      if (digit.length >= 8) return digit;
    }
    return '';
  }
  function waNumber() {
    return nomorDariDasbor() || WA_NUMBER_DEFAULT;
  }

  function waHref(message) {
    return 'https://wa.me/' + waNumber() + '?text=' + encodeURIComponent(message);
  }

  // Lencana: status yang terang-terangan berarti belum tersedia => pra-pesan.
  function isPreorder(badge) {
    return /^(pre.?order|waitlist|slot terbatas|back.?order|habis|limit)$/i.test(String(badge || '').trim());
  }

  function badgeClass(badge) {
    return isPreorder(badge) ? 'badge badge-preorder' : 'badge badge-ready';
  }

  function ratingStars(value) {
    const score = Math.min(5, Math.max(0, Math.round(Number(value) || 0)));
    return '★★★★★'.slice(0, score) + '☆☆☆☆☆'.slice(0, 5 - score);
  }

  function attachImageFallback(root) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll('img[data-fallback]').forEach((img) => {
      img.addEventListener('error', () => {
        img.removeAttribute('data-fallback');
        img.src = PLACEHOLDER_IMAGE;
      }, { once: true });
    });
  }

  // Setiap paket punya berkas halaman sendiri yang dibuat builder saat menyimpan.
  function productPageUrl(id) {
    return 'produk-' + String(id || '') + '.html';
  }

  function specList(product, limit) {
    const specs = Array.isArray(product.specs) ? product.specs : [];
    return specs.slice(0, limit).map((spec) => '<li>' + esc(spec) + '</li>').join('');
  }

  // ===== ELEMEN PAPAN =====
  const navbar = document.getElementById('navbar');
  const navToggle = document.getElementById('navToggle');
  const navMenu = document.getElementById('navMenu');
  const contactForm = document.getElementById('contactForm');
  const productSearch = document.getElementById('productSearch');
  const navSearch = document.getElementById('navSearch');
  const productGrid = document.getElementById('productGrid');
  const pagination = document.getElementById('pagination');
  const filterGroup = document.getElementById('filterGroup');
  const segmentRail = document.getElementById('segmentRail');
  const searchDropdown = document.getElementById('searchDropdown');
  const depotCount = document.getElementById('depotCount');
  const shelfList = document.getElementById('shelfList');
  const voiceStream = document.getElementById('voiceStream');
  const voiceWall = document.getElementById('voiceWall');
  const tallyBoard = document.getElementById('tallyBoard');

  const currentPageFile = window.location.pathname.split('/').pop() || 'index.html';
  // URL bersih (tanpa .html) membuat segmen terakhir kosong atau 'index'.
  const diBeranda = currentPageFile === 'index.html' || currentPageFile === 'index';

  // ===== PITA ATAS: BAYANGAN SAAT DIGULIR =====
  function handleScroll() {
    if (!navbar) return;
    navbar.classList.toggle('is-stuck', window.scrollY > 60);
  }
  window.addEventListener('scroll', handleScroll, { passive: true });
  handleScroll();

  // ===== MENU MOBIL =====
  if (navToggle && navMenu) {
    navToggle.addEventListener('click', () => {
      navToggle.classList.toggle('active');
      navMenu.classList.toggle('active');
      document.body.style.overflow = navMenu.classList.contains('active') ? 'hidden' : '';
    });
    navMenu.addEventListener('click', (event) => {
      if (!event.target.closest('.nav-link')) return;
      navToggle.classList.remove('active');
      navMenu.classList.remove('active');
      document.body.style.overflow = '';
    });
  }

  // ===== TAUTAN AKTIF =====
  document.querySelectorAll('.nav-link').forEach((link) => {
    const href = link.getAttribute('href');
    const halamanProduk = currentPageFile.indexOf('produk-') === 0;
    const pas = href === currentPageFile || (diBeranda && (href === 'index.html' || href === './'))
      || (halamanProduk && href === 'products.html');
    link.classList.toggle('active', pas);
  });

  // ===== MUNCUL SAAT DIGULIR =====
  // Sapuan kedua untuk bagian yang baru dibangun dashboard atau hasil render JavaScript.
  function pasangAmatan() {
    const target = document.querySelectorAll('.fade-in:not(.visible), .fade-up:not(.visible)');
    if (!('IntersectionObserver' in window)) {
      target.forEach((el) => el.classList.add('visible'));
      return;
    }
    const observer = new IntersectionObserver((entries, self) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('visible');
        self.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
    target.forEach((el) => observer.observe(el));
  }
  pasangAmatan();
  window.setTimeout(pasangAmatan, 140);

  // ===== akordeon PERTANYAAN UMUM =====
  const faqItems = document.querySelectorAll('.faq-item');
  faqItems.forEach((item) => {
    const question = item.querySelector('.faq-question');
    if (!question) return;
    question.addEventListener('click', () => {
      const sedangBuka = item.classList.contains('active');
      faqItems.forEach((other) => {
        if (other === item) return;
        other.classList.remove('active');
        const otherQuestion = other.querySelector('.faq-question');
        if (otherQuestion) otherQuestion.setAttribute('aria-expanded', 'false');
      });
      item.classList.toggle('active', !sedangBuka);
      question.setAttribute('aria-expanded', String(!sedangBuka));
    });
  });

  // ===== STATUS JAGA: DIHITUNG DARI JAM PERANGKAT, BUKAN ANGKA KARANGAN =====
  (function tulisStatusJaga() {
    const pill = document.getElementById('openStatus');
    if (!pill) return;
    const sekarang = new Date();
    const hari = sekarang.getDay();
    const jam = sekarang.getHours();
    const hariKerja = hari >= 1 && hari <= 5;
    const jamKerja = jam >= 8 && jam < 18;
    pill.textContent = hariKerja && jamKerja
      ? 'Sekarang: jam kerja berjalan'
      : 'Sekarang: giliran jaga malam';
  })();

  // ===== FORMULIR: SERAH TERIMA KE WHATSAPP =====
  (function rangkaiFormulir() {
    if (!contactForm) return;

    let status = document.getElementById('formMessage');
    if (!status) {
      status = document.createElement('p');
      status.id = 'formMessage';
      status.className = 'form-message';
      status.setAttribute('role', 'status');
      contactForm.appendChild(status);
    }

    function nilai(penanda) {
      const kolom = contactForm.querySelector(penanda);
      return kolom ? String(kolom.value || '').trim() : '';
    }

    function topik() {
      const kolom = contactForm.querySelector('#subjek');
      if (kolom && kolom.selectedOptions && kolom.selectedOptions.length) {
        return kolom.selectedOptions[0].textContent.trim();
      }
      return nilai('#subjek');
    }

    function drafPesan() {
      return [
        'Halo ' + brandName + ', saya ' + (nilai('#nama') || 'calon pelanggan') + '.',
        'Perlu: ' + (topik() || 'informasi umum'),
        nilai('#telepon') ? 'Nomor saya: ' + nilai('#telepon') : '',
        nilai('#email') ? 'Surel: ' + nilai('#email') : '',
        nilai('#pesan') ? 'Kondisi: ' + nilai('#pesan') : 'Kondisi: belum saya tuliskan, mohon diarahkan.'
      ].filter(Boolean).join('\n');
    }

    function tulisPesan(teks, tautanSekunder, jenis) {
      status.hidden = false;
      status.textContent = '';
      status.classList.remove('form-message--error', 'form-message--success');
      status.classList.add('form-message--' + jenis);
      status.appendChild(document.createTextNode(teks + ' '));
      if (tautanSekunder) {
        const tautan = document.createElement('a');
        tautan.href = tautanSekunder;
        tautan.target = '_blank';
        tautan.rel = 'noopener';
        tautan.textContent = 'Buka WhatsApp';
        status.appendChild(tautan);
      }
    }

    contactForm.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!nomorDariDasbor()) {
        // Nomor belum diisi di dasbor: jangan berpura-pura pesan terkirim.
        tulisPesan(
          'Nomor WhatsApp layanan belum diisi di dasbor builder, jadi pesan belum bisa dirangkai. Isi nomornya lebih dulu di tab Tautan.',
          '',
          'error'
        );
        return;
      }
      const tautan = waHref(drafPesan());
      tulisPesan(
        'Pesan Anda sudah dirangkai. Kalau jendela WhatsApp tidak terbuka sendiri, pakai tautan ini.',
        tautan,
        'success'
      );
      window.open(tautan, '_blank', 'noopener');
    });
  })();

  // ===== STATUS RAK =====
  let currentCat = 'all';
  let currentStatus = 'all';
  let currentPageNum = 1;
  let searchQuery = '';
  const itemsPerPage = 4;

  const urlParams = new URLSearchParams(window.location.search);
  const catParam = urlParams.get('cat');
  const knownCats = Array.isArray(categories) && categories.length
    ? categories.map((cat) => cat.id)
    : Array.from(new Set(products.map((item) => item.cat)));
  if (catParam && knownCats.indexOf(catParam) !== -1) currentCat = catParam;
  const searchParam = urlParams.get('search');
  if (searchParam) {
    searchQuery = searchParam;
    if (productSearch) productSearch.value = searchQuery;
    if (navSearch) navSearch.value = searchQuery;
  }

  function cocokQuery(product, query) {
    const q = String(query).toLowerCase();
    return [product.name, product.catLabel, product.desc].some(
      (kolom) => String(kolom || '').toLowerCase().indexOf(q) !== -1
    ) || (Array.isArray(product.specs) && product.specs.some(
      (spec) => String(spec).toLowerCase().indexOf(q) !== -1
    ));
  }

  function saringRak() {
    let hasil = products.slice();
    if (currentCat !== 'all') hasil = hasil.filter((item) => item.cat === currentCat);
    if (currentStatus === 'ready') hasil = hasil.filter((item) => !isPreorder(item.badge));
    if (currentStatus === 'limited') hasil = hasil.filter((item) => isPreorder(item.badge));
    if (searchQuery) hasil = hasil.filter((item) => cocokQuery(item, searchQuery));
    return hasil;
  }

  // ===== KARTU PAKET (halaman rak) =====
  function productCard(product) {
    return '<article class="product-card has-foot fade-in visible">' +
      '<div class="product-img">' +
      '<img src="' + (esc(product.image) || PLACEHOLDER_IMAGE) + '" alt="' + esc(product.name) + '" loading="lazy" data-fallback>' +
      '<span class="' + badgeClass(product.badge) + '">' + esc(product.badge) + '</span>' +
      '</div>' +
      '<div class="product-info">' +
      '<span class="product-cat">' + esc(product.catLabel) + '</span>' +
      '<h3>' + esc(product.name) + '</h3>' +
      '<p class="product-price">' + esc(product.price) + '</p>' +
      '<a href="' + productPageUrl(product.id) + '" class="btn btn-outline btn-sm">Lihat Detail</a>' +
      '</div>' +
      '<div class="product-foot"><ul class="shelf-specs">' + specList(product, 3) + '</ul></div>' +
      '</article>';
  }

  // ===== PENYARING STATUS (chip) =====
  function renderFilterChips() {
    if (!filterGroup) return;
    const pilihan = [
      { id: 'all', label: 'Semua status' },
      { id: 'ready', label: 'Slot tersedia' },
      { id: 'limited', label: 'Slot terbatas' }
    ];
    filterGroup.innerHTML = pilihan.map((item) =>
      '<button type="button" class="filter-btn" data-filter="' + item.id + '">' + esc(item.label) + '</button>'
    ).join('');
    const chips = filterGroup.querySelectorAll('.filter-btn');
    chips.forEach((tombol) => {
      tombol.classList.toggle('active', tombol.dataset.filter === currentStatus);
      tombol.addEventListener('click', () => {
        chips.forEach((lain) => lain.classList.remove('active'));
        tombol.classList.add('active');
        currentStatus = tombol.dataset.filter;
        currentPageNum = 1;
        renderProducts();
      });
    });
  }

  // ===== SEKSI RAK (tombol kategori di rel kiri) =====
  function daftarSeksi() {
    const asal = Array.isArray(categories) && categories.length
      ? categories.map((cat) => ({ id: cat.id, label: cat.label }))
      : Array.from(new Set(products.map((item) => item.cat))).map((id) => {
        const contoh = products.find((item) => item.cat === id) || {};
        return { id, label: contoh.catLabel || id };
      });
    return [{ id: 'all', label: 'Semua seksi' }].concat(asal);
  }

  function renderSegments() {
    if (!segmentRail) return;
    const seksi = daftarSeksi();
    segmentRail.innerHTML = seksi.map((cat) => {
      const jumlah = cat.id === 'all'
        ? products.length
        : products.filter((item) => item.cat === cat.id).length;
      return '<button type="button" class="segment-btn" data-sek="' + esc(cat.id) + '">' +
        '<span class="segment-name">' + esc(cat.label) + '</span>' +
        '<span>' + pad2(jumlah) + '</span></button>';
    }).join('');
    const tombol = segmentRail.querySelectorAll('.segment-btn');
    tombol.forEach((item) => {
      item.classList.toggle('active', item.dataset.sek === currentCat);
      item.addEventListener('click', () => {
        tombol.forEach((lain) => lain.classList.remove('active'));
        item.classList.add('active');
        currentCat = item.dataset.sek;
        currentPageNum = 1;
        renderProducts();
      });
    });
  }

  // ===== PRODUK (halaman rak) =====
  function renderProducts() {
    if (!productGrid) return;
    const hasil = saringRak();
    const totalHalaman = Math.max(1, Math.ceil(hasil.length / itemsPerPage));
    if (currentPageNum > totalHalaman) currentPageNum = totalHalaman;
    const mulai = (currentPageNum - 1) * itemsPerPage;
    const halaman = hasil.slice(mulai, mulai + itemsPerPage);

    if (!halaman.length) {
      productGrid.innerHTML = '<div class="depot-empty"><h3>Rak kosong untuk saringan ini</h3>' +
        '<p>Coba kata kunci lain, pilih seksi yang berbeda, atau lihat seluruh isi rak.</p></div>';
      const reset = document.createElement('button');
      reset.type = 'button';
      reset.className = 'btn btn-outline btn-sm';
      reset.style.marginTop = '16px';
      reset.textContent = 'Atur ulang saringan';
      reset.addEventListener('click', () => {
        currentCat = 'all';
        currentStatus = 'all';
        searchQuery = '';
        currentPageNum = 1;
        if (productSearch) productSearch.value = '';
        renderFilterChips();
        renderSegments();
        renderProducts();
      });
      productGrid.querySelector('.depot-empty').appendChild(reset);
    } else {
      productGrid.innerHTML = halaman.map(productCard).join('');
      attachImageFallback(productGrid);
    }

    if (depotCount) {
      depotCount.textContent = 'Menampilkan ' + halaman.length + ' dari ' + hasil.length +
        ' paket' + (searchQuery ? ' untuk pencarian "' + searchQuery + '"' : '');
    }

    if (pagination) {
      if (totalHalaman > 1) {
        let isian = '';
        for (let i = 1; i <= totalHalaman; i += 1) {
          isian += '<button type="button" class="page-btn' + (i === currentPageNum ? ' active' : '') +
            '" data-page="' + i + '">' + i + '</button>';
        }
        pagination.innerHTML = isian;
        pagination.querySelectorAll('.page-btn').forEach((tombol) => {
          tombol.addEventListener('click', () => {
            currentPageNum = parseInt(tombol.dataset.page, 10);
            renderProducts();
            productGrid.scrollIntoView({ behavior: 'smooth', block: 'start' });
          });
        });
      } else {
        pagination.textContent = '';
      }
    }
  }

  // ===== PENCARIAN =====
  function jalankanSearch(kata) {
    searchQuery = String(kata).trim();
    currentPageNum = 1;
    if (productGrid) {
      renderProducts();
    } else if (searchQuery.length > 0) {
      window.location.href = 'products.html?search=' + encodeURIComponent(searchQuery);
    }
  }

  if (productSearch) {
    productSearch.addEventListener('input', (event) => jalankanSearch(event.target.value));
    productSearch.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') jalankanSearch(event.target.value);
    });
  }

  if (navSearch) {
    navSearch.addEventListener('input', (event) => {
      const kata = String(event.target.value || '').trim().toLowerCase();
      if (!searchDropdown) return;
      if (kata.length < 2) {
        searchDropdown.style.display = 'none';
        return;
      }
      const cocok = products.filter((item) =>
        String(item.name || '').toLowerCase().indexOf(kata) !== -1 ||
        String(item.catLabel || '').toLowerCase().indexOf(kata) !== -1
      ).slice(0, 5);
      searchDropdown.innerHTML = cocok.length
        ? cocok.map((item) => '<a href="' + productPageUrl(item.id) + '">' +
            '<img src="' + (esc(item.image) || PLACEHOLDER_IMAGE) + '" alt="' + esc(item.name) + '" data-fallback>' +
            '<span><span class="search-drop-name">' + esc(item.name) + '</span>' +
            '<span class="search-drop-meta">' + esc(item.catLabel) + ' &middot; ' + esc(item.price) + '</span></span></a>'
          ).join('')
        : '<p class="search-empty">Tidak ada paket yang cocok.</p>';
      attachImageFallback(searchDropdown);
      searchDropdown.style.display = 'block';
    });

    navSearch.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      if (searchDropdown) searchDropdown.style.display = 'none';
      jalankanSearch(event.target.value);
    });

    document.addEventListener('click', (event) => {
      if (!searchDropdown) return;
      if (!navSearch.contains(event.target) && !searchDropdown.contains(event.target)) {
        searchDropdown.style.display = 'none';
      }
    });
  }

  // ===== RAK PAKET DI BERANDA (maksimum tiga baris) =====
  function renderCatalog() {
    if (!shelfList) return;
    const isiRak = products.slice(0, 3);
    if (!isiRak.length) {
      shelfList.innerHTML = '<p class="stream-empty">Belum ada paket yang dipasang di rak.</p>';
      return;
    }
    shelfList.innerHTML = isiRak.map((product, index) =>
      '<article class="shelf-line fade-in visible">' +
      '<p class="shelf-code">' + pad2(index + 1) + '</p>' +
      '<div class="shelf-id">' +
      '<h3>' + esc(product.name) + '</h3>' +
      '<span class="shelf-cat">' + esc(product.catLabel) + '</span>' +
      '</div>' +
      '<ul class="shelf-specs">' + specList(product, 3) + '</ul>' +
      '<p class="shelf-price">' + esc(product.price) + '<span>harga dasar</span></p>' +
      '<p class="shelf-go"><a href="' + productPageUrl(product.id) + '" class="btn btn-sm btn-line">Detail</a></p>' +
      '</article>'
    ).join('');
  }

  // ===== SLIP ULASAN =====
  function slipUlasan(item) {
    return '<article class="slip fade-in visible">' +
      '<div class="slip-head">' +
      '<span class="slip-stars">' + ratingStars(item.rating) + '</span>' +
      '<span class="slip-stamp">' + esc(item.produk || 'Pengguna layanan') + '</span>' +
      '</div>' +
      '<h3 class="slip-title">' + esc(item.judul || '') + '</h3>' +
      '<p class="slip-quote">“' + esc(item.teks || '') + '”</p>' +
      '<div class="slip-by">' +
      '<img class="slip-avatar" src="' + (esc(item.image) || PLACEHOLDER_IMAGE) + '" alt="Foto ' + esc(item.name) + '" loading="lazy" data-fallback>' +
      '<span><strong>' + esc(item.name) + '</strong><span>' + esc(item.kota || '') + '</span></span>' +
      '</div>' +
      '</article>';
  }

  function renderTestimonials() {
    if (voiceStream) {
      const cuplikan = testimonials.slice(0, 3);
      voiceStream.innerHTML = cuplikan.length
        ? cuplikan.map(slipUlasan).join('')
        : '<p class="stream-empty">Belum ada ulasan yang tayang.</p>';
      attachImageFallback(voiceStream);
    }
    if (voiceWall) {
      voiceWall.innerHTML = testimonials.length
        ? testimonials.map(slipUlasan).join('')
        : '<p class="stream-empty">Belum ada ulasan yang tayang.</p>';
      attachImageFallback(voiceWall);
    }
    if (tallyBoard) renderRekapUlasan();
  }

  // Rekap dihitung dari slip yang ada, tanpa pembulatan ke atas.
  function renderRekapUlasan() {
    if (!tallyBoard) return;
    const total = testimonials.length;
    if (!total) {
      tallyBoard.innerHTML = '<p class="stream-empty">Belum ada ulasan untuk dihitung.</p>';
      return;
    }
    const rata = testimonials.reduce((jumlah, item) => jumlah + Number(item.rating || 0), 0) / total;
    const batang = [5, 4, 3, 2, 1].map((nilai) => {
      const jumlah = testimonials.filter((item) => Number(item.rating) === nilai).length;
      const persen = Math.round((jumlah / total) * 1000) / 10;
      return '<div class="rating-bar"><span>' + nilai + '★</span>' +
        '<span class="bar"><span style="width:' + persen + '%"></span></span>' +
        '<span>' + jumlah + '</span></div>';
    }).join('');
    tallyBoard.innerHTML = '<div class="rating-big">' +
      '<span class="rating-number">' + rata.toFixed(1) + '</span>' +
      '<div class="rating-stars">' + ratingStars(Math.round(rata)) + '</div>' +
      '<span class="rating-count">Dari ' + total + ' ulasan pelanggan</span>' +
      '</div><div class="rating-bars">' + batang + '</div>';
  }

  // ===== MENU ATAS DARI DAFTAR HALAMAN =====
  function renderNav() {
    if (!navMenu || !pageEntries) return;
    const tautanWa = navMenu.querySelector('a.btn');
    const butirWa = tautanWa ? tautanWa.closest('li') : null;
    const potongan = document.createDocumentFragment();
    pageEntries
      .filter((page) => page.nav && page.active)
      .forEach((page) => {
        const butir = document.createElement('li');
        const tautan = document.createElement('a');
        tautan.className = 'nav-link';
        tautan.href = page.file === 'index.html' ? './' : page.file;
        tautan.textContent = page.label;
        butir.appendChild(tautan);
        potongan.appendChild(butir);
      });
    navMenu.textContent = '';
    navMenu.appendChild(potongan);
    if (butirWa) {
      navMenu.appendChild(butirWa);
      if (tautanWa) tautanWa.href = waHref('Halo ' + brandName + ', saya mau tanya tentang paket...');
    }
  }

  // ===== KOLOM FOOTER IKUT DAFTAR =====
  function isiDaftarTautan(daftar, isi) {
    daftar.textContent = '';
    isi.forEach((item) => {
      const butir = document.createElement('li');
      const tautan = document.createElement('a');
      tautan.href = item.href;
      tautan.textContent = item.label;
      butir.appendChild(tautan);
      daftar.appendChild(butir);
    });
  }

  function renderFooterLinks() {
    const kolom = document.querySelectorAll('.footer .footer-links');
    if (!kolom.length) return;
    const rakHidup = isPageActive('products.html');
    kolom.forEach((bagian) => {
      const judul = bagian.querySelector('h4');
      const daftar = bagian.querySelector('ul');
      if (!judul || !daftar) return;
      const teks = judul.textContent.trim().toLowerCase();
      if (teks === 'kategori') {
        if (!categories || !categories.length || !rakHidup) {
          bagian.style.display = 'none';
          return;
        }
        isiDaftarTautan(daftar, categories.map((cat) => ({
          href: 'products.html?cat=' + encodeURIComponent(cat.id),
          label: cat.label
        })));
      }
      if (teks === 'informasi' && pageEntries) {
        const isi = pageEntries
          .filter((page) => page.active && page.file !== 'index.html')
          .map((page) => ({ href: page.file, label: page.label }));
        if (pageEntries.some((page) => page.file === 'contact.html' && page.active)) {
          isi.push({ href: 'contact.html#faq', label: 'Pertanyaan Umum' });
        }
        isiDaftarTautan(daftar, isi);
      }
    });
  }

  // Tahun kaki mengikuti tanggal hari ini, bukan angka yang diketik saat template dibuat.
  function refreshFooterYear() {
    document.querySelectorAll('.footer-bottom p').forEach((paragraf) => {
      Array.from(paragraf.childNodes).forEach((simpul) => {
        if (simpul.nodeType === 3 && /©\s*\d{4}/.test(simpul.nodeValue || '')) {
          simpul.nodeValue = simpul.nodeValue.replace(/©\s*\d{4}/, '© ' + new Date().getFullYear());
        }
      });
    });
  }

  // Tautan ke halaman yang dimatikan dibuat tidak aktif — tidak dibelokkan ke halaman lain.
  function deadLinkGuard() {
    if (!pageEntries) return;
    document.querySelectorAll('a[href]').forEach((tautan) => {
      if (tautan.closest('.nav-menu') || tautan.closest('footer')) return;
      const href = tautan.getAttribute('href') || '';
      if (/^(https?:|mailto:|tel:|#)/.test(href)) return;
      const tujuan = href.split('?')[0].split('#')[0];
      const entri = pageEntries.find((page) => page.file === tujuan);
      if (!entri || entri.active !== false) return;
      tautan.removeAttribute('href');
      tautan.setAttribute('aria-disabled', 'true');
      tautan.title = 'Halaman ' + entri.label + ' sedang dimatikan.';
      tautan.style.opacity = '0.5';
      tautan.style.cursor = 'not-allowed';
    });
  }

  // ===== SEMUA TOMBOL WA DI PAPAN MENGIKUT NOMOR =====
  function pasangTautanWa() {
    document.querySelectorAll('a[href^="https://wa.me/"]').forEach((tautan) => {
      const href = tautan.getAttribute('href') || '';
      const query = href.split('?')[1] || '';
      tautan.setAttribute('href', query ? 'https://wa.me/' + waNumber() + '?' + query : waHref('Halo ' + brandName + ', saya mau tanya...'));
    });
    document.querySelectorAll('.dock-wa').forEach((tautan) => {
      if (!tautan.getAttribute('href')) {
        tautan.setAttribute('href', waHref('Halo ' + brandName + ', saya mau tanya kondisi server saya...'));
        tautan.setAttribute('target', '_blank');
        tautan.setAttribute('rel', 'noopener');
      }
    });
  }

  // ===== LEMBAR PAKET (halaman pratinjau & hasil cetak) =====
  function renderDetailPaket() {
    const judul = document.getElementById('detailName');
    if (!judul) return;

    const parameter = new URLSearchParams(window.location.search);
    const id = parameter.get('id');
    const paket = id ? products.find((item) => item.id === id) : null;

    if (!paket) {
      paketTidakDitemukan();
      return;
    }

    const namaHalaman = document.getElementById('breadcrumbName');
    if (namaHalaman) namaHalaman.textContent = paket.name;

    const foto = document.getElementById('detailImage');
    if (foto) {
      foto.src = paket.image || PLACEHOLDER_IMAGE;
      foto.alt = paket.name;
      foto.addEventListener('error', () => { foto.src = PLACEHOLDER_IMAGE; }, { once: true });
    }

    const kategori = document.getElementById('detailCat');
    if (kategori) kategori.textContent = paket.catLabel;
    judul.textContent = paket.name;

    const harga = document.getElementById('detailPrice');
    if (harga) harga.textContent = paket.price;

    const uraian = document.getElementById('detailDesc');
    if (uraian) uraian.textContent = paket.desc;

    const lencana = document.getElementById('detailBadge');
    if (lencana) {
      lencana.textContent = paket.badge;
      lencana.className = badgeClass(paket.badge);
    }

    const spesifikasi = document.getElementById('detailSpecs');
    if (spesifikasi) {
      spesifikasi.innerHTML = (Array.isArray(paket.specs) ? paket.specs : [])
        .map((spec) => '<li>' + esc(spec) + '</li>').join('');
    }

    const tautanWa = document.getElementById('waLink');
    if (tautanWa) {
      tautanWa.href = waHref('Halo ' + brandName + ', saya tertarik dengan paket ' + paket.name + '. Bisa dibantu untuk konsultasi awal?');
    }

    document.title = paket.name + ' — ' + brandName;

    const terkait = products.filter((item) => item.cat === paket.cat && item.id !== paket.id).slice(0, 3);
    const rakTerkait = document.getElementById('relatedGrid');
    if (rakTerkait) {
      rakTerkait.innerHTML = terkait.length
        ? terkait.map(productCard).join('')
        : '<p class="stream-empty">Belum ada paket lain di seksi ini.</p>';
      attachImageFallback(rakTerkait);
    }
  }

  function paketTidakDitemukan() {
    const judul = document.getElementById('detailName');
    if (judul) judul.textContent = 'Paket tidak ditemukan';
    const uraian = document.getElementById('detailDesc');
    if (uraian) uraian.textContent = 'Lembar paket yang Anda minta tidak ada di rak. Silakan kembali ke daftar paket, atau kirim kondisi Anda lewat WhatsApp supaya kami bantu cari yang paling dekat.';
    const harga = document.getElementById('detailPrice');
    if (harga) harga.style.display = 'none';
    const lencana = document.getElementById('detailBadge');
    if (lencana) lencana.style.display = 'none';
    const spesifikasi = document.getElementById('detailSpecs');
    if (spesifikasi) spesifikasi.textContent = '';
    const foto = document.getElementById('detailImage');
    if (foto) foto.style.display = 'none';
    const namaHalaman = document.getElementById('breadcrumbName');
    if (namaHalaman) namaHalaman.textContent = 'Tidak ditemukan';
    const tautanWa = document.getElementById('waLink');
    if (tautanWa) {
      tautanWa.textContent = 'Chat WhatsApp';
      tautanWa.href = waHref('Halo ' + brandName + ', saya mau tanya tentang paket...');
    }
    const rakTerkait = document.getElementById('relatedGrid');
    if (rakTerkait) rakTerkait.innerHTML = '<p class="stream-empty">Belum ada paket lain yang bisa disarankan.</p>';
  }

  // ===== JALANKAN =====
  renderNav();
  renderFooterLinks();
  refreshFooterYear();
  renderFilterChips();
  renderSegments();
  renderProducts();
  renderCatalog();
  renderTestimonials();
  renderDetailPaket();
  pasangTautanWa();
  deadLinkGuard();
  window.setTimeout(pasangAmatan, 260);

});
