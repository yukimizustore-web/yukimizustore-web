/* ============================================
   BARA — interaksi halaman
   Data katalog dibaca dari window.YK_SITE_CONFIG bila ada;
   array di bawah hanya dipakai kalau config belum dimuat.
   ============================================ */

(function () {
  "use strict";

  var CFG = window.YK_SITE_CONFIG || {};

  /* ---------- angka & mata uang ---------- */

  var RUPIAH = new Intl.NumberFormat("id-ID");

  function rupiah(value) {
    return "Rp" + RUPIAH.format(Math.round(value));
  }

  function number(value) {
    var digits = String(value == null ? "" : value).replace(/\D/g, "");
    return digits ? digits : "6283832375981";
  }

  // Nomor WhatsApp diambil dari tautan yang sudah ditulis builder ke DOM,
  // supaya perubahan di dashboard benar-benar mengubah pesan yang terkirim.
  function waNumber() {
    var anchor = document.querySelector(".js-wa-source, .wa-float");
    if (anchor && anchor.href) {
      var match = anchor.href.match(/wa\.me\/(\d{6,20})/);
      if (match) return match[1];
    }
    return number(CFG.links && CFG.links["wa.link"]);
  }

  function waHref(message) {
    return "https://wa.me/" + waNumber() + "?text=" + encodeURIComponent(message);
  }

  /* ---------- data bawaan ---------- */

  var CATEGORIES = [
    { id: "kopi", label: "Kopi Biji" },
    { id: "alat", label: "Alat Seduh" },
    { id: "koleksi", label: "Koleksi" }
  ];

  var PRODUCTS = [
    {
      id: "gayo-wine", name: "Gayo Wine Natural", cat: "kopi", lot: "LOT 014",
      origin: "Aceh Tengah, 1.500 mdpl", altitude: "1.500 mdpl", process: "Wine / Natural",
      roast: 2, price: 120000, badge: "Stok Terbatas",
      image: "assets/images/lot-gayo.jpg",
      notes: ["Stroberi", "Cokelat Hitam", "Rempah"],
      tasting: { acidity: 72, body: 68, sweetness: 80 },
      desc: "Ceri kopi gayo dikeringkan utuh dengan kulit buahnya selama 18 hari. Hasilnya buah yang tebal, manis alkoholik, dan sisa rempah di akhir tegukan.",
      specs: [["Daerah", "Aceh Tengah, Gayo"], ["Ketinggian", "1.500 mdpl"], ["Proses", "Wine natural"], ["Sangrai", "Medium (2/5)"], ["Varietas", "Ateng, Timtim"], ["Isi Bersih", "200 g / 500 g / 1 kg"]],
      berat: [{ label: "200 g", delta: 0 }, { label: "500 g", delta: 210000 }, { label: "1 kg", delta: 460000 }]
    },
    {
      id: "kintamani-honey", name: "Kintamani Honey", cat: "kopi", lot: "LOT 015",
      origin: "Bangli, Bali, 1.300 mdpl", altitude: "1.300 mdpl", process: "Honey",
      roast: 1, price: 110000, badge: "Baru",
      image: "assets/images/lot-kintamani.jpg",
      notes: ["Jeruk Mandarin", "Madu", "Teh Hitam"],
      tasting: { acidity: 84, body: 52, sweetness: 74 },
      desc: "Dipetik di kebun yang bersebelahan dengan kebun jeruk, dan itu terdengar di cangkir. Asamnya bersih dan manisnya menutup seperti madu cair.",
      specs: [["Daerah", "Kintamani, Bali"], ["Ketinggian", "1.300 mdpl"], ["Proses", "Yellow honey"], ["Sangrai", "Light (1/5)"], ["Varietas", "Kartika"], ["Isi Bersih", "200 g / 500 g / 1 kg"]],
      berat: [{ label: "200 g", delta: 0 }, { label: "500 g", delta: 190000 }, { label: "1 kg", delta: 420000 }]
    },
    {
      id: "toraja-sapan", name: "Toraja Sapan", cat: "kopi", lot: "LOT 011",
      origin: "Tana Toraja, 1.700 mdpl", altitude: "1.700 mdpl", process: "Wet Hulled (Giling Basah)",
      roast: 4, price: 135000, badge: "Favorit",
      image: "assets/images/lot-toraja.jpg",
      notes: ["Cedar", "Cokelat Hitam", "Tembakau"],
      tasting: { acidity: 40, body: 90, sweetness: 58 },
      desc: "Klasik Toraja: body tebal, aroma kayu, dan penutup yang panjang. Paling enak diseduh tubruk atau espresso susu.",
      specs: [["Daerah", "Sapan, Tana Toraja"], ["Ketinggian", "1.700 mdpl"], ["Proses", "Giling basah"], ["Sangrai", "Dark (4/5)"], ["Varietas", "S795, Kartika"], ["Isi Bersih", "200 g / 500 g / 1 kg"]],
      berat: [{ label: "200 g", delta: 0 }, { label: "500 g", delta: 230000 }, { label: "1 kg", delta: 510000 }]
    },
    {
      id: "flores-bajawa", name: "Flores Bajawa", cat: "kopi", lot: "LOT 013",
      origin: "Ngada, Flores, 1.550 mdpl", altitude: "1.550 mdpl", process: "Full Washed",
      roast: 3, price: 125000, badge: "",
      image: "assets/images/lot-flores.jpg",
      notes: ["Karamel", "Kacang Mede", "Cokelat Susu"],
      tasting: { acidity: 55, body: 74, sweetness: 78 },
      desc: "Manis kacang yang ramah dan tidak pernah membuat kecewa. Ini biji yang kami rekomendasikan untuk pemula seduh manual.",
      specs: [["Daerah", "Bajawa, Ngada"], ["Ketinggian", "1.550 mdpl"], ["Proses", "Full washed"], ["Sangrai", "Medium (3/5)"], ["Varietas", "Juria, Kartika"], ["Isi Bersih", "200 g / 500 g / 1 kg"]],
      berat: [{ label: "200 g", delta: 0 }, { label: "500 g", delta: 220000 }, { label: "1 kg", delta: 480000 }]
    },
    {
      id: "java-preanger", name: "Java Preanger", cat: "kopi", lot: "LOT 016",
      origin: "Pangalengan, Jawa Barat, 1.400 mdpl", altitude: "1.400 mdpl", process: "Full Washed",
      roast: 2, price: 105000, badge: "Harga Masuk Akal",
      image: "assets/images/lot-java.jpg",
      notes: ["Melati", "Apel Hijau", "Gula Aren"],
      tasting: { acidity: 68, body: 50, sweetness: 72 },
      desc: "Biji harian dari kebun dataran tinggi Pangalengan. Floral di awal, gula aren di akhir, dan harganya paling bersahabat.",
      specs: [["Daerah", "Pangalengan, Jawa Barat"], ["Ketinggian", "1.400 mdpl"], ["Proses", "Full washed"], ["Sangrai", "Medium (2/5)"], ["Varietas", "Sigararutang"], ["Isi Bersih", "200 g / 500 g / 1 kg"]],
      berat: [{ label: "200 g", delta: 0 }, { label: "500 g", delta: 180000 }, { label: "1 kg", delta: 400000 }]
    },
    {
      id: "v60-ceramic", name: "Dripper Keramik V60", cat: "alat", lot: "PERALATAN",
      origin: "Diameter 02", altitude: "", process: "",
      roast: 0, price: 145000, badge: "",
      image: "assets/images/v60-ceramic.jpg",
      notes: ["Tahan Panas", "Mulut 74 mm"],
      tasting: null,
      desc: "Dripper keramik berglasir dengan alur spiral 20 mm. Dinding tebal menjaga suhu stabil selama seduh berjalan.",
      specs: [["Ukuran", "02 (1–4 cangkir)"], ["Bahan", "Keramik berglasir"], ["Sudut", "60 derajat"], ["Berat", "320 g"], ["Kompatibel", "Kertas filter 02"]],
      varian: [{ label: "Putih Tulang", delta: 0 }, { label: "Cokelat Bara", delta: 10000 }]
    },
    {
      id: "kettle-copper", name: "Gooseneck Kettle Tembaga", cat: "alat", lot: "PERALATAN",
      origin: "Leher angsa presisi", altitude: "", process: "",
      roast: 0, price: 420000, badge: "",
      image: "assets/images/kettle-copper.jpg",
      notes: ["Basa 600 ml", "Termometer"],
      tasting: null,
      desc: "Tuangan presisi dengan lubang 4 mm, badan tembaga, dan termometer jarum di tutup. Api kecil pun tetap terkontrol.",
      specs: [["Kapasitas", "600 ml"], ["Bahan", "Tembaga + stainless"], ["Luaran", "4 mm"], ["Termometer", "Jarum 0–120 C"], ["Kompatibel", "Gas, induksi"]],
      varian: []
    },
    {
      id: "scale-drip", name: "Timbangan Digital 0,1 g", cat: "alat", lot: "PERALATAN",
      origin: "Tampilan 3 digit", altitude: "", process: "",
      roast: 0, price: 185000, badge: "",
      image: "assets/images/scale-drip.jpg",
      notes: ["0,1 g", "Timer"],
      tasting: null,
      desc: "Resolusi 0,1 gram dengan timer bawaan dan mode auto-tare. Cukup untuk resep espresso sampai V60.",
      specs: [["Kapasitas", "3 kg"], ["Resolusi", "0,1 g"], ["Timer", "Ya"], ["Daya", "USB-C"], ["Dimensi", "14 x 18 cm"]],
      varian: []
    },
    {
      id: "grinder-hand", name: "Grinder Manual Baja", cat: "alat", lot: "PERALATAN",
      origin: "Burr kerucut 48 mm", altitude: "", process: "",
      roast: 0, price: 375000, badge: "",
      image: "assets/images/grinder-hand.jpg",
      notes: ["40 Klik", "Burr 48 mm"],
      tasting: null,
      desc: "Burr kerucut baja 48 mm dengan 40 tingkat kehalusan. Dari tubruk sampai espresso masuk akalnya.",
      specs: [["Burr", "Kerucut baja 48 mm"], ["Kapasitas", "25 g"], ["Penyetelan", "40 klik"], ["Bodi", "Aluminium anodized"], ["Berat", "560 g"]],
      varian: []
    },
    {
      id: "tee-bara", name: "Kaos Bara — Katun 24s", cat: "koleksi", lot: "KOLEKSI",
      origin: "Cetakan air berbasis", altitude: "", process: "",
      roast: 0, price: 150000, badge: "",
      image: "assets/images/tee-bara.jpg",
      notes: ["Katun 24s", "Sablon Air"],
      tasting: null,
      desc: "Katun sisir 24s dengan sablon berbasis air yang tidak kaku. Ambilah satu untuk hari di mana kamu tidak perlu penjelasan.",
      specs: [["Bahan", "Katun combed 24s"], ["Ukuran", "S / M / L / XL"], ["Cetakan", "Water-based plastisol"], ["Perawatan", "Cuci balik, air dingin"]],
      varian: [{ label: "S", delta: 0 }, { label: "M", delta: 0 }, { label: "L", delta: 0 }, { label: "XL", delta: 0 }]
    },
    {
      id: "tote-canvas", name: "Tote Kanvas 12 oz", cat: "koleksi", lot: "KOLEKSI",
      origin: "Muat 1 kg biji", altitude: "", process: "",
      roast: 0, price: 95000, badge: "",
      image: "assets/images/tote-canvas.jpg",
      notes: ["Kanvas 12 oz", "Jahit Ganda"],
      tasting: null,
      desc: "Kanvas tebal dengan jahitan ganda di tali. Muat satu kilo biji plus dripper, tanpa terasa akan putus.",
      specs: [["Bahan", "Kanvas katun 12 oz"], ["Ukuran", "38 x 42 cm"], ["Tali", "Jahit ganda"], ["Dayung", "Tidak ada"]],
      varian: []
    },
    {
      id: "cap-cord", name: "Topi Corduroy Enam Panel", cat: "koleksi", lot: "KOLEKSI",
      origin: "Corduroy lembut", altitude: "", process: "",
      roast: 0, price: 120000, badge: "",
      image: "assets/images/cap-cord.jpg",
      notes: ["Corduroy", "Buckle Logam"],
      tasting: null,
      desc: "Corduroy delapan wale dengan buckle logam. Warna yang menua dengan bagus, seperti hal-hal lain di daftar ini.",
      specs: [["Bahan", "Corduroy katun"], ["Panel", "6"], ["Penutup", "Buckle logam"], ["Ukuran", "Adjustable"]],
      varian: []
    }
  ];

  var GRIND_OPTIONS = [
    { label: "Biji Utuh", note: "Paling tahan lama" },
    { label: "V60 / Pour Over", note: "Kasar medium" },
    { label: "Tubruk", note: "Kasar" },
    { label: "Espresso", note: "Halus" },
    { label: "Moka Pot", note: "Medium halus" }
  ];

  var JOURNAL = [
    {
      id: "1", title: "Air yang Kamu Pakai Mungkin Lebih Penting dari Kopinya",
      date: "12 Oktober 2026", read: "6 menit", image: "assets/images/journal-water.jpg",
      excerpt: "Tiga dari empat cangkir yang kamu minum adalah air. Kami mengukur empat jenis air di kedai dan hasilnya mengejutkan.",
      body: [
        { t: "p", v: "Kami menyeduh satu lot yang sama empat kali, dengan air yang berbeda: air keran yang disaring, air mineral dalam botol, air isi ulang RO, dan air dengan mineral tambahan yang diracik sendiri." },
        { t: "h2", v: "Yang berubah bukan rasa, tapi badan" },
        { t: "p", v: "Air RO menghasilkan cangkir yang paling bersih sekaligus paling kosong. Body-nya tipis, dan manisnya hilang di tengah tegukan. Air keran yang disaring justru memberi keseimbangan paling bagus." },
        { t: "q", v: "Kopi yang buruk tidak bisa diselamatkan air apa pun. Tapi kopi yang bagus bisa dirusak dengan mudah." },
        { t: "p", v: "Kesimpulan kami sederhana: kalau kamu baru mulai seduh di rumah, perbaiki air sebelum memperbarui alat." }
      ]
    },
    {
      id: "2", title: "Kenapa Kami Menuliskan Tanggal Sangrai, Bukan Tanggal Kedaluwarsa",
      date: "28 September 2026", read: "4 menit", image: "assets/images/journal-roastdate.jpg",
      excerpt: "Kopi tidak busuk pada satu tanggal. Ia bergerak. Ini cara membaca kemasan kami.",
      body: [
        { t: "p", v: "Pada setiap kemasan Bara kamu menemukan dua angka: tanggal sangrai dan lot. Tidak ada tanggal kedaluwarsa, karena kami tidak tahu kapan kopimu berhenti enak." },
        { t: "h2", v: "Jendela 7 sampai 40 hari" },
        { t: "p", v: "Sebagian besar biji kami masuk jendela terbaiknya antara hari ketujuh dan hari keempat puluh. Setelah itu ia tidak buruk, hanya lebih datar." },
        { t: "p", v: "Kalau kopimu lewat dari 60 hari, giling lebih halus 1–2 klik dan naikkan suhu air 2 derajat. Itu biasanya mengembalikan separuh yang hilang." }
      ]
    },
    {
      id: "3", title: "Dua Menit Bersama Sangrai Malam di Kedai",
      date: "9 September 2026", read: "5 menit", image: "assets/images/journal-cupping.jpg",
      excerpt: "Catatan lapangan dari sesi sangrai malam: apa yang kami dengar, cium, dan putuskan.",
      body: [
        { t: "p", v: "Sangrai dimulai pukul sembilan. Delapan menit pertama hanya menunggu air habis; setelah itu baunya berubah tiga kali." },
        { t: "h2", v: "First crack bukan garis finish" },
        { t: "p", v: "Banyak yang mengira first crack adalah tanda kopi sudah matang. Ia hanya tanda air di dalam biji sudah mendidih. Setelah itu baru pekerjaan sebenarnya dimulai." },
        { t: "p", v: "Lot 014 kami tarik 1 menit 40 detik setelah first crack. Hasilnya: asam anggur yang tinggi tapi dengan cokelat di belakangnya." }
      ]
    }
  ];

  var TESTIMONIALS = [
    { quote: "Saya pesan Gayo Wine tanpa ekspektasi. Dua minggu kemudian saya beli 1 kg.", who: "Raka, Bandung" },
    { quote: "Baru pertama ini kopi di rumah saya rasanya seperti di kedai. Ternyata masalahnya air.", who: "Sinta, Yogyakarta" },
    { quote: "Tubruk dari Toraja Sapan-nya bikin anak kos saya pindah ke sini.", who: "Oman, Semarang" }
  ];

  /* ---------- penggabungan config ---------- */

  function pickArray(source, key, fallback) {
    return Array.isArray(source[key]) && source[key].length ? source[key] : fallback;
  }

  var categories = pickArray(CFG, "categories", CATEGORIES);
  var products = pickArray(CFG, "products", PRODUCTS);
  var testimonials = pickArray(CFG, "testimonials", TESTIMONIALS);

  var KURASI = {};
  PRODUCTS.forEach(function (item) { KURASI[item.id] = item; });

  function normalizeSpec(spec) {
    if (Array.isArray(spec)) return [String(spec[0] || ""), String(spec[1] || "")];
    if (spec && typeof spec === "object") return [String(spec.k || ""), String(spec.v || "")];
    var text = String(spec == null ? "" : spec).trim();
    var split = text.indexOf(":");
    return split > 0 ? [text.slice(0, split).trim(), text.slice(split + 1).trim()] : ["Detail", text];
  }

  // Produk dari dashboard hanya membawa bentuk umum (nama, harga, foto, desc, spesifikasi).
  // Lapisan kurasi (lot, asal, tingkat sangrai, notes, pilihan berat) diwarisi lewat id,
  // supaya mengedit harga di dashboard tidak menghapus isi halaman detail.
  products = products.map(function (raw) {
    var p = Object.assign({}, KURASI[raw.id] || {}, raw);
    if (typeof p.price === "string") {
      var parsed = parseInt(p.price.replace(/\D/g, ""), 10);
      p.price = isNaN(parsed) ? 0 : parsed;
    }
    p.price = p.price || 0;
    p.name = p.name || "Produk";
    p.cat = p.cat || (p.catLabel ? p.catLabel.toLowerCase() : "kopi");
    p.image = p.image || "assets/images/placeholder.svg";
    p.notes = Array.isArray(p.notes) ? p.notes : [];
    p.specs = (Array.isArray(p.specs) ? p.specs : []).map(normalizeSpec).filter(function (pair) {
      return pair[0] || pair[1];
    });
    p.lot = p.lot || "";
    p.origin = p.origin || "";
    if (p.tasting && typeof p.tasting !== "object") p.tasting = null;
    return p;
  });

  function catLabel(id) {
    for (var i = 0; i < categories.length; i++) {
      if (categories[i].id === id) return categories[i].label || categories[i].name || id;
    }
    return id;
  }

  function findProduct(id) {
    for (var i = 0; i < products.length; i++) if (products[i].id === id) return products[i];
    return null;
  }

  function param(name) {
    return new URLSearchParams(location.search).get(name) || "";
  }

  /* ---------- tema ---------- */

  function initTheme() {
    var stored = null;
    try { stored = localStorage.getItem("bara-theme"); } catch (e) { stored = null; }
    if (stored === "light") document.documentElement.setAttribute("data-theme", "light");

    function toggle() {
      var light = document.documentElement.getAttribute("data-theme") === "light";
      if (light) document.documentElement.removeAttribute("data-theme");
      else document.documentElement.setAttribute("data-theme", "light");
      try { localStorage.setItem("bara-theme", light ? "dark" : "light"); } catch (e) { /* penyimpanan mati */ }
    }

    document.querySelectorAll("[data-theme-toggle]").forEach(function (btn) {
      btn.addEventListener("click", toggle);
    });
  }

  /* ---------- gulir: bilah kemajuan & navbar ---------- */

  function initScroll() {
    var bar = document.getElementById("progressBar");
    var nav = document.getElementById("nav");
    if (!bar && !nav) return;
    var ticking = false;

    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        var doc = document.documentElement;
        var max = doc.scrollHeight - doc.clientHeight;
        if (bar) bar.style.width = (max > 0 ? (doc.scrollTop / max) * 100 : 0) + "%";
        if (nav) nav.classList.toggle("scrolled", doc.scrollTop > 24);
        ticking = false;
      });
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* ---------- kemunculan saat gulir ---------- */

  function initReveal() {
    var items = document.querySelectorAll(".rv");
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !("IntersectionObserver" in window)) {
      items.forEach(function (el) { el.classList.add("in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("in");
        io.unobserve(entry.target);
      });
    }, { threshold: 0.1, rootMargin: "0px 0px -60px 0px" });
    items.forEach(function (el) { io.observe(el); });
  }

  /* ---------- menu & footer dari data halaman ---------- */

  var PAGE_FALLBACK = [
    { file: "index.html", label: "Beranda", nav: true },
    { file: "katalog.html", label: "Katalog", nav: true },
    { file: "cerita.html", label: "Cerita", nav: true },
    { file: "langganan.html", label: "Langganan", nav: true },
    { file: "jurnal.html", label: "Jurnal", nav: true },
    { file: "kontak.html", label: "Kontak", nav: true },
    { file: "seduh.html", label: "Seduh", nav: true },
    { file: "grosir.html", label: "Grosir", nav: true },
    { file: "kedai.html", label: "Kedai", nav: true }
  ];

  function activePages() {
    var source = Array.isArray(CFG.pages) && CFG.pages.length ? CFG.pages : PAGE_FALLBACK;
    return source.filter(function (page) {
      return page.active !== false && page.nav !== false;
    });
  }

  function here() {
    var path = location.pathname.split("/").pop();
    return path === "" || path === "index" ? "index.html" : path;
  }

  function initNav() {
    var pages = activePages();
    var current = here();

    function render(container, withTools) {
      if (!container) return;
      container.textContent = "";
      pages.forEach(function (page) {
        var a = document.createElement("a");
        a.href = page.file === "index.html" ? "./" : page.file;
        a.textContent = page.label || page.file;
        if (page.file === current) a.setAttribute("aria-current", "page");
        container.appendChild(a);
      });
      if (withTools) {
        var cta = document.createElement("a");
        cta.className = "btn";
        cta.href = "katalog.html";
        cta.textContent = "Belanja Biji";
        container.appendChild(cta);
      }
    }

    render(document.getElementById("navMenu"), false);
    render(document.getElementById("drawerMenu"), false);
    render(document.getElementById("footerLinks"), false);

    var drawer = document.getElementById("drawer");
    var burger = document.getElementById("navBurger");
    if (drawer && burger) {
      burger.addEventListener("click", function () {
        var open = drawer.classList.toggle("open");
        burger.setAttribute("aria-expanded", open ? "true" : "false");
        document.body.style.overflow = open ? "hidden" : "";
      });
      drawer.addEventListener("click", function (event) {
        if (event.target.tagName !== "A") return;
        drawer.classList.remove("open");
        burger.setAttribute("aria-expanded", "false");
        document.body.style.overflow = "";
      });
    }
  }

  /* ---------- kartu produk ---------- */

  function tastingBars(product) {
    if (!product.tasting) return "";
    var rows = [["Keasaman", product.tasting.acidity], ["Body", product.tasting.body], ["Manis", product.tasting.sweetness]];
    return '<div class="notes-bars">' + rows.map(function (row) {
      return '<div class="note-row"><span>' + row[0] + '</span><span class="note-track">' +
        '<span class="note-fill" style="--w:' + row[1] + '%"></span></span><span>' + row[1] + '</span></div>';
    }).join("") + "</div>";
  }

  function productCard(product) {
    var card = document.createElement("article");
    card.className = "product-card rv";
    card.innerHTML =
      '<div class="product-media">' +
      '<span class="product-lot mono">' + escapeHtml(product.lot || catLabel(product.cat)) + "</span>" +
      (product.badge ? '<span class="product-badge mono">' + escapeHtml(product.badge) + "</span>" : "") +
      '<img src="' + escapeAttr(product.image) + '" alt="' + escapeAttr(product.name) + '" loading="lazy">' +
      "</div>" +
      '<div class="product-body">' +
      '<p class="product-origin mono">' + escapeHtml(product.origin || catLabel(product.cat)) + "</p>" +
      '<h3 class="product-name">' + escapeHtml(product.name) + "</h3>" +
      (product.notes.length
        ? '<div class="product-notes">' + product.notes.slice(0, 3).map(function (n) {
          return '<span class="chip">' + escapeHtml(typeof n === "string" ? n : n.label) + "</span>";
        }).join("") + "</div>"
        : "") +
      tastingBars(product) +
      '<div class="product-foot"><span class="product-price">' + rupiah(product.price) + "</span>" +
      '<span class="mono" style="color:var(--muted)">' + escapeHtml(catLabel(product.cat)) + "</span></div>" +
      "</div>" +
      '<a class="btn btn-ghost" href="product-detail.html?id=' + encodeURIComponent(product.id) + '">Lihat Detail</a>';
    return card;
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  function escapeAttr(value) {
    return escapeHtml(value).replace(/'/g, "&#39;");
  }

  /* ---------- katalog: penyaring, pencarian, urut ---------- */

  function initCatalog() {
    var grid = document.getElementById("productGrid");
    if (!grid) return;

    var state = { cat: "all", q: "", sort: "kurasi" };

    var group = document.getElementById("filterGroup");
    var search = document.getElementById("searchInput");
    var sort = document.getElementById("sortSelect");
    var count = document.getElementById("resultCount");

    if (group) {
      var items = [{ id: "all", label: "Semua" }].concat(categories);
      items.forEach(function (item, index) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "filter-btn";
        btn.setAttribute("data-cat", item.id);
        btn.textContent = item.label || item.name;
        btn.setAttribute("aria-pressed", index === 0 ? "true" : "false");
        btn.addEventListener("click", function () {
          state.cat = item.id;
          group.querySelectorAll(".filter-btn").forEach(function (other) {
            other.setAttribute("aria-pressed", other === btn ? "true" : "false");
          });
          draw();
        });
        group.appendChild(btn);
      });
      // Tautan kategori dari halaman lain: katalog.html?cat=alat
      var wanted = items.filter(function (item) { return item.id === param("cat"); })[0];
      if (wanted) {
        var target = group.querySelector('[data-cat="' + wanted.id + '"]');
        if (target) target.click();
      }
    }

    if (search) search.addEventListener("input", function () {
      state.q = search.value.trim().toLowerCase();
      draw();
    });

    if (sort) sort.addEventListener("change", function () {
      state.sort = sort.value;
      draw();
    });

    function matching() {
      var list = products.filter(function (p) {
        if (state.cat !== "all" && p.cat !== state.cat) return false;
        if (!state.q) return true;
        var haystack = [p.name, p.origin, p.notes.join(" "), catLabel(p.cat)].join(" ").toLowerCase();
        return haystack.indexOf(state.q) > -1;
      });
      if (state.sort === "murah") list.sort(function (a, b) { return a.price - b.price; });
      if (state.sort === "mahal") list.sort(function (a, b) { return b.price - a.price; });
      if (state.sort === "nama") list.sort(function (a, b) { return a.name.localeCompare(b.name, "id"); });
      return list;
    }

    function draw() {
      var list = matching();
      grid.textContent = "";
      if (!list.length) {
        var empty = document.createElement("p");
        empty.className = "empty-state";
        empty.textContent = "Tidak ada produk yang cocok. Coba kata lain atau kembali ke semua kategori.";
        grid.appendChild(empty);
      } else {
        list.forEach(function (product) { grid.appendChild(productCard(product)); });
      }
      if (count) count.textContent = list.length + " produk";
      initReveal();
    }

    draw();
  }

  function initFeatured() {
    var slots = document.querySelectorAll("[data-featured]");
    slots.forEach(function (slot) {
      var ids = (slot.getAttribute("data-featured") || "").split(",").filter(Boolean);
      slot.textContent = "";
      ids.forEach(function (id) {
        var product = findProduct(id.trim());
        if (product) slot.appendChild(productCard(product));
      });
      if (!slot.children.length) {
        products.slice(0, 3).forEach(function (product) { slot.appendChild(productCard(product)); });
      }
    });
  }

  /* ---------- detail produk ---------- */

  function initDetail() {
    var root = document.getElementById("detailRoot");
    if (!root) return;

    var product = findProduct(param("id")) || products[0];
    if (!product) return;

    var weight = (product.berat && product.berat.length ? product.berat : null);
    var extras = (product.varian && product.varian.length ? product.varian : null);
    var chosen = { berat: weight ? weight[0] : null, varian: extras ? extras[0] : null, grind: null, qty: 1 };

    function unitPrice() {
      return product.price + (chosen.berat ? chosen.berat.delta : 0) + (chosen.varian ? chosen.varian.delta : 0);
    }

    function optionRow(title, list, key, note) {
      if (!list || !list.length) return "";
      return '<div class="variant-row"><span class="mono">' + title + "</span><div class=\"option-row\" data-group=\"" + key + "\">" +
        list.map(function (item, index) {
          var label = typeof item === "string" ? item : item.label;
          var extra = "";
          if (typeof item === "object" && item.delta) extra = " <span style=\"color:var(--muted)\">+" + rupiah(item.delta) + "</span>";
          return '<button type="button" class="option" aria-pressed="' + (index === 0 ? "true" : "false") + '" data-label="' +
            escapeAttr(label) + '" data-index="' + index + '">' + escapeHtml(label) + extra + "</button>";
        }).join("") + "</div>" + (note ? '<p class="hint" style="color:var(--muted);font-size:.78rem">' + note + "</p>" : "") + "</div>";
    }

    root.innerHTML =
      '<div class="detail-grid">' +
      '<div class="detail-media"><img id="detailImage" src="' + escapeAttr(product.image) + '" alt="' + escapeAttr(product.name) + '">' +
      '<div class="thumb-row"><button type="button" class="thumb" aria-pressed="true"><img src="' + escapeAttr(product.image) + '" alt=""></button>' +
      '<button type="button" class="thumb" aria-pressed="false"><img src="' + escapeAttr(product.image) + '" alt=""></button></div></div>' +
      '<div><p class="eyebrow mono">' + escapeHtml(product.lot || catLabel(product.cat)) + "</p>" +
      '<h1 class="h-lg">' + escapeHtml(product.name) + "</h1>" +
      '<p class="lead" style="margin-top:1rem">' + escapeHtml(product.desc || "") + "</p>" +
      (product.notes.length ? '<div class="chip-row" style="margin-top:1.2rem">' + product.notes.map(function (n) {
        return '<span class="chip is-accent">' + escapeHtml(typeof n === "string" ? n : n.label) + "</span>";
      }).join("") + "</div>" : "") +
      tastingBars(product) +
      '<div class="detail-buy">' +
      '<div class="detail-price"><span class="amount" id="detailPrice">' + rupiah(unitPrice()) + '</span><span class="mono" id="detailUnit">/ 200 g</span></div>' +
      optionRow("Isi", weight, "berat", "") +
      optionRow("Pilihan", extras, "varian", "") +
      optionRow("Gilingan", product.cat === "kopi" ? GRIND_OPTIONS.map(function (g) { return g.label; }) : null, "grind", "Biji utuh paling tahan lama. Gilingan lain kami siapkan sebelum kirim.") +
      '<div style="display:flex;gap:.8rem;align-items:center;flex-wrap:wrap">' +
      '<span class="qty"><button type="button" id="qtyMinus" aria-label="Kurangi jumlah">−</button><span id="qtyValue">1</span><button type="button" id="qtyPlus" aria-label="Tambah jumlah">+</button></span>' +
      '<button type="button" class="btn" id="addToCart" style="flex:1 1 12rem">Tambah ke Keranjang</button>' +
      "</div>" +
      '<a class="btn btn-ghost" id="buyNow" target="_blank" rel="noopener" href="#">Pesan lewat WhatsApp</a>' +
      "</div>" +
      '<dl class="spec-list">' + (product.specs || []).map(function (spec) {
        var pair = Array.isArray(spec) ? spec : [spec.k, spec.v];
        return "<div><dt>" + escapeHtml(pair[0]) + "</dt><dd>" + escapeHtml(pair[1]) + "</dd></div>";
      }).join("") + "</dl>" +
      "</div></div>";

    var priceEl = document.getElementById("detailPrice");
    var unitEl = document.getElementById("detailUnit");
    var qtyEl = document.getElementById("qtyValue");

    function refresh() {
      priceEl.textContent = rupiah(unitPrice() * chosen.qty);
      unitEl.textContent = chosen.berat ? "/ " + chosen.berat.label : "";
      qtyEl.textContent = String(chosen.qty);
      document.getElementById("buyNow").href = waHref(summaryText());
    }

    function chosenLabel(key) {
      var value = chosen[key];
      return value ? (typeof value === "string" ? value : value.label) : "";
    }

    function summaryText() {
      var lines = ["Halo Bara, saya mau pesan:", "",
        "• " + product.name + " — " + chosenLabel("berat")];
      if (chosen.varian) lines.push("  Pilihan: " + chosenLabel("varian"));
      if (chosen.grind) lines.push("  Gilingan: " + chosenLabel("grind"));
      lines.push("  Jumlah: " + chosen.qty + " — total " + rupiah(unitPrice() * chosen.qty));
      lines.push("", "(Lot " + (product.lot || "-") + ")");
      return lines.join("\n");
    }

    root.addEventListener("click", function (event) {
      var option = event.target.closest(".option");
      if (option) {
        var groupEl = option.parentElement;
        var key = groupEl.getAttribute("data-group");
        var index = Number(option.getAttribute("data-index"));
        var source = key === "berat" ? weight : key === "varian" ? extras : GRIND_OPTIONS.map(function (g) { return g.label; });
        groupEl.querySelectorAll(".option").forEach(function (other) {
          other.setAttribute("aria-pressed", other === option ? "true" : "false");
        });
        chosen[key] = typeof source[index] === "string" ? source[index] : source[index];
        refresh();
        return;
      }

      var thumb = event.target.closest(".thumb");
      if (thumb) {
        root.querySelectorAll(".thumb").forEach(function (other) {
          other.setAttribute("aria-pressed", other === thumb ? "true" : "false");
        });
      }
    });

    document.getElementById("qtyMinus").addEventListener("click", function () {
      chosen.qty = Math.max(1, chosen.qty - 1);
      refresh();
    });
    document.getElementById("qtyPlus").addEventListener("click", function () {
      chosen.qty = Math.min(20, chosen.qty + 1);
      refresh();
    });
    document.getElementById("addToCart").addEventListener("click", function () {
      cart.add({
        id: product.id,
        name: product.name,
        image: product.image,
        unit: unitPrice(),
        qty: chosen.qty,
        option: [chosenLabel("berat"), chosenLabel("varian"), chosenLabel("grind")].filter(Boolean).join(" · ")
      });
      openCart();
      refresh();
    });

    refresh();

    var related = document.getElementById("relatedGrid");
    if (related) {
      products.filter(function (p) { return p.id !== product.id && p.cat === product.cat; })
        .slice(0, 3)
        .forEach(function (p) { related.appendChild(productCard(p)); });
      initReveal();
    }

    document.title = product.name + " — Bara Roastery";
  }

  /* ---------- keranjang ---------- */

  var cart = (function () {
    var KEY = "bara-cart";
    var items = [];

    try {
      var stored = JSON.parse(localStorage.getItem(KEY) || "[]");
      if (Array.isArray(stored)) items = stored;
    } catch (e) { items = []; }

    function persist() {
      try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) { /* penyimpanan mati */ }
      render();
    }

    function total() {
      return items.reduce(function (sum, item) { return sum + item.unit * item.qty; }, 0);
    }

    function add(entry) {
      var found = items.filter(function (item) {
        return item.id === entry.id && item.option === entry.option;
      })[0];
      if (found) found.qty = Math.min(20, found.qty + entry.qty);
      else items.push(entry);
      persist();
    }

    function remove(index) {
      items.splice(index, 1);
      persist();
    }

    function message() {
      if (!items.length) return "Halo Bara, saya mau tanya-tanya dulu soal kopinya.";
      var lines = ["Halo Bara, saya mau pesan:", ""];
      items.forEach(function (item) {
        lines.push("• " + item.name + (item.option ? " (" + item.option + ")" : "") + " x" + item.qty + " — " + rupiah(item.unit * item.qty));
      });
      lines.push("", "Total: " + rupiah(total()));
      lines.push("", "Nama: ", "Alamat kirim: ");
      return lines.join("\n");
    }

    function render() {
      var list = document.getElementById("cartItems");
      if (list) {
        list.textContent = "";
        if (!items.length) {
          var empty = document.createElement("p");
          empty.className = "empty-state";
          empty.textContent = "Keranjangnya masih kosong. Ambil satu lot dulu.";
          list.appendChild(empty);
        }
        items.forEach(function (item, index) {
          var row = document.createElement("div");
          row.className = "cart-line";
          row.innerHTML = '<img src="' + escapeAttr(item.image) + '" alt="">' +
            "<div><h4>" + escapeHtml(item.name) + "</h4>" +
            (item.option ? '<p class="opt">' + escapeHtml(item.option) + "</p>" : "") +
            '<p class="opt">' + rupiah(item.unit) + " × " + item.qty + "</p></div>" +
            '<button type="button" class="cart-remove" data-index="' + index + '" aria-label="Hapus">×</button>';
          list.appendChild(row);
        });
      }
      var totalEl = document.getElementById("cartTotal");
      if (totalEl) totalEl.textContent = rupiah(total());
      var badge = document.getElementById("cartCount");
      if (badge) {
        var qty = items.reduce(function (sum, item) { return sum + item.qty; }, 0);
        badge.textContent = String(qty);
        badge.classList.toggle("has", qty > 0);
      }
      var checkout = document.getElementById("cartCheckout");
      if (checkout) checkout.href = waHref(message());
    }

    document.addEventListener("click", function (event) {
      var btn = event.target.closest(".cart-remove");
      if (btn) remove(Number(btn.getAttribute("data-index")));
    });

    render();
    return { add: add, render: render, total: total, message: message };
  })();

  function openCart() {
    var drawer = document.getElementById("cartDrawer");
    var scrim = document.getElementById("scrim");
    if (!drawer) return;
    drawer.classList.add("open");
    drawer.setAttribute("aria-hidden", "false");
    if (scrim) scrim.classList.add("show");
  }

  function closeCart() {
    var drawer = document.getElementById("cartDrawer");
    var scrim = document.getElementById("scrim");
    if (!drawer) return;
    drawer.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");
    if (scrim) scrim.classList.remove("show");
  }

  function initCartUi() {
    document.querySelectorAll("[data-open-cart]").forEach(function (btn) {
      btn.addEventListener("click", openCart);
    });
    document.querySelectorAll("[data-close-cart]").forEach(function (btn) {
      btn.addEventListener("click", closeCart);
    });
    var scrim = document.getElementById("scrim");
    if (scrim) scrim.addEventListener("click", closeCart);
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeCart();
    });
  }

  /* ---------- skala sangrai ---------- */

  var ROAST_LEVELS = [
    { name: "Light Roast", sw: "#8b5a33", body: "Asam buah menonjol, origin paling terdengar. Cocok untuk V60 dan Aeropress." },
    { name: "Medium Light", sw: "#7a4a28", body: "Manis mulai naik, asam melunak. Seimbang untuk susu maupun hitam." },
    { name: "Medium", sw: "#63391f", body: "Karamel dan kacang. Ini titik aman untuk hampir semua biji Nusantara." },
    { name: "Medium Dark", sw: "#4a2a16", body: "Body tebal, pahil cokelat muncul. Enak untuk tubruk dan moka pot." },
    { name: "Dark Roast", sw: "#2f1a0f", body: "Minyak di permukaan, asap dan rempah. Paling pas untuk espresso susu." }
  ];

  function initRoast() {
    var steps = document.getElementById("roastSteps");
    var out = document.getElementById("roastReadout");
    if (!steps || !out) return;

    function show(index) {
      var level = ROAST_LEVELS[index];
      steps.querySelectorAll(".roast-step").forEach(function (btn, i) {
        btn.setAttribute("aria-pressed", i === index ? "true" : "false");
      });
      out.innerHTML = "<div><p class=\"eyebrow mono\">Tingkat " + (index + 1) + " dari 5</p><h3>" + level.name + "</h3></div>" +
        "<p>" + level.body + "</p>";
    }

    ROAST_LEVELS.forEach(function (level, index) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "roast-step";
      btn.style.setProperty("--sw", level.sw);
      btn.textContent = level.name;
      btn.setAttribute("aria-pressed", index === 2 ? "true" : "false");
      btn.addEventListener("click", function () { show(index); });
      steps.appendChild(btn);
    });

    show(2);
  }

  /* ---------- perakit langganan ---------- */

  var PLANS = [
    { id: "tunggal", label: "2 x 200 g / bulan", price: 230000 },
    { id: "penjelajah", label: "4 x 200 g / bulan", price: 440000 },
    { id: "kantor", label: "8 x 200 g / bulan", price: 820000 }
  ];

  function initSubscribe() {
    var builder = document.getElementById("subBuilder");
    if (!builder) return;

    var choice = { plan: PLANS[1], roast: "Nusantara campur", grind: "Biji Utuh", start: "Minggu depan" };

    function draw() {
      builder.querySelector("#subSummary").innerHTML =
        '<dl>' +
        "<dt>Paket</dt><dd>" + choice.plan.label + "</dd>" +
        "<dt>Sangrai</dt><dd>" + choice.roast + "</dd>" +
        "<dt>Gilingan</dt><dd>" + choice.grind + "</dd>" +
        "<dt>Mulai</dt><dd>" + choice.start + "</dd>" +
        "</dl>" +
        '<div class="builder-total"><span class="mono">Per bulan</span><span class="amount">' + rupiah(choice.plan.price) + "</span></div>";
      builder.querySelector("#subSend").href = waHref(
        ["Halo Bara, saya mau mulai langganan:", "",
          "Paket: " + choice.plan.label,
          "Sangrai: " + choice.roast,
          "Gilingan: " + choice.grind,
          "Mulai: " + choice.start,
          "Biaya: " + rupiah(choice.plan.price) + " / bulan", "",
          "Nama: ", "Alamat: "].join("\n")
      );
    }

    builder.querySelectorAll("[data-group]").forEach(function (group) {
      group.addEventListener("click", function (event) {
        var btn = event.target.closest(".option");
        if (!btn) return;
        group.querySelectorAll(".option").forEach(function (other) {
          other.setAttribute("aria-pressed", other === btn ? "true" : "false");
        });
        var key = group.getAttribute("data-group");
        var value = btn.getAttribute("data-value") || btn.textContent.trim();
        if (key === "plan") {
          choice.plan = PLANS.filter(function (p) { return p.id === value; })[0] || choice.plan;
        } else {
          choice[key] = value;
        }
        draw();
      });
    });

    draw();
  }

  /* ---------- jurnal & artikel ---------- */

  function initJournal() {
    var grid = document.getElementById("journalGrid");
    if (!grid) return;
    JOURNAL.forEach(function (post) {
      var card = document.createElement("article");
      card.className = "journal-card rv";
      card.innerHTML = '<img src="' + escapeAttr(post.image) + '" alt="" loading="lazy">' +
        '<div class="journal-meta mono"><span>' + escapeHtml(post.date) + "</span><span>" + escapeHtml(post.read) + "</span></div>" +
        '<h3><a href="artikel.html?id=' + encodeURIComponent(post.id) + '">' + escapeHtml(post.title) + "</a></h3>" +
        "<p>" + escapeHtml(post.excerpt) + "</p>";
      grid.appendChild(card);
    });
    initReveal();
  }

  function initArticle() {
    var root = document.getElementById("articleRoot");
    if (!root) return;
    var post = JOURNAL.filter(function (item) { return item.id === param("id"); })[0] || JOURNAL[0];
    if (!post) return;

    root.innerHTML = '<h1 class="h-lg" style="margin-bottom:1.4rem">' + escapeHtml(post.title) + "</h1>" +
      '<div class="journal-meta mono" style="margin-bottom:2rem"><span>' + escapeHtml(post.date) + "</span><span>" + escapeHtml(post.read) + "</span></div>" +
      '<figure class="prose" style="margin-bottom:2.4rem"><img class="article-cover" src="' + escapeAttr(post.image) + '" alt="">' +
      "<figcaption>" + escapeHtml(post.excerpt) + "</figcaption></figure>" +
      '<div class="prose">' + post.body.map(function (block) {
        if (block.t === "h2") return "<h2>" + escapeHtml(block.v) + "</h2>";
        if (block.t === "h3") return "<h3>" + escapeHtml(block.v) + "</h3>";
        if (block.t === "q") return "<blockquote>" + escapeHtml(block.v) + "</blockquote>";
        return "<p>" + escapeHtml(block.v) + "</p>";
      }).join("") + "</div>";

    document.title = post.title + " — Jurnal Bara";
  }

  /* ---------- testimoni ---------- */

  function initQuotes() {
    var slot = document.getElementById("quoteGrid");
    if (!slot) return;
    testimonials.slice(0, 3).forEach(function (item) {
      var block = document.createElement("blockquote");
      block.className = "quote rv";
      var isi = item.quote || item.text || item.teks || item.judul || "";
      var nama = [item.who || item.name || "", item.kota].filter(Boolean).join(" · ");
      block.innerHTML = "<p>“" + escapeHtml(isi) + "”</p>" +
        "<footer class=\"mono\">" + escapeHtml(nama) + "</footer>";
      slot.appendChild(block);
    });
    initReveal();
  }

  /* ---------- FAQ ---------- */

  function initFaq() {
    document.querySelectorAll(".faq-item").forEach(function (item) {
      var button = item.querySelector(".faq-q");
      if (!button) return;
      button.addEventListener("click", function () {
        var open = item.classList.toggle("open");
        button.setAttribute("aria-expanded", open ? "true" : "false");
      });
    });
  }

  /* ---------- form kontak -> WhatsApp ---------- */

  function initContact() {
    var form = document.getElementById("contactForm");
    if (!form) return;
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var data = new FormData(form);
      var lines = ["Halo Bara, saya mau tanya:", ""];
      ["Nama", "Kontak", "Subjek", "Pesan"].forEach(function (label) {
        var key = label.toLowerCase();
        var value = String(data.get(key) || "").trim();
        if (value) lines.push(label + ": " + value);
      });
      window.open(waHref(lines.join("\n")), "_blank", "noopener");
    });
  }

  /* ---------- harga pada daftar paket ---------- */

  function initPlans() {
    document.querySelectorAll("[data-plan]").forEach(function (node) {
      var plan = PLANS.filter(function (p) { return p.id === node.getAttribute("data-plan"); })[0];
      if (plan) node.textContent = rupiah(plan.price);
    });
  }

  /* ---------- tautan WhatsApp statis ---------- */

  function initWaLinks() {
    document.querySelectorAll("[data-wa-message]").forEach(function (anchor) {
      anchor.href = waHref(anchor.getAttribute("data-wa-message"));
    });
  }

  /* ---------- mulai ---------- */

  function boot() {
    initTheme();
    initScroll();
    initNav();
    initCartUi();
    initFeatured();
    initCatalog();
    initDetail();
    initRoast();
    initSubscribe();
    initPlans();
    initJournal();
    initArticle();
    initQuotes();
    initFaq();
    initContact();
    initWaLinks();
    initReveal();

    var year = document.getElementById("year");
    if (year) year.textContent = String(new Date().getFullYear());
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
