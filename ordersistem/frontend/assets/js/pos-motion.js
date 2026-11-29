/* ============================================
   Mizu POS — pos-motion.js
   Mesin gerak halus untuk seluruh halaman kasir.

   Yang dilakukan:
   1) Kanvas bentuk ambient (lingkaran setengah yang bergeser masuk, garis
      yang "tergambar", busur, cincin parallax, kisi titik) yang bergerak
      mengikuti gulir halaman — pengganti foto hero.
   2) Blok konten memudar halus saat mendekati tepi bawah layar.
   3) Konten masuk bertahap (stagger) sekali per muat halaman.
   4) Ripple pada tombol + pill hijau-emas yang bergeser di sidebar.
   5) Angka statistik menghitung menuju nilai ASLI hasil server (tidak ada
      angka karangan; teks akhir selalu persis tulisan aplikasi).

   Aturan: tanpa dependency, tanpa polling, tanpa fetch, dan seluruhnya
   berhenti bila pengguna memilih prefers-reduced-motion. Kalau file ini
   gagal dimuat, halaman tetap tampil penuh (semua kelas motion dipasang
   dari sini).
   ============================================ */
(() => {
  'use strict';

  const mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clamp01 = (v) => Math.max(0, Math.min(1, v));

  // Gaya halaman dibaca dari window.MizuGaya yang dipasang gaya-init.js.
  // Pada rupa statis (harmoni/profesional, atau efek 0) loop animasi benar-benar
  // tidak dimulai — bukan digambar lalu disembunyikan CSS. Bila gaya-init.js
  // tidak ikut dimuat, perilaku lama berlaku persis.
  function gayaStatis() {
    return Boolean(window.MizuGaya) && !window.MizuGaya.bergerak();
  }
  function tidakBergerak() {
    return mqReduced.matches || gayaStatis();
  }
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  /* ---------- 1) Kanvas ambient ---------- */
  const canvas = document.getElementById('posAmbient');
  const content = document.querySelector('.content, .detail-wrap');

  const AMBIENT = {
    ctx: null,
    W: 0,
    H: 0,
    dpr: 1,
    docH: 0,
    left: 0,
    scroll: 0,
    smooth: 0,
    shapes: [],
    raf: null,
    kotor: true,
    tenangSejak: 0,
  };

  /* Beban gambar dijaga agar tetap ringan di mesin kasir tua:
     - dpr dibatasi (kanvas 2x = 4x piksel yang harus digambar);
     - loop rAF TIDAK berjalan terus: ia tidur sendiri begitu gulir tenang,
       dan dibangunkan lagi oleh event scroll/resize/perubahan DOM;
     - tidak ada animasi berbasis waktu di kanvas (semua bentuk hanya
       berpindah menurut posisi gulir), jadi tidak ada alasan menggambar
       saat layar diam;
     - watchdog mengukur waktu gambar per frame dan menurunkan kualitas
       (dpr 1 + bentuk lebih sedikit) bila mesin tidak sanggup. */
  const PERF = {
    dprCap: 1.5,
    hemat: false,
    sampel: [],
  };

  /* Warna tinta kanvas. Canvas tidak bisa memakai var() CSS, jadi nilainya
     dibaca dari custom property di <html> supaya ikut tema terang/gelap.
     Format token: tiga angka "r, g, b" (bukan warna CSS) agar bisa ditempel
     langsung ke rgb(). Nilai di bawah ini adalah cadangan kalau property-nya
     tidak ada. */
  const INK = { green: '15, 138, 95', gold: '184, 130, 11', deep: '10, 61, 46' };

  function bacaTinta() {
    const gaya = getComputedStyle(document.documentElement);
    const ambil = (nama, cadangan) => {
      const nilai = (gaya.getPropertyValue(nama) || '').trim();
      return /^\d+\s*,\s*\d+\s*,\s*\d+$/.test(nilai) ? nilai : cadangan;
    };
    INK.green = ambil('--pos-ink-green', INK.green);
    INK.gold = ambil('--pos-ink-gold', INK.gold);
    INK.deep = ambil('--pos-ink-deep', INK.deep);
  }
  bacaTinta();

  function ambientAreaLeft() {
    if (window.matchMedia('(max-width: 760px)').matches) return 0;
    const side = document.querySelector('.app-shell .sidebar');
    return side ? side.getBoundingClientRect().width : 0;
  }

  function buildShapes() {
    const { W, H, left } = AMBIENT;
    const area = Math.max(320, W - left);
    // at = posisi gulir (0..1) saat bentuk berada di area tampilan; fy = jangkar
    // vertikal dalam viewport; k = kekuatan paralaks (px layar per satuan gulir).
    // Alpha dan lebar gores sengaja tinggi: kanvas berada DI BELAKANG panel kaca,
    // sehingga yang sampai ke mata hanya alpha_bentuk x (1 - alpha_panel).
    // Dengan panel 0,60 dan gores 0,14 bentuknya jadi 0,06 — hilang sama sekali
    // di tengah halaman yang tertutup kartu. Angka di bawah membuat bentuk
    // terbesar (busur dan kisi titik di tengah) tiba di ~0,20 setelah menembus
    // kaca, sementara area kosong tetap terbaca tegas.
    const semua = [
      { // lingkaran setengah besar masuk dari tepi kanan
        kind: 'half', side: 'right', at: 0.04, fy: 0.42, k: 1.15,
        x: W + 40, r: Math.min(area * 0.3, 360), rgb: INK.green, alpha: 0.42, width: 3.6,
      },
      { // kisi titik dekoratif di sisi kiri
        kind: 'dots', at: 0.1, fy: 0.6, k: 0.75,
        x: left + area * 0.13, gap: 22, cols: 6, rows: 4, r: 2.4, rgb: INK.deep, alpha: 0.55,
      },
      { // garis diagonal yang tergambar
        kind: 'line', at: 0.2, fy: 0.34, k: 1.3,
        dx1: 0.94, dy1: -0.12, dx2: 0.52, dy2: 0.3, rgb: INK.green, alpha: 0.5, width: 3.2,
      },
      { // lingkaran setengah dari tepi kiri area konten
        kind: 'half', side: 'left', at: 0.34, fy: 0.5, k: 1.25,
        x: left - 30, r: Math.min(area * 0.24, 290), rgb: INK.gold, alpha: 0.44, width: 3.6,
      },
      { // cincin parallax
        kind: 'ring', at: 0.46, fy: 0.3, k: 1.45,
        x: left + area * 0.86, r: 46, rgb: INK.green, alpha: 0.55, width: 3.4, fase: 0.9,
      },
      { // busur lebar di tengah halaman — bentuk yang paling sering tertutup
        // kartu, jadi yang paling ditebalkan
        kind: 'arc', at: 0.56, fy: 0.62, k: 1.1,
        x: left + area * 0.5, r: Math.min(area * 0.4, 440), a0: Math.PI * 0.12, a1: Math.PI * 0.88,
        rgb: INK.deep, alpha: 0.5, width: 4.2,
      },
      { // cincin kedua, bergerak berlawanan
        kind: 'ring', at: 0.7, fy: 0.44, k: -1.2,
        x: left + area * 0.1, r: 62, rgb: INK.gold, alpha: 0.5, width: 3.4, fase: 1.3,
      },
      { // lingkaran setengah penutup di bagian bawah
        kind: 'half', side: 'right', at: 0.86, fy: 0.5, k: 1.3,
        x: W + 60, r: Math.min(area * 0.2, 250), rgb: INK.green, alpha: 0.4, width: 3.6,
      },
    ];
    // Mode hemat: buang dua bentuk termahal — kisi titik (24 busur kecil per
    // frame) dan busur lebar (lintasan gores paling panjang di layar).
    return PERF.hemat ? semua.filter((s) => s.kind !== 'dots' && s.kind !== 'arc') : semua;
  }

  function ambientResize() {
    const dpr = Math.min(window.devicePixelRatio || 1, PERF.hemat ? 1 : PERF.dprCap);
    const W = window.innerWidth;
    const H = window.innerHeight;
    const left = ambientAreaLeft();
    const docH = Math.max(document.documentElement.scrollHeight, H);
    const ukuranBerubah = W !== AMBIENT.W || H !== AMBIENT.H || dpr !== AMBIENT.dpr;
    const geserBerubah = left !== AMBIENT.left || docH !== AMBIENT.docH;
    AMBIENT.W = W;
    AMBIENT.H = H;
    AMBIENT.dpr = dpr;
    AMBIENT.docH = docH;
    AMBIENT.left = left;
    if (!AMBIENT.ctx) return;
    // Mengubah canvas.width/height memaksa Chrome mengalokasikan ulang buffer
    // dan menggambar ulang seluruh permukaan — jangan lakukan kalau ukurannya
    // memang tidak berubah (mis. setiap kali laci mobile dibuka/tutup).
    if (ukuranBerubah) {
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      AMBIENT.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (ukuranBerubah || geserBerubah) AMBIENT.shapes = buildShapes();
    AMBIENT.kotor = true;
  }

  function ambientDraw() {
    const ctx = AMBIENT.ctx;
    if (!ctx) return;
    const { W, H, shapes, smooth } = AMBIENT;
    ctx.clearRect(0, 0, W, H);
    const max = Math.max(1, AMBIENT.docH - H);
    const p = clamp01(smooth / max);
    // Tidak ada variabel waktu di sini: bentuk hanya berpindah/muncul menurut
    // posisi gulir. Konsekuensinya penting — kalau tidak ada yang berubah,
    // tidak ada yang perlu digambar, dan loop boleh tidur (lihat frame()).
    const fase = p * 6.2;

    for (const s of shapes) {
      // posisi vertikal = jangkar dalam viewport digeser menurut gulir (paralaks)
      const y = H * s.fy + (s.at - p) * H * s.k;
      if (y < -H * 0.9 || y > H * 1.9) continue;
      // muncul perlahan begitu bentuk mendekati area tampil
      const t = easeOut(clamp01((p - (s.at - 0.16)) / 0.16));
      ctx.lineWidth = s.width;
      ctx.lineCap = 'round';
      ctx.strokeStyle = `rgb(${s.rgb})`;

      if (s.kind === 'half') {
        const slide = (1 - t) * (s.side === 'right' ? 1 : -1) * s.r * 0.5;
        ctx.save();
        ctx.globalAlpha = s.alpha * t;
        ctx.beginPath();
        if (s.side === 'right') ctx.arc(s.x + slide, y, s.r, Math.PI * 0.5, Math.PI * 1.5);
        else ctx.arc(s.x + slide, y, s.r, -Math.PI * 0.5, Math.PI * 0.5);
        ctx.stroke();
        ctx.globalAlpha = s.alpha * 0.5 * t;
        ctx.fillStyle = `rgb(${s.rgb})`;
        ctx.fill();
        ctx.restore();
      } else if (s.kind === 'line') {
        const l = AMBIENT.left;
        const span = Math.max(320, W - l);
        const x1 = l + span * s.dx1;
        const x2 = l + span * s.dx2;
        const y1 = y + H * s.dy1;
        const y2 = y + H * s.dy2;
        const mx = x1 + (x2 - x1) * t;
        const my = y1 + (y2 - y1) * t;
        ctx.save();
        ctx.globalAlpha = s.alpha;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(mx, my);
        ctx.stroke();
        if (t > 0.02) {
          ctx.beginPath();
          ctx.arc(mx, my, 3, 0, Math.PI * 2);
          ctx.fillStyle = `rgb(${s.rgb})`;
          ctx.fill();
        }
        ctx.restore();
      } else if (s.kind === 'arc') {
        ctx.save();
        ctx.globalAlpha = s.alpha * t;
        ctx.beginPath();
        ctx.arc(s.x, y, s.r, s.a0, s.a0 + (s.a1 - s.a0) * t);
        ctx.stroke();
        ctx.restore();
      } else if (s.kind === 'ring') {
        const wob = Math.sin(fase * s.fase + s.at * 9) * 5;
        ctx.save();
        ctx.globalAlpha = s.alpha * t;
        ctx.beginPath();
        ctx.arc(s.x + wob, y, s.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = s.alpha * 0.5 * t;
        ctx.beginPath();
        ctx.arc(s.x + wob, y, s.r * 0.62, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (s.kind === 'dots') {
        ctx.save();
        ctx.fillStyle = `rgb(${s.rgb})`;
        for (let c = 0; c < s.cols; c += 1) {
          for (let row = 0; row < s.rows; row += 1) {
            ctx.globalAlpha = s.alpha * t * (0.5 + 0.5 * Math.sin((c + row) * 1.3 + fase * 1.4));
            ctx.beginPath();
            ctx.arc(s.x + c * s.gap, y + row * s.gap, s.r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }
  }

  /* ---------- 2) Blok konten memudar mendekati tepi ---------- */
  const fadeEls = [];

  function collectFadeEls() {
    fadeEls.length = 0;
    if (!content) return;
    content.querySelectorAll(':scope > *').forEach((el) => {
      if (el.classList.contains('pos-fade')) fadeEls.push(el);
    });
    ukurBlok();
  }

  // Jarak tiap blok ke puncak dokumen diukur sekali, bukan tiap frame.
  // Membaca getBoundingClientRect() di sela frame yang juga menulis style
  // adalah sumber layout thrash terbesar di halaman ini: setiap tulisan
  // membatalkan hasil layout, jadi bacaan berikutnya menghitung ulang
  // seluruh dokumen. Setelah di-cache, updateFades() cuma aritmetika.
  function ukurBlok() {
    if (!fadeEls.length) return;
    const gulir = readScroll();
    for (const el of fadeEls) {
      const box = el.getBoundingClientRect();
      el.__posBase = box.top + gulir;
      el.__posTinggi = box.height;
    }
  }

  function updateFades() {
    const vh = window.innerHeight;
    const garis = vh * 0.62;
    const jarak = vh * 0.3;
    const gulir = AMBIENT.smooth;
    let berubah = false;
    for (const el of fadeEls) {
      if (!el.__posTinggi) continue;
      const t = clamp01((el.__posBase - gulir - garis) / jarak);
      // hanya pudar tipis: konten penting (tabel pesanan) tidak boleh terlihat hilang
      const v = (1 - 0.3 * t).toFixed(3);
      // nilai yang sama tidak ditulis ulang; setiap penulisan memaksa
      // recalculate style + repaint sebesar blok itu
      if (el.__posFade !== v) {
        el.__posFade = v;
        // opacity langsung, BUKAN custom property --pos-fade: custom property
        // diwarisi seluruh subtree, jadi satu tulisan pada blok sebesar daftar
        // pesanan membuat Chrome menghitung ulang gaya semua baris di dalamnya
        // (terukur 2x lebih mahal per frame pada uji A/B).
        el.style.opacity = v;
        berubah = true;
      }
    }
    return berubah;
  }

  function markFadeable(el) {
    el.classList.add('pos-fade');
  }

  /* ---------- 3) Konten masuk bertahap ---------- */
  const STAGGER_CONTAINERS = ['.quick-nav-bar', '.dash-overview-grid', '.dash-split-section'];

  function setupStagger() {
    if (!content) return;
    const groups = [content];
    STAGGER_CONTAINERS.forEach((sel) => {
      const box = content.querySelector(sel);
      if (box) groups.push(box);
    });
    groups.forEach((box) => {
      Array.from(box.children).forEach((child, i) => {
        child.style.setProperty('--pos-i', Math.min(i, 7));
      });
      box.classList.add('pos-stagger');
    });
  }

  /* ---------- 4) Ripple tombol ---------- */
  const RIPPLE_SEL = '.btn-pos, .qbtn, .nav-toggle, .btn-save-settings';

  document.addEventListener('pointerdown', (event) => {
    if (mqReduced.matches || event.button !== 0) return;
    const btn = event.target.closest(RIPPLE_SEL);
    if (!btn || btn.disabled) return;
    const box = btn.getBoundingClientRect();
    const size = Math.max(box.width, box.height);
    const ink = document.createElement('span');
    const solid = btn.classList.contains('btn-pos-primary')
      || btn.classList.contains('qbtn-primary')
      || btn.classList.contains('btn-pos-danger')
      || btn.classList.contains('btn-save-settings');
    ink.className = solid ? 'pos-ripple' : 'pos-ripple pos-ripple--ink';
    ink.style.width = `${size}px`;
    ink.style.height = `${size}px`;
    ink.style.left = `${event.clientX - box.left - size / 2}px`;
    ink.style.top = `${event.clientY - box.top - size / 2}px`;
    btn.appendChild(ink);
    window.setTimeout(() => ink.remove(), 620);
  });

  /* ---------- 5) Angka menghitung ke nilai asli ---------- */
  // Aplikasi menulis "Rp 1.234.567" (Intl currency id-ID) atau angka polos.
  const NUM_TEXT = /^(?:(Rp)\s*)?([\d][\d.]*)$/;

  const parseAmount = (raw) => {
    const m = NUM_TEXT.exec(raw.trim());
    if (!m) return null;
    const value = Number(m[2].replace(/\./g, ''));
    if (!Number.isFinite(value)) return null;
    return { value, money: Boolean(m[1]) };
  };

  const group = (v, money) => `${money ? 'Rp ' : ''}${Math.round(v).toLocaleString('id-ID')}`;

  // Semua tulisan angka milik kami diberi penanda. Tanpa penanda ini, MutationObserver
  // bisa salah membaca frame animasi sebagai "angka lama" sehingga tulisan
  // ulang aplikasi tertelan dan angka sementara tertinggal di layar.
  let writing = false;
  function writeText(el, text) {
    writing = true;
    el.textContent = text;
    queueMicrotask(() => { writing = false; });
  }

  function runCount(el, from, to, raw, money) {
    const dur = el.__posEver ? 420 : 850;
    el.__posEver = true;
    el.__posTarget = raw;
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const v = from + (to - from) * easeOut(p);
      if (p < 1) {
        if (el.__posTarget !== raw) return; // sudah diambil alih nilai baru
        el.__posShown = v;
        writeText(el, group(v, money));
        el.__posRaf = requestAnimationFrame(step);
      } else {
        if (el.__posTarget !== raw) return;
        // teks akhir = tulisan aplikasi, hasil perhitungan dihapus
        el.__posShown = to;
        el.__posTarget = null;
        writeText(el, raw);
      }
    };
    el.__posRaf = requestAnimationFrame(step);
  }

  function watchNumbers() {
    if (!content) return;
    const targets = content.querySelectorAll('.dc-value, .stat-value, #ws-count, #nav-pending');
    targets.forEach((el) => {
      const obs = new MutationObserver(() => {
        if (writing) return; //mutation dari frame animasi kami sendiri
        const raw = el.textContent;
        const parsed = parseAmount(raw);
        if (!parsed) return;
        if (mqReduced.matches) { el.__posShown = parsed.value; return; }
        const from = typeof el.__posShown === 'number' ? Math.round(el.__posShown) : 0;
        if (from === parsed.value) { el.__posTarget = null; cancelAnimationFrame(el.__posRaf); return; }
        cancelAnimationFrame(el.__posRaf);
        runCount(el, from, parsed.value, raw, parsed.money);
      });
      obs.observe(el, { childList: true, characterData: true, subtree: true });
    });
  }

  /* ---------- 6) Pill nav bergeser ---------- */
  let glide = null;

  function moveGlide() {
    const nav = document.querySelector('.side-nav');
    const active = nav && nav.querySelector('.nav-item.active');
    if (!nav || !active || active.offsetParent === null) {
      if (glide) glide.classList.remove('on');
      return;
    }
    if (!glide) {
      glide = document.createElement('span');
      glide.className = 'nav-glide';
      glide.setAttribute('aria-hidden', 'true');
      nav.insertBefore(glide, nav.firstChild);
    }
    glide.style.top = `${active.offsetTop}px`;
    glide.style.height = `${active.offsetHeight}px`;
    glide.classList.add('on');
  }

  /* ---------- loop tunggal ---------- */
  // Posisi gulir dibaca ulang setiap frame. Event 'scroll' saja tidak cukup:
  // bila elemen penggulung bukan window (mis. body ikut menjadi scroll
  // container), listener di window bisa tidak pernah terpanggil.
  function readScroll() {
    const el = document.scrollingElement || document.documentElement;
    return window.scrollY || (el ? el.scrollTop : 0) || 0;
  }

  function catatWaktuGambar(ms) {
    if (PERF.hemat) return;
    PERF.sampel.push(ms);
    if (PERF.sampel.length < 40) return;
    const urut = PERF.sampel.slice().sort((a, b) => a - b);
    const median = urut[Math.floor(urut.length / 2)];
    PERF.sampel.length = 0;
    // Satu frame kanvas yang butuh >12ms berarti sudah memakan separuh budget
    // 60fps — turun ke mode hemat (dpr 1, bentuk lebih sedikit) dan lupakan.
    if (median > 12) {
      PERF.hemat = true;
      // Kelas di <html> supaya CSS ikut mematikan animasi dekoratif tersisa.
      document.documentElement.classList.add('pos-hemat');
      ambientResize();
    }
  }

  function frame() {
    const gulir = readScroll();
    if (gulir !== AMBIENT.scroll) {
      AMBIENT.scroll = gulir;
      AMBIENT.kotor = true;
    }
    const sisa = AMBIENT.scroll - AMBIENT.smooth;
    if (Math.abs(sisa) < 0.3) {
      if (AMBIENT.smooth !== AMBIENT.scroll) {
        AMBIENT.smooth = AMBIENT.scroll;
        AMBIENT.kotor = true;
      }
    } else {
      AMBIENT.smooth += sisa * 0.12;
      AMBIENT.kotor = true;
    }

    // updateFades() selalu jalan: isinya aritmetika murni atas beberapa blok,
    // dan ia hanya menulis style kalau nilainya benar-benar berubah.
    const pudarBerubah = updateFades();
    if (AMBIENT.kotor || pudarBerubah) {
      AMBIENT.kotor = false;
      const t0 = performance.now();
      ambientDraw();
      catatWaktuGambar(performance.now() - t0);
      AMBIENT.tenangSejak = 0;
    } else if (AMBIENT.tenangSejak) {
      // Gulir berhenti dan posisi halus sudah menempel: tidurkan loop.
      // (Baseline versi lama: 18 gambar ulang per 2 detik saat layar diam.)
      if (performance.now() - AMBIENT.tenangSejak > 240) {
        AMBIENT.raf = null;
        stopLoop();
        return;
      }
    } else {
      AMBIENT.tenangSejak = performance.now();
    }
    AMBIENT.raf = requestAnimationFrame(frame);
  }

  function startLoop() {
    if (AMBIENT.raf !== null || mqReduced.matches || !AMBIENT.ctx) return;
    AMBIENT.raf = requestAnimationFrame(frame);
  }

  // Bangunkan loop setelah ada perubahan yang mungkin mengubah gambar.
  function kick() {
    AMBIENT.kotor = true;
    startLoop();
  }

  function stopLoop() {
    if (AMBIENT.raf === null) return;
    cancelAnimationFrame(AMBIENT.raf);
    AMBIENT.raf = null;
  }

  function staticPass() {
    AMBIENT.scroll = readScroll();
    AMBIENT.smooth = AMBIENT.scroll;
    ambientResize();
    ambientDraw();
    ukurBlok();
    updateFades();
    AMBIENT.kotor = false;
    AMBIENT.tenangSejak = 0;
  }

  function init() {
    if (canvas && canvas.getContext && !gayaStatis()) AMBIENT.ctx = canvas.getContext('2d');

    setupStagger();
    collectFadeEls();
    watchNumbers();
    moveGlide();

    if (AMBIENT.ctx) {
      ambientResize();
      // Mengubah ukuran jendela memicu rentetan event; setiap staticPass()
      // mengalokasikan ulang buffer kanvas. Tunggu tenang dulu baru gambar.
      let jedaResize = null;
      window.addEventListener('resize', () => {
        if (jedaResize !== null) clearTimeout(jedaResize);
        jedaResize = setTimeout(() => {
          jedaResize = null;
          staticPass();
          moveGlide();
        }, 140);
      });
      // Loop rAF sekarang tidur saat layar diam, jadi siapa pun yang mengubah
      // posisi gulir harus membangunkannya — termasuk gulir programatik
      // (scrollTo, jangkar, daftar yang menyusut sehingga posisi ikut bergeser).
      window.addEventListener('scroll', kick, { passive: true });
      // tinggi dokumen berubah saat daftar pesanan/produk dimuat ulang.
      // Di-debounce: daftar bisa berubah berkali-kali dalam satu detik, dan
      // membaca tata letak memaksa layout — hanya lakukan saat tenang.
      if (content) {
        let jeda = null;
        new MutationObserver(() => {
          if (jeda !== null) return;
          jeda = setTimeout(() => {
            jeda = null;
            const tinggiBerubah = document.documentElement.scrollHeight !== AMBIENT.docH;
            ukurBlok();
            if (tinggiBerubah) ambientResize();
            kick();
          }, 240);
        }).observe(content, { childList: true, subtree: true });
      }
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) stopLoop(); else kick();
      });
      window.addEventListener('beforeprint', stopLoop);
      window.addEventListener('afterprint', () => { staticPass(); startLoop(); });
    }

    // entrance selesai -> baru boleh dipudarkan (mencegah dua animasi
    // berebut properti opacity pada elemen yang sama)
    if (content) {
      content.addEventListener('animationend', (event) => {
        if (event.target.parentNode !== content) return;
        markFadeable(event.target);
        collectFadeEls();
        // blok baru saja boleh memudar: nilainya belum tentu pernah dihitung
        if (AMBIENT.ctx) kick();
      });
    }

    if (tidakBergerak()) {
      // tidak ada loop rAF; kanvas digambar satu kali pada posisi gulir saat
      // ini — dan pada gaya statis ctx tidak dibuat, jadi tidak digambar sama sekali
      staticPass();
      return;
    }
    startLoop();
  }

  /* ---------- 7) Pengamat perubahan ---------- */
  // Laci mobile: pill perlu digeser, kanvas dan posisi blok dihitung ulang
  // saat lebar area konten berubah. ambientResize() sekarang murah (buffer
  // kanvas hanya dialokasi ulang kalau ukuran benar-benar berubah).
  new MutationObserver(() => {
    moveGlide();
    ambientResize();
    ukurBlok();
    if (tidakBergerak()) staticPass(); else kick();
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  // Toggle "kurangi gerak" di tengah sesi: hentikan/lanjutkan loop.
  mqReduced.addEventListener('change', () => {
    if (mqReduced.matches) { stopLoop(); staticPass(); return; }
    // hapus nilai yang ditulis JS; cache nilainya ikut dibuang supaya
    // updateFades() tidak mengira sudah benar
    fadeEls.forEach((el) => {
      el.style.removeProperty('opacity');
      el.__posFade = undefined;
    });
    staticPass();
    startLoop();
  });

  // Tema diganti di tengah sesi: warna tinta kanvas ikut berubah, jadi bentuk
  // dibangun ulang dan satu frame digambar ulang. Bentuknya sendiri tidak
  // berubah (geometry tidak tergantung tema) — hanya warnanya.
  new MutationObserver(() => {
    bacaTinta();
    if (!AMBIENT.ctx) return;
    AMBIENT.shapes = buildShapes();
    kick();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
