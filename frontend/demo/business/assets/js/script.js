/* ========================================
   MELODY MUSIC STORE — MAIN SCRIPT
   Data Produk Lokal + Search Fix
   ======================================== */

document.addEventListener('DOMContentLoaded', () => {

  // ===== DATA PRODUK (GAMBAR LOKAL) =====
  const products = [
    { id: 'fg800', name: 'Yamaha FG800', cat: 'gitar', catLabel: 'Gitar Akustik', price: 'Rp2.500.000', badge: 'Ready', image: 'assets/images/yamahafg800.jpg', desc: 'Gitar akustik entry-level terbaik. Solid top spruce dengan back & side nato. Suara warm dan projection yang bagus untuk harganya.', specs: ['Body: Dreadnought', 'Top: Solid Spruce', 'Back & Side: Nato', 'Neck: Nato', 'Fingerboard: Rosewood', 'Electronics: None'] },
    { id: 'stratocaster', name: 'Fender Player Stratocaster', cat: 'gitar', catLabel: 'Gitar Elektrik', price: 'Rp8.900.000', badge: 'Ready', image: 'assets/images/fenderplayer.jpg', desc: 'Stratocaster made in Mexico dengan pickup Alnico V. Neck maple modern C-profile yang nyaman untuk semua gaya main.', specs: ['Body: Alder', 'Neck: Maple Modern C', 'Fingerboard: Pau Ferro', 'Pickup: Player Series Alnico 5', 'Bridge: 2-Point Tremolo', 'Made in: Mexico'] },
    { id: 'fp30x', name: 'Roland FP-30X', cat: 'keyboard', catLabel: 'Digital Piano', price: 'Rp6.200.000', badge: 'Pre-order', image: 'assets/images/rolandfp30x.jpg', desc: 'Digital piano portable dengan keyboard PHA-4 Standard. Suara SuperNATURAL piano. Bluetooth audio & MIDI built-in.', specs: ['Keys: 88 PHA-4 Standard', 'Polyphony: 256', 'Tones: SuperNATURAL Piano + 56 more', 'Speakers: 11W x 2', 'Connectivity: Bluetooth, USB', 'Weight: 14.8 kg'] },
    { id: 'zildjian', name: 'Zildjian A Custom Set', cat: 'drum', catLabel: 'Cymbal Drum', price: 'Rp3.100.000', badge: 'Ready', image: 'assets/images/zildjiancustomset.jpg', desc: 'Paket cymbal 14" hi-hat, 16" crash, dan 20" ride. Suara bright, crisp, dan musical. Cocok untuk pop, rock, dan jazz.', specs: ['Hi-Hat: 14"', 'Crash: 16"', 'Ride: 20"', 'Alloy: B20 Bronze', 'Finish: Brilliant', 'Made in: USA'] },
    { id: 'ds1', name: 'Boss DS-1 Distortion', cat: 'aksesoris', catLabel: 'Efek Gitar', price: 'Rp850.000', badge: 'Ready', image: 'assets/images/bossds1distortion.jpg', desc: 'Pedal distortion legendaris yang dipakai oleh musisi dari Kurt Cobain sampai Steve Vai. Tone, Level, dan Distortion knob.', specs: ['Controls: Tone, Level, Distortion', 'Bypass: Buffered', 'Power: 9V DC or Battery', 'Made in: Taiwan', 'Warranty: 1 Year'] },
    { id: 'pearl', name: 'Pearl Roadshow Drum Kit', cat: 'drum', catLabel: 'Drum Set', price: 'Rp4.500.000', badge: 'Ready', image: 'assets/images/pearlroadshow.jpg', desc: 'Drum set complete untuk pemula: 22" kick, 12" & 13" rack tom, 16" floor tom, 14" snare. Include hardware dan throne.', specs: ['Bass Drum: 22"x16"', 'Tom: 12"x9", 13"x10"', 'Floor Tom: 16"x16"', 'Snare: 14"x5.5"', 'Hardware: Included', 'Shell: Poplar'] },
    { id: 'sg', name: 'Gibson SG Standard', cat: 'gitar', catLabel: 'Gitar Elektrik', price: 'Rp18.500.000', badge: 'Ready', image: 'assets/images/gibson.jpg', desc: 'Ikon rock dengan body mahogany dan neck mahogany. Pickup 490R & 490T menghasilkan tone yang fat dan sustain panjang.', specs: ['Body: Mahogany', 'Neck: Mahogany Slim Taper', 'Fingerboard: Rosewood', 'Pickup: 490R/490T', 'Hardware: Chrome', 'Made in: USA'] },
    { id: 'marshall', name: 'Marshall DSL40CR', cat: 'ampli', catLabel: 'Ampli Gitar', price: 'Rp7.800.000', badge: 'Ready', image: 'assets/images/marshalldsl40cr.jpg', desc: 'Combo amp 40W dengan 2 channel (Classic Gain & Ultra Gain). Celestion V-type speaker. Reverb built-in dan FX loop.', specs: ['Power: 40W', 'Speaker: 1x12" Celestion V', 'Channels: 2 (4 modes)', 'Reverb: Yes', 'FX Loop: Yes', 'Weight: 22.9 kg'] },
    { id: 'casio', name: 'Casio CT-S300', cat: 'keyboard', catLabel: 'Keyboard Portable', price: 'Rp1.850.000', badge: 'Ready', image: 'assets/images/casiocts300.jpg', desc: 'Keyboard portable dengan 400 tones dan 77 rhythms. Touch response enabled. Dance Music Mode seru untuk pemula.', specs: ['Keys: 61 Touch Response', 'Tones: 400', 'Rhythms: 77', 'Dance Music Mode: Yes', 'Speakers: 2.5W x 2', 'Weight: 4.5 kg'] },
    { id: 'ibanez', name: 'Ibanez RG550', cat: 'gitar', catLabel: 'Gitar Elektrik', price: 'Rp9.200.000', badge: 'Pre-order', image: 'assets/images/ibanezrg550.jpg', desc: 'Gitar metal legendaris kembali di-produksi. Super Wizard neck, pickup V7/S1/V8, dan Edge tremolo. Made in Japan.', specs: ['Body: Basswood', 'Neck: Super Wizard 5pc Maple/Walnut', 'Fingerboard: Maple', 'Pickup: V7/S1/V8', 'Bridge: Edge Tremolo', 'Made in: Japan'] },
    { id: 'shure', name: 'Shure SM58', cat: 'aksesoris', catLabel: 'Mikrofon', price: 'Rp1.200.000', badge: 'Ready', image: 'assets/images/shuresm58.jpg', desc: 'Mikrofon dynamic legendaris untuk vocal. Cardioid pattern, frequency response tailored for vocals. Hampir tidak pernah rusak.', specs: ['Type: Dynamic', 'Pattern: Cardioid', 'Freq Response: 50Hz - 15kHz', 'Connector: XLR', 'Weight: 298g', 'Made in: Mexico/China'] },
    { id: 'alesis', name: 'Alesis Nitro Mesh', cat: 'drum', catLabel: 'Drum Elektrik', price: 'Rp5.900.000', badge: 'Ready', image: 'assets/images/alesisnitromesh.jpg', desc: 'Drum elektrik dengan mesh heads yang responsif. 385 sounds, 60 play-along tracks, dan modul yang mudah digunakan.', specs: ['Pads: 8" Mesh Snare + 3 Toms', 'Cymbals: 10" Hi-Hat, Crash, Ride', 'Sounds: 385', 'Kits: 40', 'Connectivity: USB/MIDI', 'Includes: Rack, Pedals, Throne'] }
  ];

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
  const filterBtns = document.querySelectorAll('.filter-btn');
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

    document.querySelectorAll('.nav-link').forEach(link => {
      link.addEventListener('click', () => {
        navToggle.classList.remove('active');
        navMenu.classList.remove('active');
        document.body.style.overflow = '';
      });
    });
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

  // ===== CONTACT FORM =====
  if (contactForm) {
    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const nama = contactForm.querySelector('#nama')?.value.trim() || 'Anda';
      const btn = contactForm.querySelector('button[type="submit"]');
      const originalText = btn ? btn.textContent : 'Kirim';
      if (btn) {
        btn.textContent = 'Mengirim...';
        btn.disabled = true;
      }
      setTimeout(() => {
        alert(`Terima kasih, ${nama}! Pesan kamu sudah kami terima. Tim kami akan balas dalam 1 x 24 jam.`);
        contactForm.reset();
        if (btn) {
          btn.textContent = originalText;
          btn.disabled = false;
        }
      }, 1200);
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
  if (catParam) {
    const validCats = ['gitar', 'drum', 'keyboard', 'ampli', 'aksesoris'];
    if (validCats.includes(catParam)) {
      currentFilter = catParam;
    }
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
        p.name.toLowerCase().includes(val) ||
        p.catLabel.toLowerCase().includes(val)
      ).slice(0, 5);

      if (searchDropdown) {
        if (matches.length > 0) {
          searchDropdown.innerHTML = matches.map(p => `
            <a href="product-detail.html?id=${p.id}" style="display:flex;align-items:center;gap:12px;padding:10px 16px;text-decoration:none;color:inherit;border-bottom:1px solid #f0f0f0;">
              <img src="${p.image}" alt="${p.name}" style="width:40px;height:40px;object-fit:cover;border-radius:6px;" onerror="this.style.display='none'">
              <div>
                <div style="font-weight:600;font-size:14px;">${p.name}</div>
                <div style="font-size:12px;color:#888;">${p.catLabel} · ${p.price}</div>
              </div>
            </a>
          `).join('');
          searchDropdown.style.display = 'block';
        } else {
          searchDropdown.innerHTML = '<div style="padding:12px 16px;color:#888;font-size:14px;">Produk tidak ditemukan</div>';
          searchDropdown.style.display = 'block';
        }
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
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(p => {
        const inName = p.name.toLowerCase().includes(q);
        const inCat = p.catLabel.toLowerCase().includes(q);
        const inDesc = p.desc.toLowerCase().includes(q);
        const inSpecs = p.specs.some(s => s.toLowerCase().includes(q));
        return inName || inCat || inDesc || inSpecs;
      });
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
          <h3 style="margin-bottom: 8px; color: #333;">Tidak ada produk ditemukan</h3>
          <p>Coba kata kunci lain atau pilih kategori berbeda.</p>
          ${searchQuery ? `<button class="btn btn-outline btn-sm" onclick="window.location.href='products.html'" style="margin-top:16px;">Reset Pencarian</button>` : ''}
        </div>
      `;
    } else {
      productGrid.innerHTML = paginated.map(p => `
        <article class="product-card fade-in visible">
          <div class="product-img">
            <img src="${p.image}" alt="${p.name}" loading="lazy" onerror="this.src='https://via.placeholder.com/400x300?text=${encodeURIComponent(p.name)}'">
            <span class="badge badge-${p.badge === 'Ready' ? 'ready' : 'preorder'}">${p.badge}</span>
          </div>
          <div class="product-info">
            <span class="product-cat">${p.catLabel}</span>
            <h3>${p.name}</h3>
            <p class="product-price">${p.price}</p>
            <a href="product-detail.html?id=${p.id}" class="btn btn-outline btn-sm">Lihat Detail</a>
          </div>
        </article>
      `).join('');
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

  // ===== FILTER BUTTONS =====
  if (filterBtns.length > 0) {
    // Set active based on URL cat param
    if (catParam) {
      filterBtns.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.filter === catParam);
      });
    }

    filterBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        filterBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentFilter = btn.dataset.filter;
        currentPageNum = 1;
        renderProducts();
      });
    });
  }

  // Initial render
  renderProducts();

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
    document.getElementById('detailImage').src = product.image;
    document.getElementById('detailImage').alt = product.name;
    document.getElementById('detailImage').onerror = function() {
      this.src = 'https://via.placeholder.com/600x500?text=' + encodeURIComponent(product.name);
    };
    document.getElementById('detailCat').textContent = product.catLabel;
    document.getElementById('detailName').textContent = product.name;
    document.getElementById('detailPrice').textContent = product.price;
    document.getElementById('detailDesc').textContent = product.desc;

    const badgeEl = document.getElementById('detailBadge');
    badgeEl.textContent = product.badge;
    badgeEl.className = `badge badge-${product.badge === 'Ready' ? 'ready' : 'preorder'}`;

    const specsEl = document.getElementById('detailSpecs');
    if (specsEl) specsEl.innerHTML = product.specs.map(s => `<li>${s}</li>`).join('');

    const waText = `Halo Melody, saya tertarik dengan ${product.name}. Apakah masih ready?`;
    const waLink = document.getElementById('waLink');
    if (waLink) waLink.href = `https://wa.me/6283832375981?text=${encodeURIComponent(waText)}`;

    document.title = `${product.name} — Melody Music Store`;

    // Related products
    const related = products.filter(p => p.cat === product.cat && p.id !== product.id).slice(0, 3);
    const relatedGrid = document.getElementById('relatedGrid');
    if (relatedGrid) {
      if (related.length > 0) {
        relatedGrid.innerHTML = related.map(p => `
          <article class="product-card fade-in visible">
            <div class="product-img">
              <img src="${p.image}" alt="${p.name}" loading="lazy" onerror="this.src='https://via.placeholder.com/400x300?text=${encodeURIComponent(p.name)}'">
              <span class="badge badge-${p.badge === 'Ready' ? 'ready' : 'preorder'}">${p.badge}</span>
            </div>
            <div class="product-info">
              <span class="product-cat">${p.catLabel}</span>
              <h3>${p.name}</h3>
              <p class="product-price">${p.price}</p>
              <a href="product-detail.html?id=${p.id}" class="btn btn-outline btn-sm">Lihat Detail</a>
            </div>
          </article>
        `).join('');
      } else {
        relatedGrid.innerHTML = '<p style="grid-column:1/-1;text-align:center;color:#888;">Tidak ada produk terkait.</p>';
      }
    }
  }

  function showProductNotFound() {
    const detailName = document.getElementById('detailName');
    if (detailName) detailName.textContent = 'Produk Tidak Ditemukan';
    const detailDesc = document.getElementById('detailDesc');
    if (detailDesc) detailDesc.textContent = 'Maaf, produk yang Anda cari tidak tersedia di katalog kami. Silakan kembali ke halaman katalog atau hubungi kami via WhatsApp.';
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
      waLink.href = 'https://wa.me/6283832375981?text=Halo%20Melody%2C%20saya%20mau%20tanya%20tentang%20produk...';
    }
    const relatedGrid = document.getElementById('relatedGrid');
    if (relatedGrid) relatedGrid.innerHTML = '<p style="grid-column:1/-1;text-align:center;color:#888;">Tidak ada produk terkait.</p>';
  }

  loadProductDetail();

});