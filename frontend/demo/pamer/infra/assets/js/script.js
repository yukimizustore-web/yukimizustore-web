/* ============================================
   PRASADA BINA — interaksi halaman (gaya infra)
   Data katalog, testimoni, dan halaman dibaca dari window.YK_SITE_CONFIG
   bila builder sudah menyimpan config; array di bawah hanya dipakai kalau
   config belum ada atau belum memuat daftar tersebut.
   ============================================ */

(function () {
  "use strict";

  var CFG = window.YK_SITE_CONFIG || {};

  /* ---------- angka, uang, dan teks ---------- */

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

  // Nilai kontrak miliaran rupiah ditulis ringkas supaya tabel tetap terbaca.
  function ringkas(value) {
    var n = Number(value) || 0;
    if (n >= 1e12) return "Rp" + (n / 1e12).toFixed(n >= 1e13 ? 1 : 2).replace(".", ",") + " T";
    if (n >= 1e9) return "Rp" + Math.round(n / 1e9) + " M";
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

  /* ---------- data bawaan ---------- */

  var SEKTOR = [
    { id: "jalan", label: "Jalan & Jembatan", icon: "01" },
    { id: "air", label: "Sumber Daya Air", icon: "02" },
    { id: "energi", label: "Energi & Transmisi", icon: "03" },
    { id: "gedung", label: "Gedung & Sipil Urban", icon: "04" },
    { id: "transport", label: "Transportasi & Kawasan", icon: "05" }
  ];

  var PAKET = [
    {
      id: "tol-simpang-pasuruan", name: "Tol Simpang Susun Pasuruan Seksi 2", cat: "jalan", catLabel: "Jalan & Jembatan",
      price: 318000000000, badge: "Berjalan", image: "assets/images/proyek-jalan.jpg", kode: "PB-25.11",
      lokasi: "Kabupaten Pasuruan, Jawa Timur", tahun: "2025–2027", pemberi: "BUJT (pengembangan swasta)", peran: "Pelaksana tunggal",
      prog: 46, featured: true,
      desc: "Simpang susun tiga lapis sepanjang 1,9 km beserta dua jembatan penghubung di atas jalan nasional. Pekerjaan meliputi struktur beton bertulang, timbunan pilihan, dan penataan ramp.",
      specs: ["Panjang: 1,9 km", "Bentang jembatan: 2 x 42 m", "Struktur: portal beton K-500", "Timbunan: 148.000 m³", "Lajur: 4 + 2 lajur pengumpul", "Serah terima: bertahap per ramp"],
      lingkup: ["Struktur portal dan pilar ramp", "Jembatan penghubung bentang 42 m", "Timbunan terkontrol dan prapembebanan", "Drainase tertutup dan kolam penampung", "Penerangan jalan dan marka"],
      metode: "Pelaksanaan dibagi per ramp supaya lalu lintas jalan nasional di bawahnya tetap berjalan. Tiap pilar dikerjakan dengan bekisting perancah gantung, dan pelat lantai dicor pada malam hari dengan penutupan sementara satu lajur.",
      gallery: ["assets/images/proyek-jalan.jpg", "assets/images/alat-fleet.jpg"],
      milestones: [
        { when: "Feb 2025", text: "Mobilisasi alat dan pembangunan jalan kerja" },
        { when: "Nov 2025", text: "Pilar Ramp A dan B selesai dicor" },
        { when: "Agu 2026", text: "Balok pracetak terpasang 68 dari 96 unit" },
        { when: "Des 2026", text: "Target serah terima pertama Ramp A" }
      ]
    },
    {
      id: "jembatan-cisadane", name: "Jembatan Cisadane Bentang 168 m", cat: "jalan", catLabel: "Jalan & Jembatan",
      price: 224000000000, badge: "Berjalan", image: "assets/images/proyek-jembatan.jpg", kode: "PB-25.04",
      lokasi: "Kota Tangerang, Banten", tahun: "2025–2026", pemberi: "Kementerian Pekerjaan Umum", peran: "Ketua kerja sama operasi",
      prog: 88, featured: true,
      desc: "Jembatan box girder prategang enam bentang menggantikan jembatan lama yang menyempit menjadi dua lajur. Bagian tersulitnya bukan beton, melainkan menjaga lalu lintas di bawahnya tetap hidup.",
      specs: ["Bentang total: 168 m", "Lebar: 2 x 11,5 m", "Sistem: box girder prategang segmen", "Pondasi: tiang bor dia. 120 cm", "Tinggi bebas: 8,5 m dari muka air normal", "Rambu: lengkap dengan pengaman"],
      lingkup: ["Pondasi tiang bor dan kepala tiang", "Pemasangan 14 segmen box girder", "Prategang dan pengisian saluran tendon", "Plat lintasan dan sambungan ekspansi", "Penerangan dan pagar pengaman"],
      metode: "Segmen diangkat dengan kereta peluncur dari satu sisi supaya sungai tidak perlu ditutup. Kendali tinggi dipasang ulang pada setiap segmen karena angin pesisir mengubah arah tiap sore; toleransi akhir yang kami kejar adalah 5 milimeter.",
      gallery: ["assets/images/proyek-jembatan.jpg", "assets/images/metode-lapangan.jpg"],
      milestones: [
        { when: "Jan 2025", text: "Pondasi abutmen dan pilar tengah selesai" },
        { when: "Sep 2025", text: "Segmen pertama tersambung" },
        { when: "Okt 2026", text: "Bentang terakhir tersambung, tiga hari lebih awal" },
        { when: "Des 2026", text: "Target serah terima pertama" }
      ]
    },
    {
      id: "jembatan-wai-mola", name: "Jembatan Wai Mola Bentang 180 m", cat: "jalan", catLabel: "Jalan & Jembatan",
      price: 186000000000, badge: "Berjalan", image: "assets/images/proyek-jembatan-baja.jpg", kode: "PB-24.07",
      lokasi: "Kabupaten Seram Bagian Barat, Maluku", tahun: "2024–2026", pemberi: "Pemerintah Provinsi Maluku", peran: "Pelaksana tunggal",
      prog: 86, featured: true,
      desc: "Jembatan lengkung baja yang menghubungkan dua kecamatan di Pulau Seram. Semua komponen baja dikirim dalam enam tahap pelayaran, dan setiap baut diberi nomor sebelum berangkat dari Surabaya.",
      specs: ["Bentang utama: 180 m", "Lebar: 9 m dua lajur", "Struktur: lengkung busur baja, mutu S355", "Pondasi: plat tapak batu kali dan tiang bor", "Umur rencana: 50 tahun", "Cat: tiga lapis sistem epoksi"],
      lingkup: ["Pondasi dan abutmen beton", "Rakit dan angkat struktur baja busur", "Beton pelat komposit dengan penyambung geser paku", "Jalan pendekat 640 m", "Papan informasi dan penerangan"],
      metode: "Busur baja dirakit di dermaga sementara, lalu ditarik ke posisi dengan sistem kereta peluncur dan penarik tali. Pengelasan sambungan busur dikerjakan dua tim dari ujung bertemu di tengah, dengan uji radiografi pada 100 persen sambungan utama.",
      gallery: ["assets/images/proyek-jembatan-baja.jpg", "assets/images/hero-site.jpg"],
      milestones: [
        { when: "Agu 2024", text: "Pondasi abutmen sisi barat selesai" },
        { when: "Jun 2025", text: "Busur baja pertama berhasil ditarik ke posisi" },
        { when: "Feb 2026", text: "Sambungan tengah busur dan uji radiografi lulus" },
        { when: "Nov 2026", text: "Target dek beton dan jalan pendekat" }
      ]
    },
    {
      id: "jalan-pangkalan-bun", name: "Peningkatan Jalan Nasional Pangkalan Bun 14 km", cat: "jalan", catLabel: "Jalan & Jembatan",
      price: 154000000000, badge: "Berjalan", image: "assets/images/proyek-jalan-kalimantan.jpg", kode: "PB-25.08",
      lokasi: "Kabupaten Kotawaringin Barat, Kalimantan Tengah", tahun: "2025–2026", pemberi: "Balai Pelaksana Jalan Nasional", peran: "Pelaksana tunggal",
      prog: 72, featured: false,
      desc: "Empat belas kilometer pertama yang kami selesaikan dalam musim hujan penuh. Penampang perkerasan dua kali direkayasa ulang karena lahan yang dibebaskan mundur sebelas bulan.",
      specs: ["Panjang: 14 km", "Lebar perkerasan: 2 x 3,5 m bahu 2,5 m", "Konstruksi: lentur beton K-350 tebal 28 cm", "Drainase: parit beton profil U dan saluran tertutup", "Gorong-gorong: 21 unit gorong-gorong kotak", "Alur roda: di bawah 4 mm"],
      lingkup: ["Galian dan timbunan badan jalan", "Lapis pondasi dan beton perkerasan", "Delapan belas gorong-gorong box", "Saluran tepi dan kolam resapan", "Marka, rambu, dan paku jalan"],
      metode: "Beton dicor per 200 meter dengan sistem buka-tutup satu lajur, sehingga angkutan sawit tetap lewat. Setelah penampang direvisi, tebal lapis pondasi atas ditambah 5 cm tanpa mengubah nilai kontrak karena diambil dari perpanjangan waktu.",
      gallery: ["assets/images/proyek-jalan-kalimantan.jpg", "assets/images/esg-lahan.jpg"],
      milestones: [
        { when: "Mar 2025", text: "Pekerjaan segmen 0+000 sampai 3+200 dimulai" },
        { when: "Jul 2025", text: "Rekayasa ulang penampang setelah lahan lepas" },
        { when: "Mei 2026", text: "Perkerasan selesai 11,4 km" },
        { when: "Okt 2026", text: "Marka dan rambu, sisa 2,6 km" }
      ]
    },
    {
      id: "bendungan-pelutar", name: "Bendungan Pelutar dan Jaringan Irigasi", cat: "air", catLabel: "Sumber Daya Air",
      price: 620000000000, badge: "Berjalan", image: "assets/images/proyek-bendungan.jpg", kode: "PB-22.03",
      lokasi: "Kabupaten Sigi, Sulawesi Tengah", tahun: "2022–2027", pemberi: "Balai Besar Wilayah Sungai", peran: "Anggota kerja sama operasi",
      prog: 61, featured: true,
      desc: "Bendungan urugan zonal setinggi 74 meter dengan terowongan pengelak 1,4 km. Ini paket terbesar yang pernah kami kerjakan, dan yang paling banyak mengajarkan kami tentang air.",
      specs: ["Tinggi bendungan: 74 m", "Panjang puncak: 296 m", "Waduk: 41,8 juta m³", "Terowongan pengelak: 1.412 m, dia. 8 m", "Irigasi: 5.340 hektar layanan", "Umur rencana: 100 tahun"],
      lingkup: ["Terowongan pengelak dan penyumbat", "Urugan inti lempung dan shell batu", "Pintu pelimpah dan saluran", "Jaringan irigasi primer 18 km", "Bangunan ambil dan pintu air"],
      metode: "Sungai dialihkan pada Agustus 2024 lewat terowongan, dan penutupan aliran dilakukan dalam 39 jam. Urugan inti hanya boleh dihampar saat kadar air bahan di rentang optimum; kalau hujan, kami berhenti dan mencatatnya.",
      gallery: ["assets/images/proyek-bendungan.jpg", "assets/images/alat-fleet.jpg"],
      milestones: [
        { when: "Des 2022", text: "Terowongan pengelak ditembus" },
        { when: "Agu 2024", text: "River closure dan mulai urugan" },
        { when: "Feb 2026", text: "Urugan inti mencapai elevasi 62 m" },
        { when: "2027", text: "Target pengisian waduk awal" }
      ]
    },
    {
      id: "irigasi-barru", name: "Rehabilitasi Jaringan Irigasi Barru 34 km", cat: "air", catLabel: "Sumber Daya Air",
      price: 96000000000, badge: "Selesai", image: "assets/images/esg-lahan.jpg", kode: "PB-24.02",
      lokasi: "Kabupaten Barru, Sulawesi Selatan", tahun: "2024–2025", pemberi: "Pemerintah Provinsi Sulawesi Selatan", peran: "Pelaksana tunggal",
      prog: 100, featured: false,
      desc: "Saluran primer dan sekunder yang bocor di 46 titik kami bangun ulang tanpa mengganggu musim tanam. Rekor tanpa kecelakaan hilang waktu terbaik kami lahir di paket ini.",
      specs: ["Panjang saluran: 34 km", "Bangunan: 12 bagi, 8 sadap, 24 gorong-gorong", "Beton: K-300 semprot dan cor setempat", "Layanan: 3.180 hektar", "Kehilangan air: turun dari 38 % ke 9 %", "Musim tanam: tidak terputus"],
      lingkup: ["Pekerjaan saluran dengan sistem segmen", "Pintu bagi dan sadap baru", "Jalan inspeksi sepanjang saluran", "Pemasangan papan informasi petak", "Pelatihan operator bagi kelompok petani"],
      metode: "Saluran dibagi menjadi 46 segmen agar setiap segmen hanya tertutup tiga hari, dan air dialirkan lewat jalur pengalihan sementara. Pekerjaan besar dijadwalkan pada jeda tanam, sisanya dikerjakan di segmen yang kosong.",
      gallery: ["assets/images/esg-lahan.jpg", "assets/images/metode-lapangan.jpg"],
      milestones: [
        { when: "Jan 2024", text: "Penetapan jadwal per segmen bersama petani" },
        { when: "Jul 2024", text: "Segmen 1–22 selesai sebelum musim tanam kedua" },
        { when: "Agu 2025", text: "4.100.000 jam kerja tanpa kecelakaan hilang waktu" },
        { when: "Des 2025", text: "Serah terima terakhir dan masa pemeliharaan selesai" }
      ]
    },
    {
      id: "sutet-nambo-cilegon", name: "Transmisi SUTET 150 kV Nambo–Cilegon", cat: "energi", catLabel: "Energi & Transmisi",
      price: 402000000000, badge: "Selesai", image: "assets/images/alat-fleet.jpg", kode: "PB-23.09",
      lokasi: "Banten", tahun: "2023–2025", pemberi: "Perusahaan listrik negara (KBLBB)", peran: "Pelaksana sipil dan pondasi",
      prog: 100, featured: true,
      desc: "Seratus dua puluh tujuh menara transmisi di atas lahan sawah dan permukiman. Yang paling menentukan bukan menaranya, melainkan negosiasi jalur dengan 340 keluarga pemilik lahan.",
      specs: ["Panjang SUTET: 61,4 km", "Jumlah menara: 127 unit", "Pondasi: plat tapak dan batu kali kombinasi", "Bebas tanah minimum: 7 m di lahan kering", "Bebas jalur: 229 bidang", "Uji: tegangan tinggi dan pembebanan"],
      lingkup: ["Pekerjaan sipil pondasi menara", "Penyonangan dan pemasangan konduktor", "Akses jalan menara 18 km", "Penerangan dan sistem penangkal petir", "Pemulihan hijau koridor setelah pemasangan"],
      metode: "Pondasi dikerjakan per belasan menara agar regu berpindah dengan peralatan yang sama. Pengangkatan konduktor memakai mesin penarik-penegang sehingga konduktor tidak menyentuh tanah, dan setiap lintas jalan raya kami lakukan pada jam sepi.",
      gallery: ["assets/images/alat-fleet.jpg", "assets/images/hero-site.jpg"],
      milestones: [
        { when: "Sep 2023", text: "Pondasi menara pertama dituang" },
        { when: "Mei 2024", text: "Penyonangan melintasi tol pertama selesai" },
        { when: "Nov 2024", text: "Uji tegangan tinggi dan operasi percobaan" },
        { when: "Feb 2025", text: "Serah terima operasi ke pemilik jaringan" }
      ]
    },
    {
      id: "rsud-depok", name: "Gedung Rawat Inap RSU Kota Depok Delapan Lantai", cat: "gedung", catLabel: "Gedung & Sipil Urban",
      price: 286000000000, badge: "Berjalan", image: "assets/images/kantor-pusat.jpg", kode: "PB-25.02",
      lokasi: "Kota Depok, Jawa Barat", tahun: "2025–2027", pemberi: "Pemerintah Kota Depok", peran: "Kontraktor desain dan bangun",
      prog: 34, featured: true,
      desc: "Rumah sakit yang tetap harus beroperasi di sebelah lokasi pekerjaan. Kami memilih sistem pracetak dan membatasi jam kerja berat karena ada ruang operasi yang bergetar kalau alat berat lewat.",
      specs: ["Luas lantai: 21.400 m²", "Lantai: 8 + 1 basemen", "Kapasitas: 240 tempat tidur", "Struktur: rangka beton pracetak dan shear wall", "MEP: udara medis, gas medis, pemadam otomatis", "Konsumsi energi: target 20 % di bawah standar"],
      lingkup: ["Detail desain struktur dan arsitektur", "Struktur pracetak dan inti beton", "Fasad kaca dan panel aluminium", "Instalasi gas medis dan sistem udara", "Lift pasien, genset, dan instalasi pengolahan air limbah"],
      metode: "Kolam retensi dan perkerasan kerja dibuat lebih dulu untuk memisahkan jalur alat dari jalan ambulans. Kolom pracetak diangkat satu per satu pada akhir pekan, dan tingkat getar dipantau tiga sensor dengan batas 5 milimeter per sekon.",
      gallery: ["assets/images/kantor-pusat.jpg", "assets/images/metode-lapangan.jpg"],
      milestones: [
        { when: "Feb 2025", text: "Desain detail dan izin bangun selesai" },
        { when: "Okt 2025", text: "Struktur basemen dan inti lantai 1" },
        { when: "Sep 2026", text: "Struktur lantai 8 tercapai" },
        { when: "2027", text: "Target serah terima dan uji fungsi alat medis" }
      ]
    },
    {
      id: "rumah-susun-hasanuddin", name: "Rumah Susun Mahasiswa Hasanuddin", cat: "gedung", catLabel: "Gedung & Sipil Urban",
      price: 142000000000, badge: "Selesai", image: "assets/images/proyek-gedung.jpg", kode: "PB-21.05",
      lokasi: "Makassar, Sulawesi Selatan", tahun: "2021–2024", pemberi: "Kementerian Pekerjaan Umum dan Perumahan Rakyat", peran: "Pelaksana tunggal",
      prog: 100, featured: false,
      desc: "Menara hunian 12 lantai berisi 468 unit di dalam kampus. Setelah tiga tahun dihuni, keluhan yang tersisa hanya soal antrean air di pagi hari, dan itu sudah kami perbaiki di paket berikutnya.",
      specs: ["Lantai: 12", "Unit: 468 kamar (2 dan 4 orang)", "Luas lahan: 6.100 m²", "Struktur: rangka beton dengan shear wall", "Fasad: keramik dan kisi aluminium", "Sertifikat laik fungsi: terbit 2024"],
      lingkup: ["Struktur dan arsitektur menara", "Utilitas koridor dan riser", "Tata lanskap dan jalur pejalan", "Meja bersama, dapur komunal, dan ruang belajar", "Serah terima pengelolaan ke pihak kampus"],
      metode: "Cekungan lantai dikerjakan dengan sistem bekisting aluminium sehingga siklus delapan hari per lantai terjaga. Pekerjaan lift dan pompa dimulai lebih awal dari lantai tengah memakai lif sementara.",
      gallery: ["assets/images/proyek-gedung.jpg", "assets/images/kantor-pusat.jpg"],
      milestones: [
        { when: "Mar 2021", text: "Mobilisasi dan pekerjaan pondasi" },
        { when: "Jun 2022", text: "Puncak struktur lantai 12 tercapai" },
        { when: "Des 2023", text: "Uji fungsi utilitas dan sertifikasi laik fungsi" },
        { when: "Okt 2024", text: "Tiga tahun hunian, masa pemeliharaan berakhir" }
      ]
    },
    {
      id: "kawasan-industri-kendal", name: "Platform dan Drainase Kawasan Industri Kendal", cat: "transport", catLabel: "Transportasi & Kawasan",
      price: 208000000000, badge: "Selesai", image: "assets/images/proyek-terminal.jpg", kode: "PB-23.06",
      lokasi: "Kabupaten Kendal, Jawa Tengah", tahun: "2023–2025", pemberi: "Pengelola kawasan industri (KSO pemerintah dan swasta)", peran: "Pelaksana tunggal",
      prog: 100, featured: true,
      desc: "Lahan industri seluas 96 hektar yang harus siap ditanahi pabrik dalam 14 bulan, termasuk peninggian muka tanah setinggi 1,8 meter di bekas sawah pasang.",
      specs: ["Luas platform: 96 hektar", "Peninggian tanah: rata-rata 1,8 m", "Timbunan: 1,7 juta m³", "Drainase: 12,8 km saluran dan 2 kolam retensi", "Jalan kawasan: 9,4 km dua lajur", "Daya dukung: CBR minimal 8 % pada tanah dasar"],
      lingkup: ["Pekerjaan tanah massal dan pemadatan berlapis", "Kolam retensi dan pintu air", "Jalan kolektor dan akses kendaraan berat", "Saluran tepi beton profil U", "Pagar, gerbang, dan papan zona"],
      metode: "Timbunan dihampar berlapis 25 cm dengan kontrol kadar air, dan kepadatan diuji setiap 800 m³. Pengaruh pasang surut kami atur lewat dua kolam penampung dan pintu balik arah, supaya penggalian saluran tetap kering.",
      gallery: ["assets/images/proyek-terminal.jpg", "assets/images/alat-fleet.jpg"],
      milestones: [
        { when: "Jan 2023", text: "Pekerjaan tanah massal blok A dan B" },
        { when: "Agu 2023", text: "Kolam retensi pertama berfungsi" },
        { when: "Sep 2024", text: "Platform blok C lolos uji kepadatan" },
        { when: "Mar 2025", text: "Serah terima kawasan ke pengelola" }
      ]
    }
  ];

  var TESTIMONI = [
    {
      id: "bpk-jalan", name: "Bagas Prasetyo", peran: "Pejabat Pembuat Komitmen", kota: "Palangka Raya",
      produk: "Peningkatan Jalan Nasional Pangkalan Bun", rating: 5, judul: "Laporan hariannya rapi",
      teks: "Saya bisa melihat progres per segmen tanpa harus turun ke lokasi. Ketika lahan terlambat lepas, mereka yang mengusulkan revisi penampang lebih dulu, lengkap dengan hitungan biayanya.",
      image: ""
    },
    {
      id: "pengelola-ws", name: "Nurul Hidayah", peran: "Pejabat Penanggung Jawab Teknik", kota: "Palu",
      produk: "Bendungan Pelutar", rating: 5, judul: "Berani berhenti saat hujan",
      teks: "Yang saya hargai bukan alatnya, tapi keberanian menghentikan hamparan inti saat kadar air tidak sesuai. Di laporan tertulis alasannya, bukan cuma cuacanya.",
      image: ""
    },
    {
      id: "rs-kota", name: "dr. Wikan Ayu", peran: "Direktur Pelayanan", kota: "Depok",
      produk: "Gedung Rawat Inap RSU Kota Depok", rating: 5, judul: "Rumah sakit tetap buka",
      teks: "Pekerjaan berat di sebelah ruang operasi ternyata bisa berjalan tanpa satu pun tindakan batal. Jalur ambulans mereka pisahkan sejak hari pertama.",
      image: ""
    },
    {
      id: "pengelola-kawasan", name: "Hartono Jaya", peran: "Divisi Pengembangan Kawasan", kota: "Semarang",
      produk: "Platform Kawasan Industri Kendal", rating: 4, judul: "Satu setengah juta meter kubik, tepat waktu",
      teks: "Timbangannya besar dan waktunya sempit. Kami hanya minta kepadatan lolos; itu tercapai, dan serah terima tidak berubah tanggal.",
      image: ""
    }
  ];

  var ARTIKEL = [
    {
      id: "1", judul: "Bentang terakhir Jembatan Cisadane tersambung, tiga hari lebih awal",
      tanggal: "2026-10-12", kategori: "Catatan lapangan", image: "assets/images/proyek-jembatan.jpg",
      paket: "Jembatan Cisadane Bentang 168 m", penulis: "Aulia Rahman", peran: "Kepala Proyek Paket PB-25.04",
      excerpt: "Empat belas segmen box girder terpasang dengan selisih tinggi maksimum tiga milimeter. Ini catatan tentang angin pesisir, kereta peluncur, dan kendali yang harus dipasang ulang setiap sore.",
      body: [
        { p: "Bentang terakhir kami sambung pada Selasa pagi, saat arah angin masih ke barat dan suhu baru naik sampai 26 derajat. Kalau menunggu satu jam lebih siang, selisih muai pada baja prategang sudah cukup untuk membuat posisi berhenti di luar toleransi." },
        { p: "Empat belas segmen box girder dipasang dalam satu jalur kerja memakai kereta peluncur, sehingga sungai di bawahnya tidak pernah kami tutup. Setiap segmen digantung, disamakan tingginya dengan alat ukur digital, lalu diberi prategang. Yang tidak ada di gambar kerja adalah kebiasaan angin pesisir berubah arah tiap sore; itulah yang memaksa tim pengukur memasang kembali kendali setiap hari." },
        { h: "Toleransi yang kami jaga" },
        { p: "Spesifikasi mengizinkan selisih tinggi 8 milimeter antar-segmen. Kami memutuskan mengejar 5 milimeter karena plat lintasan akan dicor di atasnya, dan selisih yang lebih besar berarti campuran beton tambahan di tempat yang paling sulit dipadatkan." },
        { pull: "Yang paling mahal pada jembatan panjang bukan beton, melainkan waktu tunggu ketika satu segmen belum boleh turun karena segmen sebelumnya belum pas." },
        { ul: ["Selisih tinggi maksimum tercapai: 3 mm", "Total saluran tendon: 84 jalur, semuanya lolos pengisian", "Hari kerja hilang karena cuaca: 6 hari", "Serah terima pertama dijadwalkan Desember 2026"] },
        { p: "Sisa pekerjaan adalah plat lintasan, sambungan ekspansi, dan penerangan. Tiga hari lebih awal tidak mengubah nilai kontrak, tapi mengubah satu hal yang lebih berarti bagi kami: jalan pendekat sisi timur bisa dibuka untuk uji beban sebelum bulan Ramadan." }
      ]
    },
    {
      id: "2", judul: "Pengalihan sungai Bendungan Pelutar selesai lebih cepat dari rencana",
      tanggal: "2026-08-05", kategori: "Catatan lapangan", image: "assets/images/proyek-bendungan.jpg",
      paket: "Bendungan Pelutar dan Jaringan Irigasi", penulis: "Sriwahyuni Lestari", peran: "Manajer Pelaksanaan Paket PB-22.03",
      excerpt: "Terowongan sepanjang 1,4 kilometer mulai menerima aliran penuh. Catatan tentang hari penutupan sungai, dua pompa cadangan, dan latihan yang kami jalankan tiga kali.",
      body: [
        { p: "Pengalihan sungai kami rencanakan pada Agustus, saat debit di titik bendung berada pada tingkat terendah dalam sepuluh tahun data hujan. Keputusan itu bukan tebak-tebakan: kami memakai catatan pos duga air yang kami minta dari balai besar wilayah sungai sebelum penawaran." },
        { h: "Tiga latihan sebelum satu hari kerja" },
        { p: "Penutupan aliran dilakukan dengan membuang dua bendungan sementara secara bertahap. Sebelum hari-H, kami menjalankan tiga latihan penuh: satu di atas kertas, satu dengan alat dan regu yang benar di lokasi, dan satu tanpa skenario, untuk melihat berapa lama regu butuh waktu bereaksi." },
        { pull: "Kalau jadwal pengalihan sungai meleset satu minggu, kami tidak kehilangan satu minggu. Kami kehilangan satu musim." },
        { ul: ["Debit saat pengalihan: 41,2 m³/detik", "Lama penutupan aliran: 39 jam", "Alat siaga: 4 ekskavator, 12 dump truck, 2 pompa cadangan", "Personil di lokasi pada hari-H: 128 orang"] },
        { p: "Urugan inti mulai kami hampar tiga minggu kemudian, dengan aturan sederhana: bahan hanya masuk kalau kadar airnya ada di rentang optimum. Pada tahun pertama, kami menolak 63 rit material karena terlalu basah, dan itu tercatat di laporan harian." }
      ]
    },
    {
      id: "3", judul: "Enam juta jam kerja tanpa kecelakaan hilang waktu",
      tanggal: "2026-06-18", kategori: "Keberlanjutan", image: "assets/images/metode-lapangan.jpg",
      paket: "Program keselamatan konstruksi", penulis: "Iwan Kurnia", peran: "Kepala Biro Keselamatan dan Kesehatan Kerja",
      excerpt: "Rekam jejak ini bukan hasil satu aturan pintar, melainkan tiga ratus keputusan kecil yang sama di setiap lokasi. Ini yang kami catat.",
      body: [
        { p: "Angka enam juta jam itu dihitung dari seluruh personil di semua lokasi selama empat tahun terakhir, termasuk pekerja subkontraktor yang kami bina. Tidak ada satu pun kecelakaan hilang waktu pada periode tersebut; kecelakaan ringan dengan penanganan di klinik ada sebelas." },
        { h: "Tiga hal yang kami ubah lebih dulu" },
        { p: "Pertama, kami memindahkan keputusan berhenti bekerja dari tangan mandor ke tangan semua orang: siapa pun boleh menghentikan pekerjaan yang terasa berbahaya. Kedua, kami menghapus rapat keselamatan yang isinya hanya pembacaan daftar. Ketiga, kami membuat alat berat tidak bisa jalan tanpa izin kerja yang tercatat di sistem." },
        { pull: "Pelaporan yang jujur menurunkan angka kecelakaan lebih cepat daripada ancaman sanksi." },
        { ul: ["19 petugas keselamatan bersertifikat", "6.240 jam pelatihan dalam satu tahun", "402 temuan tertutup, 11 belum tuntas", "1x24 jam batas waktu pelaporan insiden"] },
        { p: "Yang tersisa sebagai pekerjaan rumah adalah transport bahan di jalan pendekat: tiga insiden nyaris celaka pada tahun terakhir terjadi saat truk melintas di jalur yang belum selesai dipadatkan. Solusinya bukan pengemudi yang lebih hati-hati, melainkan jalan yang benar-benar jadi sebelum dipakai." }
      ]
    },
    {
      id: "4", judul: "Rekayasa ulang penampang Jalan Nasional Pangkalan Bun",
      tanggal: "2025-11-20", kategori: "Catatan teknis", image: "assets/images/proyek-jalan.jpg",
      paket: "Peningkatan Jalan Nasional Pangkalan Bun 14 km", penulis: "Gita Nuraini", peran: "Kepala Bagian Perencanaan Teknik",
      excerpt: "Lahan lepas sebelas bulan setelah kontrak mulai. Ini cara kami mengubah penampang tanpa mengubah nilai kontrak, dan apa yang harus dibuktikan ke pengawas.",
      body: [
        { p: "Perkerasan lentur beton K-350 dengan tebal rencana 26 cm dirancang untuk umur 20 tahun pada lalu lintas yang sudah dihitung. Ketika lahan baru lepas sebagian pada pertengahan masa kontrak, umur itu tidak mungkin tercapai tanpa perubahan: tanah dasar di segmen terlambat tidak akan sempat turun dan dipadatkan seperti bagian awal." },
        { p: "Kami mengusulkan menambah lapis pondasi atas 5 cm dan memperbaiki sistem pembuangan air tepi. Tebal beton tidak kami ubah, karena perubahan itu justru akan menaikkan nilai kontrak. Yang berubah adalah komposisi lapisan, dan biayanya kami tutup dari realisasi pekerjaan yang tidak terbayarkan di segmen lain." },
        { h: "Apa yang kami buktikan ke pengawas" },
        { ul: ["Hasil uji CBR tanah dasar pada 18 titik, sebelum dan sesudah perbaikan", "Hitungan umur perkerasan dengan lalu lintas aktual hasil hitung", "Grafik penurunan pada timbunan baru", "Rincian biaya: nol penambahan nilai kontrak"] },
        { p: "Pelajaran yang kami simpan: jangan berdebat soal cuaca kalau Anda punya data kepadatan. Adendum disetujui setelah tim mutu menunjukkan hasil uji, bukan setelah rapat yang panjang." }
      ]
    },
    {
      id: "5", judul: "Panel surya 180 kWp di kompleks terowongan Pelutar",
      tanggal: "2025-07-09", kategori: "Energi", image: "assets/images/proyek-plts.jpg",
      paket: "Bendungan Pelutar dan Jaringan Irigasi", penulis: "Rangga Wijaya", peran: "Insinyur Ketenagalistrikan",
      excerpt: "Listrik untuk penerangan dan pompa di lokasi konstruksi biasanya dibeli dengan solar. Kami menghitung ulang sampai akhirnya memasang panel.",
      body: [
        { p: "Pada puncak pekerjaan, lokasi kami butuh 180 kWp untuk penerangan jalur, kantor lapangan, bengkel, dan dua pompa tetap. Biaya energi harian yang dibayarkan ke genset diesel setara Rp164 juta per tahun untuk konsumsi yang sama, belum termasuk perawatan dan kehilangan waktu saat isi ulang." },
        { p: "Panel kami pasang pada atap barak, area parkir alat, dan rak di samping terowongan. Struktur rak memakai profil bekas perancah yang sudah tidak terpakai di paket lain, dan itu memangkas biaya material sekitar 11 persen." },
        { h: "Angka yang kami catat" },
        { ul: ["Produksi rata-rata: 742 kWh per hari pada musim kemarau", "Pemakaian genset turun 68 persen", "Waktu balik modal: 3 tahun 2 bulan", "Pengurangan solar: 61.000 liter per tahun"] },
        { pull: "Kalau sebuah alat penghemat tidak bisa dipasang tanpa keputusan direksi, berarti dia bukan alat penghemat, melainkan proyek." },
        { p: "Catatan jujur: pada musim hujan tiga bulan pertama, produksi turun sampai 41 persen dan genset tetap menyala. Sistem ini tidak menghapus bahan bakar fosil, hanya memakainya jauh lebih sedikit, dan kami menulis itu di laporan lingkungan." }
      ]
    },
    {
      id: "6", judul: "Pelatihan tukang ukur gelombang pertama selesai",
      tanggal: "2025-02-14", kategori: "Pembinaan tenaga kerja", image: "assets/images/kantor-pusat.jpg",
      paket: "Program pembinaan tukang ukur", penulis: "Damar Prakoso", peran: "Kepala Bidang Sumber Daya Manusia",
      excerpt: "Dua puluh delapan pekerja lapangan memperoleh sertifikat kompetensi. Tidak semuanya lolos pada percobaan pertama, dan itu kami catat juga.",
      body: [
        { p: "Program ini kami jalankan bersama asosiasi profesi. Pesertanya pekerja yang sudah bertahun-tahun memegang rambu ukur tapi tidak pernah punya sertifikat, sehingga upahnya berhenti di tingkat tukang." },
        { p: "Kurikulumnya 96 jam: prosedur pengukuran, koreksi sudut, perangkat lunak pengolahan data, sampai keselamatan kerja di tepi jalan. Delapan orang mengikuti uji kompetensi pada gelombang pertama, sisanya di gelombang kedua karena harus menjaga pekerjaan berjalan." },
        { h: "Yang kami belajar" },
        { ul: ["28 peserta, 24 lulus uji kompetensi pada percobaan pertama", "Biaya ditanggung perusahaan, termasuk ujian ulang", "Uang saku pelatihan setara upah harian, supaya peserta tidak kehilangan pendapatan", "Enam lulusan kini menjadi pengukur utama di lokasi berbeda"] },
        { p: "Empat yang belum lulus pada percobaan pertama kami uji ulang tiga bulan kemudian tanpa biaya. Dua di antaranya lulus pada percobaan kedua, dan dua lainnya kami arahkan ke pekerjaan perkakas, tempat mereka ternyata lebih dibutuhkan." }
      ]
    },
    {
      id: "7", judul: "Depo peralatan Kalimantan Timur resmi difungsikan",
      tanggal: "2026-03-02", kategori: "Operasional", image: "assets/images/alat-fleet.jpg",
      paket: "Depo peralatan Sangatta", penulis: "Bimo Santoso", peran: "Kepala Bidang Peralatan",
      excerpt: "Perawatan alat tidak lagi menunggu pembongkaran dari lokasi proyek. Ini perhitungan yang membuat kami membangun depo seluas 4,2 hektar.",
      body: [
        { p: "Sebelum depo ada, sebuah ekskavator yang butuh perbaikan besar harus menunggu alat angkut yang sedang dipakai memindahkan alat lain. Rata-rata waktu menganggur itu 9,4 hari per kejadian, dan kami punya 40-an kejadian per tahun." },
        { p: "Depo di Sangatta berdiri di atas lahan 4,2 hektar dengan tiga bak servis, satu bengkel las, tempat penyimpanan suku cadang, dan jalur uji sepanjang 400 meter. Lokasinya sengaja dipilih di tengah jarak tiga lokasi terbesar kami di Kalimantan." },
        { h: "Hasil satu kuartal pertama" },
        { ul: ["Waktu tunggu perbaikan turun dari 9,4 hari menjadi 2,6 hari", "Ketersediaan alat naik dari 78 persen ke 91 persen", "Biaya angkut alat turun 34 persen", "Dua teknisi khusus hidrolik direkrut lokal"] },
        { p: "Yang belum kami capai: jadwal perawatan preventif masih 71 persen tepat waktu. Angka itu target kami pada tahun depan, dan itu sebabnya kami menambah satu perencana perawatan di depo." }
      ]
    },
    {
      id: "8", judul: "Tiga tahun Rumah Susun Mahasiswa Hasanuddin, hunian mulai terisi penuh",
      tanggal: "2024-10-15", kategori: "Pasca-serah terima", image: "assets/images/proyek-gedung.jpg",
      paket: "Rumah Susun Mahasiswa Hasanuddin", penulis: "Indah Permatasari", peran: "Kepala Bagian Pemeliharaan Bangunan",
      excerpt: "Bangunan yang bagus diuji tiga tahun setelah penghuni datang. Ini daftar keluhan yang tersisa dan mana yang benar-benar tanggung jawab kami.",
      body: [
        { p: "Seratus dua belas unit dengan empat ratus enam puluh delapan kamar kini dihuni penuh. Masa pemeliharaan kontrak selesai pada Desember 2024, sehingga perbaikan setelah tanggal itu menjadi tanggungan pengelola kampus, kecuali untuk cacat tersembunyi." },
        { p: "Keluhan paling banyak bukan pada struktur, melainkan pada air: antrean pagi hari pada lantai 6 ke atas. Itu penyebabnya adalah tekanan, bukan kebocoran, dan kami mengusulkan penambahan pompa booster pada rapat bersama pengelola." },
        { h: "Temuan lain dan tindakannya" },
        { ul: ["Kedap air balkon lantai 9: 4 unit diperbaiki dalam masa pemeliharaan", "Kisi aluminium fasad: dua panel lepas karena getaran lif, kami perkuat dudukan", "Saluran lantai kamar mandi: desain kami ubah pada paket berikutnya (kemiringan 1,2 persen menjadi 1,5 persen)", "Keramik koridor: tidak ada penggantian"] },
        { pull: "Kalau sebuah desain hanya diuji pada hari serah terima, Anda belum tahu apakah desain itu bagus." },
        { p: "Kami menyimpan daftar ini dan mengirimkannya ke bagian perencanaan. Empat perubahan pada paket gedung setelahnya lahir dari keluhan di tiga tahun ini." }
      ]
    },
    {
      id: "9", judul: "Kami membongkar 62 meter talud yang tidak lolos uji",
      tanggal: "2024-05-28", kategori: "Catatan jujur", image: "assets/images/esg-lahan.jpg",
      paket: "Penanganan longsor Route Kalimantan", penulis: "Hendra Muharram", peran: "Kepala Proyek",
      excerpt: "Hasil uji tekan beton pada blok 14 sampai 19 berada 18 persen di bawah rencana. Tidak ada yang bertanya, dan kami tetap membongkarnya.",
      body: [
        { p: "Talud penahan sepanjang 380 meter kami kerjakan dalam lima blok. Pada uji umur 28 hari, beton blok 14 sampai 19 menghasilkan kuat tekan 18 persen di bawah mutu rencana K-250. Penyebabnya kami temukan di catatan pencampuran: kadar air pasir tidak dikoreksi setelah hujan dua hari." },
        { p: "Pengawas tidak menemukan hal itu, dan secara visual tidak ada yang mencurigakan. Kami tetap melapor, mengajukan pembongkaran, dan menggantinya dengan pengecoran ulang dalam 21 hari tanpa menambah nilai kontrak." },
        { h: "Yang kami ubah sesudahnya" },
        { ul: ["Pengujian kadar air agregat setiap giliran kerja, bukan setiap hari", "Hasil uji beton disimpan dengan nomor blok, bukan nomor hari", "Kepala unit pencampur mendapat wewenang menghentikan pengecoran", "Koreksi campuran otomatis pada unit pencampur bila pasir melewati 6 persen kadar air"] },
        { pull: "Nama perusahaan tidak diselamatkan oleh talud yang berdiri. Nama perusahaan diselamatkan oleh apa yang Anda lakukan ketika talud itu harus dibongkar." },
        { p: "Blok 14 sampai 19 sekarang berdiri lagi, lulus uji, dan berusia dua tahun lebih muda daripada bagian di sebelahnya. Selisih umur itu tidak akan terlihat, dan itu tidak masalah." }
      ]
    }
  ];

  var PAPAN = [
    { code: "PB-25.11", name: "Tol Simpang Susun Pasuruan", status: "Sedang jalan", prog: 46, done: false },
    { code: "PB-25.04", name: "Jembatan Cisadane", status: "Sedang jalan", prog: 88, done: false },
    { code: "PB-24.07", name: "Jembatan Wai Mola", status: "Sedang jalan", prog: 86, done: false },
    { code: "PB-25.08", name: "Jalan Nasional Pangkalan Bun", status: "Sedang jalan", prog: 72, done: false },
    { code: "PB-22.03", name: "Bendungan Pelutar", status: "Sedang jalan", prog: 61, done: false },
    { code: "PB-25.02", name: "RSU Kota Depok", status: "Sedang jalan", prog: 34, done: false },
    { code: "PB-23.09", name: "SUTET Nambo–Cilegon", status: "Serah terima", prog: 100, done: true },
    { code: "PB-23.06", name: "Kawasan Industri Kendal", status: "Selesai", prog: 100, done: true }
  ];

  var TAHAPAN = [
    {
      code: "T01", label: "Penyelidikan dan penawaran",
      judul: "Kami menolak menawar kalau datanya kosong",
      teks: "Sebelum angka keluar, tim mencari data tanah dasar, debit sungai, jalur material, dan ketersediaan alat di radius 120 km. Kalau penyelidikan belum ada, kami minta izin melakukannya lebih dulu atau menawarkan tafsiran yang jelas-jelas belum terikat.",
      facts: [{ k: "10–15 hari", v: "Waktu penawaran" }, { k: "3 titik", v: "Bor minimum per km" }],
      list: ["Kaji ulang gambar dan spesifikasi", "Peninjauan lokasi dan akses", "Harga material dan transpor dari pemasok yang benar-benar ada", "Susunan regu dan jadwal alat"]
    },
    {
      code: "T02", label: "Rancang dan verifikasi",
      judul: "Perhitungan diperiksa orang yang tidak membuatnya",
      teks: "Untuk paket rancang-bangun, desain internal diverifikasi penilai ahli independen sebelum masuk tahap pengadaan. Metode pelaksanaan ditulis lebih dulu, baru gambar kerja disesuaikan dengan alat yang benar-benar kami punyai.",
      facts: [{ k: "2 lapis", v: "Verifikasi struktur" }, { k: "100 %", v: "Gambar kerja sebelum mobilisasi" }],
      list: ["Model struktur dan analisis beban", "Gambar kerja dan metode pemasangan", "Rencana keselamatan konstruksi", "Persetujuan pemberi kerja per tahap"]
    },
    {
      code: "T03", label: "Pengadaan dan mobilisasi",
      judul: "Material diikat dengan kontrak, bukan janji lisan",
      teks: "Beton ready mix, baja, dan material urugan dikontrak dengan harga tetap atau formula penyesuai. Peralatan yang bukan milik sendiri masuk lewat kontrak tahunan dengan perusahaan rental, lengkap dengan nama operator.",
      facts: [{ k: "62 %", v: "Armada milik sendiri" }, { k: "90 hari", v: "Persediaan semen siaga" }],
      list: ["Kontrak pemasok dan jadwal pengiriman", "Inspeksi pabrik untuk baja dan perabot beton", "Mobilisasi alat dan pembangunan jalan kerja", "Pembangunan barak, bengkel, dan kolam pengendap"]
    },
    {
      code: "T04", label: "Pelaksanaan dan kendali mutu",
      judul: "Setiap lapis diuji, setiap giliran dicatat",
      teks: "Progres dikendalikan dari jalur kritis, bukan dari total panjang pekerjaan. Mutu diverifikasi tim kantor pusat yang datang tanpa jadwal tetap, dan hasilnya langsung masuk ke laporan yang bisa dibaca pemberi kerja.",
      facts: [{ k: "Harian", v: "Laporan progres dan cuaca" }, { k: "800 m³", v: "Interval uji kepadatan" }],
      list: ["Rencana kerja bulanan dan mingguan", "Uji material laboratorium dan lapangan", "Inspeksi mendadak tim mutu", "Rapat minggu dengan catatan tindakan dan penanggung jawab"]
    },
    {
      code: "T05", label: "Serah terima dan pemeliharaan",
      judul: "Kami tidak hilang setelah tanda tangan",
      teks: "Serah terima pertama dan terakhir dipisahkan dengan masa pemeliharaan. Gambar terpasang, hasil uji, dan buku perawatan diserahkan dalam bentuk yang bisa dipakai pengelola, bukan untuk arsip kontraktor.",
      facts: [{ k: "6–12 bln", v: "Masa pemeliharaan" }, { k: "10 tahun", v: "Arsip dokumen proyek" }],
      list: ["Uji fungsi dan uji beban", "Berita acara dan daftar cacat pekerjaan", "Penyerahan gambar terpasang dan hasil uji", "Pelatihan pengelola alat dan bangunan"]
    }
  ];

  var PAGE_FALLBACK = [
    { file: "index.html", label: "Beranda", nav: true },
    { file: "tentang.html", label: "Tentang", nav: true },
    { file: "layanan.html", label: "Layanan", nav: true },
    { file: "proyek.html", label: "Proyek", nav: true },
    { file: "kepemimpinan.html", label: "Tata Kelola", nav: true },
    { file: "berkelanjutan.html", label: "Berkelanjutan", nav: true },
    { file: "investor.html", label: "Investor", nav: true },
    { file: "karir.html", label: "Karir", nav: true },
    { file: "berita.html", label: "Berita", nav: true },
    { file: "kontak.html", label: "Kontak", nav: true }
  ];

  /* ---------- penggabungan config ---------- */

  function pickArray(source, key, fallback) {
    return Array.isArray(source[key]) && source[key].length ? source[key] : fallback;
  }

  var categories = pickArray(CFG, "categories", SEKTOR);
  var products = pickArray(CFG, "products", PAKET);
  var testimonials = pickArray(CFG, "testimonials", TESTIMONI);

  var KURASI = {};
  PAKET.forEach(function (item) { KURASI[item.id] = item; });

  function normalizeSpec(spec) {
    if (Array.isArray(spec)) return [String(spec[0] || ""), String(spec[1] || "")];
    if (spec && typeof spec === "object") return [String(spec.k || ""), String(spec.v || "")];
    var text = String(spec == null ? "" : spec).trim();
    var split = text.indexOf(":");
    return split > 0 ? [text.slice(0, split).trim(), text.slice(split + 1).trim()] : ["Rincian", text];
  }

  // Dashboard hanya mengirim bentuk umum (nama, harga, foto, deskripsi, spesifikasi).
  // Tingkat kurasi (kode paket, lingkup, metode, milestones, galeri) diwarisi lewat id,
  // supaya mengedit harga di dashboard tidak mengosongkan halaman detail paket.
  products = products.map(function (raw) {
    var p = Object.assign({}, KURASI[raw.id] || {}, raw);
    if (typeof p.price === "string") {
      var parsed = parseInt(p.price.replace(/\D/g, ""), 10);
      p.price = isNaN(parsed) ? 0 : parsed;
    }
    p.price = Number(p.price) || 0;
    p.name = p.name || "Paket Pekerjaan";
    p.cat = p.cat || (p.catLabel ? String(p.catLabel).toLowerCase() : "jalan");
    p.image = p.image || "assets/images/placeholder.svg";
    p.desc = p.desc || "";
    p.badge = p.badge || "";
    p.kode = p.kode || "PB-—";
    p.lokasi = p.lokasi || "";
    p.tahun = p.tahun || "";
    p.peran = p.peran || "";
    p.pemberi = p.pemberi || "";
    p.metode = p.metode || "";
    p.prog = Number(p.prog) || 0;
    p.featured = p.featured === true;
    p.specs = (Array.isArray(p.specs) ? p.specs : []).map(normalizeSpec).filter(function (pair) {
      return pair[0] || pair[1];
    });
    p.lingkup = Array.isArray(p.lingkup) ? p.lingkup : [];
    p.gallery = Array.isArray(p.gallery) && p.gallery.length ? p.gallery : [p.image];
    p.milestones = (Array.isArray(p.milestones) ? p.milestones : []).map(function (row) {
      if (Array.isArray(row)) return { when: String(row[0] || ""), text: String(row[1] || "") };
      if (row && typeof row === "object") return { when: String(row.when || row.k || ""), text: String(row.text || row.v || "") };
      var text = String(row == null ? "" : row);
      var split = text.indexOf("·");
      return split > 0 ? { when: text.slice(0, split).trim(), text: text.slice(split + 1).trim() } : { when: "", text: text };
    });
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

  function findCategory(id) {
    for (var i = 0; i < categories.length; i++) if (categories[i].id === id) return categories[i];
    return null;
  }

  /* ---------- tema ---------- */

  function initTheme() {
    var stored = null;
    try { stored = localStorage.getItem("infra-theme"); } catch (e) { stored = null; }
    if (stored === "light") document.documentElement.setAttribute("data-theme", "light");

    function toggle() {
      var light = document.documentElement.getAttribute("data-theme") === "light";
      if (light) document.documentElement.removeAttribute("data-theme");
      else document.documentElement.setAttribute("data-theme", "light");
      try { localStorage.setItem("infra-theme", light ? "dark" : "light"); } catch (e) { /* penyimpanan mati */ }
    }

    document.querySelectorAll("[data-theme-toggle]").forEach(function (btn) {
      btn.addEventListener("click", toggle);
    });
  }

  /* ---------- gulir: bilah kemajuan, navbar, dan sorot latar ---------- */

  function initScroll() {
    var bar = document.getElementById("progressBar");
    var nav = document.getElementById("nav");
    var root = document.documentElement;
    if (!bar && !nav) return;
    var ticking = false;
    var glow = !reduceMotion();

    function onFrame() {
      var doc = document.documentElement;
      var max = doc.scrollHeight - doc.clientHeight;
      if (bar) bar.style.width = (max > 0 ? (doc.scrollTop / max) * 100 : 0) + "%";
      if (nav) nav.classList.toggle("scrolled", doc.scrollTop > 24);
      if (glow) {
        var ratio = max > 0 ? doc.scrollTop / max : 0;
        root.style.setProperty("--spot", (ratio * 40 - 12) + "px");
        root.style.setProperty("--drift-x", (-ratio * 26) + "px");
        root.style.setProperty("--drift-y", (ratio * 18) + "px");
      }
      ticking = false;
    }

    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(onFrame);
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    onFrame();
  }

  /* ---------- kemunculan saat gulir ---------- */

  function initReveal() {
    var items = document.querySelectorAll(".rv");
    if (reduceMotion() || !("IntersectionObserver" in window)) {
      items.forEach(function (el) { el.classList.add("in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("in");
        io.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -50px 0px" });
    items.forEach(function (el) { io.observe(el); });
  }

  // Baris dalam wadah .in-rows muncul bertingkat memakai --rd.
  function initStagger() {
    var groups = document.querySelectorAll(".in-rows");
    groups.forEach(function (group) {
      Array.prototype.forEach.call(group.children, function (child, index) {
        child.style.setProperty("--rd", Math.min(index * 0.07, 0.56) + "s");
      });
    });

    if (reduceMotion() || !("IntersectionObserver" in window)) {
      groups.forEach(function (group) { group.classList.add("rows-in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("rows-in");
        io.unobserve(entry.target);
      });
    }, { threshold: 0.06, rootMargin: "0px 0px -40px 0px" });
    groups.forEach(function (group) { io.observe(group); });
  }

  /* ---------- menu dan footer dari data halaman ---------- */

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

    function render(container, withCta) {
      if (!container) return;
      container.textContent = "";
      pages.forEach(function (page) {
        var a = document.createElement("a");
        a.href = page.file === "index.html" ? "./" : page.file;
        a.textContent = page.label || page.file;
        if (page.file === current) a.setAttribute("aria-current", "page");
        container.appendChild(a);
      });
      if (withCta) {
        var cta = document.createElement("a");
        cta.className = "btn";
        cta.href = "kontak.html#penawaran";
        cta.textContent = "Ajukan Penawaran";
        container.appendChild(cta);
      }
    }

    render(document.getElementById("navMenu"), false);
    render(document.getElementById("drawerMenu"), true);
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

  /* ---------- papan paket berjalan ---------- */

  function renderBoard() {
    var host = document.getElementById("boardRows");
    if (!host) return;
    host.textContent = "";
    PAPAN.forEach(function (row) {
      var cell = document.createElement("div");
      cell.className = "board-cell" + (row.done ? " is-done" : "");
      cell.innerHTML = '<span class="code mono">' + esc(row.code) + "</span>"
        + '<span class="name">' + esc(row.name) + "</span>"
        + '<span class="status mono"><span>' + esc(row.status) + "</span><b>" + esc(row.prog + " %") + "</b></span>";
      host.appendChild(cell);
    });
  }

  /* ---------- angka berdenyut ---------- */

  function initCountup() {
    var nodes = document.querySelectorAll("[data-count]");
    var format = new Intl.NumberFormat("id-ID");

    function nilai(target) {
      var decimals = Number(target.getAttribute("data-decimals") || 0);
      var raw = String(target.getAttribute("data-count") || "0").replace(/\s/g, "");
      var value = decimals > 0
        ? parseFloat(raw.replace(/\./g, "").replace(",", "."))
        : parseFloat(raw.replace(/[.,]/g, ""));
      return isNaN(value) ? 0 : value;
    }

    function tulis(target, value, decimals) {
      target.textContent = decimals > 0
        ? value.toLocaleString("id-ID", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
        : format.format(Math.round(value));
    }

    function jalan(target) {
      var max = nilai(target);
      var decimals = Number(target.getAttribute("data-decimals") || 0);
      if (reduceMotion()) { tulis(target, max, decimals); return; }
      var durasi = 1500;
      var start = null;
      function frame(now) {
        if (start === null) start = now;
        var t = Math.min((now - start) / durasi, 1);
        var ease = 1 - Math.pow(1 - t, 3);
        tulis(target, max * ease, decimals);
        if (t < 1) requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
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
    nodes.forEach(function (node) { io.observe(node); });
  }

  /* ---------- batang meter dan grafik ---------- */

  function initBars(selector, attr) {
    var nodes = document.querySelectorAll(selector);
    function isi(node) {
      var pct = Math.max(0, Math.min(100, Number(node.getAttribute(attr) || 0)));
      node.style.width = pct + "%";
    }
    if (reduceMotion() || !("IntersectionObserver" in window)) {
      nodes.forEach(isi);
      return;
    }
    nodes.forEach(function (node) { node.style.width = "0%"; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var target = entry.target;
        window.setTimeout(function () { isi(target); }, 90);
        io.unobserve(target);
      });
    }, { threshold: 0.35 });
    nodes.forEach(function (node) { io.observe(node); });
  }

  function initMeters() { initBars("[data-meter]", "data-meter"); }
  function initChart() { initBars("[data-bar]", "data-bar"); }

  /* ---------- akordeon lingkup layanan ---------- */

  function initAccordion() {
    document.querySelectorAll(".index-row").forEach(function (row) {
      var head = row.querySelector(".index-head");
      if (!head) return;
      head.addEventListener("click", function () {
        var open = row.classList.contains("open");
        document.querySelectorAll(".index-row.open").forEach(function (other) {
          if (other === row) return;
          other.classList.remove("open");
          var btn = other.querySelector(".index-head");
          if (btn) btn.setAttribute("aria-expanded", "false");
        });
        row.classList.toggle("open", !open);
        head.setAttribute("aria-expanded", open ? "false" : "true");
      });
    });
  }

  /* ---------- metode pelaksanaan ---------- */

  function initMethod() {
    var rail = document.getElementById("methodSteps");
    var readout = document.getElementById("methodReadout");
    if (!rail || !readout) return;

    TAHAPAN.forEach(function (stage, index) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "method-step";
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", index === 0 ? "true" : "false");
      btn.dataset.stage = String(index);
      btn.innerHTML = '<span class="stage-code mono">' + esc(stage.code) + "</span>"
        + "<span><h3>" + esc(stage.label) + "</h3></span>";
      rail.appendChild(btn);
    });

    function tampilkan(index) {
      var stage = TAHAPAN[index];
      if (!stage) return;
      var facts = stage.facts.map(function (f) {
        return '<div><span class="k">' + esc(f.k) + '</span><span class="v">' + esc(f.v) + "</span></div>";
      }).join("");
      var list = stage.list.map(function (item) {
        return "<li>" + esc(item) + "</li>";
      }).join("");
      readout.innerHTML = '<div class="swap">'
        + '<p class="eyebrow mono">' + esc(stage.code) + " · Tahapan kerja</p>"
        + "<h3 class=\"h-lg\">" + esc(stage.judul) + "</h3>"
        + '<p class="lead" style="margin-top:1rem">' + esc(stage.teks) + "</p>"
        + '<ul class="scope-list" style="margin-top:1.4rem">' + list + "</ul>"
        + '<div class="method-facts" style="margin-top:1.6rem">' + facts + "</div>"
        + "</div>";
      rail.querySelectorAll(".method-step").forEach(function (btn, i) {
        btn.setAttribute("aria-selected", i === index ? "true" : "false");
      });
    }

    rail.addEventListener("click", function (event) {
      var btn = event.target.closest(".method-step");
      if (!btn) return;
      tampilkan(Number(btn.dataset.stage) || 0);
    });

    tampilkan(0);
  }

  /* ---------- kartu paket ---------- */

  function cardMarkup(p, index) {
    var meta = [
      p.kode ? '<span class="mono">' + esc(p.kode) + "</span>" : "",
      p.tahun ? '<span class="mono">' + esc(p.tahun) + "</span>" : "",
      p.lokasi ? '<span class="mono">' + esc(p.lokasi) + "</span>" : ""
    ].filter(Boolean).join("");

    return '<a class="p-card rv" href="proyek-detail.html?id=' + encodeURIComponent(p.id) + '" style="--d:' + Math.min(index * 0.06, 0.3) + 's">'
      + '<div class="p-media">'
      + '<img src="' + esc(p.image) + '" alt="' + esc(p.name) + '" loading="lazy">'
      + (p.badge ? '<span class="badge">' + esc(p.badge) + "</span>" : "")
      + '<span class="p-code mono">' + esc(catLabel(p.cat)) + "</span>"
      + "</div>"
      + '<div class="p-body">'
      + "<h3>" + esc(p.name) + "</h3>"
      + '<p class="p-meta">' + meta + "</p>"
      + "<p>" + esc(p.desc) + "</p>"
      + '<div class="p-foot"><span class="price">' + esc(ringkas(p.price)) + "</span>"
      + '<span class="link-arrow">Buka data <span class="arrow">&rarr;</span></span></div>'
      + "</div></a>";
  }

  function initFeatured() {
    var host = document.getElementById("featuredGrid");
    if (!host) return;
    var source = products.filter(function (p) { return p.featured; });
    if (!source.length) source = products.slice(0, 4);
    host.innerHTML = source.slice(0, 6).map(cardMarkup).join("");
  }

  /* ---------- katalog: penyaring, pencarian, pengurutan ---------- */

  function initCatalog() {
    var grid = document.getElementById("productGrid");
    var group = document.getElementById("filterGroup");
    var search = document.getElementById("searchInput");
    var sort = document.getElementById("sortSelect");
    var count = document.getElementById("resultCount");
    if (!grid || !group) return;

    var aktif = param("cat") && findCategory(param("cat")) ? param("cat") : "semua";

    function tombol() {
      var html = '<button type="button" class="chip" data-cat="semua" aria-pressed="' + (aktif === "semua") + '">Semua sektor</button>';
      categories.forEach(function (c) {
        html += '<button type="button" class="chip" data-cat="' + esc(c.id) + '" aria-pressed="' + (aktif === c.id) + '">'
          + esc(c.label) + "</button>";
      });
      group.innerHTML = html;
    }

    function pilihUrut(list) {
      var mode = sort ? sort.value : "baru";
      var copy = list.slice();
      if (mode === "nilai") copy.sort(function (a, b) { return b.price - a.price; });
      else if (mode === "nama") copy.sort(function (a, b) { return a.name.localeCompare(b.name, "id"); });
      else if (mode === "jalan") copy.sort(function (a, b) {
        var selesai = /selesai|serah/i;
        var aa = selesai.test(a.badge) ? 1 : 0;
        var bb = selesai.test(b.badge) ? 1 : 0;
        return aa - bb || b.price - a.price;
      });
      return copy;
    }

    function gambar() {
      var kata = search ? String(search.value).trim().toLowerCase() : "";
      var list = products.filter(function (p) {
        if (aktif !== "semua" && p.cat !== aktif) return false;
        if (!kata) return true;
        var bahan = [p.name, p.lokasi, p.desc, catLabel(p.cat), p.kode, p.tahun].join(" ").toLowerCase();
        return bahan.indexOf(kata) > -1;
      });
      list = pilihUrut(list);
      grid.innerHTML = list.length
        ? list.map(cardMarkup).join("")
        : '<p class="empty-note">Paket dengan kata itu belum terdaftar. Coba nama provinsi atau sektor lain.</p>';
      if (count) count.textContent = String(list.length);
      initReveal();
    }

    group.addEventListener("click", function (event) {
      var btn = event.target.closest("button.chip");
      if (!btn) return;
      aktif = btn.dataset.cat;
      tombol();
      gambar();
      var url = new URL(location.href);
      if (aktif === "semua") url.searchParams.delete("cat");
      else url.searchParams.set("cat", aktif);
      history.replaceState(null, "", url);
    });

    if (search) search.addEventListener("input", gambar);
    if (sort) sort.addEventListener("change", gambar);

    tombol();
    gambar();
  }

  /* ---------- halaman detail paket ---------- */

  function initDetail() {
    var root = document.getElementById("detailRoot");
    if (!root) return;
    var p = findProduct(param("id"));
    if (!p) return;

    document.title = p.name + " — Prasada Bina";
    var desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute("content", p.desc.slice(0, 158));

    var specs = p.specs.map(function (pair) {
      return "<div><dt>" + esc(pair[0]) + "</dt><dd>" + esc(pair[1]) + "</dd></div>";
    }).join("");

    var lingkup = p.lingkup.map(function (item) {
      return "<li>" + esc(item) + "</li>";
    }).join("");

    var gallery = p.gallery.map(function (src) {
      return '<img src="' + esc(src) + '" alt="' + esc(p.name) + '" loading="lazy">';
    }).join("");

    var milestones = p.milestones.map(function (row) {
      return '<div class="milestone-row"><span class="when mono">' + esc(row.when) + "</span><span>" + esc(row.text) + "</span></div>";
    }).join("");

    var baris = [
      ["Kode paket", p.kode],
      ["Sektor", catLabel(p.cat)],
      ["Lokasi", p.lokasi],
      ["Nilai kontrak", ringkas(p.price)],
      ["Tahun pelaksanaan", p.tahun],
      ["Peran kami", p.peran],
      ["Pemberi kerja", p.pemberi],
      ["Status", p.badge]
    ].filter(function (row) { return row[1]; });

    var tabel = baris.map(function (row) {
      return "<tr><td><strong>" + esc(row[0]) + "</strong></td><td>" + esc(row[1]) + "</td></tr>";
    }).join("");

    root.innerHTML = '<section class="section"><div class="wrap">'
      + '<p class="crumbs mono"><a href="./">Beranda</a><span>/</span><a href="proyek.html">Proyek</a><span>/</span><span>' + esc(p.name) + "</span></p>"
      + '<div class="detail-hero">'
      + "<div>"
      + '<p class="eyebrow mono">' + esc(p.kode) + " · " + esc(catLabel(p.cat)) + "</p>"
      + "<h1 class=\"h-xl\">" + esc(p.name) + "</h1>"
      + '<p class="lead" style="margin-top:1.2rem">' + esc(p.desc) + "</p>"
      + '<div class="gallery-2" style="margin-top:1.8rem">' + gallery + "</div>"
      + (p.metode ? '<div class="stack" style="margin-top:2rem"><div class="office-card"><h3>Metode pelaksanaan</h3><p>' + esc(p.metode) + "</p></div></div>" : "")
      + "</div>"
      + "<aside class=\"stack\">"
      + (specs ? '<dl class="spec-list">' + specs + "</dl>" : "")
      + (lingkup ? '<div class="office-card"><h3>Lingkup pekerjaan</h3><ul class="scope-list">' + lingkup + "</ul></div>" : "")
      + '<div class="office-card"><h3>Data ringkas</h3><table class="data-table">' + tabel + "</table></div>"
      + '<a class="btn" href="kontak.html#penawaran" data-wa-message="Halo Prasada Bina, saya ingin membahas paket ' + esc(p.name) + '.">Ajukan paket serupa</a>'
      + "</aside>"
      + "</div></div></section>"
      + (milestones
        ? '<section class="section section-soft"><div class="wrap"><div class="sec-head"><div><p class="eyebrow mono">Riwayat pekerjaan</p><h2 class="h-lg">Jadwal capaian</h2></div></div>'
          + '<div class="milestone" style="margin-top:1.4rem">' + milestones + "</div></div></section>"
        : "");

    var related = document.getElementById("relatedGrid");
    if (related) {
      var sejenis = products.filter(function (other) {
        return other.cat === p.cat && other.id !== p.id;
      }).slice(0, 3);
      if (!sejenis.length) sejenis = products.filter(function (other) { return other.id !== p.id; }).slice(0, 3);
      related.innerHTML = sejenis.map(cardMarkup).join("");
    }
  }

  /* ---------- testimoni ---------- */

  function initQuotes() {
    var host = document.getElementById("quoteGrid");
    if (!host) return;
    host.innerHTML = testimonials.map(function (t, index) {
      var stars = "";
      for (var s = 1; s <= 5; s++) stars += s <= Number(t.rating || 5) ? "★" : "☆";
      return '<figure class="quote-card rv" style="--d:' + Math.min(index * 0.08, 0.32) + 's">'
        + '<span class="stars" aria-label="Nilai ' + esc(t.rating || 5) + ' dari 5">' + stars + "</span>"
        + "<h3>" + esc(t.judul || "") + "</h3>"
        + "<blockquote>" + esc(t.teks || "") + "</blockquote>"
        + '<figcaption class="who"><span>' + esc(t.name || "") + (t.peran ? ", " + esc(t.peran) : "") + "</span><span>" + esc(t.kota || "") + "</span></figcaption>"
        + "</figure>";
    }).join("");
  }

  /* ---------- berita dan artikel ---------- */

  function artikelUrl(id) {
    return "artikel.html?id=" + encodeURIComponent(id);
  }

  function tanggalId(iso) {
    var bulan = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
    var bagian = String(iso || "").split("-");
    if (bagian.length < 3) return String(iso || "");
    return Number(bagian[2]) + " " + bulan[Number(bagian[1]) - 1] + " " + bagian[0];
  }

  function cardArtikel(a, index) {
    return '<a class="news-card rv" href="' + esc(artikelUrl(a.id)) + '" style="--d:' + Math.min(index * 0.06, 0.3) + 's">'
      + '<img src="' + esc(a.image) + '" alt="' + esc(a.judul) + '" loading="lazy">'
      + '<p class="date mono">' + esc(tanggalId(a.tanggal)) + " · " + esc(a.kategori) + "</p>"
      + "<h3>" + esc(a.judul) + "</h3>"
      + "<p>" + esc(a.excerpt) + "</p>"
      + '<span class="link-arrow">Baca catatan <span class="arrow">&rarr;</span></span>'
      + "</a>";
  }

  function initJournal() {
    var host = document.getElementById("journalGrid");
    if (!host) return;
    var urut = ARTIKEL.slice().sort(function (a, b) { return String(b.tanggal).localeCompare(String(a.tanggal)); });
    host.innerHTML = urut.slice(0, host.dataset.limit ? Number(host.dataset.limit) : 6).map(cardArtikel).join("");
  }

  function initArticle() {
    var root = document.getElementById("artikelRoot");
    if (!root) return;
    var a = null;
    for (var i = 0; i < ARTIKEL.length; i++) if (ARTIKEL[i].id === param("id")) a = ARTIKEL[i];
    if (!a) return;

    document.title = a.judul + " — Prasada Bina";
    var desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute("content", a.excerpt.slice(0, 158));

    var isi = a.body.map(function (blok) {
      if (blok.p !== undefined) return "<p>" + esc(blok.p) + "</p>";
      if (blok.h !== undefined) return "<h2>" + esc(blok.h) + "</h2>";
      if (blok.pull !== undefined) return '<blockquote class="pull">' + esc(blok.pull) + "</blockquote>";
      if (blok.ul !== undefined) {
        return '<ul>' + blok.ul.map(function (item) { return "<li>" + esc(item) + "</li>"; }).join("") + "</ul>";
      }
      return "";
    }).join("");

    root.innerHTML = '<section class="page-header"><div class="hero-bg">'
      + '<img src="' + esc(a.image) + '" alt="' + esc(a.judul) + '">'
      + "</div><div class=\"wrap\">"
      + '<p class="crumbs mono"><a href="./">Beranda</a><span>/</span><a href="berita.html">Berita</a><span>/</span><span>' + esc(a.kategori) + "</span></p>"
      + '<p class="eyebrow mono">' + esc(a.kategori) + " · " + esc(tanggalId(a.tanggal)) + "</p>"
      + "<h1 class=\"h-xl\">" + esc(a.judul) + "</h1>"
      + '<p class="lead" style="--d:.1s">' + esc(a.excerpt) + "</p>"
      + "</div></section>"
      + '<section class="section"><div class="wrap wrap-narrow">'
      + '<div class="article">' + isi + "</div>"
      + '<div class="office-card" style="margin-top:2.6rem"><h3>Penulis</h3>'
      + "<p>" + esc(a.penulis) + " — " + esc(a.peran) + "</p>"
      + (a.paket ? '<p class="mono">Paket terkait: ' + esc(a.paket) + "</p>" : "")
      + '<p><a class="link-arrow" href="kontak.html#penawaran">Tanyakan detailnya ke kami <span class="arrow">&rarr;</span></a></p></div>'
      + '<p style="margin-top:2rem"><a class="btn btn-ghost" href="berita.html">Kembali ke daftar berita</a></p>'
      + "</div></section>";

    var related = document.getElementById("relatedArtikel");
    if (related) {
      var lain = ARTIKEL.filter(function (other) { return other.id !== a.id; }).slice(0, 3);
      related.innerHTML = lain.map(cardArtikel).join("");
    }
  }

  /* ---------- FAQ ---------- */

  function initFaq() {
    document.querySelectorAll(".faq-item").forEach(function (item) {
      var q = item.querySelector(".faq-q");
      if (!q) return;
      q.addEventListener("click", function () {
        var open = item.classList.contains("open");
        item.classList.toggle("open", !open);
        q.setAttribute("aria-expanded", open ? "false" : "true");
      });
    });
  }

  /* ---------- form permintaan penawaran ---------- */

  function fieldNilai(form, name) {
    var el = form.elements[name];
    return el ? String(el.value).trim() : "";
  }

  function susunPesan(form) {
    var baris = [
      "Permintaan Penawaran — Prasada Bina",
      "",
      "Penanggung jawab : " + fieldNilai(form, "nama"),
      "Instansi : " + fieldNilai(form, "instansi"),
      "Surel : " + fieldNilai(form, "surel"),
      "Telepon : " + (fieldNilai(form, "telepon") || "—"),
      "Sektor : " + fieldNilai(form, "sektor"),
      "Model kerja sama : " + fieldNilai(form, "model"),
      "Lokasi : " + (fieldNilai(form, "lokasi") || "—"),
      "Target mulai : " + (fieldNilai(form, "mulai") || "—"),
      "Perkiraan anggaran : " + fieldNilai(form, "nilai"),
      "Dokumen teknis : " + fieldNilai(form, "gambar"),
      "",
      "Lingkup pekerjaan:",
      fieldNilai(form, "lingkup") || "—",
      "",
      "Catatan tambahan:",
      fieldNilai(form, "catatan") || "—"
    ];
    return baris.join("\n");
  }

  function initRfq() {
    var form = document.getElementById("rfqForm");
    var preview = document.getElementById("waPreview");
    var status = document.getElementById("formStatus");
    var mail = document.getElementById("rfqMail");
    if (!form || !preview) return;

    function perbarui() {
      var pesan = susunPesan(form);
      preview.textContent = pesan;
      if (mail) {
        mail.href = "mailto:business.development@prasada-bina.example.com"
          + "?subject=" + encodeURIComponent("Permintaan Penawaran — " + (fieldNilai(form, "instansi") || "calon pemberi kerja"))
          + "&body=" + encodeURIComponent(pesan);
      }
    }

    form.addEventListener("input", perbarui);
    form.addEventListener("change", perbarui);
    perbarui();

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var wajib = ["nama", "instansi", "surel", "lingkup"];
      var kosong = wajib.filter(function (key) { return !fieldNilai(form, key); });
      if (kosong.length) {
        if (status) status.textContent = "Lengkapi dulu: " + kosong.join(", ");
        var el = form.elements[kosong[0]];
        if (el) el.focus();
        return;
      }
      var email = fieldNilai(form, "surel");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        if (status) status.textContent = "Format surel belum benar";
        form.elements.surel.focus();
        return;
      }
      if (status) status.textContent = "Pesan tersusun — WhatsApp dibuka di tab baru";
      window.open(waHref(susunPesan(form)), "_blank", "noopener");
    });
  }

  /* ---------- tautan WhatsApp dan kemiringan kartu ---------- */

  function initWaLinks() {
    document.querySelectorAll("[data-wa-message]").forEach(function (anchor) {
      anchor.href = waHref(anchor.getAttribute("data-wa-message"));
    });
  }

  function initTilt() {
    if (reduceMotion()) return;
    var kartu = document.querySelectorAll(".p-card, .hero-plate");
    kartu.forEach(function (card) {
      card.addEventListener("pointermove", function (event) {
        var kotak = card.getBoundingClientRect();
        var x = (event.clientX - kotak.left) / kotak.width - 0.5;
        var y = (event.clientY - kotak.top) / kotak.height - 0.5;
        card.style.transform = "perspective(900px) rotateX(" + (-y * 2.4).toFixed(2) + "deg) rotateY(" + (x * 2.4).toFixed(2) + "deg)";
      });
      card.addEventListener("pointerleave", function () {
        card.style.transform = "";
      });
    });
  }

  /* ---------- mulai ---------- */

  function boot() {
    initTheme();
    initScroll();
    initNav();
    renderBoard();
    initFeatured();
    initCatalog();
    initDetail();
    initMethod();
    initQuotes();
    initJournal();
    initArticle();
    initFaq();
    initRfq();
    initWaLinks();
    initTilt();
    initCountup();
    initMeters();
    initChart();
    initAccordion();
    initReveal();
    initStagger();

    var year = document.getElementById("year");
    if (year) year.textContent = String(new Date().getFullYear());
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
