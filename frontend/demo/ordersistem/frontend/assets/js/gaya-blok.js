// Blok rupa — materi yang hanya ada pada rupa statis (harmoni/profesional).
// Isinya selalu hasil hitung data server: kalau datanya tidak ada, bloknya tidak
// muncul sama sekali. Tidak ada placeholder kosong yang menyamar jadi fitur.
(function () {
  'use strict';

  var BENTUK = { harmoni: 'cerita', profesional: 'pita' };
  var PEMBILANG = new Intl.NumberFormat('id-ID');

  function rupaAktif() {
    var r = document.documentElement.getAttribute('data-style');
    return Object.prototype.hasOwnProperty.call(BENTUK, r) ? r : '';
  }

  function teks(key, bawaan) {
    if (!window.MizuSite || !window.MizuSite.text) return bawaan || '';
    return window.MizuSite.text(key, bawaan || '');
  }

  function elemen(kelas, isi) {
    var el = document.createElement('div');
    el.className = kelas;
    el.textContent = isi;
    return el;
  }

  function blok(app, daftar) {
    var wadah = document.getElementById('gaya-blok');
    if (!wadah) return false;
    var r = rupaAktif();
    var baris = (daftar || []).filter(function (m) {
      return m && m.nilai !== null && m.nilai !== undefined && m.nilai !== '';
    });
    wadah.replaceChildren();
    if (!r || !baris.length) return false;

    var akar = document.createElement('section');
    akar.className = 'gb gb--' + BENTUK[r];
    akar.setAttribute('data-app-blok', app);

    var judul = teks('blok.' + r + '.judul', r === 'harmoni' ? 'Yang berjalan hari ini' : 'Ringkasan operasional');
    akar.appendChild(elemen('gb-judul', judul));

    var catatan = teks('blok.' + r + '.catatan.' + app, '');
    if (catatan) akar.appendChild(elemen('gb-catatan', catatan));

    var daftarEl = document.createElement('ul');
    daftarEl.className = 'gb-baris';
    baris.forEach(function (m) {
      var li = document.createElement('li');
      li.className = 'gb-item';
      li.appendChild(elemen('gb-label', teks('blok.label.' + app + '.' + m.nama, m.label)));
      li.appendChild(elemen('gb-nilai', String(m.nilai)));
      daftarEl.appendChild(li);
    });
    akar.appendChild(daftarEl);

    wadah.appendChild(akar);
    return true;
  }

  // gaya-init.js sudah memasang objek ini di <head> (rupa, preset, efek,
  // bergerak). Menimpa seluruh objek akan menghapus bergerak() dan membuat
  // pos-motion.js / customer-motion.js / kitchen.js melempar TypeError, jadi
  // nilainya ditambahkan ke objek yang ada.
  var GAYA = (window.MizuGaya = window.MizuGaya || {});
  if (typeof GAYA.bergerak !== 'function') {
    // Hanya terjadi bila gaya-init.js gagal dimuat: tanpa atributnya gaya.css
    // tidak berlaku, jadi halaman berperilaku seperti sebelum lapisan gaya ada.
    GAYA.bergerak = function () { return true; };
  }
  GAYA.blok = blok;
  GAYA.angka = function (n) {
    return PEMBILANG.format(Number(n) || 0);
  };
  GAYA.rupiah = function (n) {
    return 'Rp' + PEMBILANG.format(Math.round(Number(n) || 0));
  };
})();
