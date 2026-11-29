// Konfigurasi merek & tampilan satu instalasi (satu file per klien).
// Dibaca sekali saat modul dimuat: mengubah site.config.json butuh restart server.
// File ini TIDAK boleh memuat rahasia (kunci pembayaran tetap di .env) karena
// isinya dikirim apa adanya lewat GET /api/site.

const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, 'site.config.json');

// Batas panjang satu teks beranda, sama dengan yang dipakai Builder Premium.
const CONTENT_MAX = 300;

// Nilai default = tampilan demo saat ini, jadi config kosong tidak mengubah UI.
const DEFAULTS = {
  brand: {
    name: 'Mizu Café',
    shortName: 'Mizu',
    posName: 'Mizu POS',
    kitchenName: 'Mizu Kitchen',
    description:
      'Temukan menu favoritmu, pilih dari meja, lalu biarkan kami menyiapkannya untukmu.',
    logo: '',
    favicon: '',
  },
  contact: { phone: '', address: '', hours: '10.00 — 22.00' },
  // Teks halaman pelanggan. Nilainya boleh memakai token {name}, {shortName},
  // {description}, {hours}, {phone}, {address}, {year}; frontend/assets/js/site.js
  // yang mengisi token saat halaman dimuat. Renderer JavaScript menyumbang token
  // sendiri lewat MizuSite.text(key, fallback, { product, table, quantity }).
  content: {
    hero: {
      eyebrow: '{name} · Dine-in & Takeaway',
      title: 'Pesan yang kamu suka,',
      titleAccent: 'tanpa menunggu lama.',
      subtitle:
        'Temukan menu favoritmu, pilih langsung dari meja, lalu biarkan kami menyiapkannya untukmu.',
      buttonPrimary: 'Lihat Menu',
      buttonSecondary: 'Pesanan Saya',
      metaOpen: 'Buka hari ini · {hours}',
      metaMode: 'Dine-in & Takeaway',
      figureCaption: 'Dari dapur {shortName}',
    },
    featured: {
      eyebrow: 'Signature',
      title: 'Yang sering kembali dipesan',
      subtitle: 'Beberapa menu yang paling sering dipilih pelanggan kami.',
      link: 'Lihat semua menu →',
    },
    categories: {
      eyebrow: 'Kategori',
      title: 'Sedang ingin apa?',
      subtitle: 'Pilih sesuai suasana hati kamu hari ini.',
    },
    why: {
      eyebrow: 'Mengapa {shortName}',
      title: 'Kenapa pesan dari sini?',
      subtitle: 'Bukan sekadar aplikasi order — ini cara baru menikmati waktu makanmu.',
      items: [
        {
          title: 'Pesan langsung dari meja',
          text: 'Tidak perlu memanggil pelayan atau antre di kasir. Scan, pilih, selesai.',
        },
        {
          title: 'Menu selalu terlihat jelas',
          text: 'Harga, ketersediaan, dan deskripsi lengkap. Tidak ada kejutan saat tagihan datang.',
        },
        {
          title: 'Tanpa perlu antre',
          text: 'Pesananmu langsung masuk ke dapur. Waktu makanmu tidak terbuang untuk menunggu giliran.',
        },
        {
          title: 'Status pesanan terpantau',
          text: 'Dari disiapkan sampai siap diantar — kamu selalu tahu pesananmu sudah sampai mana.',
        },
      ],
    },
    cta: {
      title: 'Sudah tahu mau pesan apa?',
      subtitle: 'Yuk, lihat menunya. Tambahkan ke keranjang, dan kami siapkan untukmu.',
      button: 'Mulai Pesan',
    },
    footer: { hours: 'Buka setiap hari · {hours}', copyright: '© {year} {name}' },
    // Materi blok per rupa (gaya-blok.js): hanya dirender pada rupa statis.
    // Judul dan catatan boleh disuai di builder; label dipakai kedua rupa
    // karena isinya angka nyata dari server, bukan teks per gaya.
    blok: {
      harmoni: {
        judul: 'Yang berjalan hari ini',
        catatan: {
          pelanggan: 'Angka di bawah ini dihitung dari menu yang benar-benar tersedia saat ini.',
          kasir: 'Ringkasan yang lahir dari transaksi tercatat hari ini — bukan target, bukan taksiran.',
          dapur: 'Kondisi antrean saat ini, dihitung langsung dari pesanan yang sedang tayang.',
          pramusaji: 'Pekerjaan yang menunggu sentuhanmu, apa adanya sekarang.',
          admin: 'Potret tim apa adanya, dihitung dari daftar akun yang tersimpan.',
        },
      },
      profesional: {
        judul: 'Ringkasan operasional',
        catatan: {
          pelanggan: 'Seluruh angka dihitung langsung dari data server saat halaman dimuat.',
          kasir: 'Semua nilai berasal dari transaksi tercatat pada rentang hari ini.',
          dapur: 'Status antrean dihitung ulang setiap kali data dimuat.',
          pramusaji: 'Antrean, tagihan, dan meja mengikuti data server terbaru.',
          admin: 'Cakupan tim dihitung dari daftar akun aktif pada panel ini.',
        },
      },
      label: {
        pelanggan: {
          menu: 'Menu tersedia',
          kategori: 'Kategori',
          termurah: 'Harga mulai dari',
          jam: 'Jam buka',
        },
        kasir: {
          meja: 'Meja terpakai hari ini',
          jamSibuk: 'Jam tersibuk',
          terjual: 'Porsi terjual',
          rata: 'Nilai rata-rata pesanan',
        },
        dapur: {
          antrean: 'Pesanan dalam antrean',
          porsi: 'Porsi sedang dikerjakan',
          terlama: 'Antrean terlama',
          siap: 'Siap diantar',
        },
        pramusaji: {
          siap: 'Pesanan menunggu diantar',
          tagihan: 'Tagihan diminta tamu',
          mejaAktif: 'Meja dengan pesanan berjalan',
          menu: 'Menu tampil di layar',
        },
        admin: {
          akun: 'Total akun staf',
          akunAktif: 'Akun aktif',
          kasirAktif: 'Kasir aktif',
          pramusajiAktif: 'Pramusaji aktif',
        },
      },
    },
    // Navbar atas dan navigasi bawah mobile, dipakai semua halaman pelanggan.
    nav: {
      mainLabel: 'Navigasi utama',
      bottomLabel: 'Navigasi bawah',
      homeLink: 'Beranda',
      menuLink: 'Menu',
      ordersLink: 'Pesanan',
      cartLink: 'Keranjang',
      cartLabel: 'Keranjang belanja',
      statusLink: 'Status Pesanan',
    },
    common: {
      addedFeedback: '✓ Ditambahkan',
      soldOut: 'Habis',
      backToMenu: 'Kembali ke Menu',
    },
    menu: {
      pageTitle: 'Menu — {name}',
      pageDescription: 'Jelajahi menu makanan dan minuman {name}. Pesan langsung dari meja.',
      eyebrow: 'Menu · {name}',
      title: 'Menu Kami',
      subtitle: 'Semua yang tersedia hari ini, siap dipesan.',
      searchLabel: 'Cari menu',
      searchPlaceholder: 'Cari menu favoritmu...',
      filterLabel: 'Filter kategori',
      allTab: 'Semua',
      favoritesTab: 'Favorit',
      emptyFavoritesTitle: 'Belum ada menu favorit',
      emptyFavoritesText: 'Tekan ikon hati pada menu untuk menambahkan ke daftar favorit.',
      emptySearchTitle: 'Belum menemukan yang kamu cari',
      emptySearchText: 'Yuk coba kata kunci lain atau lihat semua menu.',
      resetButton: 'Lihat Semua Menu',
      errorTitle: 'Menu sedang sulit dimuat',
      errorText: 'Periksa koneksi lalu coba lagi.',
      retryButton: 'Coba Lagi',
      detailButton: 'Detail',
      addButton: '+ Tambah',
      favoriteAddLabel: 'Tambah ke favorit',
      favoriteRemoveLabel: 'Hapus dari favorit',
      favoriteAdded: 'Ditambahkan ke favorit: {product}',
      favoriteRemoved: 'Dihapus dari favorit: {product}',
      addedToCart: '{product} ditambahkan ke keranjang',
      tableDetected: 'Dine In: Meja {table} terdeteksi.',
    },
    cart: {
      pageTitle: 'Pesanan Kamu — {name}',
      pageDescription: 'Periksa pesananmu sebelum lanjut ke checkout.',
      backLink: 'Lanjut Pilih Menu',
      eyebrow: 'Keranjang',
      title: 'Pesanan Kamu',
      countSuffix: 'item',
      emptyTitle: 'Pesananmu masih kosong.',
      emptyText: 'Pilih sesuatu dari menu, siapa tahu ada yang bikin kamu berubah pikiran.',
      emptyButton: 'Lihat Menu',
      summaryLabel: 'Ringkasan pesanan',
      summaryTitle: 'Ringkasan Pesanan',
      subtotal: 'Subtotal',
      fee: 'Biaya layanan',
      total: 'Total',
      checkoutButton: 'Lanjut ke Checkout',
      note: 'Pembayaran dilakukan setelah pesanan dikonfirmasi.',
      unitSuffix: '/ item',
      removeButton: 'Hapus',
      removeLabel: 'Hapus {product} dari pesanan',
      qtyMinusLabel: 'Kurangi quantity {product}',
      qtyPlusLabel: 'Tambah quantity {product}',
      removeDialogTitle: 'Hapus menu ini dari pesanan?',
      removeDialogSuffix: 'akan dikeluarkan dari keranjang.',
      cancel: 'Batal',
      confirm: 'Hapus',
      removedToast: 'Item dihapus dari pesanan',
    },
    product: {
      pageTitle: 'Detail Menu — {name}',
      pageDescription: 'Lihat detail menu dan tambahkan ke keranjang.',
      loading: 'Sebentar, kami sedang menyiapkan menunya...',
      notFound: 'Produk tidak ditemukan.',
      notFoundText: 'Menu yang kamu cari mungkin sudah tidak tersedia.',
      categoryFallback: 'Menu',
      stockLabel: 'Stok',
      statusLabel: 'Status',
      available: 'Siap dipesan',
      soldOutButton: 'Habis — Tidak Tersedia',
      extraOne: 'Disajikan hangat',
      extraTwo: 'Estimasi penyajian 10–15 menit',
      qtyLabel: 'Jumlah',
      qtyMinusLabel: 'Kurangi jumlah',
      qtyPlusLabel: 'Tambah jumlah',
      addButton: 'Tambah ke Keranjang',
      addedToCart: '{quantity}× {product} ditambahkan ke keranjang',
    },
    checkout: {
      pageTitle: 'Checkout — {name}',
      pageDescription: 'Lengkapi data pesananmu dan periksa sebelum dikirim.',
      backLink: 'Kembali ke Pesanan',
      eyebrow: 'Checkout · Langkah 1 dari 2',
      title: 'Checkout',
      subtitle: 'Lengkapi data di bawah, lalu periksa kembali pesananmu.',
      youTitle: 'Informasi Kamu',
      nameLabel: 'Nama',
      namePlaceholder: 'Nama kamu',
      phoneLabel: 'Nomor WhatsApp',
      phonePlaceholder: '08xxxxxxxxxx',
      typeTitle: 'Tipe Pesanan',
      typeGroupLabel: 'Tipe pesanan',
      dineIn: 'Makan di tempat',
      dineInDesc: 'Pesanan diantar ke mejamu',
      takeaway: 'Bawa pulang',
      takeawayDesc: 'Ambil di kasir setelah siap',
      tableLabel: 'Nomor Meja',
      tablePlaceholder: 'Contoh: 07',
      noteTitle: 'Catatan',
      noteOptional: '(opsional)',
      noteLabel: 'Ada permintaan khusus?',
      notePlaceholder: 'Contoh: tanpa es, saus dipisah, atau lainnya...',
      paymentTitle: 'Pembayaran',
      paymentGroupLabel: 'Metode pembayaran',
      cash: 'Bayar di Kasir',
      cashDesc: 'Bayar setelah pesanan siap.',
      cashDineIn: 'Bayar setelah pesanan sampai di meja.',
      cashTakeaway: 'Bayar saat mengambil pesanan di kasir.',
      qris: 'QRIS / E-Wallet / Transfer Bank',
      qrisDesc:
        'Bayar online melalui halaman pembayaran aman (QRIS, SeaBank, e-wallet, atau kartu bila tersedia). Nominal mengikuti total tagihan.',
      demoNotice: 'Metode pembayaran ini masih dalam mode demo.',
      demoNoticeLive:
        'Pembayaran online aktif. Setelah checkout kamu diarahkan ke halaman pembayaran aman; nominal mengikuti total tagihan.',
      demoNoticePending:
        'Pembayaran online belum dikonfigurasi di server. Pilih bayar di kasir atau hubungi petugas.',
      checkButton: 'Periksa Pesanan',
      reviewEyebrow: 'Langkah 2 dari 2',
      reviewTitle: 'Periksa Pesananmu',
      reviewSubtitle: 'Pastikan semuanya sudah sesuai sebelum melanjutkan.',
      reviewName: 'Nama',
      reviewPhone: 'WhatsApp',
      reviewType: 'Tipe pesanan',
      labelTable: 'Meja',
      labelPickup: 'Pengambilan',
      reviewPayment: 'Pembayaran',
      reviewNote: 'Catatan',
      tableValue: 'Meja {table}',
      pickupValue: 'Ambil di kasir setelah siap',
      paymentValue: '{payment} — {detail}',
      itemsTitle: 'Item Pesanan',
      itemLine: '{product} × {quantity}',
      backEdit: 'Kembali Edit',
      confirmButton: 'Lanjutkan Pesanan',
      sendingButton: 'Mengirim Pesanan...',
      emptyTitle: 'Belum ada yang bisa di-checkout.',
      emptyText: 'Keranjangmu masih kosong. Pilih menu dulu, ya.',
      emptyButton: 'Lihat Menu',
      qrBadge: '✓ Terisi otomatis dari scan QR Meja {table}',
      errName: 'Nama belum diisi.',
      errPhone: 'Nomor WhatsApp belum diisi.',
      errPhoneFormat: 'Format nomor WhatsApp belum sesuai. Contoh: 081234567890',
      errType: 'Pilih tipe pesanan terlebih dahulu.',
      errTable: 'Nomor meja belum diisi.',
      errPayment: 'Pilih metode pembayaran.',
      submitError: 'Pesanan belum berhasil dikirim. Coba lagi sebentar.',
      removedItems: '{items} sudah tidak tersedia dan dikeluarkan dari pesanan.',
      priceUpdated: 'Harga diperbarui untuk: {items}.',
      allGone: 'Semua item di pesananmu sudah tidak tersedia. Silakan pilih menu lain.',
    },
    // Daftar pesanan milik perangkat ini (customer/orders.html).
    orders: {
      pageTitle: '{name} — Pesanan Saya',
      title: 'Pesanan Saya',
      subtitle: 'Pesanan yang dibuat dari perangkat ini, diperbarui dari status terbaru.',
      activeTitle: 'Pesanan Aktif',
      historyTitle: 'Riwayat Selesai',
      emptyTitle: 'Belum Ada Pesanan',
      emptyText: 'Kamu belum memiliki pesanan aktif maupun riwayat pesanan di perangkat ini.',
      emptyButton: 'Mulai Pesan',
      statusPending: 'Menunggu Konfirmasi',
      statusConfirmed: 'Dikonfirmasi',
      statusPreparing: 'Sedang Dimasak',
      statusReady: 'Siap Disajikan',
      statusServed: 'Sudah Diantar',
      statusCompleted: 'Selesai',
      statusCancelled: 'Dibatalkan',
      badgeDineIn: 'Dine In',
      badgeTakeaway: 'Take Away',
      badgeDelivery: 'Delivery',
      tableValue: 'Meja {table}',
      itemLine: '{product} x{quantity}',
      noItems: 'Tidak ada item.',
      statusButton: 'Lihat Status',
      reorderButton: 'Pesan Lagi',
      reorderBusy: 'Menambahkan…',
      reorderAllGone: 'Semua item pada pesanan ini sudah tidak tersedia.',
      reorderPartial: '{count} item ditambahkan. Tidak tersedia: {items}',
      reorderDone: 'Pesanan ditambahkan ke keranjang dengan harga terkini.',
      reorderFailed: 'Gagal memuat menu untuk pesan lagi.',
    },
    // Pantau satu pesanan (customer/order-status.html, seluruh isinya dirender JavaScript).
    orderStatus: {
      pageTitle: 'Status Pesanan — {name}',
      pageDescription: 'Pantau status pesananmu di {name}.',
      loading: 'Memuat pesanan...',
      notFoundTitle: 'Pesanan tidak ditemukan.',
      notFoundText: 'Periksa kembali kode pesananmu, atau hubungi kasir jika butuh bantuan.',
      menuButton: 'Lihat Menu',
      loadErrorTitle: 'Status pesanan belum bisa dimuat.',
      loadErrorText: 'Periksa koneksi lalu coba lagi.',
      retryButton: 'Coba Lagi',
      statusPending: 'Menunggu Konfirmasi',
      statusConfirmed: 'Dikonfirmasi',
      statusPreparing: 'Sedang Disiapkan',
      statusReady: 'Siap',
      statusServed: 'Sudah Diantar',
      statusCompleted: 'Selesai',
      statusCancelled: 'Dibatalkan',
      stepReceived: 'Pesanan diterima',
      stepProcessing: 'Sedang diproses',
      stepPreparing: 'Sedang disiapkan',
      stepReady: 'Siap',
      stepCompleted: 'Selesai',
      pendingHead: 'Pesanan sedang menunggu konfirmasi.',
      pendingSub: 'Kami akan segera memeriksa pesananmu.',
      confirmedHead: 'Pesanan telah dikonfirmasi.',
      confirmedSub: 'Pesananmu masuk ke antrean dapur.',
      preparingHead: 'Pesanan sedang disiapkan.',
      preparingSub: 'Dapur sedang menyiapkan pesananmu.',
      readyHead: 'Pesanan sudah siap!',
      readyDineInSub:
        'Silakan nikmati pesanan Anda. Pramusaji akan mengantarkannya ke meja, dan tagihan bisa Anda minta dari halaman ini bila sudah selesai.',
      readyTakeawayHead: 'Pesanan sudah siap diambil!',
      readyTakeawaySub: 'Silakan ambil pesanan Anda di kasir dengan menunjukkan kode pesanan berikut.',
      readyDeliverySub: 'Pesananmu siap untuk diantar.',
      completedHead: 'Pesanan telah selesai.',
      completedSub: 'Terima kasih telah memesan di {brand}.',
      servedHead: 'Pesanan sudah diantar ke meja Anda.',
      servedSub:
        'Silakan nikmati. Kalau sudah selesai, tekan Minta Tagihan di bawah — pramusaji akan membawakan cetakannya dari kasir.',
      cancelledHead: 'Pesanan dibatalkan.',
      cancelReason: 'Alasan: {reason}',
      typeDineIn: 'Makan di tempat',
      typeTakeaway: 'Bawa pulang',
      typeDelivery: 'Delivery',
      metaStatus: 'Status Pesanan',
      metaType: 'Tipe pesanan',
      metaTable: 'Meja',
      metaTotal: 'Total',
      metaPaymentStatus: 'Status pembayaran',
      metaPickupCode: 'Kode pesanan',
      metaPickupTime: 'Waktu pesanan',
      metaPickupTotal: 'Total pembayaran',
      metaBillRequested: 'Tagihan diminta',
      metaBillConfirmed: 'Dikonfirmasi pramusaji',
      metaBillStatus: 'Status',
      paymentTitle: 'Pembayaran',
      cash: 'Bayar di Kasir',
      qris: 'QRIS / E-Wallet / Transfer Bank',
      cashDineIn: 'Bayar setelah pesanan sampai di meja.',
      cashTakeaway: 'Bayar saat mengambil pesanan di kasir.',
      qrisHint: 'Bayar online melalui halaman pembayaran aman.',
      payUnpaid: 'Belum Dibayar',
      payPending: 'Menunggu Pembayaran',
      payPaid: 'Sudah Dibayar',
      payFailed: 'Pembayaran Gagal',
      pickupTitle: 'Informasi Pengambilan',
      pickupReady: 'Pesanan sudah siap diambil! Silakan ambil pesanan di kasir.',
      pickupWaiting: 'Silakan ambil pesanan di kasir setelah pesanan siap.',
      detailTitle: 'Detail Pesanan',
      itemLine: '{product} × {quantity}',
      againButton: 'Lihat Menu Lagi',
      homeButton: 'Kembali ke Beranda',
      billTitle: 'Tagihan Meja',
      billPaid: 'Pembayaran sudah diterima kasir. Terima kasih sudah memesan di {brand}.',
      billTooEarly: 'Tagihan bisa diminta setelah kasir mengonfirmasi pesanan.',
      billConfirmed: 'Pramusaji sudah mengonfirmasi dan sedang membawa tagihannya ke meja Anda.',
      billRequested: 'Tagihan sudah diterima kasir. Pramusaji akan membawakan cetakannya ke meja Anda.',
      billWaitingWaiter: 'Menunggu pramusaji',
      billTime: 'Pukul {time}',
      billBy: ' oleh {who}',
      billAskHint:
        'Butuh tagihan? Tekan tombol ini dan kasir akan menyiapkan tagihannya; pramusaji yang mengantarkan cetakannya ke meja.',
      billButton: 'Minta Tagihan',
      billBusy: 'Sedang mengirim...',
      billFailed: 'Tagihan belum terkirim. Periksa koneksi lalu coba lagi.',
      copyCode: 'Salin Kode',
      copiedCode: 'Tersalin!',
      connOnline: 'Terhubung — status pesanan diperbarui otomatis.',
      connConnecting: 'Menyambungkan kembali...',
      connOffline:
        'Status pesanan belum dapat diperbarui. Kami akan mencoba menghubungkan kembali secara otomatis.',
      connRetry: 'Coba Hubungkan Kembali',
    },
    // Halaman pembayaran QRIS/Snap (customer/payment.html).
    payment: {
      pageTitle: 'Pembayaran QRIS — {name}',
      pageDescription: 'Halaman pembayaran QRIS pesananmu di {name}.',
      loading: 'Menyiapkan pembayaran...',
      notFoundTitle: 'Pesanan tidak ditemukan.',
      notFoundText: 'Periksa kembali kode pesananmu, atau hubungi kasir jika butuh bantuan.',
      menuButton: 'Lihat Menu',
      createErrorTitle: 'Pembayaran online belum bisa disiapkan.',
      createErrorFallback: 'Coba lagi sebentar atau hubungi kasir.',
      retryButton: 'Coba Lagi',
      statusLink: 'Lihat Status Pesanan',
      liveTitle: 'Pembayaran Online',
      paidSub: 'Terima kasih, pembayaranmu sudah kami terima.',
      liveSub: 'Selesaikan pembayaran untuk pesanan berikut.',
      demoTitle: 'Mode Demo',
      demoTextOne:
        'Pembayaran online (Midtrans) belum dihubungkan ke sistem ini. Pada mode demo tidak ada QR atau tautan bayar yang ditampilkan dan pembayaran belum benar-benar diproses.',
      demoTextTwo:
        'Untuk menyelesaikan pesanan, silakan bayar di kasir atau hubungi petugas. Status pesanan tetap berjalan normal.',
      detailTitle: 'Detail Pembayaran',
      payPending: 'Menunggu Pembayaran',
      payPaid: 'Pembayaran Diterima',
      payFailed: 'Pembayaran Gagal',
      payExpired: 'Transaksi Kedaluwarsa',
      orderUnpaid: 'Belum Dibayar',
      orderPaid: 'Sudah Dibayar',
      metaAmount: 'Nominal',
      metaReference: 'Referensi Transaksi',
      metaMethod: 'Metode',
      metaOrderStatus: 'Status Pembayaran Order',
      metaTime: 'Waktu pesanan',
      methodSnap: 'Pembayaran Online (Snap)',
      cash: 'Bayar di Kasir',
      qris: 'QRIS / E-Wallet / Transfer Bank',
      autoHint:
        'Setelah pembayaran berhasil diverifikasi provider, status di halaman ini akan diperbarui otomatis tanpa perlu memuat ulang.',
      itemLine: '{product} × {quantity}',
      qrWaiting:
        'Menunggu QR dari provider. Bila belum muncul, pastikan konfigurasi provider QRIS di server sudah benar.',
      qrAlt: 'QRIS pembayaran',
      qrPayload: 'Payload QRIS dari provider:',
      qrScan: 'Pindai kode di atas menggunakan aplikasi m-banking atau e-wallet yang mendukung QRIS.',
      snapMissing: 'Halaman pembayaran belum tersedia. Coba muat ulang sebentar lagi atau hubungi kasir.',
      payButton: 'Bayar Sekarang',
      snapHint:
        'Kamu akan diarahkan ke halaman pembayaran Midtrans (QRIS, SeaBank, e-wallet, atau kartu bila aktif). Setelah selesai, kembali ke halaman ini — status dicek otomatis.',
      checkButton: 'Cek Status Pembayaran',
      checkingButton: 'Memeriksa...',
      copyCode: 'Salin Kode',
      copiedCode: 'Tersalin!',
      connOnline: 'Terhubung — status pembayaran diperbarui otomatis.',
      connConnecting: 'Menyambungkan kembali...',
      connOffline:
        'Status pembayaran belum dapat diperbarui. Kami akan mencoba menghubungkan kembali secara otomatis.',
      connRetry: 'Coba Hubungkan Kembali',
    },
    // Halaman hasil pembayaran, sukses maupun gagal (customer/payment-*.html).
    paymentResult: {
      successTitle: 'Hasil Pembayaran — {name}',
      successDescription: 'Hasil pembayaran pesananmu di {name}.',
      failedTitle: 'Pembayaran Tidak Berhasil — {name}',
      failedDescription: 'Status pembayaran pesananmu di {name}.',
      loading: 'Memeriksa pembayaran...',
      paidTitle: 'Pembayaran Berhasil',
      paidText:
        'Pembayaran untuk pesanan {code} sudah diterima. Tunjukkan kode pesanan ini ke kasir bila diperlukan.',
      failedHead: 'Pembayaran Tidak Berhasil',
      failedText:
        'Transaksi tidak berhasil atau sudah kedaluwarsa. Tidak ada pembayaran yang tercatat untuk pesanan ini.',
      checkingTitle: 'Memeriksa Pembayaran...',
      unconfirmedTitle: 'Pembayaran Belum Terkonfirmasi',
      checkingText: 'Kami sedang mencocokkan pembayaranmu dengan penyedia pembayaran.',
      unconfirmedText:
        'Kami belum menerima konfirmasi pembayaran. Bila kamu sudah membayar, tunggu beberapa detik lalu periksa lagi.',
      pendingTitle: 'Pembayaran Belum Selesai',
      pendingText:
        'Pembayaran belum diselesaikan atau dibatalkan di halaman pembayaran. Pesananmu tetap tersimpan dan bisa dibayar ulang.',
      demoText:
        'Pembayaran online (Midtrans) belum dihubungkan ke sistem ini. Status di atas berasal dari data pesanan di server; pembayaran online belum benar-benar diproses.',
      detailTitle: 'Rincian Pembayaran',
      metaCode: 'Kode pesanan',
      metaAmount: 'Nominal',
      metaMethod: 'Metode',
      metaReference: 'Referensi',
      metaPayStatus: 'Status pembayaran',
      metaTime: 'Waktu pesanan',
      methodMidtrans: 'Pembayaran Online (Midtrans)',
      retryPay: 'Coba Bayar Lagi',
    },
    staff: {
      nav: {
        "operasional": "Operasional",
        "dashboard": "Dashboard",
        "pesanan": "Pesanan",
        "manajemen": "Manajemen",
        "produk": "Produk",
        "meja": "Meja",
        "dapur": "Dapur",
        "admin": "Admin",
        "riwayat": "Riwayat",
        "pengaturan": "Pengaturan",
      },
      "masuk": {
        "masukKeRuangKerja": "Masuk ke ruang kerja",
        "gunakanAkunYangDiberikan": "Gunakan akun yang diberikan administrator. Sesi berakhir otomatis setelah tidak aktif.",
        "namaPengguna": "Nama pengguna",
        "kataSandi": "Kata sandi",
        "lupaPasswordAtauButuh": "Lupa password atau butuh akun baru? Hubungi administrator sistem.",
        "kembaliKeHalamanPelanggan": "Kembali ke halaman pelanggan",
        "berhasilMasuk": "Berhasil masuk…"
      },
      "dasborKasir": {
        "dashboardKasir": "Dashboard Kasir",
        "selamatDatangKembaliPantau": "Selamat datang kembali — pantau pesanan dan aktivitas restoran hari ini.",
        "pendapatanHariIni": "Pendapatan Hari Ini",
        "totalPesanan": "Total Pesanan",
        "dalamProsesDapur": "Dalam Proses Dapur",
        "siapDisajikan": "Siap Disajikan",
        "siapAntarAmbil": "Siap antar / ambil",
        "selesaiHariIni": "Selesai Hari Ini",
        "hariIniWib": "Hari Ini (WIB)",
        "totalFilter": "Total Filter",
        "sesuaiTabFilter": "sesuai tab filter",
        "menungguKonfirmasi": "menunggu konfirmasi",
        "siapDisajikan2": "siap disajikan",
        "masihDiDaftarIni": "masih di daftar ini",
        "tombol": "Tombol",
        "hapusPesananYangSudah": "Hapus pesanan yang sudah selesai",
        "hanyaMengeluarkanPesanan": "hanya mengeluarkan pesanan",
        "completed": "Completed",
        "dan": "dan",
        "cancelled": "Cancelled",
        "dariDaftarAktifIni": "dari daftar aktif ini. Data pesanan, item, dan pembayarannya tidak dihapus — semuanya tetap bisa dibuka di",
        "riwayat2": "Riwayat",
        "meja": "Meja",
        "tagihanDiminta": "Tagihan diminta",
        "terima": "Terima",
        "detail": "Detail",
        "hapusDariDaftar": "Hapus dari daftar",
        "memproses": "Memproses…",
        "belumAdaPesanan": "Belum ada pesanan",
        "atau": "atau",
        "tutup": "Tutup",
        "completed2": "Completed:",
        "cancelled2": "Cancelled:",
        "batal": "Batal",
        "dataPesananBelumDapat": "Data pesanan belum dapat dimuat.",
        "periksaKoneksiDanCoba": "Periksa koneksi dan coba lagi.",
        "cobaLagi": "Coba Lagi",
        "order": "Order",
        "customer": "Customer",
        "tipe": "Tipe",
        "item": "Item",
        "total": "Total",
        "status": "Status",
        "waktu": "Waktu",
        "aksi": "Aksi",
        "shiftBelumBuka": "Shift: Belum Buka",
        "kelolaShiftKasirSedang": "Kelola Shift Kasir (Sedang Aktif)",
        "memuatMetrikPenjualanShift": "Memuat metrik penjualan shift terkini…",
        "kasir": "Kasir:",
        "mulai": "Mulai:",
        "totalPesanan2": "Total Pesanan:",
        "pesananSelesai": "Pesanan Selesai:",
        "pesananBatal": "Pesanan Batal:",
        "totalOmzet": "Total Omzet:",
        "konfirmasiTutupShift": "Konfirmasi Tutup Shift",
        "menutup": "Menutup…",
        "mulaiSesiShiftKasir": "Mulai Sesi Shift Kasir",
        "bukaSesiShiftBaru": "Buka sesi shift baru untuk mencatat transaksi dan omzet hari ini.",
        "mulaiShift": "Mulai Shift",
        "membuka": "Membuka…",
        "belumAdaDataPenjualan": "Belum ada data penjualan yang cukup."
      },
      "detailPesanan": {
        "detailPesanan2": "Detail Pesanan",
        "kelolaStatusDanPembayaran": "Kelola status dan pembayaran pesanan.",
        "batalkanPesananIni": "Batalkan pesanan ini?",
        "pesananYangSudahDibatalkan": "Pesanan yang sudah dibatalkan tidak dapat dikembalikan melalui kasir.",
        "cetakApaUntukPesanan": "Cetak apa untuk pesanan ini?",
        "meja": "Meja",
        "catatanPelanggan": "Catatan Pelanggan",
        "item": "Item",
        "jumlah": "Jumlah",
        "subtotal": "Subtotal",
        "biayaLayanan": "Biaya layanan",
        "total": "Total",
        "orderDibatalkan": "Order Dibatalkan",
        "pesananIniTelahDibatalkan": "Pesanan ini telah dibatalkan.",
        "statusSaatIni": "Status saat ini",
        "pesananSudahSampaiKe": "Pesanan sudah sampai ke meja",
        "updateStatus": "Update Status",
        "batalkan": "Batalkan",
        "cetak": "Cetak",
        "tagihanBelumDiminta": "Tagihan: belum diminta",
        "metodePembayaran2": "Metode Pembayaran",
        "memuatInfoTransaksiQris": "Memuat info transaksi QRIS…",
        "tandaiSudahDibayar": "Tandai Sudah Dibayar",
        "gunakanTombolIniHanya": "Gunakan tombol ini hanya bila pembayaran QRIS sudah terverifikasi (via provider atau secara manual). Jangan menandai dibayar tanpa verifikasi.",
        "infoTransaksiQrisBelum": "Info transaksi QRIS belum tersedia.",
        "transaksiQrisBelumDibuat": "Transaksi QRIS belum dibuat untuk pesanan ini.",
        "transaksiQris": "Transaksi QRIS",
        "qrisBelumTerhubungKe": "QRIS belum terhubung ke provider resmi. Tidak ada pembayaran otomatis; verifikasi dilakukan manual oleh kasir.",
        "statusPembayaranDiperbaruiOtomatis": "Status pembayaran diperbarui otomatis dari provider QRIS resmi.",
        "memuatPesanan": "Memuat pesanan…",
        "mengambilDataPesananDari": "Mengambil data pesanan dari server.",
        "pesananTidakDitemukan": "Pesanan tidak ditemukan.",
        "idPesananTidakValid": "ID pesanan tidak valid atau sudah dihapus.",
        "kembaliKePesanan": "Kembali ke Pesanan",
        "dataPesananBelumDapat": "Data pesanan belum dapat dimuat.",
        "periksaKoneksiDanCoba": "Periksa koneksi dan coba lagi.",
        "cobaLagi": "Coba Lagi",
        "memproses": "Memproses…",
        "membatalkan": "Membatalkan…",
        "batalkanPesanan": "Batalkan Pesanan"
      },
      "menuPos": {
        "manajemenMenu": "Manajemen Menu",
        "kelolaProdukHargaDan": "Kelola produk, harga, dan ketersediaan menu.",
        "totalMenu": "Total Menu",
        "semuaProduk": "semua produk",
        "dapatDipesan": "dapat dipesan",
        "disembunyikanDariOrder": "disembunyikan dari order",
        "kategori": "Kategori",
        "jenisMenu": "jenis menu",
        "namaMenu": "Nama menu *",
        "kategori2": "Kategori *",
        "hargaRp": "Harga (Rp) *",
        "stok": "Stok",
        "urlGambar": "URL gambar",
        "deskripsi": "Deskripsi",
        "tersediaUntukDipesan": "Tersedia untuk dipesan",
        "hapusMenuIni": "Hapus menu ini?",
        "belumAdaMenuYang": "Belum ada menu yang cocok",
        "gagalMemuatDataMenu": "Gagal memuat data menu",
        "periksaKoneksiLaluCoba": "Periksa koneksi lalu coba lagi.",
        "cobaLagi": "Coba Lagi",
        "edit": "Edit",
        "hapus": "Hapus",
        "foto": "Foto",
        "menu": "Menu",
        "harga": "Harga",
        "ketersediaan": "Ketersediaan",
        "aksi": "Aksi",
        "menyimpan": "Menyimpan…",
        "menghapus": "Menghapus…"
      },
      "tataMeja": {
        "tataMeja2": "Tata Meja",
        "pantauStatusMejaDan": "Pantau status meja dan pesanan dine-in yang sedang berjalan.",
        "totalMeja": "Total Meja",
        "terdaftar": "terdaftar",
        "siapDipakai": "siap dipakai",
        "sedangDipakai": "sedang dipakai",
        "dipesan": "dipesan",
        "belumSiap": "belum siap",
        "nomorMeja": "Nomor meja *",
        "status": "Status",
        "hapusMejaIni": "Hapus meja ini?",
        "tandaiMejaTersedia": "Tandai meja tersedia?",
        "scanUntukMemesanLangsung": "Scan untuk memesan langsung dari meja.",
        "tambahMeja": "Tambah Meja",
        "dataBelumDapatDimuat": "Data belum dapat dimuat",
        "periksaKoneksiLaluCoba": "Periksa koneksi lalu coba lagi.",
        "cobaLagi": "Coba Lagi",
        "meja": "Meja",
        "lihatPesanan": "Lihat Pesanan",
        "bukaPesanan": "Buka Pesanan",
        "lihatOrder": "Lihat Order",
        "tandaiTersedia": "Tandai Tersedia",
        "qrMeja": "QR Meja",
        "edit": "Edit",
        "hapus": "Hapus",
        "qrCodeMeja": "QR Code — Meja",
        "memproses": "Memproses…",
        "menyimpan": "Menyimpan…",
        "menghapus": "Menghapus…"
      },
      "aturanSistem": {
        "pengaturanSistem": "Pengaturan Sistem",
        "konfigurasiRestoranMetodePemesanan": "Konfigurasi restoran, metode pemesanan, dan preferensi kerja kasir.",
        "bersamaSemuaKasir": "Bersama (Semua Kasir)",
        "pengaturanIniTersimpanDi": "Pengaturan ini tersimpan di server dan berlaku untuk seluruh perangkat kasir serta struk pelanggan.",
        "namaRestoranKafe": "Nama Restoran / Kafe *",
        "nomorTelepon": "Nomor Telepon",
        "alamatLengkap": "Alamat Lengkap",
        "jamOperasional": "Jam Operasional",
        "aktifkanAtauNonaktifkanSaluran": "Aktifkan atau nonaktifkan saluran pemesanan yang tersedia untuk pelanggan.",
        "dineInMakanDi": "Dine In (Makan di Tempat)",
        "pelangganDapatMemesanUntuk": "Pelanggan dapat memesan untuk nomor meja tertentu.",
        "takeAwayBungkusBawa": "Take Away (Bungkus / Bawa Pulang)",
        "pelangganMengambilPesananDi": "Pelanggan mengambil pesanan di konter kasir tanpa meja.",
        "deliveryPesanAntar": "Delivery (Pesan Antar)",
        "pemesananDenganAlamatTujuan": "Pemesanan dengan alamat tujuan antar (opsional).",
        "lokalPerangkatIni": "Lokal Perangkat Ini",
        "pengaturanIniKhususUntuk": "Pengaturan ini khusus untuk browser di komputer/tablet kasir ini saja.",
        "notifikasiPesananBaru": "Notifikasi Pesanan Baru",
        "munculkanToastHighlightLayar": "Munculkan toast & highlight layar saat ada pesanan baru masuk via Socket.IO.",
        "suaraNotifikasiAudioChime": "Suara Notifikasi (Audio Chime)",
        "bunyikanNadaSingkatSaat": "Bunyikan nada singkat saat pesanan baru tiba. Default nonaktif.",
        "aturKepadatanAntarmukaTabel": "Atur kepadatan antarmuka tabel pesanan agar nyaman di monitor atau tablet Anda.",
        "kerapatanTampilanDensity": "Kerapatan Tampilan (Density)",
        "statusServer": "Status Server",
        "bayarDiKasirTunai": "Bayar di Kasir (Tunai / EDC Manual)",
        "kasirMenerimaPembayaranLangsung": "Kasir menerima pembayaran langsung dan menandai \"Paid\" di sistem POS.",
        "aktif": "Aktif",
        "qrisOtomatis": "QRIS Otomatis",
        "aktifGatewayResmi": "Aktif (Gateway Resmi)",
        "kredensialProviderQrisResmi": "Kredensial provider QRIS resmi terverifikasi dan aktif di server.",
        "modeDemo": "Mode Demo",
        "sistemBerjalanDalamMode": "Sistem berjalan dalam mode simulasi/demo tanpa payment gateway live. QR tidak palsu dan pesanan diverifikasi manual oleh kasir.",
        "belumDikonfigurasi": "Belum Dikonfigurasi",
        "kredensialProviderQrisBelum": "Kredensial provider QRIS belum diatur di file .env backend.",
        "menyimpan": "Menyimpan…"
      },
      "riwayatPos": {
        "riwayatPesanan": "Riwayat Pesanan",
        "telusuriPesananYangSudah": "Telusuri pesanan yang sudah selesai atau dibatalkan.",
        "dari": "Dari",
        "sampai": "Sampai",
        "belumAdaData": "Belum ada data",
        "tidakAdaPesananSelesai": "Tidak ada pesanan selesai/batal yang cocok dengan filter ini.",
        "dataBelumDapatDimuat": "Data belum dapat dimuat",
        "periksaKoneksiLaluCoba": "Periksa koneksi lalu coba lagi.",
        "cobaLagi": "Coba Lagi",
        "meja": "Meja",
        "lihat": "Lihat",
        "kode": "Kode",
        "customer": "Customer",
        "tipe": "Tipe",
        "items": "Items",
        "total": "Total",
        "pembayaran": "Pembayaran",
        "status": "Status",
        "dibuat": "Dibuat",
        "aksi": "Aksi",
        "memuatDetail": "Memuat detail…",
        "pesanan2": "Pesanan #",
        "item": "Item",
        "subtotal": "Subtotal",
        "serviceFee": "Service Fee",
        "alasanPembatalan": "Alasan Pembatalan",
        "menyiapkan": "Menyiapkan…"
      },
      "panelAdmin": {
        "areaAdmin": "Area Admin",
        "manajemenInternal": "Manajemen internal",
        "panelAdmin2": "Panel Admin",
        "kelolaAkunKaryawanDan": "Kelola akun karyawan dan baca kinerja tiap akun dari data pesanan, shift, dan log aktivitas yang benar-benar tercatat di server.",
        "akunKaryawan": "Akun Karyawan",
        "kinerja": "Kinerja",
        "passwordTidakPernahDitampilkan": "Password tidak pernah ditampilkan karena disimpan sebagai hash. Admin hanya dapat menetapkan password baru; seluruh sesi akun tersebut langsung dicabut setelahnya.",
        "daftarAkun": "Daftar akun",
        "akunNonaktifTetapTersimpan": "Akun nonaktif tetap tersimpan beserta riwayat kerjanya — dinonaktifkan bukan dihapus.",
        "karyawan": "Karyawan",
        "username": "Username",
        "role": "Role",
        "status2": "Status",
        "dibuat": "Dibuat",
        "aksi": "Aksi",
        "hariIni": "Hari ini",
        "7Hari": "7 hari",
        "30Hari": "30 hari",
        "dari2": "Dari",
        "sampai2": "Sampai",
        "pesananDicatat": "Pesanan dicatat",
        "olehStafDiRentang": "oleh staf, di rentang ini",
        "pesananLunas": "Pesanan lunas",
        "ditutupKasir": "ditutup kasir",
        "omzetLunas": "Omzet lunas",
        "totalPesananYangDilunasi": "total pesanan yang dilunasi",
        "jamKerjaShift": "Jam kerja shift",
        "shiftDibukaDiRentang": "shift dibuka di rentang ini",
        "pramusajiAktif": "Pramusaji aktif",
        "punyaAntaranAtauTagihan": "punya antaran atau tagihan",
        "pesananDiantar": "Pesanan diantar",
        "ditandaiSampaiKeMeja": "ditandai sampai ke meja",
        "tagihanDikonfirmasi": "Tagihan dikonfirmasi",
        "siapDiantarPramusaji": "siap diantar pramusaji",
        "pramusaji": "Pramusaji",
        "hariAktifHariDengan": "Hari aktif = hari dengan antaran atau konfirmasi tagihan",
        "hariAktif": "Hari aktif",
        "logAktivitas": "Log aktivitas",
        "tidakAdaAkunPramusaji": "Tidak ada akun pramusaji pada rentang ini.",
        "pesananOmzetShiftDan": "Pesanan, omzet, shift, dan log aktivitas",
        "shift": "Shift",
        "jamKerja": "Jam kerja",
        "belumAdaDataKinerja": "Belum ada data kinerja pada rentang ini.",
        "namaTampilan": "Nama tampilan",
        "hurufAngkaTitikStrip": "Huruf, angka, titik, strip, atau underscore. Unik antar akun.",
        "passwordAwal": "Password awal",
        "passwordTidakDapatDilihat": "Password tidak dapat dilihat lagi setelah disimpan. Catat dan serahkan kepada karyawan.",
        "resetPassword": "Reset Password",
        "passwordBaru": "Password baru",
        "ulangiPasswordBaru": "Ulangi password baru",
        "setelahDisimpanSemuaSesi": "Setelah disimpan, semua sesi akun ini dicabut dan karyawan harus masuk lagi dengan password baru.",
        "anda": "Anda",
        "tetapkanPasswordBaruUntuk": "Tetapkan password baru untuk",
        "nonaktif": "Nonaktif",
        "rentang": "Rentang:",
        "namaTampilanBerikutDipakai": "Nama tampilan berikut dipakai lebih dari satu akun, sehingga angkanya tergabung:",
        "rentangMemuat": "Rentang: memuat…",
        "rentangGagalDimuat": "Rentang: gagal dimuat."
      },
      "layarDapur": {
        "kitchenDisplay": "Kitchen Display",
        "aktif2": "Aktif",
        "siap": "Siap",
        "semua": "Semua",
        "dineIn2": "Dine In",
        "takeaway2": "Takeaway",
        "selesaiBatal": "Selesai/Batal",
        "muatUlang": "Muat Ulang",
        "baru": "Baru",
        "dimasak": "Dimasak",
        "pengaturanTampilan": "Pengaturan Tampilan",
        "kepadatanKartu": "Kepadatan kartu",
        "suaraPesananBaru": "Suara pesanan baru",
        "peringatanWaktuMenit": "Peringatan waktu (menit)",
        "mengeluarkanPesananHanyaMenyembunyikannya": "Mengeluarkan pesanan hanya menyembunyikannya dari daftar aktif. Data pesanan, item, pembayaran, dan Riwayat tetap tersimpan.",
        "menungguKonfirmasiKasir": "Menunggu konfirmasi kasir",
        "detailItemBelumTersedia": "Detail item belum tersedia",
        "keluarkan": "Keluarkan",
        "tidakAdaPesananSelesai2": "Tidak ada pesanan selesai atau dibatalkan.",
        "menampilkan": "Menampilkan",
        "keluarkanSemua": "Keluarkan semua",
        "klikLagiUntukKeluarkan": "Klik lagi untuk keluarkan",
        "mengeluarkan": "Mengeluarkan…",
        "memproses": "Memproses…"
      },
      "layarPramusaji": {
        "areaPramusaji": "Area Pramusaji",
        "konfirmasiTagihan": "Konfirmasi Tagihan",
        "pesananDariDapur": "Pesanan dari Dapur",
        "catatPesanan": "Catat Pesanan",
        "tamuYangMemintaTagihan": "Tamu yang meminta tagihan dari halaman statusnya muncul di sini. Setelah dikonfirmasi, ambil cetakan tagihan di kasir lalu bawa ke meja.",
        "dapurMenandaiPesananSiap": "Dapur menandai pesanan siap. Ambil pesanannya, antar ke meja, lalu tandai di sini.",
        "hargaDihitungUlangOleh": "Harga dihitung ulang oleh server saat pesanan dikirim.",
        "lihatKeranjang": "Lihat Keranjang",
        "keranjangMeja": "Keranjang Meja",
        "subtotal2": "Subtotal",
        "biayaLayanan": "Biaya layanan",
        "perkiraanTotal": "Perkiraan total",
        "meja2": "Meja",
        "tipePesanan": "Tipe pesanan",
        "namaTamu": "Nama tamu",
        "nomorWhatsappTamu": "Nomor WhatsApp tamu",
        "metodePembayaran": "Metode pembayaran",
        "tunaiDiKasir": "Tunai di kasir",
        "qrisOlehTamu": "QRIS oleh tamu",
        "catatanOpsional": "Catatan (opsional)",
        "tutup": "Tutup",
        "tamu": "Tamu",
        "catatanTamu": "Catatan tamu:",
        "siap": "Siap",
        "tamuMinta": "Tamu minta",
        "sudahLunas": "Sudah lunas",
        "tagihanDiantar": "Tagihan diantar",
        "keranjangMasihKosongKetuk": "Keranjang masih kosong. Ketuk menu untuk menambah item.",
        "mengirim": "Mengirim…",
        "semua": "Semua"
      },
    },
  },
  // Naskah per rupa. Bentuknya mengikuti blok content di atas, tapi isinya hanya
  // tambalan: kunci yang tidak ditulis di sini tetap memakai content biasa.
  // Tuanya supaya memilih rupa bukan cuma mengganti warna, tapi juga mengganti
  // cara halaman bicara. Daun string yang sama persis dengan content dibuang
  // saat validasi, jadi tambalan tidak pernah mengulang teks yang sama.
  varian: {
    // Gerak: kalimat pendek, verba, ritme dapur yang berjalan.
    gerak: {
      hero: {
        eyebrow: '{name} · Pesan dari meja, langsung jalan',
        title: 'Dapur bergerak',
        titleAccent: 'begitu kamu tekan.',
        subtitle:
          'Pilih dari tempat kamu duduk, pesanan lari ke dapur, dan statusnya ikut bergerak sampai ke mejamu.',
      },
      featured: {
        eyebrow: 'Sedang berputar cepat',
        title: 'Yang lagi ramai ditarik',
        subtitle: 'Menu paling sering dipesan hari ini. Ambil sebelum stok berhenti.',
      },
      categories: {
        title: 'Pilih, langsung jalan.',
        subtitle: 'Dipilah cepat, satu sentuhan ke keranjang.',
      },
      why: {
        eyebrow: 'Ritme {shortName}',
        title: 'Tiga ketukan, pesanan jalan',
        subtitle: 'Layar, dapur, meja. Tidak ada langkah tambahan di antaranya.',
        items: [
          {
            title: 'Scan, pilih, kirim',
            text: 'Satu sentuhan dari meja, pesanan sudah di tangan dapur.',
          },
          {
            title: 'Langsung masuk antrean',
            text: 'Tidak ada jeda tulis ulang. Yang kamu tekan yang kami masak.',
          },
          {
            title: 'Status ikut bergerak',
            text: 'Dikonfirmasi, dimasak, siap — berubah sendiri di halamanmu.',
          },
          {
            title: 'Selesai tanpa antre',
            text: 'Minta tagihan dari layar, pramusaji yang membawanya.',
          },
        ],
      },
      cta: {
        title: 'Perut lapar tidak bisa menunggu.',
        subtitle: 'Buka menunya sekarang — tiga ketukan dan dapur mulai bergerak.',
      },
      menu: {
        title: 'Menu Siap Kirim',
        subtitle: 'Semua yang tersedia hari ini. Tekan, masuk keranjang, terkirim ke dapur.',
      },
      cart: { title: 'Antrean ke Dapur' },
      orders: {
        subtitle: 'Status tiap pesanan bergerak mengikuti dapur, tanpa perlu bertanya.',
      },
      staff: {
        masuk: { masukKeRuangKerja: 'Ruang kerja, langsung jalan' },
        dasborKasir: {
          dashboardKasir: 'Papan Kasir Berjalan',
          selamatDatangKembaliPantau: 'Pesanan terus masuk — jaga lajunya sampai ke meja.',
        },
        layarDapur: { kitchenDisplay: 'Papan Dapur' },
        layarPramusaji: {
          areaPramusaji: 'Lantai Antar',
          dapurMenandaiPesananSiap:
            'Dapur menandai siap. Ambil, antar, tandai — jangan tunggu di tempat.',
        },
        panelAdmin: {
          panelAdmin2: 'Papan Kendali Harian',
          kelolaAkunKaryawanDan:
            'Akun karyawan, kinerja, shift, dan log aktivitas dibaca langsung dari catatan pesanan di server.',
        },
      },
    },
    // Harmoni: kalimat panjang dan tenang, tidak ada nada buru-buru.
    harmoni: {
      hero: {
        eyebrow: '{name} · Makan yang tidak dipotong-potong',
        title: 'Waktu makan',
        titleAccent: 'yang tidak dipotong-potong.',
        subtitle:
          'Pilih dari tempat kamu duduk, kami siapkan pelan-pelan, dan pesananmu datang saat semuanya benar-benar siap.',
      },
      featured: {
        eyebrow: 'Favorit',
        title: 'Yang selalu kembali ke meja',
        subtitle: 'Beberapa menu yang paling sering kamu pilih, tersusun rapi supaya mudah ditemukan.',
      },
      categories: {
        title: 'Sedang ingin suasana yang bagaimana?',
        subtitle: 'Ikuti selera hari ini, tidak ada yang perlu diburu.',
      },
      why: {
        eyebrow: 'Kenapa {shortName} terasa tenang',
        title: 'Satu alur, tanpa berpotongan',
        subtitle:
          'Kamu pesan, dapur menyiapkan, kamu menunggu dengan nyaman — tanpa perlu memanggil siapa pun.',
        items: [
          {
            title: 'Menikmati tempat dudukmu',
            text: 'Kamu tidak perlu bangkit atau mencari pelayan; pesanan cukup dipilih dari meja.',
          },
          {
            title: 'Memilih dengan tenang',
            text:
              'Harga, stok, dan deskripsi ditulis lengkap, jadi tidak ada yang perlu ditanyakan dua kali.',
          },
          {
            title: 'Menunggu tanpa cemas',
            text: 'Dapur menerima pesananmu segera, dan waktu kamu tetap utuh untuk mengobrol.',
          },
          {
            title: 'Tahu sampai mana',
            text: 'Setiap tahap ditandai, jadi kamu tidak perlu bertanya ke kasir.',
          },
        ],
      },
      cta: {
        title: 'Kalau sudah nyaman, lanjut pesan.',
        subtitle: 'Lihat menunya santai, tambahkan yang kamu mau, kami siapkan saat kamu siap.',
      },
      menu: {
        title: 'Daftar Menu Hari Ini',
        subtitle: 'Semua yang tersedia hari ini, ditulis lengkap supaya kamu tidak perlu bertanya.',
      },
      cart: {
        title: 'Rencana Pesananmu',
        emptyText: 'Kosong tidak apa-apa. Kembali lagi ke menu saat kamu sudah yakin.',
      },
      orders: {
        subtitle: 'Setiap pesanan tersimpan rapi di sini, termasuk yang sudah selesai kamu nikmati.',
      },
      staff: {
        masuk: {
          masukKeRuangKerja: 'Masuk, tanpa perlu tergesa',
          gunakanAkunYangDiberikan:
            'Gunakan akun yang diberikan administrator. Sesi berakhir otomatis bila ditinggal terlalu lama.',
        },
        dasborKasir: {
          dashboardKasir: 'Ruang Kasir',
          selamatDatangKembaliPantau:
            'Sambungkan satu per satu — pesanan, meja, dan pembayaran hari ini.',
        },
        layarDapur: { kitchenDisplay: 'Papan Masak' },
        layarPramusaji: {
          areaPramusaji: 'Area Layanan Meja',
          dapurMenandaiPesananSiap:
            'Saat dapur menandai siap, ambil pesanannya dan antar dengan tenang — tamu tidak perlu menunggu lama.',
        },
        panelAdmin: {
          panelAdmin2: 'Ruang Kendali',
          kelolaAkunKaryawanDan:
            'Kelola akun karyawan dan baca kinerja tiap akun dari pesanan, shift, dan log aktivitas yang tercatat di server.',
        },
      },
    },
    // Profesional: istilah operasional, kalimat datar, tanpa hiasan.
    profesional: {
      hero: {
        eyebrow: '{name} · Sistem pesanan meja',
        title: 'Pesanan, status,',
        titleAccent: 'settlement. Satu papan.',
        subtitle:
          'Pesan dari meja, lacak tiap tahap pesanan, dan tutup pembayaran tanpa berpindah layar.',
      },
      featured: {
        eyebrow: 'Perputaran tertinggi',
        title: 'Menu dengan perputaran tertinggi',
        subtitle: 'Item yang paling sering dipesan dan paling cepat habis pada jam operasional.',
      },
      categories: {
        title: 'Kategori pesanan',
        subtitle: 'Dipilah menurut tipe sajian untuk memilih lebih cepat.',
      },
      why: {
        eyebrow: 'Alur kerja {shortName}',
        title: 'Empat tahap, tercatat di server',
        subtitle:
          'Diterima, dikonfirmasi, disiapkan, diselesaikan — status yang sama di layar pelanggan maupun staf.',
        items: [
          {
            title: 'Order entry dari meja',
            text: 'Pesanan masuk lewat tautan meja, tidak ditulis ulang oleh kasir.',
          },
          {
            title: 'Rincian tercatat',
            text: 'Harga, ketersediaan, dan catatan tamu tersimpan di server.',
          },
          {
            title: 'Antrean dapur langsung',
            text: 'Item masuk ke Kitchen Display begitu pesanan dikonfirmasi.',
          },
          {
            title: 'Status dan settlement',
            text: 'Tahap pesanan, tagihan, dan pelunasan berjalan di satu alur.',
          },
        ],
      },
      cta: {
        title: 'Mulai dari menu.',
        subtitle: 'Pilih item, periksa ringkasan, lalu kirim ke dapur.',
      },
      menu: {
        title: 'Daftar Menu',
        subtitle: 'Semua item yang tersedia hari ini beserta harga dan statusnya.',
      },
      cart: { title: 'Ringkasan Pesanan' },
      orders: {
        title: 'Daftar Pesanan',
        subtitle: 'Pesanan dari perangkat ini, diperbarui dari status server.',
      },
      staff: {
        masuk: {
          masukKeRuangKerja: 'Login ruang kerja',
          gunakanAkunYangDiberikan:
            'Akun diberikan administrator. Sesi tertutup otomatis setelah tidak aktif.',
        },
        dasborKasir: {
          dashboardKasir: 'Papan Operasional Kasir',
          selamatDatangKembaliPantau:
            'Antrean pesanan, status meja, dan pembayaran hari ini dalam satu layar.',
        },
        layarDapur: { kitchenDisplay: 'Antrean Produksi Dapur' },
        layarPramusaji: {
          areaPramusaji: 'Antrean Antar & Tagihan',
          dapurMenandaiPesananSiap:
            'Pesanan berstatus siap: ambil, antar ke meja, lalu tutup statusnya di sini.',
          tamuYangMemintaTagihan:
            'Permintaan tagihan tamu masuk ke daftar ini. Setelah dikonfirmasi, ambil cetakan di kasir dan serahkan ke meja.',
        },
        panelAdmin: {
          panelAdmin2: 'Panel Operasional',
          kelolaAkunKaryawanDan:
            'Akun karyawan dan kinerja per akun, dibaca dari data pesanan, shift, dan log aktivitas di server.',
        },
      },
    },
  },
  // web = halaman pelanggan (light & dark); pos = kasir, pramusaji, dan admin.
  palette: {
    web: {
      light: {
        brand: '#3F6B50',
        brandDark: '#2C503A',
        brandSoft: '#E4ECE5',
        accent: '#C99B62',
        accentDeep: '#A97C45',
        accentSoft: '#ECDCC5',
        forest: '#14271C',
        forest2: '#1D3727',
        forest3: '#0F1E15',
        legacyBrand: '#4A7C59',
        legacyBrandDark: '#3A6347',
        legacyBrandLight: '#6B9E7A',
        legacyAccent: '#C4956A',
        legacyAccentLight: '#F3EBE3',
      },
      dark: {
        brand: '#7FBE98',
        brandDark: '#B6E0C4',
        brandSoft: '#8FC9A329',
        accent: '#D6AC74',
        accentDeep: '#E3C397',
        accentSoft: '#EFDFC8',
        forest: '#09110C',
        forest2: '#122019',
        forest3: '#050B08',
        button: '#2F6B4A',
        buttonHover: '#3C8059',
      },
    },
    pos: {
      brand: '#0F7A55',
      brandDark: '#0B5A41',
      brandLight: '#0F8A5F',
      brandHoverLight: '#12A06D',
      brandSoft: '#E3F1E9',
      brandDeep: '#0A3D2E',
      accent: '#B8860B',
      accentSoft: '#F7ECD0',
    },
  },
  fonts: {
    web: {
      display: "'Fraunces', 'Lora', Georgia, 'Times New Roman', serif",
      body: "'Manrope', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    },
    pos: {
      display: "'Lora', Georgia, 'Times New Roman', serif",
      body: "'Inter', 'Plus Jakarta Sans', -apple-system, sans-serif",
    },
  },
  order: { dineIn: true, takeaway: true, delivery: false, payAtCashier: true },
  // Gaya tampilan hasil rakit. `rupa` menentukan lapisan bentuk (latar, kedalaman
  // kartu, radius, bayangan); `preset` nama template warna yang sudah dijabarkan
  // builder menjadi blok palette di atas; `efek` 0..100 menskalakan transparansi
  // kartu, blur, dan intensitas animasi. Nilai di luar daftar dikembalikan ke
  // bawaan oleh load() — frontend tidak pernah memvalidasi sendiri.
  style: { rupa: 'gerak', preset: 'rimba', efek: 100 },
};

const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

// Tiga rupa yang lapisan CSS-nya benar-benar ada. Nama lain tidak boleh lolos ke
// frontend karena akan memasang atribut data-style tanpa aturan pendamping.
const RUPA = ['gerak', 'harmoni', 'profesional'];

// Namespace naskah untuk front-end berdiri sendiri (versi reda/kalib/ruang).
// Nama-nama ini TIDAK pernah sah sebagai style.rupa — tidak ada lapisan CSS-nya —
// tapi halamannya butuh tempat teks sendiri supaya memilih satu versi tidak ikut
// mengubah cara bicara versi lain. Kuncinya tetap divalidasi terhadap content.
const NASKAH_VERSI = ['reda', 'kalib', 'ruang'];

function text(value, fallback) {
  const s = typeof value === 'string' ? value.trim() : '';
  return s || fallback;
}

function merge(base, patch) {
  const out = { ...base };
  for (const [key, value] of Object.entries(patch || {})) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      out[key] = merge(base[key] || {}, value);
    } else if (value !== undefined && value !== null) {
      out[key] = value;
    }
  }
  return out;
}

// Teks beranda divalidasi terhadap skema DEFAULTS.content: hanya kunci yang ada
// di skema yang dibaca, array selalu dipotong/sepajang skema, dan teks kosong
// atau kepanjangan kembali ke default supaya tata letak tidak rusak.
function contentFrom(schema, value) {
  if (Array.isArray(schema)) {
    const src = Array.isArray(value) ? value : [];
    return schema.map((item, index) => contentFrom(item, src[index]));
  }
  if (typeof schema === 'string') {
    const s = typeof value === 'string' ? value.trim() : '';
    return s && s.length <= CONTENT_MAX ? s : schema;
  }
  if (schema && typeof schema === 'object') {
    const out = {};
    for (const key of Object.keys(schema)) {
      out[key] = contentFrom(schema[key], value && typeof value === 'object' ? value[key] : undefined);
    }
    return out;
  }
  return schema;
}

// Tambalan naskah per rupa. Kuncinya harus ada di content yang sedang berlaku,
// daunnya harus string yang sah, dan teks yang sama persis dengan content
// dibuang — tidak boleh ada dua sumber untuk satu kalimat yang sama.
function overlayFrom(schema, value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const out = {};
  for (const key of Object.keys(value)) {
    // Kunci asing (termasuk nama properti internal) tidak punya tempat di
    // halaman mana pun, jadi dibuang sebelum sempat dipakai.
    if (!Object.prototype.hasOwnProperty.call(schema, key)) continue;
    const s = schema[key];
    const v = value[key];
    if (typeof s === 'string') {
      const t = typeof v === 'string' ? v.trim() : '';
      if (t && t.length <= CONTENT_MAX && t !== s) out[key] = t;
    } else if (Array.isArray(s)) {
      const arr = arrayOverlay(s, v);
      if (arr) out[key] = arr;
    } else if (s && typeof s === 'object') {
      const inner = overlayFrom(s, v);
      if (inner && Object.keys(inner).length) out[key] = inner;
    }
  }
  return out;
}

// Daftar (misal why.items) ditimpa utuh, bukan sebagian: panjangnya harus sama
// dengan skema supaya jumlah kartu tidak berubah, dan butir yang kosong kembali
// ke teks dasar.
function arrayOverlay(schema, value) {
  if (!Array.isArray(value) || value.length !== schema.length) return null;
  return schema.map((item, index) => {
    const v = value[index];
    if (typeof item === 'string') {
      const t = typeof v === 'string' ? v.trim() : '';
      return t && t.length <= CONTENT_MAX ? t : item;
    }
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      const out = {};
      for (const key of Object.keys(item)) {
        const t = v && typeof v === 'object' && typeof v[key] === 'string' ? String(v[key]).trim() : '';
        out[key] = t && t.length <= CONTENT_MAX ? t : item[key];
      }
      return out;
    }
    return item;
  });
}

// Hanya nama di RUPA + NASKAH_VERSI yang dibaca; kunci lain di blok varian dibuang
// agar tidak ada teks tanpa tempat. RUPA tetap satu-satunya daftar yang boleh
// dipasang sebagai atribut data-style.
function varianDari(base, value) {
  const out = {};
  for (const nama of RUPA.concat(NASKAH_VERSI)) {
    const overlay = value && typeof value === 'object' ? overlayFrom(base, value[nama]) : null;
    out[nama] = overlay || {};
  }
  return out;
}

function load() {
  let raw = {};
  try {
    raw = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch (err) {
    console.warn('[site] site.config.json tidak terbaca, memakai default: ' + err.message);
  }
  const cfg = merge(DEFAULTS, raw);

  // Warna yang salah ketik dikembalikan ke default agar UI tidak rusak.
  for (const area of Object.keys(DEFAULTS.palette)) {
    for (const key of Object.keys(DEFAULTS.palette[area])) {
      if (DEFAULTS.palette[area][key] && typeof DEFAULTS.palette[area][key] === 'object') {
        for (const sub of Object.keys(DEFAULTS.palette[area][key])) {
          if (!HEX.test(String(cfg.palette[area][key][sub] || ''))) {
            cfg.palette[area][key][sub] = DEFAULTS.palette[area][key][sub];
          }
        }
      } else if (!HEX.test(String(cfg.palette[area][key] || ''))) {
        cfg.palette[area][key] = DEFAULTS.palette[area][key];
      }
    }
  }
  for (const key of Object.keys(DEFAULTS.brand)) {
    cfg.brand[key] = text(cfg.brand[key], DEFAULTS.brand[key]);
  }
  for (const key of ['phone', 'address']) {
    cfg.contact[key] = typeof cfg.contact[key] === 'string' ? cfg.contact[key].trim() : '';
  }
  cfg.contact.hours = text(cfg.contact.hours, DEFAULTS.contact.hours);
  cfg.content = contentFrom(DEFAULTS.content, cfg.content);
  // Tambalan dibandingkan dengan content yang sedang berlaku, bukan dengan
  // skema mentah: klien boleh mengubah teks dasar, dan tambalan yang jadi sama
  // dengan teks dasar tidak lagi punya alasan untuk ada.
  cfg.varian = varianDari(cfg.content, cfg.varian);
  for (const area of Object.keys(DEFAULTS.fonts)) {
    for (const key of Object.keys(DEFAULTS.fonts[area])) {
      cfg.fonts[area][key] = text(cfg.fonts[area][key], DEFAULTS.fonts[area][key]);
    }
  }
  for (const key of Object.keys(DEFAULTS.order)) {
    cfg.order[key] = cfg.order[key] === true;
  }

  // Gaya: rupa harus salah satu yang terdaftar, preset nama pendek tanpa karakter
  // aneh (ia dipasang sebagai atribut data-preset), efek bilangan 0..100.
  // Blok yang seluruhnya salah bentuk (string, array, angka) dibuang lebih dulu —
  // memakai nilai itu sebagai objek akan gagal diam-diam di luar mode strict.
  if (!cfg.style || typeof cfg.style !== 'object' || Array.isArray(cfg.style)) {
    cfg.style = { ...DEFAULTS.style };
  }
  if (!RUPA.includes(cfg.style.rupa)) cfg.style.rupa = DEFAULTS.style.rupa;
  const preset = String(cfg.style.preset || '').trim().toLowerCase();
  cfg.style.preset = /^[a-z][a-z0-9-]{1,23}$/.test(preset) ? preset : DEFAULTS.style.preset;
  const efek = Number(cfg.style.efek);
  cfg.style.efek = Number.isFinite(efek) ? Math.min(100, Math.max(0, Math.round(efek))) : DEFAULTS.style.efek;
  return cfg;
}

const site = load();

module.exports = {
  DEFAULTS,
  brand: site.brand,
  contact: site.contact,
  content: site.content,
  varian: site.varian,
  palette: site.palette,
  fonts: site.fonts,
  order: site.order,
  style: site.style,
  RUPA,
  NASKAH_VERSI,
  // Payload publik (dipakai GET /api/site) — tanpa data internal apa pun.
  toPublic() {
    return {
      brand: site.brand,
      contact: site.contact,
      content: site.content,
      varian: site.varian,
      palette: site.palette,
      fonts: site.fonts,
      style: site.style,
    };
  },
};
