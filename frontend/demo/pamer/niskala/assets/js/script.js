/* ============================================
   NISKALA KREASI — interaksi halaman (gaya niskala)
   Data karya, testimoni, catatan, dan daftar halaman dibaca dari
   window.YK_SITE_CONFIG bila builder sudah menyimpan config; array di
   bawah hanya dipakai kalau config belum ada atau belum memuat daftar itu.
   ============================================ */

(function () {
  "use strict";

  var CFG = window.YK_SITE_CONFIG || {};

  /* ---------- angka dan teks ---------- */

  var ANGKA = new Intl.NumberFormat("id-ID");

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function rupiah(value) {
    return "Rp" + ANGKA.format(Math.round(Number(value) || 0));
  }

  // Nilai pekerjaan puluhan juta rupiah ditulis ringkas supaya tabel tetap terbaca.
  function ringkas(value) {
    var n = Number(value) || 0;
    if (n >= 1e9) return "Rp" + (n / 1e9).toFixed(1).replace(".", ",") + " M";
    if (n >= 1e6) return "Rp" + Math.round(n / 1e6) + " jt";
    return rupiah(n);
  }

  function digits(value) {
    var pure = String(value == null ? "" : value).replace(/\D/g, "");
    return pure || "6283832375981";
  }

  // Nomor WhatsApp diambil dari tautan yang sudah ditulis builder ke DOM,
  // supaya perubahan di dashboard benar-benar mengubah pesan yang terkirim.
  function waNumber() {
    var anchor = document.querySelector(".js-wa-source, .wa-float");
    if (anchor && anchor.href) {
      var match = anchor.href.match(/wa\.me\/(\d{6,20})/);
      if (match) return match[1];
    }
    return digits(CFG.links && CFG.links["wa.link"]);
  }

  function waHref(message) {
    return "https://wa.me/" + waNumber() + "?text=" + encodeURIComponent(message);
  }

  function param(name) {
    return new URLSearchParams(location.search).get(name) || "";
  }

  function reduceMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function byId(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  /* ---------- data bawaan ---------- */

  var SEKTOR = [
    { id: "keuangan", label: "Keuangan & UMKM" },
    { id: "konsumsi", label: "Kopi & FMKG" },
    { id: "teknologi", label: "Agritech & Logistik" },
    { id: "layanan", label: "Kesehatan & Pendidikan" },
    { id: "pasar", label: "Lokapasar & Kerajinan" }
  ];

  var KARYA = [
    {
      id: "kanthi-pay", name: "Kanthi Pay", cat: "keuangan",
      image: "assets/images/karya-kanthi.jpg", badge: "Dompet UMKM", tahun: "2023",
      nilai: 265000000, durasi: "22 minggu", tim: "7 orang", featured: true,
      ringkas: "Dompet digital untuk pedagang kecil yang uangnya keluar tiap hari. Kami merancang ulang penarikan dana dan menyusun sistem desain 240 komponen.",
      masalah: "Pedagang menahan dana di saldo selama enam hari karena penarikan harus lewat tiga layar dan satu verifikasi manual. Bagian operasional kebanjiran tiket, dan sebagian pengguna berhenti bertransaksi di hari gajian.",
      pendekatan: "Kami mulai dengan mendampingi sembilan pedagang berjualan selama tiga hari penuh, bukan dengan wawancara di ruang rapat. Dari situ jelas yang mereka butuhkan bukan dompet canggih, melainkan kepastian uang sampai hari yang sama.",
      lingkup: ["Riset lapangan dan uji kebergunaan", "Arah merek dan sistem penamaan", "Desain produk aplikasi mobile", "Sistem desain 240 komponen", "Pedoman aksesibilitas warna", "Pendampingan rilis tiga bulan"],
      hasil: [{ b: "1 hari", s: "Waktu penarikan dana, dari semula 6 hari" }, { b: "240", s: "Komponen dalam sistem desain" }],
      fakta: [["Klien", "Kanthi Pay"], ["Bidang", "Layanan keuangan & UMKM"], ["Tahun", "2023"], ["Lingkup", "Riset, merek, produk, sistem desain"], ["Tim", "2 perancang produk, 1 peneliti, 2 insinyur, 1 manajer"]],
      kutipan: { teks: "Pertama kali penarikan dana cair di hari yang sama, warung sebelah langsung tanya aplikasinya apa.", siapa: "Rina, pengguna Kanthi Pay yang ikut pendampingan lapangan" },
      galeri: ["assets/images/karya-kanthi.jpg", "assets/images/ruang-riset.jpg"],
      jejak: [
        { when: "Jan 2023", text: "Pendampingan lapangan di 3 pasar" },
        { when: "Mar 2023", text: "Arah merek dan prototipe alur penarikan" },
        { when: "Jun 2023", text: "Sistem desain 240 komponen diserahterimakan" },
        { when: "Agu 2023", text: "Rilis bertahap, pendampingan 3 bulan" }
      ]
    },
    {
      id: "sigar-coffee", name: "Sigar Coffee", cat: "konsumsi",
      image: "assets/images/karya-sigar.jpg", badge: "Merek & Kemasan", tahun: "2024",
      nilai: 148000000, durasi: "16 minggu", tim: "5 orang", featured: true,
      ringkas: "Sangrai kopi dari Garut yang produknya bagus tapi kemasannya malu-malu. Kami bangun identitas visual dan sistem materi ritel dari nol.",
      masalah: "Enam varian kemasan dijual dengan tiga gaya label berbeda. Pelanggan tidak bisa membedakan mana single origin dan mana house blend, sehingga rak di toko mitra terlihat semrawut.",
      pendekatan: "Kami turunkan satu sistem label berbasis warna lot dan satu kalimat penanda rasa di setiap depan kemasan. Nama varian disusun ulang mengikuti kebun, bukan mengikuti promosi musiman.",
      lingkup: ["Workshop posisi merek", "Identitas visual dan sistem tipografi", "Desain kemasan 6 varian", "Materi ritel dan katalog grosir", "Panduan penerapan untuk tim internal"],
      hasil: [{ b: "+38 %", s: "Penjualan luring dalam dua kuartal" }, { b: "6", s: "Varian kemasan dalam satu sistem" }],
      fakta: [["Klien", "Sigar Coffee"], ["Bidang", "Kopi & produk konsumer"], ["Tahun", "2024"], ["Lingkup", "Merek, kemasan, materi ritel"], ["Tim", "2 perancang merek, 1 manajer produksi"]],
      kutipan: { teks: "Labelnya sekarang menjelaskan dirinya sendiri, jadi pramuga toko tidak perlu lagi menjelaskan panjang lebar.", siapa: "Asep, pemilik Sigar Coffee" },
      galeri: ["assets/images/karya-sigar.jpg", "assets/images/ruang-workshop.jpg"],
      jejak: [
        { when: "Feb 2024", text: "Workshop posisi merek bersama pemilik" },
        { when: "Apr 2024", text: "Sistem label dan uji rak di 4 toko" },
        { when: "Jun 2024", text: "Cetakan pertama 6 varian" },
        { when: "Sep 2024", text: "Penjualan luring naik 38 %" }
      ]
    },
    {
      id: "bumi-hita", name: "Bumi Hita", cat: "teknologi",
      image: "assets/images/karya-bumihita.jpg", badge: "Dasbor Agritech", tahun: "2022",
      nilai: 192000000, durasi: "20 minggu", tim: "6 orang", featured: true,
      ringkas: "Dasbor pemetaan lahan untuk penyuluh pertanian. Masalah terbesarnya bukan peta, melainkan kepercayaan pada data yang muncul di peta.",
      masalah: "Keluhan soal batas lahan turun telat dan berulang, karena penyuluh tidak punya cara cepat menunjukkan sumber dan umur data kepada petani.",
      pendekatan: "Setiap lapisan peta kami beri cap sumber, tanggal, dan tingkat kepastian. Dasbor disusun ulang mengikuti urutan kerja penyuluh di lapangan, bukan mengikuti struktur basis data.",
      lingkup: ["Riset bersama 12 penyuluh", "Arsitektur informasi dasbor", "Desain antarmuka dan visualisasi peta", "Sistem desain internal", "Uji kebergunaan dua putaran"],
      hasil: [{ b: "-51 %", s: "Keluhan pemetaan lahan" }, { b: "12", s: "Penyuluh yang ikut uji kebergunaan" }],
      fakta: [["Klien", "Bumi Hita"], ["Bidang", "Agritech"], ["Tahun", "2022"], ["Lingkup", "Riset, dasbor, sistem desain"], ["Tim", "2 perancang produk, 1 peneliti, 2 insinyur"]],
      kutipan: { teks: "Petani tidak menolak petanya, mereka menolak angka yang tidak ada sumbernya. Sekarang sumbernya tampil di layar.", siapa: "Nenden, kepala penyuluh Bumi Hita" },
      galeri: ["assets/images/karya-bumihita.jpg", "assets/images/ruang-kantor.jpg"],
      jejak: [
        { when: "Mei 2022", text: "Observasi lapangan di 4 kecamatan" },
        { when: "Jul 2022", text: "Versi pertama dasbor dengan cap sumber data" },
        { when: "Okt 2022", text: "Uji kebergunaan putaran kedua" },
        { when: "Des 2022", text: "Keluhan pemetaan turun 51 %" }
      ]
    },
    {
      id: "lentera-sehat", name: "Lentera Sehat", cat: "layanan",
      image: "assets/images/karya-lentera.jpg", badge: "Aplikasi Kesehatan", tahun: "2023",
      nilai: 210000000, durasi: "24 minggu", tim: "8 orang", featured: false,
      ringkas: "Aplikasi janji temu klinik pratama. Separuh pengguna tidak datang bukan karena lupa, tapi karena tidak paham harus ke mana setelah menekan tombol daftar.",
      masalah: "Tingkat penyelesaian janji temu berhenti di 61 %. Alur pendaftaran menampilkan lima istilah medis yang tidak dikenali pasien, dan konfirmasi tidak menyebut loket mana yang harus dituju.",
      pendekatan: "Kami pangkas alur jadi tiga layar dengan bahasa satu tingkat pendidikan SMP, dan menambahkan peta kecil menuju loket. Pengingat disusun ulang mengikuti hari operasional klinik, bukan mengikuti jam server.",
      lingkup: ["Riset pasien dan petugas daftar", "Desain alur janji temu", "Bahasa antarmuka dan uji keterbacaan", "Sistem desain", "Uji lapangan di 2 klinik"],
      hasil: [{ b: "88 %", s: "Penyelesaian janji temu, dari 61 %" }, { b: "3 layar", s: "Alur pendaftaran, dari 7 layar" }],
      fakta: [["Klien", "Lentera Sehat"], ["Bidang", "Kesehatan"], ["Tahun", "2023"], ["Lingkup", "Riset, produk, bahasa antarmuka"], ["Tim", "2 perancang produk, 1 peneliti, 3 insinyur, 1 manajer"]],
      kutipan: { teks: "Petugas daftar jadi tidak perlu mengulang penjelasan yang sama delapan puluh kali sehari.", siapa: "dr. Bagus, kepala klinik Lentera Sehat" },
      galeri: ["assets/images/karya-lentera.jpg", "assets/images/proses-desain.jpg"],
      jejak: [
        { when: "Mar 2023", text: "Wawancara 24 pasien dan 6 petugas" },
        { when: "Mei 2023", text: "Prototipe alur tiga layar" },
        { when: "Agu 2023", text: "Uji lapangan di dua klinik" },
        { when: "Nov 2023", text: "Penyelesaian janji temu naik ke 88 %" }
      ]
    },
    {
      id: "cakrawala-edu", name: "Cakrawala Edu", cat: "layanan",
      image: "assets/images/karya-cakrawala.jpg", badge: "Platform Belajar", tahun: "2024",
      nilai: 175000000, durasi: "18 minggu", tim: "6 orang", featured: false,
      ringkas: "Platform kursus vokasi. Peserta rajin mendaftar, tapi berhenti di modul ketiga karena tidak pernah tahu sejauh mana mereka sudah berjalan.",
      masalah: "Tingkat selesai kursus 19 %. Tidak ada tanda kemajuan yang bisa dilihat orang tua atau instruktur, dan modul berikutnya baru terbuka tanpa penjelasan.",
      pendekatan: "Kami buat jalur belajar yang terlihat seperti papan kerja, dengan penanda modul yang sudah, sedang, dan akan dikerjakan. Sertifikat ditampilkan sebagai konsekuensi, bukan kejutan di akhir.",
      lingkup: ["Riset bersama 9 instruktur", "Desain jalur belajar", "Sistem desain dan komponen kursus", "Dasbor progres untuk institusi", "Pendampingan satu angkatan"],
      hasil: [{ b: "2,3x", s: "Kenaikan tingkat selesai kursus" }, { b: "9", s: "Instruktur yang ikut merancang" }],
      fakta: [["Klien", "Cakrawala Edu"], ["Bidang", "Pendidikan vokasi"], ["Tahun", "2024"], ["Lingkup", "Riset, produk, dasbor progres"], ["Tim", "2 perancang produk, 1 perancang merek, 2 insinyur"]],
      kutipan: { teks: "Anak-anak jadi punya alasan buat datang lagi: mereka bisa lihat sisanya tinggal berapa.", siapa: "Pak Hendra, instruktur Cakrawala Edu" },
      galeri: ["assets/images/karya-cakrawala.jpg", "assets/images/ruang-kantor.jpg"],
      jejak: [
        { when: "Jan 2024", text: "Workshop bersama 9 instruktur" },
        { when: "Mar 2024", text: "Jalur belajar dan papan progres" },
        { when: "Jun 2024", text: "Dipakai satu angkatan penuh" },
        { when: "Sep 2024", text: "Tingkat selesai naik 2,3 kali" }
      ]
    },
    {
      id: "rasa-ibu", name: "Rasa Ibu", cat: "konsumsi",
      image: "assets/images/karya-rasa.jpg", badge: "Merek FMKG", tahun: "2022",
      nilai: 132000000, durasi: "14 minggu", tim: "4 orang", featured: false,
      ringkas: "Merek bumbu kemasan yang ingin masuk ritel modern. Resepnya sudah dipercaya pasar tradisional, kemasannya belum dipercaya manajemen gudang toko.",
      masalah: "Dua kali gagal masuk rantai ritel karena dokumen merek dan spesifikasi kemasan tidak seragam antar varian, sehingga sulit dikelola sebagai satu lini produk.",
      pendekatan: "Kami susun arsitektur merek untuk 11 varian, standarkan hierarki informasi kemasan, dan siapkan berkas siap-cetak yang mengikuti syarat vendor ritel.",
      lingkup: ["Audit merek dan posisi", "Arsitektur 11 varian", "Desain kemasan dan berkas siap-cetak", "Panduan penerapan di mitra ritel"],
      hasil: [{ b: "1.400", s: "Toko baru dalam 9 bulan" }, { b: "11", s: "Varian dalam satu arsitektur merek" }],
      fakta: [["Klien", "Rasa Ibu"], ["Bidang", "Produk konsumer"], ["Tahun", "2022"], ["Lingkup", "Merek, kemasan, berkas vendor"], ["Tim", "2 perancang merek, 1 manajer produksi"]],
      kutipan: { teks: "Yang menjual jadi gampang, karena semua varian akhirnya terasa satu keluarga.", siapa: "Tim kategori Rasa Ibu" },
      galeri: ["assets/images/karya-rasa.jpg", "assets/images/ruang-workshop.jpg"],
      jejak: [
        { when: "Apr 2022", text: "Audit merek dan wawancara distributor" },
        { when: "Jun 2022", text: "Arsitektur 11 varian disetujui" },
        { when: "Agu 2022", text: "Berkas siap-cetak untuk vendor ritel" },
        { when: "Mei 2023", text: "Distribusi masuk 1.400 toko baru" }
      ]
    },
    {
      id: "signal-logistik", name: "Signal Logistik", cat: "teknologi",
      image: "assets/images/karya-sinyal.jpg", badge: "Sistem Desain", tahun: "2025",
      nilai: 240000000, durasi: "26 minggu", tim: "9 orang", featured: true,
      ringkas: "Sistem desain untuk tiga aplikasi internal rantai pasok yang dipakai dispatcher dan sopir dengan sarung tangan, di bawah matahari.",
      masalah: "Enam tim teknik membangun antarmuka berbeda untuk pekerjaan yang sama. Rilis satu fitur butuh lima minggu karena tiap tim menata ulang komponen dasar.",
      pendekatan: "Kami mulai dari konteks pakai: dispatcher melihat layar 13 inci di ruang ber-AC, sopir melihat layar HP di luar gedung. Sistem desain disusun dengan dua ukuran sentuh dan dua tingkat kontras, bukan satu kompromi.",
      lingkup: ["Audit komponen tiga aplikasi", "Bahasa desain dan token", "Pustaka komponen web", "Dokumentasi dan pelatihan tim", "Pendampingan adopsi 3 bulan"],
      hasil: [{ b: "9 hari", s: "Waktu rilis fitur, dari 5 minggu" }, { b: "3 aplikasi", s: "Dipakai tanpa layar paksa migrasi" }],
      fakta: [["Klien", "Signal Logistik"], ["Bidang", "Logistik"], ["Tahun", "2025"], ["Lingkup", "Sistem desain lintas aplikasi"], ["Tim", "3 perancang produk, 3 insinyur, 1 peneliti, 1 manajer"]],
      kutipan: { teks: "Tim kami berhenti berdebat soal tombol dan mulai berdebat soal rute pengiriman.", siapa: "Fajar, VP Engineering Signal Logistik" },
      galeri: ["assets/images/karya-sinyal.jpg", "assets/images/ruang-riset.jpg"],
      jejak: [
        { when: "Feb 2025", text: "Audit komponen 3 aplikasi" },
        { when: "Apr 2025", text: "Token dan pustaka komponen v1" },
        { when: "Jul 2025", text: "Pelatihan enam tim teknik" },
        { when: "Okt 2025", text: "Waktu rilis turun jadi 9 hari" }
      ]
    },
    {
      id: "tanah-air-craft", name: "Tanah Air Craft", cat: "pasar",
      image: "assets/images/karya-tanahair.jpg", badge: "Lokapasar Kerajinan", tahun: "2024",
      nilai: 156000000, durasi: "17 minggu", tim: "5 orang", featured: false,
      ringkas: "Lokapasar kerajinan daerah. Penjual paling sibuk justru yang paling kebingungan mengunggah produk sendiri.",
      masalah: "Nilai pesanan rata-rata rendah karena etalase penjual berisi foto seadanya dan deskripsi yang tidak menyebut bahan maupun ukuran.",
      pendekatan: "Kami rancang ulang papan penjual dengan urutan isian mengikuti cara perajin bercerita, lalu menyiapkan contoh foto yang bisa ditiru tanpa kamera mahal.",
      lingkup: ["Riset bersama 14 perajin", "Desain papan penjual", "Panduan foto dan deskripsi produk", "Halaman etalase dan keranjang", "Uji terpandu dua putaran"],
      hasil: [{ b: "+44 %", s: "Nilai pesanan rata-rata" }, { b: "14", s: "Perajin ikut uji terpandu" }],
      fakta: [["Klien", "Tanah Air Craft"], ["Bidang", "Lokapasar kerajinan"], ["Tahun", "2024"], ["Lingkup", "Riset, papan penjual, etalase"], ["Tim", "2 perancang produk, 1 peneliti, 1 insinyur, 1 manajer"]],
      kutipan: { teks: "Ternyata yang kurang bukan fotonya, tapi pertanyaannya.", siapa: "Wati, perajin rotan peserta riset" },
      galeri: ["assets/images/karya-tanahair.jpg", "assets/images/ruang-workshop.jpg"],
      jejak: [
        { when: "Agu 2024", text: "Riset bersama 14 perajin" },
        { when: "Okt 2024", text: "Papan penjual versi baru" },
        { when: "Des 2024", text: "Panduan foto diterbitkan" },
        { when: "Mar 2025", text: "Nilai pesanan naik 44 %" }
      ]
    }
  ];

  var TESTIMONI = [
    {
      name: "Raka Wijaya", peran: "Chief Product Officer", kota: "Jakarta", rating: 5,
      judul: "Bukan sekadar kirim file desain",
      teks: "Mereka datang ke pasar lebih dulu sebelum menggambar satu layar pun. Hasilnya, alur penarikan dana yang kami salah artikan selama satu tahun akhirnya bisa diperbaiki dalam satu etape."
    },
    {
      name: "Asep Sigar", peran: "Pemilik Sigar Coffee", kota: "Garut", rating: 5,
      judul: "Kemasan yang menjelaskan dirinya sendiri",
      teks: "Dulu pramuga toko harus menjelaskan tiap label. Sekarang satu sistem warna dan satu kalimat penanda rasa sudah cukup, dan penjualan luring naik 38 persen dalam dua kuartal."
    },
    {
      name: "Nenden Rahayu", peran: "Kepala Penyuluh", kota: "Bogor", rating: 5,
      judul: "Data yang berani menunjukkan sumbernya",
      teks: "Dasbor baru memaksa kami jujur soal umur dan sumber data. Keluhan batas lahan turun separuh, dan penyuluh tidak lagi menghabiskan hari untuk menjelaskan angka yang sama."
    },
    {
      name: "Fajar Nugroho", peran: "VP Engineering", kota: "Surabaya", rating: 5,
      judul: "Sistem desain yang benar-benar dipakai",
      teks: "Rilis fitur turun dari lima minggu jadi sembilan hari. Yang paling saya hargai: dokumentasinya ditulis untuk insinyur yang sedang buru-buru, bukan untuk pamer proses."
    },
    {
      name: "dr. Bagus Prakoso", peran: "Kepala Klinik", kota: "Bandung", rating: 5,
      judul: "Bahasa yang dipahami pasien",
      teks: "Penyelesaian janji temu naik dari 61 ke 88 persen. Petugas pendaftaran tidak lagi mengulang penjelasan yang sama delapan puluh kali sehari."
    },
    {
      name: "Hendra Saputra", peran: "Instruktur Utama", kota: "Yogyakarta", rating: 5,
      judul: "Progres yang bisa dilihat bersama",
      teks: "Peserta akhirnya tahu sisa perjalanan belajarnya. Tingkat selesai kursus naik 2,3 kali dalam satu angkatan, dan kami punya dasar yang sama untuk mendampingi."
    }
  ];

  var CATATAN = [
    {
      id: "ritme-dua-minggu", judul: "Bagaimana ritme dua minggu menjaga jadwal proyek Kanthi Pay",
      kategori: "Proses", tanggal: "2025-09-18", baca: 7, image: "assets/images/jurnal-1.jpg",
      penulis: "Arunika Swastika", peran: "Pendiri & Direktur Kreatif",
      excerpt: "Kami hampir kehilangan tiga bulan karena menunda demo. Yang memperbaiki bukan alat baru, melainkan keputusan untuk memperlihatkan hasil tiap Jumat, sepotong apa adanya.",
      tubuh: [
        { p: "Pada minggu keenam proyek Kanthi Pay, tim kami punya enam layar yang sudah cantik dan satu asumsi besar yang belum diuji: bahwa pedagang mau menunggu satu hari untuk menarik dana. Asumsi itu tidak muncul di ruang rapat, melainkan di pasar, pada hari ketiga pendampingan lapangan." },
        { h: "Demo tiap Jumat, termasuk yang gagal" },
        { p: "Sejak saat itu kami menetapkan satu aturan sederhana: setiap Jumat sore, ada sesuatu yang bisa diklik. Kalau yang bisa diklik hanya alur penarikan yang masih setengah jalan, itu yang kami tunjukkan. Klien tidak pernah menerima folder desain yang belum pernah disentuh jari." },
        { ul: ["Ritme dua minggu untuk perubahan besar, satu minggu untuk tambalan kecil.", "Demo memakai data lapangan, bukan data contoh yang rapi.", "Setiap etape ditutup dengan catatan risiko, termasuk risiko yang belum selesai."] },
        { h: "Yang berubah di angka" },
        { p: "Waktu penarikan dana turun dari enam hari menjadi satu hari, dan sistem desain 240 komponen bisa diserahterimakan lebih awal dari rencana. Bukan karena timnya lebih cepat, tapi karena kami berhenti membangun hal yang ternyata tidak ditanyakan siapa pun." },
        { pull: "Kalau sebuah keputusan bisa tertunda sampai Jumat, tunda. Kebanyakan keputusan tidak tertunda sampai Jumat." },
        { p: "Ritme itu juga yang membuat kami berani menolak satu permintaan di minggu kesepuluh, karena datanya jelas: pengguna tidak butuh dompet dengan tujuh jenis saldo." }
      ]
    },
    {
      id: "riset-di-lapangan", judul: "Riset lapangan bukan wawancara yang dipindah ke luar kantor",
      kategori: "Riset", tanggal: "2025-07-02", baca: 9, image: "assets/images/ruang-riset.jpg",
      penulis: "Citra Anggraeni", peran: "Kepala Riset",
      excerpt: "Sebagian temuan paling mahal dalam tiga tahun terakhir datang dari duduk diam di sisi warung, bukan dari kuesioner dengan angka yang meyakinkan.",
      tubuh: [
        { p: "Banyak tim menyebutnya riset lapangan sambil tetap membawa daftar pertanyaan sebelas butir dan satu tablet. Yang kami maksud lain: hadir selama aktivitas berlangsung, dari buka sampai tutup." },
        { h: "Tiga hal yang tidak muncul di kuesioner" },
        { ul: ["Urutan kerja sebenarnya, yang sering berbeda dari urutan di manual.", "Suara dan cahaya di sekitar layar, yang menentukan ukuran huruf dan kontras.", "Percakapan samping: apa yang dikatakan pengguna kepada tetangganya tentang produk Anda."] },
        { p: "Untuk Bumi Hita, temuan terpenting bukan keluhan soal peta, melainkan bahwa penyuluh tidak bisa menunjukkan sumber data kepada petani. Pertanyaan itu tidak pernah kami ajukan; ia muncul sendiri saat seorang petani bertanya." },
        { figure: "assets/images/ruang-workshop.jpg", caption: "Meja pemetaan temuan seusai pendampingan lapangan." },
        { pull: "Riset lapangan adalah seni mendengarkan hal yang tidak ditujukan kepada Anda." },
        { h: "Cara kami membawa pulang temuan" },
        { p: "Setiap lapangan berakhir dengan tiga lembar: catatan mentah, daftar keputusan yang tertunda, dan daftar yang sengaja tidak kami kerjakan. Lembar ketiga biasanya paling sering dibaca ulang." }
      ]
    },
    {
      id: "sistem-desain-yang-dipakai", judul: "Sistem desain yang dipakai, bukan yang dipuji",
      kategori: "Sistem Desain", tanggal: "2025-04-25", baca: 8, image: "assets/images/karya-sinyal.jpg",
      penulis: "Damar Wicaksana", peran: "Kepala Teknik",
      excerpt: "Pustaka komponen gagal bukan karena komponennya jelek, tapi karena memindahkan tim dari kebiasaan lama butuh alasan yang masuk akal tiap minggu.",
      tubuh: [
        { p: "Signal Logistik punya tiga aplikasi internal dan enam tim teknik. Audit awal menemukan 41 varian tombol yang secara fungsi identik. Tidak ada yang salah dengan para insinyurnya; yang tidak ada hanyalah jalan keluar yang lebih murah daripada tetap." },
        { h: "Aturan yang membuat sistem desain bertahan" },
        { ul: ["Setiap komponen baru harus punya alasan tertulis yang bisa dibaca dalam 30 detik.", "Dokumentasi ditulis dari sudut pandang orang yang sedang buru-buru.", "Tim lama boleh tidak bermigrasi, sampai mereka sendiri terbentur."] },
        { p: "Kami sengaja tidak melakukan migrasi paksa. Aplikasi dispatcher tetap berjalan dengan komponen lama selama dua bulan, dan timnya pindah sendiri setelah melihat waktu perbaikan bug berkurang." },
        { h: "Angka yang kami pegang" },
        { p: "Waktu rilis fitur turun dari lima minggu ke sembilan hari. Kami tidak mengklaim seluruh penurunan itu hasil sistem desain, tapi sisanya adalah pekerjaan dokumentasi dan pelatihan yang memang kami bayar dengan waktu tim." }
      ]
    },
    {
      id: "harga-yang-jujur", judul: "Menyusun harga proyek tanpa menebak-nebak lingkup",
      kategori: "Usaha", tanggal: "2024-11-14", baca: 6, image: "assets/images/ruang-kantor.jpg",
      penulis: "Bayu Prakoso", peran: "Pendiri & Kepala Strategi",
      excerpt: "Tiga dari empat penawaran kami yang ditolak bukan soal angka, melainkan karena klien tidak bisa memprediksi apa yang mereka beli.",
      tubuh: [
        { p: "Kami berhenti mengirim penawaran satu berkas panjang. Sekarang penawaran dibagi tiga etape dengan angka yang bisa dihentikan di tengah, mengikuti cara klien mengatur anggaran tahunannya." },
        { h: "Yang kami tulis di setiap etape" },
        { ul: ["Keluaran yang terlihat, dalam bentuk yang bisa dipegang tim klien.", "Keputusan yang diharapkan sudah selesai di akhir etape.", "Daftar risiko, termasuk risiko yang bisa membuat etape berikutnya tidak perlu dikerjakan."] },
        { p: "Kisaran biaya awal kami tulis terbuka: merek mulai Rp48.000.000, sistem desain mulai Rp75.000.000, produk digital mulai Rp120.000.000. Angka itu bukan harga paket, melainkan batas bawah pekerjaan yang benar-benar pernah kami selesaikan." },
        { pull: "Penawaran yang baik membuat klien berani bilang tidak di minggu kedua, bukan di bulan kedelapan." }
      ]
    },
    {
      id: "huruf-kecil-bukan-hiasan", judul: "Ukuran huruf kecil bukan hiasan desain",
      kategori: "Tipografi", tanggal: "2024-06-06", baca: 5, image: "assets/images/proses-desain.jpg",
      penulis: "Arunika Swastika", peran: "Pendiri & Direktur Kreatif",
      excerpt: "Teks 12 piksel di layar ponsel luar ruangan bukan pilihan gaya, melainkan keputusan untuk membuat orang membaca dua kali lebih lambat.",
      tubuh: [
        { p: "Dispatcher Signal Logistik bekerja di bawah matahari dengan sarung tangan. Sopir membaca layar HP yang kotor. Pada konteks itu, teks kecil tidak pernah menang, seberapa halus pun tipografi yang Anda sukai." },
        { h: "Tiga batas yang kami pakai" },
        { ul: ["Isi minimal 16 piksel untuk layar sentuh luar ruang.", "Label kecil tetap boleh 12 piksel, tapi tidak pernah dipakai untuk informasi yang menentukan tindakan.", "Kontras teks isi dijaga di atas 4,5:1 pada kedua tema, gelap dan terang."] },
        { p: "Kami juga menahan godaan satu warna aksen untuk semua hal. Aksen utama menandai tindakan, aksen kedua menandai status, dan tidak ada lagi yang ikut-ikutan." }
      ]
    },
    {
      id: "menolak-proyek", judul: "Ketika kami berkata tidak pada sebuah proyek",
      kategori: "Usaha", tanggal: "2023-10-30", baca: 6, image: "assets/images/jurnal-3.jpg",
      penulis: "Eka Sari Wulandari", peran: "Manajer Produksi",
      excerpt: "Ada proyek yang masuk akal secara komersial tapi tidak kami ambil, dan kami punya catatan kenapa — supaya keputusan itu tidak perlu diulang dengan energi yang sama.",
      tubuh: [
        { p: "Permintaannya wajar: merek dan aplikasi dalam sepuluh minggu, dengan tim klien yang belum menunjuk satu pun pengambil keputusan. Yang tidak wajar adalah jadwalnya, bukan orangnya." },
        { h: "Tiga alasan penolakan yang paling sering kami pakai" },
        { ul: ["Tidak ada pengguna yang bisa ditemui dalam dua minggu pertama.", "Keluaran tidak bisa diuji, hanya bisa disetujui.", "Anggaran cukup untuk membangun, tidak cukup untuk merawat."] },
        { p: "Kami menawarkan alternatif: satu etape riset pendek yang bisa berhenti kapan pun. Klien mengambilnya, lalu menunda proyek induk enam bulan. Sekarang keduanya sudah berjalan." },
        { pull: "Berkata tidak pada jadwal yang mustahil adalah bagian dari pekerjaan, bukan gangguan dari pekerjaan." }
      ]
    }
  ];

  var PITA = [
    "Keuangan & UMKM", "Kopi & FMKG", "Agritech & Logistik", "Kesehatan", "Pendidikan",
    "Lokapasar Kerajinan", "Sistem Desain", "Identitas Visual", "Riset Pengguna"
  ];

  var PAGE_FALLBACK = [
    { file: "index.html", label: "Beranda", nav: true },
    { file: "tentang.html", label: "Tentang", nav: true },
    { file: "layanan.html", label: "Layanan", nav: true },
    { file: "karya.html", label: "Karya", nav: true },
    { file: "proses.html", label: "Proses", nav: true },
    { file: "tim.html", label: "Tim", nav: true },
    { file: "jurnal.html", label: "Jurnal", nav: true },
    { file: "harga.html", label: "Harga", nav: true },
    { file: "karier.html", label: "Karier", nav: true },
    { file: "kontak.html", label: "Kontak", nav: true },
    { file: "karya-detail.html", label: "Detail Karya", nav: false },
    { file: "artikel.html", label: "Artikel", nav: false },
    { file: "dampak.html", label: "Dampak", nav: false },
    { file: "faq.html", label: "Tanya Jawab", nav: false }
  ];

  /* ---------- penggabungan config ---------- */

  function pickArray(source, key, fallback) {
    return Array.isArray(source[key]) && source[key].length ? source[key] : fallback;
  }

  var categories = pickArray(CFG, "categories", SEKTOR);
  var testimonials = pickArray(CFG, "testimonials", TESTIMONI);

  var KURASI = {};
  KARYA.forEach(function (item) { KURASI[item.id] = item; });

  function asList(value) {
    return Array.isArray(value) ? value.filter(Boolean) : [];
  }

  function pairOf(spec) {
    if (Array.isArray(spec)) return [String(spec[0] || ""), String(spec[1] || "")];
    if (spec && typeof spec === "object") return [String(spec.k || spec.label || ""), String(spec.v == null ? spec.value : spec.v)];
    var text = String(spec == null ? "" : spec).trim();
    var split = text.indexOf(":");
    return split > 0 ? [text.slice(0, split).trim(), text.slice(split + 1).trim()] : ["Rincian", text];
  }

  // Dashboard hanya mengirim bentuk umum (nama, harga, foto, deskripsi, spesifikasi).
  // Tingkat kurasi (lingkup, hasil, jejak waktu, kutipan) diwarisi lewat id, supaya
  // mengedit satu field di dashboard tidak mengosongkan halaman detail karya.
  var products = pickArray(CFG, "products", KARYA).map(function (raw, index) {
    var item = Object.assign({}, KURASI[raw.id] || {}, raw);
    var parsed = parseInt(String(item.price == null ? "" : item.price).replace(/\D/g, ""), 10);
    item.nilai = Number(item.nilai || parsed || 0);
    item.name = item.name || "Karya " + (index + 1);
    item.id = item.id || "karya-" + (index + 1);
    item.cat = item.cat || (item.catLabel ? String(item.catLabel).toLowerCase() : categories[0].id);
    item.catLabel = item.catLabel || catLabel(item.cat);
    item.image = item.image || "assets/images/detail-karya.jpg";
    item.badge = item.badge || item.catLabel;
    item.badges = asList(item.badges).length ? asList(item.badges) : [item.badge, String(item.tahun || "")];
    item.ringkasan = item.ringkasan || item.desc || item.ringkas || "";
    item.masalah = item.masalah || "";
    item.pendekatan = item.pendekatan || "";
    item.lingkup = asList(item.lingkup);
    item.durasi = item.durasi || "";
    item.tim = item.tim || "";
    item.tahun = item.tahun || "";
    item.hasil = asList(item.hasil).map(function (row) {
      if (Array.isArray(row) || (row && typeof row === "object" && (row.k || row.v))) {
        var pair = pairOf(row);
        return { b: pair[0], s: pair[1] };
      }
      var obj = row || {};
      return { b: String(obj.b == null ? obj.value : obj.b), s: String(obj.s == null ? obj.label : obj.s) };
    }).filter(function (row) { return row.b || row.s; });
    // "Spesifikasi" dari dashboard bentuknya "Label: nilai" — itu tabel fakta di halaman detail.
    var faktaDashboard = asList(item.specs).map(pairOf).filter(function (pair) { return pair[1]; });
    item.fakta = (faktaDashboard.length ? faktaDashboard : asList(item.fakta).map(pairOf))
      .filter(function (pair) { return pair[0] || pair[1]; });
    item.galeri = asList(item.galeri).length ? asList(item.galeri) : [item.image];
    item.jejak = asList(item.jejak).map(function (row) {
      if (Array.isArray(row)) return { when: String(row[0] || ""), text: String(row[1] || "") };
      if (row && typeof row === "object") return { when: String(row.when || row.k || ""), text: String(row.text || row.v || "") };
      var text = String(row == null ? "" : row);
      var split = text.indexOf("·");
      return split > 0 ? { when: text.slice(0, split).trim(), text: text.slice(split + 1).trim() } : { when: "", text: text };
    });
    var kutip = item.kutipan || {};
    item.kutipan = {
      teks: String(kutip.teks || kutip.t || ""),
      siapa: String(kutip.siapa || kutip.s || "")
    };
    return item;
  });

  var catatan = pickArray(CFG, "articles", CATATAN);

  function catLabel(id) {
    for (var i = 0; i < categories.length; i++) {
      if (categories[i].id === id) return categories[i].label || categories[i].name || id;
    }
    return id;
  }

  /* ---------- tema ---------- */

  function initTheme() {
    var stored = null;
    try { stored = localStorage.getItem("niskala-theme"); } catch (e) { stored = null; }
    if (stored === "light") document.documentElement.setAttribute("data-theme", "light");

    function toggle() {
      var light = document.documentElement.getAttribute("data-theme") === "light";
      if (light) document.documentElement.removeAttribute("data-theme");
      else document.documentElement.setAttribute("data-theme", "light");
      try { localStorage.setItem("niskala-theme", light ? "dark" : "light"); } catch (e) { /* penyimpanan mati */ }
    }

    document.querySelectorAll("[data-theme-toggle]").forEach(function (btn) {
      btn.addEventListener("click", toggle);
    });
  }

  /* ---------- gulir: bilah kemajuan, navbar menempel, sorot latar ---------- */

  function initScroll() {
    var bar = document.getElementById("progressBar");
    var nav = document.getElementById("nav");
    var root = document.documentElement;
    var drifting = !reduceMotion();
    if (!bar && !nav && !drifting) return;
    var ticking = false;

    function onFrame() {
      var doc = document.documentElement;
      var max = doc.scrollHeight - doc.clientHeight;
      var ratio = max > 0 ? Math.min(doc.scrollTop / max, 1) : 0;
      if (bar) bar.style.width = (ratio * 100) + "%";
      if (nav) nav.classList.toggle("tempel", doc.scrollTop > 24);
      if (drifting) {
        root.style.setProperty("--drift-a", (-ratio * 22) + "px");
        root.style.setProperty("--drift-b", (ratio * 16) + "px");
      }
      ticking = false;
    }

    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(onFrame);
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    onFrame();
  }

  /* ---------- kemunculan saat gulir ---------- */

  var revealObserver = null;
  var REVEAL_SELECTOR = ".rv, .rv-lis, .rv-scale, .rv-mask";

  function ensureObserver() {
    if (revealObserver || reduceMotion() || !("IntersectionObserver" in window)) return revealObserver;
    revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("in");
        revealObserver.unobserve(entry.target);
      });
    }, { threshold: 0.06, rootMargin: "0px 0px -48px 0px" });
    return revealObserver;
  }

  // Semua unsur bergerak dipantau sekali di akhir boot, termasuk yang baru dirender skrip.
  function initReveal() {
    var items = document.querySelectorAll(REVEAL_SELECTOR);
    if (reduceMotion() || !("IntersectionObserver" in window)) {
      items.forEach(function (el) { el.classList.add("in"); });
      return;
    }
    var io = ensureObserver();
    items.forEach(function (el) {
      if (!el.classList.contains("in")) io.observe(el);
    });
  }

  // Jeda bertingkat untuk daftar yang dirender skrip, memakai --d milik lapisan gerak.
  function initStagger(host) {
    if (!host) return;
    Array.prototype.forEach.call(host.children, function (child, index) {
      child.style.setProperty("--d", Math.min(index * 0.06, 0.42) + "s");
    });
  }

  /* ---------- menu dan footer dari daftar halaman ---------- */

  function activePages() {
    var source = Array.isArray(CFG.pages) && CFG.pages.length ? CFG.pages : PAGE_FALLBACK;
    return source.filter(function (page) {
      return page.active !== false && page.nav !== false;
    });
  }

  function here() {
    var path = location.pathname.split("/").pop();
    if (!path || path === "index") return "index.html";
    return /\.html$/.test(path) ? path : path + ".html";
  }

  function pageHref(page) {
    return page.file === "index.html" ? "./" : page.file;
  }

  function initNav() {
    var pages = activePages();
    var current = here();

    function render(container, withCta) {
      if (!container) return;
      container.textContent = "";
      pages.forEach(function (page) {
        var a = document.createElement("a");
        a.href = pageHref(page);
        a.textContent = page.label || page.file;
        if (page.file === current) a.setAttribute("aria-current", "page");
        container.appendChild(a);
      });
      if (withCta) {
        var cta = document.createElement("a");
        cta.className = "btn";
        cta.href = "kontak.html#brief-proyek";
        cta.textContent = "Mulai Proyek";
        container.appendChild(cta);
      }
    }

    render(document.getElementById("navMenu"), false);
    render(document.getElementById("drawerMenu"), true);
    render(document.getElementById("footerLinks"), false);

    var drawer = document.getElementById("drawer");
    var burger = document.getElementById("navBurger");
    var close = document.getElementById("drawerClose");
    if (!drawer || !burger) return;

    function setOpen(open) {
      drawer.classList.toggle("buka", open);
      burger.setAttribute("aria-expanded", open ? "true" : "false");
      document.body.classList.toggle("kunci-gulir", open);
    }

    burger.addEventListener("click", function () {
      setOpen(!drawer.classList.contains("buka"));
    });
    if (close) close.addEventListener("click", function () { setOpen(false); });
    drawer.addEventListener("click", function (event) {
      if (event.target.tagName === "A") setOpen(false);
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") setOpen(false);
    });
  }

  /* ---------- pita berjalan ---------- */

  function initTicker() {
    var track = document.getElementById("tickerTrack");
    if (!track) return;
    var items = pickArray(CFG, "ticker", PITA);
    var html = items.map(function (label, index) {
      var text = typeof label === "string" ? label : String(label.name || label.label || "");
      return "<span" + (index % 3 === 0 ? ' class="hi"' : "") + ">" + esc(text) + "</span><i aria-hidden=\"true\">&#9670;</i>";
    }).join("");
    track.innerHTML = html;
    // Track bergerak -100% dari lebarnya sendiri, jadi perlu salinan kedua agar putarannya mulus.
    if (track.parentNode && items.length) {
      var second = document.createElement("div");
      second.className = "ticker-track";
      second.setAttribute("aria-hidden", "true");
      second.innerHTML = html;
      track.parentNode.appendChild(second);
    }
  }

  /* ---------- indeks karya (daftar baris + pratinjau mengikuti kursor) ---------- */

  function indeksMarkup(item, index) {
    return '<a class="indeks-row" href="karya-detail.html?id=' + esc(item.id) + '"'
      + ' data-preview="' + esc(item.image) + '">'
      + '<span class="idx">' + String(index + 1).padStart(2, "0") + "</span>"
      + '<span class="nama">' + esc(item.name) + "</span>"
      + '<span class="kilas">' + esc(item.catLabel || catLabel(item.cat)) + (item.tahun ? " &middot; " + esc(item.tahun) : "") + "</span>"
      + '<svg class="panah" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>'
      + "</a>";
  }

  function initIndeks() {
    var host = document.getElementById("indeksKarya");
    if (!host) return;
    var urut = sortByTahun(products).slice(0, Number(host.dataset.limit || 6));
    host.innerHTML = urut.map(indeksMarkup).join("");
    initHoverPreview(host);
  }

  function sortByTahun(list) {
    return list.slice().sort(function (a, b) {
      return String(b.tahun || "").localeCompare(String(a.tahun || ""));
    });
  }

  function initHoverPreview(host) {
    var box = document.getElementById("hoverPreview");
    if (!box || reduceMotion() || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    var img = box.querySelector("img");
    var aktif = false;

    host.querySelectorAll(".indeks-row").forEach(function (row) {
      row.addEventListener("pointerenter", function () {
        var src = row.getAttribute("data-preview");
        if (!src) return;
        if (img && img.getAttribute("src") !== src) {
          img.setAttribute("src", src);
          if (img.decode) img.decode().catch(function () { /* foto belum siap, biarkan */ });
        }
        box.classList.add("tampil");
        aktif = true;
      });
      row.addEventListener("pointerleave", function () {
        aktif = false;
        box.classList.remove("tampil");
      });
    });

    host.addEventListener("pointermove", function (event) {
      if (!aktif) return;
      box.style.left = Math.min(event.clientX + 150, window.innerWidth - 150) + "px";
      box.style.top = event.clientY + "px";
    });
  }

  /* ---------- angka berdenyut ---------- */

  function initCountup() {
    var nodes = document.querySelectorAll("[data-count]");
    if (!nodes.length) return;

    function tampil(el, nilai, suffix) {
      var bulat = Math.round(nilai);
      el.textContent = (bulat >= 1000 ? ANGKA.format(bulat) : String(bulat)) + (suffix || "");
    }

    function jalan(el) {
      var target = Number(el.dataset.count) || 0;
      var suffix = el.dataset.suffix || "";
      if (reduceMotion() || !("requestAnimationFrame" in window)) {
        tampil(el, target, suffix);
        return;
      }
      var mulai = 0;
      var durasi = 1200;
      function langkah(waktu) {
        if (!mulai) mulai = waktu;
        var t = Math.min((waktu - mulai) / durasi, 1);
        var halus = 1 - Math.pow(1 - t, 3);
        tampil(el, target * halus, suffix);
        if (t < 1) requestAnimationFrame(langkah);
      }
      requestAnimationFrame(langkah);
    }

    if (!("IntersectionObserver" in window)) {
      nodes.forEach(jalan);
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        jalan(entry.target);
        io.unobserve(entry.target);
      });
    }, { threshold: 0.4 });
    nodes.forEach(function (el) { io.observe(el); });
  }

  /* ---------- jalur proses: rel yang terisi sesuai tahap yang muncul ---------- */

  function initJalur() {
    document.querySelectorAll(".jalur").forEach(function (jalur) {
      var tahap = Array.prototype.slice.call(jalur.querySelectorAll(".tahap"));
      if (!tahap.length) return;

      function perbarui() {
        var terlihat = tahap.filter(function (el) { return el.classList.contains("in"); }).length;
        var rasio = terlihat / tahap.length;
        jalur.style.setProperty("--isi", Math.round(rasio * 100) + "%");
      }

      if (reduceMotion() || !("IntersectionObserver" in window)) {
        tahap.forEach(function (el) { el.classList.add("in"); });
        perbarui();
        return;
      }
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("in");
          perbarui();
          io.unobserve(entry.target);
        });
      }, { threshold: 0.35 });
      tahap.forEach(function (el) { io.observe(el); });
      window.addEventListener("scroll", perbarui, { passive: true });
    });
  }

  /* ---------- kartu karya ---------- */

  function cardMarkup(item, index) {
    var badges = asList(item.badges).slice(0, 2).map(function (label) {
      return '<span class="tag">' + esc(label) + "</span>";
    }).join("");
    var metrik = item.hasil.slice(0, 2).map(function (row) {
      return "<span><b>" + esc(row.b) + "</b> " + esc(row.s) + "</span>";
    }).join("");
    return '<a class="work-card rv" href="karya-detail.html?id=' + esc(item.id) + '" style="--d:' + Math.min(index * 0.06, 0.3) + 's">'
      + '<div class="work-media">'
      + '<img src="' + esc(item.image) + '" alt="' + esc(item.name + " — " + (item.badge || "")) + '" loading="lazy" decoding="async">'
      + '<div class="work-badges">' + badges + "</div>"
      + '<span class="work-is"><i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 17 17 7M9 7h8v8"/></svg></i></span>'
      + "</div>"
      + '<div class="work-bad">'
      + "<h3>" + esc(item.name) + "</h3>"
      + '<p class="meta"><span>' + esc(item.catLabel || catLabel(item.cat)) + "</span><span>" + esc(item.tahun || "") + "</span><span>" + esc(item.durasi || "") + "</span></p>"
      + "<p>" + esc(item.ringkasan) + "</p>"
      + (metrik ? '<p class="metric">' + metrik + "</p>" : "")
      + "</div>"
      + "</a>";
  }

  /* ---------- katalog: penyaring, pencarian, pengurutan, paginasi ---------- */

  function initCatalog() {
    var grid = document.getElementById("productGrid");
    if (!grid) return;
    var hostFilter = document.getElementById("filterGroup");
    var hostPagi = document.getElementById("pagination");
    var hasil = document.getElementById("resultCount");
    var cari = document.getElementById("karyaCari");
    var urut = document.getElementById("karyaUrut");
    var perHalaman = Number(grid.dataset.perPage || 6);
    var state = { cat: "semua", kata: "", urut: "terbaru", halaman: 1 };

    if (hostFilter) {
      var chips = [{ id: "semua", label: "Semua" }].concat(categories);
      hostFilter.innerHTML = chips.map(function (item) {
        return '<button type="button" data-cat="' + esc(item.id) + '"'
          + (item.id === state.cat ? ' class="aktif" aria-current="true"' : "") + ">"
          + esc(item.label) + "</button>";
      }).join("");
      hostFilter.addEventListener("click", function (event) {
        var btn = event.target.closest("button[data-cat]");
        if (!btn) return;
        state.cat = btn.dataset.cat;
        state.halaman = 1;
        hostFilter.querySelectorAll("button").forEach(function (b) {
          var on = b === btn;
          b.classList.toggle("aktif", on);
          if (on) b.setAttribute("aria-current", "true");
          else b.removeAttribute("aria-current");
        });
        tampil();
      });
    }

    if (cari) {
      cari.addEventListener("input", function () {
        state.kata = cari.value.trim().toLowerCase();
        state.halaman = 1;
        tampil();
      });
    }

    if (urut) {
      urut.addEventListener("change", function () {
        state.urut = urut.value;
        state.halaman = 1;
        tampil();
      });
    }

    if (hostPagi) {
      hostPagi.addEventListener("click", function (event) {
        var btn = event.target.closest("button[data-page]");
        if (!btn) return;
        state.halaman = Number(btn.dataset.page) || 1;
        tampil();
        grid.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "start" });
      });
    }

    function saring() {
      var list = products.filter(function (item) {
        if (state.cat !== "semua" && item.cat !== state.cat) return false;
        if (!state.kata) return true;
        var bahan = [item.name, item.ringkasan, item.badge, item.catLabel, asList(item.lingkup).join(" ")]
          .join(" ").toLowerCase();
        return bahan.indexOf(state.kata) >= 0;
      });
      if (state.urut === "lama") {
        list.sort(function (a, b) { return String(a.tahun).localeCompare(String(b.tahun)); });
      } else if (state.urut === "nama") {
        list.sort(function (a, b) { return String(a.name).localeCompare(String(b.name), "id"); });
      } else if (state.urut === "sektor") {
        list.sort(function (a, b) {
          return String(a.catLabel || a.cat).localeCompare(String(b.catLabel || b.cat), "id");
        });
      } else {
        list.sort(function (a, b) { return String(b.tahun).localeCompare(String(a.tahun)); });
      }
      return list;
    }

    function tampil() {
      var list = saring();
      var total = list.length;
      var halaman = Math.min(state.halaman, Math.max(1, Math.ceil(total / perHalaman)));
      state.halaman = halaman;
      var mulai = (halaman - 1) * perHalaman;
      var isi = list.slice(mulai, mulai + perHalaman);

      grid.innerHTML = isi.length
        ? isi.map(cardMarkup).join("")
        : '<p class="kosong">Belum ada karya yang cocok. Coba kata lain, atau hapus penyaringnya.</p>';
      initStagger(grid);

      if (hasil) {
        hasil.textContent = total
          ? "Menampilkan " + (mulai + 1) + "-" + (mulai + isi.length) + " dari " + total + " karya"
          : "Tidak ada hasil";
      }

      if (hostPagi) {
        var banyak = Math.ceil(total / perHalaman);
        if (banyak < 2) {
          hostPagi.innerHTML = "";
        } else {
          var tombol = [];
          tombol.push('<button type="button" data-page="' + Math.max(1, halaman - 1) + '"'
            + (halaman === 1 ? " disabled" : "") + ">&larr;</button>");
          for (var p = 1; p <= banyak; p += 1) {
            tombol.push('<button type="button" data-page="' + p + '"'
              + (p === halaman ? ' class="aktif" aria-current="page"' : "") + ">" + p + "</button>");
          }
          tombol.push('<button type="button" data-page="' + Math.min(banyak, halaman + 1) + '"'
            + (halaman === banyak ? " disabled" : "") + ">&rarr;</button>");
          hostPagi.innerHTML = tombol.join("");
        }
      }
    }

    tampil();
  }

  /* ---------- halaman detail karya ---------- */

  function block(heading, isi) {
    return '<div class="case-block"><h2>' + esc(heading) + "</h2>" + isi + "</div>";
  }

  function initDetail() {
    var root = document.getElementById("detailRoot");
    var item = byId(products, param("id"));
    if (!item) return;

    document.title = item.name + " — Niskala Kreasi";
    var desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute("content", String(item.ringkasan).slice(0, 158));
    var bandTitle = document.querySelector("#pita-detail h1");
    if (bandTitle) bandTitle.textContent = item.name + ": " + (item.hasil[0] ? item.hasil[0].s : item.badge);

    var fakta = (item.fakta.length ? item.fakta : [["Klien", item.name], ["Tahun", item.tahun], ["Bidang", item.catLabel]])
      .map(function (pair) {
        return '<div><span class="k">' + esc(pair[0]) + '</span><span class="v">' + esc(pair[1]) + "</span></div>";
      }).join("");

    var metrik = item.hasil.slice(0, 2).map(function (row) {
      return "<div><b>" + esc(row.b) + "</b><span>" + esc(row.s) + "</span></div>";
    }).join("");

    var pesan = "Halo Niskala Kreasi, saya ingin bertanya soal studi kasus " + item.name + ".";
    var lingkup = item.lingkup.map(function (row) { return "<li>" + esc(row) + "</li>"; }).join("");
    var jejak = item.jejak.map(function (row) {
      return "<li><b>" + esc(row.when) + "</b> — " + esc(row.text) + "</li>";
    }).join("");
    var galeri = item.galeri.map(function (src, index) {
      return "<img src=\"" + esc(src) + '" alt="' + esc(item.name + " — tampilan " + (index + 1)) + '" loading="lazy" decoding="async">';
    }).join("");

    var urutan = products.indexOf(item);
    var sebelum = products[urutan - 1];
    var sesudah = products[urutan + 1];
    var pager = '<div class="pager">'
      + (sebelum
        ? '<a href="karya-detail.html?id=' + esc(sebelum.id) + '"><span class="k">Sebelumnya</span><span class="n">' + esc(sebelum.name) + "</span></a>"
        : '<a href="karya.html"><span class="k">Kembali</span><span class="n">Semua karya</span></a>')
      + (sesudah
        ? '<a class="kanan" href="karya-detail.html?id=' + esc(sesudah.id) + '"><span class="k">Berikutnya</span><span class="n">' + esc(sesudah.name) + "</span></a>"
        : '<a class="kanan" href="kontak.html"><span class="k">Butuh yang serupa?</span><span class="n">Ceritakan kebutuhan Anda</span></a>')
      + "</div>";

    root.innerHTML = '<div class="case">'
      + '<aside class="case-side">'
      + '<div class="case-fakta">' + fakta + "</div>"
      + (metrik ? '<div class="case-metric">' + metrik + "</div>" : "")
      + '<p class="mono muted">Perkiraan nilai pekerjaan: ' + esc(ringkas(item.nilai)) + "</p>"
      + '<a class="btn btn-block" href="' + esc(waHref(pesan)) + '" data-wa-message="' + esc(pesan) + '" target="_blank" rel="noopener">Tanya detailnya</a>'
      + '<a class="btn btn-ghost btn-block" href="karya.html">Semua karya</a>'
      + "</aside>"
      + '<div class="case-main">'
      + (item.masalah ? block("Masalah yang kami temukan", "<p>" + esc(item.masalah) + "</p>") : "")
      + (item.pendekatan ? block("Pendekatan kami", "<p>" + esc(item.pendekatan) + "</p>") : "")
      + (lingkup ? block("Lingkup pekerjaan", "<ul class=\"case-list\">" + lingkup + "</ul>") : "")
      + (galeri ? block("Dari ruang kerja", '<div class="galeri">' + galeri + "</div>") : "")
      + (jejak ? block("Jejak waktu", '<ul class="case-list">' + jejak + "</ul>") : "")
      + (item.kutipan.teks
        ? "<blockquote class=\"kutip-kerja\">" + esc(item.kutipan.teks)
          + (item.kutipan.siapa ? "<cite>" + esc(item.kutipan.siapa) + "</cite>" : "") + "</blockquote>"
        : "")
      + pager
      + "</div>"
      + "</div>";

    var related = document.getElementById("relatedGrid");
    if (related) {
      var lain = products.filter(function (other) { return other.id !== item.id; });
      var sejenis = lain.filter(function (other) { return other.cat === item.cat; });
      var sisa = lain.filter(function (other) { return other.cat !== item.cat; });
      var pilih = sejenis.concat(sisa).slice(0, 3);
      related.className = "karya-grid padat";
      related.innerHTML = pilih.map(cardMarkup).join("");
      initStagger(related);
    }
    if (!sebelum && !sesudah && related) related.innerHTML = products.slice(0, 3).map(cardMarkup).join("");
  }

  /* ---------- testimoni ---------- */

  var BINTANG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 17.3-6.2 3.5 1.5-7L2 9.2l7.1-.9L12 1.7l2.9 6.6 7.1.9-5.3 4.6 1.5 7z"/></svg>';

  function initQuotes() {
    var host = document.getElementById("quoteGrid");
    if (!host) return;
    host.innerHTML = testimonials.map(function (t, index) {
      var nilai = Math.max(1, Math.min(5, Number(t.rating) || 5));
      var bintang = "";
      for (var s = 1; s <= 5; s++) {
        bintang += '<span style="opacity:' + (s <= nilai ? "1" : "0.28") + '">' + BINTANG + "</span>";
      }
      var inisial = String(t.name || "?").trim().charAt(0).toUpperCase();
      // Dashboard menyimpan jabatan di "peran" hanya untuk bawaan; "produk" selalu ikut tersimpan.
      var identitas = t.peran || t.produk || "";
      var wajah = t.image
        ? '<img src="' + esc(t.image) + '" alt="' + esc(t.name || "") + '" loading="lazy" decoding="async">'
        : '<span class="initial" aria-hidden="true">' + esc(inisial) + "</span>";
      return '<figure class="quote-card card rv" style="--d:' + Math.min(index * 0.07, 0.35) + 's">'
        + '<span class="bintang" aria-label="Nilai ' + nilai + ' dari 5">' + bintang + "</span>"
        + "<h4>" + esc(t.judul || "") + "</h4>"
        + "<blockquote>&rdquo;" + esc(t.teks || "") + "&rdquo;</blockquote>"
        + '<figcaption class="quote-who">' + wajah
        + '<span><span class="n">' + esc(t.name || "") + "</span><br><span class=\"r\">" + esc(identitas) + "</span></span></figcaption>"
        + '<p class="quote-asal">' + esc(t.kota || "") + "</p>"
        + "</figure>";
    }).join("");
    initStagger(host);
  }

  /* ---------- jurnal dan artikel ---------- */

  var BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

  function tanggalId(iso) {
    var bagian = String(iso || "").split("-");
    if (bagian.length < 3) return String(iso || "");
    return Number(bagian[2]) + " " + BULAN[Number(bagian[1]) - 1] + " " + bagian[0];
  }

  function artikelUrl(id) {
    return "artikel.html?id=" + encodeURIComponent(id);
  }

  function cardCatatan(a, index) {
    return '<article class="post-card card rv" style="--d:' + Math.min(index * 0.06, 0.3) + 's">'
      + '<div class="post-media"><img src="' + esc(a.image || "assets/images/jurnal-1.jpg") + '" alt="' + esc(a.judul) + '" loading="lazy" decoding="async"></div>'
      + '<div class="post-bad">'
      + '<p class="meta"><span>' + esc(tanggalId(a.tanggal)) + "</span><b>" + esc(a.kategori || "") + "</b></p>"
      + '<h3><a href="' + esc(artikelUrl(a.id)) + '">' + esc(a.judul) + "</a></h3>"
      + "<p>" + esc(a.excerpt || "") + "</p>"
      + '<p class="meta"><span>' + esc(a.penulis || "") + "</span><span>" + esc(a.baca || 6) + " menit baca</span></p>"
      + "</div></article>";
  }

  function urutCatatan() {
    return catatan.slice().sort(function (a, b) {
      return String(b.tanggal).localeCompare(String(a.tanggal));
    });
  }

  function initJournal() {
    var host = document.getElementById("journalGrid");
    if (host) {
      var urut = urutCatatan();
      var batas = Number(host.dataset.limit || 3);
      host.innerHTML = urut.slice(0, batas).map(cardCatatan).join("");
      initStagger(host);
    }

    var sorotan = document.getElementById("sorotanCatatan");
    if (sorotan) {
      var utama = urutCatatan()[0];
      if (utama) {
        sorotan.innerHTML = '<figure class="bingkai lebar rv"><img src="' + esc(utama.image) + '" alt="' + esc(utama.judul) + '" loading="lazy" decoding="async"></figure>'
          + "<div><p class=\"eyebrow mono\">Catatan terbaru &middot; " + esc(tanggalId(utama.tanggal)) + "</p>"
          + "<h2>" + esc(utama.judul) + "</h2><p>" + esc(utama.excerpt) + "</p>"
          + '<p class="row"><a class="btn" href="' + esc(artikelUrl(utama.id)) + '">Baca catatan</a>'
          + '<a class="btn btn-ghost" href="jurnal.html">Semua catatan</a></p></div>';
      }
    }
  }

  function initArticle() {
    var root = document.getElementById("artikelRoot");
    var a = byId(catatan, param("id"));
    if (!a) return;

    document.title = a.judul + " — Niskala Kreasi";
    var desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute("content", String(a.excerpt || "").slice(0, 158));
    var bandTitle = document.querySelector("#kepala-artikel h1");
    if (bandTitle) bandTitle.textContent = a.judul;

    var isi = asList(a.tubuh).map(function (blok) {
      if (blok.p !== undefined) return "<p>" + esc(blok.p) + "</p>";
      if (blok.h !== undefined) return "<h2>" + esc(blok.h) + "</h2>";
      if (blok.pull !== undefined) return "<blockquote>" + esc(blok.pull) + "</blockquote>";
      if (blok.ul !== undefined) {
        return "<ul>" + asList(blok.ul).map(function (item) { return "<li>" + esc(item) + "</li>"; }).join("") + "</ul>";
      }
      if (blok.figure !== undefined) {
        return "<figure><img src=\"" + esc(blok.figure) + '" alt="' + esc(blok.caption || a.judul) + '" loading="lazy">'
          + (blok.caption ? "<figcaption>" + esc(blok.caption) + "</figcaption>" : "") + "</figure>";
      }
      return "";
    }).join("");

    root.innerHTML = '<div class="naskah">'
      + '<p class="meta mono">' + esc(catatanLabel(a)) + " &middot; " + esc(tanggalId(a.tanggal))
      + " &middot; " + esc(a.baca || 6) + " menit baca</p>"
      + '<p class="lead">' + esc(a.excerpt || "") + "</p>"
      + isi
      + '<div class="card" style="margin-top:2.2rem"><p class="eyebrow mono">Penulis</p>'
      + "<h3>" + esc(a.penulis || "") + "</h3><p>" + esc(a.peran || "") + "</p>"
      + '<p><a class="btn btn-ghost btn-sm" href="tim.html">Lihat tim studio</a></p></div>'
      + '<p><a class="btn btn-outline" href="jurnal.html">Kembali ke daftar catatan</a></p>'
      + "</div>";

    var related = document.getElementById("relatedArtikel");
    if (related) {
      var lain = catatan.filter(function (other) { return other.id !== a.id; }).slice(0, 2);
      related.className = "post-grid two";
      related.innerHTML = lain.map(cardCatatan).join("");
      initStagger(related);
    }
  }

  function catatanLabel(a) {
    return a.kategori || "Catatan Studio";
  }

  /* ---------- akordeon: tanya jawab dan lowongan ---------- */

  function initAccordion() {
    document.querySelectorAll(".faq-item").forEach(function (item) {
      var q = item.querySelector(".faq-q");
      if (!q) return;
      q.addEventListener("click", function () {
        var buka = item.classList.contains("buka");
        item.classList.toggle("buka", !buka);
        q.setAttribute("aria-expanded", buka ? "false" : "true");
      });
    });

    document.querySelectorAll(".locker-item").forEach(function (item) {
      var head = item.querySelector(".locker-head");
      if (!head) return;
      head.addEventListener("click", function () {
        var buka = item.classList.contains("buka");
        item.classList.toggle("buka", !buka);
        head.setAttribute("aria-expanded", buka ? "false" : "true");
      });
    });
  }

  /* ---------- formulir brief -> pesan WhatsApp tersusun ---------- */

  function fieldNilai(form, name) {
    var el = form.elements[name];
    if (!el) return "";
    if (el.type === "checkbox" || el.length) {
      var daftar = [];
      Array.prototype.forEach.call(el, function (box) { if (box.checked) daftar.push(box.value); });
      if (el.type === "checkbox") return daftar.join(", ");
    }
    return String(el.value).trim();
  }

  function susunPesan(form) {
    var baris = [
      "Brief Proyek — Niskala Kreasi",
      "",
      "Nama : " + fieldNilai(form, "nama"),
      "Klien/organisasi : " + (fieldNilai(form, "perusahaan") || "—"),
      "Surel : " + fieldNilai(form, "email"),
      "Telepon : " + (fieldNilai(form, "telepon") || "—"),
      "Kota : " + (fieldNilai(form, "kota") || "—"),
      "Kebutuhan : " + (fieldNilai(form, "kebutuhan[]") || "—"),
      "Jenis pekerjaan : " + fieldNilai(form, "jenis"),
      "Perkiraan anggaran : " + fieldNilai(form, "anggaran"),
      "Target waktu : " + fieldNilai(form, "timeline"),
      "",
      "Cerita singkat:",
      fieldNilai(form, "cerita") || "—"
    ];
    return baris.join("\n");
  }

  function initRfq() {
    var form = document.getElementById("briefForm");
    var preview = document.getElementById("waPreview");
    var status = document.getElementById("formStatus");
    if (!form || !preview) return;

    function perbarui() {
      preview.textContent = susunPesan(form);
    }

    form.addEventListener("input", perbarui);
    form.addEventListener("change", perbarui);
    perbarui();

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var wajib = ["nama", "email", "jenis", "cerita"];
      var kosong = wajib.filter(function (key) { return !fieldNilai(form, key); });
      if (kosong.length) {
        if (status) {
          status.textContent = "Lengkapi dulu: " + kosong.join(", ");
          status.className = "form-status err";
        }
        var el = form.elements[kosong[0]];
        if (el && el.focus) el.focus();
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fieldNilai(form, "email"))) {
        if (status) {
          status.textContent = "Format surel belum benar";
          status.className = "form-status err";
        }
        form.elements.email.focus();
        return;
      }
      if (status) {
        status.textContent = "Pesan tersusun — WhatsApp dibuka di tab baru. Formulir ini tidak mengirim data ke server mana pun.";
        status.className = "form-status ok";
      }
      window.open(waHref(susunPesan(form)), "_blank", "noopener");
    });

    form.addEventListener("reset", function () {
      window.setTimeout(function () {
        perbarui();
        if (status) {
          status.textContent = "";
          status.className = "form-status";
        }
      }, 0);
    });
  }

  /* ---------- tautan WhatsApp ---------- */

  function initWaLinks() {
    document.querySelectorAll("[data-wa-message]").forEach(function (anchor) {
      var pesan = anchor.getAttribute("data-wa-message");
      anchor.href = waHref(pesan);
    });
  }

  /* ---------- tahun footer ---------- */

  function initYear() {
    var host = document.getElementById("year");
    if (host) host.textContent = String(new Date().getFullYear());
  }

  /* ---------- lambang footer ---------- */

  // Builder mengirim satu slot lambang (header .brand img), jadi kaki halaman menyalinnya.
  function initLambang() {
    var atas = document.querySelector("header .brand img");
    if (!atas) return;
    document.querySelectorAll("footer .brand img").forEach(function (node) {
      node.setAttribute("src", atas.getAttribute("src"));
    });
  }

  /* ---------- mulai ---------- */

  function boot() {
    initTheme();
    initScroll();
    initNav();
    initTicker();
    initIndeks();
    initQuotes();
    initJournal();
    initCatalog();
    initDetail();
    initArticle();
    initAccordion();
    initRfq();
    initWaLinks();
    initYear();
    initLambang();
    initJalur();
    initReveal();
    initCountup();
  }

  boot();

  // Engine builder memasang override setelah DOMContentLoaded, jadi bagian yang
  // bersifat dinamis (judul artikel/karya dan nomor WhatsApp) disetel ulang sekali lagi.
  document.addEventListener("DOMContentLoaded", function () {
    initDetail();
    initArticle();
    initWaLinks();
    initLambang();
    initReveal();
  });
}());
