/* ============================================
   Mizu POS — pos-theme.js
   Tema terang/gelap untuk halaman Kasir saja.

   Cara kerja:
   1) Preferensi dibaca dari localStorage 'mizu-pos-theme' ('terang'|'gelap').
      Belum pernah dipilih → ikut preferensi sistem (prefers-color-scheme).
      Ini murni preferensi tampilan per perangkat: bukan data pesanan, bukan
      sesi, dan memang tidak perlu sama antar kasir, jadi localStorage adalah
      tempat yang tepat (token auth tetap di cookie HttpOnly).
   2) Atribut data-theme dipasang di <html> SAAT SKRIP INI DIJALANKAN, yaitu
      dari <head>, supaya halaman tidak berkedip terang sebentar.
   3) Tombol penggantian tema dipasang ke .topbar-right setelah DOM siap.
      Semua kelas/unsur UI dibuat dari sini — kalau file ini gagal dimuat,
      halaman tetap tampil penuh dalam tema terang seperti sebelumnya.

   Warna itu sendiri ada di kasir.css (blok :root[data-theme="gelap"]);
   skrip ini hanya mengganti atributnya.
   ============================================ */
(function () {
  'use strict';

  var KUNCI = 'mizu-pos-theme';
  var root = document.documentElement;
  var mqGelap = window.matchMedia('(prefers-color-scheme: dark)');

  // Mode penyamaran/privasi bisa menolak localStorage. Tema tetap jalan
  // untuk kunjungan ini; hanya saja tidak tersimpan.
  function baca() {
    try { return window.localStorage.getItem(KUNCI); } catch (e) { return null; }
  }
  function simpan(nilai) {
    try { window.localStorage.setItem(KUNCI, nilai); } catch (e) { /* abaikan */ }
  }
  function pilih() {
    var disimpan = baca();
    if (disimpan === 'terang' || disimpan === 'gelap') return disimpan;
    return mqGelap.matches ? 'gelap' : 'terang';
  }
  function pasang(Tema) {
    var t = Tema || pilih();
    root.setAttribute('data-theme', t);
    return t;
  }

  var tema = pasang();

  var IKON = {
    gelap: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z"></path>',
    terang: '<circle cx="12" cy="12" r="4"></circle>'
      + '<path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"></path>',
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
    svg.setAttribute('stroke-width', '1.9');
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
    var kanan = document.querySelector('.topbar-right');
    if (!kanan) return;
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
    kanan.insertBefore(btn, kanan.firstChild);
  });

  // Selama pengguna belum menentukan pilihan sendiri, perubahan tema sistem
  // ikut diikuti. Begitu tombol ditekan, pilihan pengguna yang menang.
  function ikutSistem(ev) {
    if (baca()) return;
    tema = pasang(ev.matches ? 'gelap' : 'terang');
    var btn = document.getElementById('btn-theme');
    if (btn) gambarTombol(btn, tema);
  }
  if (mqGelap.addEventListener) mqGelap.addEventListener('change', ikutSistem);
  else if (mqGelap.addListener) mqGelap.addListener(ikutSistem);
})();
