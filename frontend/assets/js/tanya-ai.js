/* ============================================================
   TANYA AI — gelembung mengambang di 6 halaman utama.
   Alur: tanya /api/ai/status -> kalau aktif, kirim pertanyaan ke /api/ai/chat.
   Kunci Groq TIDAK ada di berkas ini; hanya server yang memegangnya.
   Riwayat tampilan disimpan di localStorage; riwayat yang dipakai AI disimpan
   server dan dibersihkan lewat /api/ai/reset saat pengunjung mulai ulang.
   Teks dari server selalu ditulis dengan textContent — tidak pernah innerHTML —
   jadi markup yang dikirim model tidak bisa berubah jadi elemen.
   ============================================================ */
(function () {
  "use strict";

  var KUNCI_ID = "yk-ai-id";
  var KUNCI_LACAK = "yk-ai-lacak";
  var MAKS_LACAK = 30;
  var MAKS_KARAKTER = 600;
  var WA = "https://wa.me/6283832375981";
  var EMAIL = "yukimizustore@gmail.com";
  var SAPA = "Halo, saya Yuki AI. Tanya soal paket, harga, sistem custom, proses kerja, atau portofolio — jawabannya saya ambil dari isi situs ini.";
  var CATATAN_OFF = "Di salinan tanpa server itu jawabanku tidak tersedia — pakai kontak langsung ya, biasanya dibalas kurang 24 jam.";

  var lacak = [];
  var idPengunjung = "";
  var penunggu = null;
  var aktif = false;
  var menandakanStatus = false;
  var sedangTunggu = false;

  function el(nama, kelas, teks) {
    var n = document.createElement(nama);
    if (kelas) n.className = kelas;
    if (teks != null) n.textContent = teks;
    return n;
  }

  function ambilId() {
    var simpan = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
    var id = simpan(KUNCI_ID);
    if (id && /^[A-Za-z0-9_-]{8,64}$/.test(id)) return id;
    id = (window.crypto && crypto.randomUUID)
      ? String(crypto.randomUUID()).replace(/-/g, "")
      : Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
    try { localStorage.setItem(KUNCI_ID, id); } catch (e) { /* mode pribadi: id tidak awet, percakapan tetap jalan */ }
    return id;
  }

  function bacaLacak() {
    try {
      var arr = JSON.parse(localStorage.getItem(KUNCI_LACAK) || "[]");
      return Array.isArray(arr) ? arr.slice(-MAKS_LACAK) : [];
    } catch (e) { return []; }
  }
  function tulisLacak() {
    try { localStorage.setItem(KUNCI_LACAK, JSON.stringify(lacak.slice(-MAKS_LACAK))); } catch (e) { /* penyimpanan penuh: abaikan */ }
  }

  // ---------- kerangka DOM ----------
  var bulat = el("button", "ai-bulat");
  bulat.type = "button";
  bulat.setAttribute("aria-label", "Tanya AI");
  bulat.setAttribute("aria-expanded", "false");
  bulat.setAttribute("aria-controls", "aiPanel");
  var ikon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  ikon.setAttribute("viewBox", "0 0 24 24");
  ikon.setAttribute("fill", "none");
  ikon.setAttribute("stroke", "currentColor");
  ikon.setAttribute("stroke-width", "1.8");
  ikon.setAttribute("stroke-linecap", "round");
  ikon.setAttribute("stroke-linejoin", "round");
  ikon.setAttribute("aria-hidden", "true");
  var jalur = document.createElementNS("http://www.w3.org/2000/svg", "path");
  jalur.setAttribute("d", "M21 12a8 8 0 0 1-8 8H8l-4 3V12a8 8 0 0 1 8-8h1a8 8 0 0 1 8 8Z");
  var jalur2 = document.createElementNS("http://www.w3.org/2000/svg", "path");
  jalur2.setAttribute("d", "M9.6 11h.01M13 11h.01M9.6 14.2h4.4");
  ikon.appendChild(jalur); ikon.appendChild(jalur2);
  bulat.appendChild(ikon);
  bulat.appendChild(el("span", "ai-lencana"));

  var panel = el("div", "ai-panel");
  panel.id = "aiPanel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Tanya AI — percakapan tentang layanan dan harga");
  panel.setAttribute("data-buka", "tidak");

  var judulEl = el("h2", "ai-judul", "Tanya AI");
  var statusEl = el("p", "ai-setatus", "Memeriksa…");
  var kolomJudul = el("div");
  kolomJudul.appendChild(judulEl); kolomJudul.appendChild(statusEl);
  var btnReset = el("button", "ai-kecil", "Mulai ulang");
  btnReset.type = "button";
  var btnTutup = el("button", "ai-kecil", "Tutup");
  btnTutup.type = "button";
  var aksi = el("div", "ai-aksi-kepala");
  aksi.appendChild(btnReset); aksi.appendChild(btnTutup);
  var kepala = el("div", "ai-kepala");
  kepala.appendChild(kolomJudul); kepala.appendChild(aksi);

  var badan = el("div", "ai-badan");
  var wadahSaran = el("div", "ai-saran");
  var masuk = el("input", "ai-masuk");
  masuk.type = "text";
  masuk.maxLength = MAKS_KARAKTER;
  masuk.placeholder = "Tulis pertanyaanmu…";
  masuk.setAttribute("aria-label", "Pertanyaan untuk Tanya AI");
  var kirim = el("button", "ai-kirim", "Kirim");
  kirim.type = "button";
  var kaki = el("div", "ai-kaki");
  kaki.appendChild(masuk); kaki.appendChild(kirim);
  var catatan = el("p", "ai-note", "Jawaban diambil dari isi situs ini. Angka final selalu lewat konsultasi.");

  panel.appendChild(kepala); panel.appendChild(badan); panel.appendChild(wadahSaran);
  panel.appendChild(kaki); panel.appendChild(catatan);

  // ---------- render ----------
  function gelembung(peran, teks, galat) {
    var baris = el("div", "ai-baris " + (peran === "user" ? "ai-pengunjung" : "ai-yuki"));
    var g = el("div", "ai-gelembung");
    if (teks == null) {
      var tik = el("span", "ai-tik");
      tik.appendChild(el("i")); tik.appendChild(el("i")); tik.appendChild(el("i"));
      g.appendChild(tik);
    } else {
      g.textContent = teks;
    }
    if (galat) g.setAttribute("data-galat", "ya");
    baris.appendChild(g);
    badan.appendChild(baris);
    badan.scrollTop = badan.scrollHeight;
    return g;
  }

  function tautanKontak() {
    var baris = el("div", "ai-baris ai-yuki");
    var g = el("div", "ai-gelembung");
    g.appendChild(el("span", null, "Kontak langsung: "));
    var a = el("a", null, "WhatsApp");
    a.href = WA; a.target = "_blank"; a.rel = "noopener"; a.style.color = "var(--accent-2)";
    var b = el("a", null, EMAIL);
    b.href = "mailto:" + EMAIL; b.style.color = "var(--accent-2)";
    g.appendChild(a);
    g.appendChild(el("span", null, " · "));
    g.appendChild(b);
    baris.appendChild(g);
    badan.appendChild(baris);
  }

  function pasangSaran() {
    wadahSaran.textContent = "";
    if (!aktif || lacak.length) return;
    ["Berapa biaya paket Starter?", "Bisa bikin sistem kasir & pesanan?", "Berapa lama pengerjaannya?"]
      .forEach(function (t) {
        var b = el("button", null, t);
        b.type = "button";
        b.addEventListener("click", function () { masuk.value = t; kirimBus(); });
        wadahSaran.appendChild(b);
      });
  }

  function gambarUlang() {
    badan.textContent = "";
    if (!lacak.length) {
      if (menandakanStatus) { gelembung("model", CATATAN_OFF); tautanKontak(); }
      else gelembung("model", SAPA);
      return;
    }
    lacak.forEach(function (m) {
      if (m && m.teks) gelembung(m.peran === "user" ? "user" : "model", m.teks, m.peran === "model" && m.galat);
    });
  }

  function bukaPanel(buka) {
    panel.setAttribute("data-buka", buka ? "ya" : "tidak");
    bulat.setAttribute("aria-expanded", buka ? "true" : "false");
    if (buka) window.setTimeout(function () { masuk.focus(); }, 60);
    else bulat.focus();
  }

  // ---------- status ----------
  function terapkanStatus(j) {
    aktif = !!(j && j.ok && j.aktif);
    if (aktif) {
      statusEl.textContent = j.mock ? "Mode uji (tanpa kunci API)" : "Siap menjawab · " + j.model;
      bulat.setAttribute("data-status", "hidup");
    } else {
      statusEl.textContent = "Sedang tidak aktif";
      bulat.setAttribute("data-status", "mati");
      menandakanStatus = true;
    }
    gambarUlang();
    pasangSaran();
  }

  function tanyaStatus() {
    fetch("/api/ai/status", { credentials: "same-origin" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { terapkanStatus(j); })
      .catch(function () { terapkanStatus(null); });
  }

  // ---------- kirim ----------
  function balas(kode, j) {
    var sukses = !!(j && j.ok);
    var teks = sukses ? j.balasan
      : "Maaf, pertanyaanmu belum bisa dijawab sekarang (" + ((j && j.error) || "HTTP " + kode) + ").";
    penunggu.textContent = teks;
    if (!sukses) penunggu.setAttribute("data-galat", "ya");
    lacak.push({ peran: "model", teks: teks, galat: !sukses });
    tulisLacak();
    sedangTunggu = false;
    kirim.disabled = false;
    badan.scrollTop = badan.scrollHeight;
    masuk.focus();
  }

  function kirimBus() {
    var teks = masuk.value.trim().slice(0, MAKS_KARAKTER);
    if (!teks || sedangTunggu) return;
    masuk.value = "";

    if (!aktif) {
      gelembung("user", teks);
      lacak.push({ peran: "user", teks: teks });
      tulisLacak();
      gelembung("model", "pakai kontak langsung di bawah ini.", true);
      tautanKontak();
      return;
    }

    sedangTunggu = true;
    kirim.disabled = true;
    lacak.push({ peran: "user", teks: teks });
    tulisLacak();
    wadahSaran.textContent = "";
    gelembung("user", teks);
    penunggu = gelembung("model", null);

    fetch("/api/ai/chat", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: idPengunjung, pesan: teks, halaman: location.pathname })
    })
      .then(function (r) {
        return r.json()
          .then(function (j) { return { kode: r.status, j: j }; })
          .catch(function () { return { kode: r.status, j: null }; });
      })
      .then(function (res) { balas(res.kode, res.j); })
      .catch(function (e) {
        balas(0, { ok: false, error: e && e.message ? "koneksi gagal" : "koneksi gagal" });
      });
  }

  kirim.addEventListener("click", kirimBus);
  masuk.addEventListener("keydown", function (ev) { if (ev.key === "Enter") { ev.preventDefault(); kirimBus(); } });

  btnReset.addEventListener("click", function () {
    lacak = [];
    try { localStorage.removeItem(KUNCI_LACAK); } catch (e) { /* abaikan */ }
    if (aktif) {
      fetch("/api/ai/reset?id=" + encodeURIComponent(idPengunjung), { method: "POST", credentials: "same-origin" })
        .catch(function () { /* riwayat lokal sudah bersih; server ikut bersih bila sempat */ });
    }
    gambarUlang();
    pasangSaran();
  });

  bulat.addEventListener("click", function () {
    bukaPanel(panel.getAttribute("data-buka") !== "ya");
  });
  btnTutup.addEventListener("click", function () { bukaPanel(false); });
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && panel.getAttribute("data-buka") === "ya") bukaPanel(false);
  });
  document.addEventListener("pointerdown", function (ev) {
    if (panel.getAttribute("data-buka") !== "ya") return;
    if (panel.contains(ev.target) || bulat.contains(ev.target)) return;
    bukaPanel(false);
  });

  function sisipkan() {
    // Halaman utama sudah memuat tanya-ai.css lewat <link>; injeksi ini hanya jaring
    // pengaman bila skrip dipakai di halaman yang belum punya tautan itu.
    var sudah = false;
    Array.prototype.forEach.call(document.querySelectorAll("link[rel=stylesheet]"), function (l) {
      if ((l.getAttribute("href") || "").indexOf("tanya-ai.css") !== -1) sudah = true;
    });
    if (!sudah) {
      var gaya = document.createElement("link");
      gaya.rel = "stylesheet";
      gaya.href = "assets/css/tanya-ai.css";
      document.head.appendChild(gaya);
    }
    document.body.appendChild(bulat);
    document.body.appendChild(panel);
    idPengunjung = ambilId();
    lacak = bacaLacak();
    gambarUlang();
    tanyaStatus();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", sisipkan);
  else sisipkan();

  window.YukiTanyaAi = { buka: function () { bukaPanel(true); }, id: function () { return idPengunjung; } };
})();
