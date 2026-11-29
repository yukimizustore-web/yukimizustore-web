/* ============================================
   Mizu Café — customer-theme.js
   Tema terang/gelap untuk halaman pelanggan.

   Preferensi murni tampilan per perangkat, disimpan di localStorage
   'mizu-customer-theme'. Bukan data pesanan dan tidak perlu sama antar
   perangkat. Bila belum pernah dipilih, temanya gelap.

   Atribut data-theme dipasang di <html> dari <head> supaya halaman tidak
   berkedip. Kalau skrip ini gagal dimuat, halaman tetap tampil terang.
   ============================================ */
(function () {
  'use strict';

  var KUNCI = 'mizu-customer-theme';
  var root = document.documentElement;

  function baca() {
    try { return window.localStorage.getItem(KUNCI); } catch (e) { return null; }
  }
  function simpan(nilai) {
    try { window.localStorage.setItem(KUNCI, nilai); } catch (e) { /* abaikan */ }
  }
  function pilih() {
    var disimpan = baca();
    if (disimpan === 'terang' || disimpan === 'gelap') return disimpan;
    return 'gelap';
  }
  function pasang(t) {
    var tema = t || pilih();
    root.setAttribute('data-theme', tema);
    return tema;
  }

  var tema = pasang();

  var IKON = {
    gelap: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z"></path>',
    terang:
      '<circle cx="12" cy="12" r="4"></circle>' +
      '<path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"></path>',
  };

  function label(t) {
    return t === 'gelap' ? 'Beralih ke tema terang' : 'Beralih ke tema gelap';
  }

  function gambarTombol(btn, t) {
    btn.innerHTML = '';
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.8');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = IKON[t === 'gelap' ? 'terang' : 'gelap'];
    btn.appendChild(svg);
    var teks = document.createElement('span');
    teks.className = 'tt-text';
    teks.textContent = t === 'gelap' ? 'Terang' : 'Gelap';
    btn.appendChild(teks);
    btn.setAttribute('aria-label', label(t));
    btn.title = label(t);
    btn.setAttribute('aria-pressed', t === 'gelap' ? 'true' : 'false');
  }

  function siapDOM(fn) {
    if (document.body) { fn(); return; }
    document.addEventListener('DOMContentLoaded', fn, { once: true });
  }

  siapDOM(function () {
    var nav = document.querySelector('.navbar-nav');
    if (!nav) return;
    var li = document.createElement('li');
    li.className = 'nav-theme';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'theme-toggle';
    btn.id = 'btn-theme';
    gambarTombol(btn, tema);
    btn.addEventListener('click', function () {
      tema = pasang(tema === 'gelap' ? 'terang' : 'gelap');
      simpan(tema);
      gambarTombol(btn, tema);
    });
    li.appendChild(btn);
    nav.appendChild(li);
  });
})();
