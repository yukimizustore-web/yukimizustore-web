// Navigasi mobile Ruang Kasir — sidebar yang sama, disajikan sebagai laci
// (drawer) yang dibuka dari tombol hamburger, bukan deretan ikon di dasar layar.
//
// Tidak ada duplikasi markup navigasi: laci hanyalah tampilan lain dari
// <aside class="sidebar"> yang sudah ada di halaman, jadi status aktif, hitungan
// pesanan, dan penyaringan tautan per role dari auth-guard tetap berlaku.
// Di layar > 760px semua kontrol ini tidak tampil dan sidebar tetap seperti semula.

(function () {
  'use strict';

  const QUERY = '(max-width: 760px)';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  // Ikon dibuat dengan createElementNS (bukan innerHTML) agar tidak ada
  // penyisipan HTML sama sekali dari skrip ini.
  function icon(lines) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    lines.forEach((d) => {
      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', d);
      svg.appendChild(path);
    });
    return svg;
  }

  function start() {
    const sidebar = document.querySelector('.app-shell .sidebar');
    const topbar = document.querySelector('.topbar');
    if (!sidebar || !topbar) return;

    const mq = window.matchMedia(QUERY);
    if (!sidebar.id) sidebar.id = 'pos-sidebar';

    // Footer laci: identitas pengguna + keluar dipindah ke sini saat mobile,
    // sehingga bilah atas hanya menyisakan status koneksi dan shift.
    const foot = document.createElement('div');
    foot.className = 'side-foot';
    sidebar.appendChild(foot);

    const chip = topbar.querySelector('.role-chip');
    const chipHome = chip ? chip.parentNode : null;
    const chipNext = chip ? chip.nextSibling : null;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'nav-close';
    closeBtn.setAttribute('aria-label', 'Tutup menu');
    closeBtn.appendChild(icon(['M6 6 18 18', 'M18 6 6 18']));
    const brand = sidebar.querySelector('.side-brand');
    (brand || sidebar).appendChild(closeBtn);

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'nav-toggle';
    toggle.id = 'nav-toggle';
    toggle.setAttribute('aria-controls', sidebar.id);
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Buka menu navigasi');
    toggle.appendChild(icon(['M4 7h16', 'M4 12h16', 'M4 17h16']));
    topbar.insertBefore(toggle, topbar.firstChild);

    const backdrop = document.createElement('div');
    backdrop.className = 'nav-backdrop';
    backdrop.setAttribute('aria-hidden', 'true');
    document.body.appendChild(backdrop);

    let open = false;

    function focusables() {
      return Array.prototype.filter.call(
        sidebar.querySelectorAll('a[href], button:not([disabled])'),
        (el) => !el.hasAttribute('hidden') && el.offsetParent !== null
      );
    }

    function setOpen(state) {
      if (state === open) return;
      open = state;
      document.body.classList.toggle('nav-open', open);
      document.documentElement.classList.toggle('nav-lock', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Tutup menu navigasi' : 'Buka menu navigasi');
      if (open) {
        const items = focusables();
        if (items.length) items[0].focus();
      } else if (mq.matches) {
        toggle.focus();
      }
    }

    toggle.addEventListener('click', () => setOpen(!open));
    closeBtn.addEventListener('click', () => setOpen(false));
    backdrop.addEventListener('click', () => setOpen(false));

    document.addEventListener('keydown', (ev) => {
      if (!open) return;
      if (ev.key === 'Escape') {
        ev.preventDefault();
        setOpen(false);
        return;
      }
      if (ev.key !== 'Tab') return;
      // Tahan fokus di dalam laci selama masih terbuka.
      const items = focusables();
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const inside = sidebar.contains(active);
      if (ev.shiftKey && (active === first || !inside)) {
        ev.preventDefault();
        last.focus();
      } else if (!ev.shiftKey && (active === last || !inside)) {
        ev.preventDefault();
        first.focus();
      }
    });

    // Tutup laci setiap memilih tautan, termasuk jangkar di halaman yang sama.
    sidebar.addEventListener('click', (ev) => {
      const link = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
      if (link) setOpen(false);
    });

    function layout() {
      if (mq.matches) {
        if (chip && chip.parentNode !== foot) foot.appendChild(chip);
      } else {
        setOpen(false);
        if (chip && chipHome) chipHome.insertBefore(chip, chipNext);
      }
    }

    layout();
    if (mq.addEventListener) mq.addEventListener('change', layout);
    else mq.addListener(layout);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
