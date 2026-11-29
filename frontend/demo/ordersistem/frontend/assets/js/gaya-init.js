/* ============================================
   Mizu — gaya-init.js
   Memasang rupa tampilan, template warna, dan tingkat efek SEBELUM body
   digambar, supaya halaman tidak berkedip dari gaya lain.

   Berkas ini ada dalam dua keadaan:
   1) Versi sumber (yang Anda baca sekarang): rupa gerak + preset rimba +
      efek 100 — sama persis dengan tampilan sebelum lapisan gaya ada, dan
      itulah yang dipakai aplikasi yang dijalankan langsung dari folder
      sumber.
   2) Versi hasil rakit: builder-premium menulis ulang isi blok GAYA di
      bawah ini dari site.config.json yang sudah divalidasi server, satu
      berkas per instalasi, setiap kali konfigurasi disimpan.

   Skrip ini sengaja dijalankan sinkron (tanpa defer) dan tidak menunggu
   /api/site: nilainya sudah ada di dalam berkas, jadi tidak ada janji
   (fetch) yang perlu ditunggu.
   Kalau berkas gagal dimuat, tidak ada atribut terpasang dan gaya.css
   tidak mengubah apa pun — halaman tampil seperti hari ini.
   ============================================ */
(function () {
  'use strict';

  /* ---- GAYA: blok ini ditulis ulang oleh builder-premium ---- */
  var GAYA = { rupa: 'gerak', preset: 'rimba', efek: 100 };
  /* ---- akhir blok GAYA ---- */

  var RUPA = ['gerak', 'harmoni', 'profesional'];
  var root = document.documentElement;

  var rupa = String(GAYA.rupa || '').toLowerCase();
  if (RUPA.indexOf(rupa) === -1) rupa = 'gerak';

  var preset = String(GAYA.preset || '').toLowerCase();
  if (!/^[a-z][a-z0-9-]{1,23}$/.test(preset)) preset = 'rimba';

  var efek = Number(GAYA.efek);
  if (!Number.isFinite(efek)) efek = 100;
  efek = Math.min(100, Math.max(0, Math.round(efek)));

  root.setAttribute('data-style', rupa);
  root.setAttribute('data-preset', preset);
  root.style.setProperty('--mizu-efek', String(efek / 100));

  // Gerak latar (kanvas ambient, pill sidebar, ripple) hanya untuk rupa gerak
  // dengan tingkat efek di atas nol. gaya.css membaca atribut ini untuk
  // menyembunyikan lapisannya, dan skrip gerak membacanya supaya loop
  // requestAnimationFrame tidak dimulai sama sekali.
  if (rupa !== 'gerak' || efek === 0) root.setAttribute('data-motion', 'mati');

  window.MizuGaya = {
    rupa: rupa,
    preset: preset,
    efek: efek,
    // Dipakai pos-motion.js, customer-motion.js, dan kitchen.js. Kanvas latar
    // benar-benar tidak dibuat saat gayanya statis — bukan disembunyikan
    // sambil tetap dihitung setiap bingkai.
    bergerak: function () { return rupa === 'gerak' && efek > 0; },
  };
})();
