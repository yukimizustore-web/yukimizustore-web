// Gerak masuk halus untuk halaman customer.
// Hanya menambah kelas CSS; tidak mengubah data atau logika halaman.
// Menghormati prefers-reduced-motion dan tetap menampilkan konten tanpa JS.

(function markMotion() {
  document.documentElement.classList.add('js-motion');
})();

document.addEventListener('DOMContentLoaded', () => {
  const targets = Array.from(document.querySelectorAll('[data-reveal]'));
  if (!targets.length) return;

  const reveal = (el) => el.classList.add('is-in');

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
    targets.forEach(reveal);
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        reveal(entry.target);
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }
  );

  targets.forEach((el) => {
    // Elemen yang sudah terlihat saat halaman dibuka langsung tampil.
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) {
      reveal(el);
      return;
    }
    observer.observe(el);
  });
});

/* ============================================================
   Latar bentuk ambient — bergerak mengikuti gulir halaman.
   Kanvas dibuat sendiri oleh skrip ini (tanpa mengubah markup
   halaman), digambar hanya saat posisi gulir atau tinggi dokumen
   berubah, lalu loop tidur sendiri. Tidak ada bentuk yang
   dikarang: semuanya geometri, tintanya diambil dari token warna
   Mizu. Mati total bila pengguna memilih prefers-reduced-motion, dan mati
   total pula pada gaya rupa statis (harmoni/profesional atau efek 0).
   ============================================================ */
(() => {
  'use strict';

  const mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  // Latar hanya untuk rupa gerak. Pada rupa statis (harmoni/profesional, atau
  // tingkat efek 0) kanvasnya tidak dibuat sama sekali, jadi tidak ada loop
  // requestAnimationFrame yang tetap berjalan di belakang lapisan yang
  // toh disembunyikan CSS. window.MizuGaya berasal dari gaya-init.js.
  function gayaStatis() {
    return Boolean(window.MizuGaya) && !window.MizuGaya.bergerak();
  }

  const A = {
    ctx: null, W: 0, H: 0, dpr: 1, docH: 0,
    scroll: 0, smooth: 0, shapes: [], raf: null, kotor: true, tenangSejak: 0,
  };

  const INK = { green: '63, 107, 80', sand: '201, 155, 98', forest: '20, 39, 28' };

  function bacaTinta() {
    const gaya = getComputedStyle(document.documentElement);
    const ambil = (nama, cadangan) => {
      const nilai = (gaya.getPropertyValue(nama) || '').trim();
      return /^\d+\s*,\s*\d+\s*,\s*\d+$/.test(nilai) ? nilai : cadangan;
    };
    INK.green = ambil('--mz-ink-green', INK.green);
    INK.sand = ambil('--mz-ink-sand', INK.sand);
    INK.forest = ambil('--mz-ink-forest', INK.forest);
  }

  function bangunBentuk() {
    const { W, H } = A;
    const area = Math.max(320, W);
    // at = posisi gulir (0..1) saat bentuk masuk area tampil,
    // fy = jangkar vertikal dalam viewport, k = kekuatan paralaks.
    return [
      { kind: 'half', side: 'right', at: 0.03, fy: 0.4, k: 1.15, x: W + 30, r: Math.min(area * 0.26, 330), rgb: INK.green, alpha: 0.16, width: 2.6 },
      { kind: 'dots', at: 0.12, fy: 0.62, k: 0.7, x: area * 0.06, gap: 24, cols: 5, rows: 4, r: 2.1, rgb: INK.forest, alpha: 0.14 },
      { kind: 'line', at: 0.22, fy: 0.3, k: 1.3, dx1: 0.94, dy1: -0.1, dx2: 0.56, dy2: 0.26, rgb: INK.sand, alpha: 0.2, width: 2.2 },
      { kind: 'ring', at: 0.34, fy: 0.34, k: 1.45, x: area * 0.88, r: 44, rgb: INK.green, alpha: 0.2, width: 2.4, fase: 0.9 },
      { kind: 'half', side: 'left', at: 0.46, fy: 0.52, k: 1.2, x: -40, r: Math.min(area * 0.2, 250), rgb: INK.sand, alpha: 0.18, width: 2.6 },
      { kind: 'arc', at: 0.58, fy: 0.6, k: 1.05, x: area * 0.5, r: Math.min(area * 0.36, 400), a0: Math.PI * 0.12, a1: Math.PI * 0.88, rgb: INK.forest, alpha: 0.1, width: 2.8 },
      { kind: 'ring', at: 0.72, fy: 0.46, k: -1.2, x: area * 0.12, r: 58, rgb: INK.green, alpha: 0.16, width: 2.2, fase: 1.3 },
      { kind: 'half', side: 'right', at: 0.86, fy: 0.5, k: 1.3, x: W + 50, r: Math.min(area * 0.18, 220), rgb: INK.forest, alpha: 0.14, width: 2.6 },
      // Lajur tengah: bentuk kecil yang menembus kartu transparan supaya
      // bagian tengah halaman tidak terasa kosong saat digulir.
      { kind: 'ring', at: 0.06, fy: 0.58, k: 1.1, x: W * 0.42, r: 30, rgb: INK.sand, alpha: 0.22, width: 2, fase: 1.1 },
      { kind: 'diamond', at: 0.17, fy: 0.72, k: 0.9, x: W * 0.6, s: 20, rgb: INK.green, alpha: 0.22, width: 2, rot: 1 },
      { kind: 'wave', at: 0.28, fy: 0.48, k: 1.15, x: W * 0.28, len: Math.min(W * 0.4, 420), amp: 10, waves: 3, rgb: INK.sand, alpha: 0.24, width: 2 },
      { kind: 'dots', at: 0.39, fy: 0.4, k: 0.85, x: W * 0.46, gap: 22, cols: 4, rows: 3, r: 2, rgb: INK.green, alpha: 0.18 },
      { kind: 'ring', at: 0.5, fy: 0.3, k: 1.35, x: W * 0.62, r: Math.min(W * 0.09, 74), rgb: INK.sand, alpha: 0.17, width: 2.2, fase: 0.7 },
      { kind: 'diamond', at: 0.63, fy: 0.5, k: 1.1, x: W * 0.36, s: 28, rgb: INK.forest, alpha: 0.15, width: 2, rot: -1 },
      { kind: 'wave', at: 0.77, fy: 0.64, k: 1, x: W * 0.44, len: Math.min(W * 0.34, 360), amp: 12, waves: 2.5, rgb: INK.green, alpha: 0.2, width: 2 },
      { kind: 'ring', at: 0.93, fy: 0.38, k: 1.2, x: W * 0.52, r: 40, rgb: INK.green, alpha: 0.19, width: 2.2, fase: 1.5 },
    ];
  }

  function ukur() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const W = window.innerWidth;
    const H = window.innerHeight;
    const docH = Math.max(document.documentElement.scrollHeight, H);
    const berubah = A.W !== W || A.H !== H || A.dpr !== dpr;
    const tinggiBerubah = docH !== A.docH;
    A.W = W; A.H = H; A.dpr = dpr; A.docH = docH;
    const canvas = A.canvas;
    if (berubah || tinggiBerubah) {
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      A.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (berubah || tinggiBerubah) A.shapes = bangunBentuk();
    A.kotor = true;
  }

  function gambar() {
    const ctx = A.ctx;
    if (!ctx) return;
    const { W, H, shapes, smooth } = A;
    ctx.clearRect(0, 0, W, H);
    const max = Math.max(1, A.docH - H);
    const p = clamp01(smooth / max);
    const fase = p * 6.2;

    for (const s of shapes) {
      const y = H * s.fy + (s.at - p) * H * s.k;
      if (y < -H * 0.9 || y > H * 1.9) continue;
      const t = easeOut(clamp01((p - (s.at - 0.16)) / 0.16));
      ctx.lineWidth = s.width;
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgb(' + s.rgb + ')';

      if (s.kind === 'half') {
        const geser = (1 - t) * (s.side === 'right' ? 1 : -1) * s.r * 0.4;
        ctx.save();
        ctx.globalAlpha = s.alpha * t;
        ctx.beginPath();
        if (s.side === 'right') ctx.arc(s.x + geser, y, s.r, Math.PI * 0.5, Math.PI * 1.5);
        else ctx.arc(s.x + geser, y, s.r, -Math.PI * 0.5, Math.PI * 0.5);
        ctx.stroke();
        ctx.restore();
      } else if (s.kind === 'line') {
        const x1 = W * s.dx1, x2 = W * s.dx2;
        const y1 = y + H * s.dy1, y2 = y + H * s.dy2;
        const mx = x1 + (x2 - x1) * t, my = y1 + (y2 - y1) * t;
        ctx.save();
        ctx.globalAlpha = s.alpha;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(mx, my);
        ctx.stroke();
        if (t > 0.02) {
          ctx.beginPath();
          ctx.arc(mx, my, 2.6, 0, Math.PI * 2);
          ctx.fillStyle = 'rgb(' + s.rgb + ')';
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
        ctx.globalAlpha = s.alpha * 0.55 * t;
        ctx.beginPath();
        ctx.arc(s.x + wob, y, s.r * 0.62, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (s.kind === 'diamond') {
        // Belah ketupat yang berputar sesuai jarak gulir dan membesar saat muncul.
        const ukuran = s.s * (0.6 + 0.4 * t);
        ctx.save();
        ctx.globalAlpha = s.alpha * t;
        ctx.translate(s.x, y);
        ctx.rotate(Math.PI / 4 + fase * 0.55 * s.rot);
        ctx.strokeRect(-ukuran, -ukuran, ukuran * 2, ukuran * 2);
        ctx.globalAlpha = s.alpha * 0.5 * t;
        ctx.strokeRect(-ukuran * 0.45, -ukuran * 0.45, ukuran * 0.9, ukuran * 0.9);
        ctx.restore();
      } else if (s.kind === 'wave') {
        // Gelombang yang tergambar dari kiri dan fasenya bergeser saat digulir.
        const panjang = s.len * t;
        const langkah = 6;
        ctx.save();
        ctx.globalAlpha = s.alpha;
        ctx.beginPath();
        for (let d = 0; d <= panjang; d += langkah) {
          const yy = y + Math.sin((d / s.len) * Math.PI * 2 * s.waves + fase * 1.6) * s.amp;
          if (d === 0) ctx.moveTo(s.x + d, yy);
          else ctx.lineTo(s.x + d, yy);
        }
        ctx.stroke();
        ctx.restore();
      } else if (s.kind === 'dots') {
        ctx.save();
        ctx.fillStyle = 'rgb(' + s.rgb + ')';
        for (let c = 0; c < s.cols; c += 1) {
          for (let row = 0; row < s.rows; row += 1) {
            ctx.globalAlpha = s.alpha * t * (0.45 + 0.55 * Math.sin((c + row) * 1.3 + fase * 1.4));
            ctx.beginPath();
            ctx.arc(s.x + c * s.gap, y + row * s.gap, s.r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }
  }

  function bacaGulir() {
    const el = document.scrollingElement || document.documentElement;
    return window.scrollY || (el ? el.scrollTop : 0) || 0;
  }

  function frame() {
    A.raf = null;
    const gulir = bacaGulir();
    if (gulir !== A.scroll) { A.scroll = gulir; A.kotor = true; A.tenangSejak = 0; }
    const sisa = A.scroll - A.smooth;
    if (Math.abs(sisa) > 0.4) {
      A.smooth += sisa * 0.14;
      A.kotor = true;
    } else if (A.smooth !== A.scroll) {
      A.smooth = A.scroll;
      A.kotor = true;
    }
    if (document.documentElement.scrollHeight !== A.docH) ukur();
    if (A.kotor) { gambar(); A.kotor = false; A.tenangSejak = performance.now(); }

    // Tidur sendiri begitu gulir tenang; dibangunkan oleh scroll/resize.
    if (A.tenangSejak && performance.now() - A.tenangSejak > 700) return;
    A.raf = requestAnimationFrame(frame);
  }

  function bangunkan() {
    A.kotor = true;
    if (A.raf === null) A.raf = requestAnimationFrame(frame);
  }

  function mulai() {
    if (mqReduced.matches || gayaStatis()) return;
    if (document.getElementById('mzAmbient')) return;
    const canvas = document.createElement('canvas');
    canvas.id = 'mzAmbient';
    canvas.className = 'mz-ambient';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    if (!ctx) { canvas.remove(); return; }
    A.canvas = canvas;
    A.ctx = ctx;
    bacaTinta();
    A.shapes = [];
    A.scroll = A.smooth = bacaGulir();
    ukur();
    A.shapes = bangunBentuk();
    window.addEventListener('scroll', bangunkan, { passive: true });
    window.addEventListener('resize', () => { ukur(); bangunkan(); }, { passive: true });
    // Konten halaman customer dimuat setelah API selesai, jadi tinggi dokumen
    // baru stabil beberapa saat kemudian.
    setTimeout(() => { ukur(); bangunkan(); }, 600);
    setTimeout(() => { ukur(); bangunkan(); }, 1800);
    bangunkan();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mulai);
  } else {
    mulai();
  }

  // Tema gelap memakai tinta bentuk yang lebih terang; bentuk dibangun ulang
  // dengan warna baru tanpa menunggu gulir berikutnya.
  const pengamatTema = new MutationObserver(() => {
    bacaTinta();
    if (!A.canvas) return;
    A.shapes = bangunBentuk();
    bangunkan();
  });
  pengamatTema.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // Bila preferensi gerak berubah saat halaman terbuka, pasang/lepas latarnya.
  const dengar = () => {
    if (mqReduced.matches) {
      const canvas = document.getElementById('mzAmbient');
      if (canvas) canvas.remove();
      if (A.raf !== null) { cancelAnimationFrame(A.raf); A.raf = null; }
    } else {
      mulai();
    }
  };
  if (typeof mqReduced.addEventListener === 'function') mqReduced.addEventListener('change', dengar);
})();
