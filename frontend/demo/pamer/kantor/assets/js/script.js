/* ============================================================
   BANGUN KARYA — skrip halaman "Lembar Kerja"
   Tanpa dependensi. Formulir diserahterimakan ke WhatsApp,
   tidak ada pesan "berhasil" palsu.
   ============================================================ */

(function () {
  "use strict";

  var WA_NUMBER = "6283832375981";
  var WA_FALLBACK = WA_NUMBER;

  // Nomor bisa diganti dari dashboard builder (tab Tautan).
  function waNumber() {
    var cfg = window.YK_SITE_CONFIG;
    var saved = cfg && cfg.links && cfg.links["links.wa"];
    var digits = String(saved || "").replace(/[^0-9]/g, "");
    return digits.length >= 8 ? digits : WA_FALLBACK;
  }

  function configText(key, fallback) {
    var cfg = window.YK_SITE_CONFIG;
    var text = cfg && cfg.text;
    return text && typeof text[key] === "string" && text[key].trim() ? text[key].trim() : fallback;
  }

  function closeMobileNav() {
    var toggle = document.getElementById("navToggle");
    var list = document.getElementById("navMenu");
    if (!toggle || !list) return;
    toggle.classList.remove("active");
    list.classList.remove("active");
    document.body.style.overflow = "";
  }

  function initNav() {
    var band = document.getElementById("navbar");
    var toggle = document.getElementById("navToggle");
    var list = document.getElementById("navMenu");
    var links = document.querySelectorAll(".nav-link");

    if (band) {
      var onScroll = function () {
        band.classList.toggle("is-stuck", window.scrollY > 24);
      };
      window.addEventListener("scroll", onScroll, { passive: true });
      onScroll();
    }

    if (toggle && list) {
      toggle.addEventListener("click", function () {
        var open = list.classList.toggle("active");
        toggle.classList.toggle("active", open);
        document.body.style.overflow = open ? "hidden" : "";
      });
    }

    Array.prototype.forEach.call(links, function (link) {
      link.addEventListener("click", closeMobileNav);
    });

    // Tautan internal: gulir halus dengan kompensasi tinggi nav.
    document.addEventListener("click", function (event) {
      var anchor = event.target.closest ? event.target.closest('a[href^="#"]') : null;
      if (!anchor) return;
      var hash = anchor.getAttribute("href");
      if (!hash || hash === "#" || hash.length < 2) return;
      var target = document.querySelector(hash);
      if (!target) return;
      event.preventDefault();
      var offset = band ? band.offsetHeight : 0;
      window.scrollTo({ top: target.getBoundingClientRect().top + window.pageYOffset - offset - 8, behavior: "smooth" });
      closeMobileNav();
    });

    // Penanda bagian aktif.
    var sections = document.querySelectorAll("section[id], header[id]");
    function markActive() {
      var probe = window.scrollY + (band ? band.offsetHeight : 0) + 40;
      var current = "";
      Array.prototype.forEach.call(sections, function (section) {
        if (probe >= section.offsetTop) current = "#" + section.id;
      });
      Array.prototype.forEach.call(links, function (link) {
        link.classList.toggle("active", link.getAttribute("href") === current);
      });
    }
    window.addEventListener("scroll", markActive, { passive: true });
    markActive();
  }

  function initForm() {
    var form = document.getElementById("contactForm");
    if (!form) return;

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var brand = configText("brand.name", "Bangun Karya");
      var nilai = function (id) {
        var node = form.querySelector("#" + id);
        return node ? node.value.trim() : "";
      };
      var nama = nilai("nama");
      var kontak = nilai("email");
      var kondisi = nilai("pesan");
      var target = nilai("target");

      if (!nama || !kontak || !kondisi) {
        tampilkan("Nama, kontak, dan kondisi saat ini masih perlu diisi.", "error");
        return;
      }

      var baris = [
        "Halo " + brand + ", saya ingin membahas kebutuhan operasional.",
        "Nama: " + nama,
        "Kontak: " + kontak,
        "Kondisi: " + kondisi
      ];
      if (target) baris.push("Target: " + target);

      window.open("https://wa.me/" + waNumber() + "?text=" + encodeURIComponent(baris.join("\n")), "_blank", "noopener");
      tampilkan("WhatsApp dibuka dengan isi lembar ini. Kirim pesannya di jendela tersebut.", "success");
    });

    function tampilkan(teks, jenis) {
      var lama = form.querySelector(".form-message");
      if (lama) lama.remove();
      var kotak = document.createElement("p");
      kotak.className = "form-message form-message--" + jenis;
      kotak.textContent = teks;
      form.appendChild(kotak);
      window.setTimeout(function () { if (kotak.parentNode) kotak.remove(); }, 8000);
    }
  }

  function initStatus() {
    var pill = document.getElementById("openStatus");
    if (!pill) return;
    var now = new Date();
    var hari = now.getDay();
    var jam = now.getHours();
    var buka = false;
    var keterangan = "";

    if (hari >= 1 && hari <= 5) {
      buka = jam >= 8 && jam < 17;
      keterangan = buka ? "Buka sampai 17.00" : "Tutup — buka lagi 08.00";
    } else if (hari === 6) {
      buka = jam >= 9 && jam < 14;
      keterangan = buka ? "Buka Sabtu sampai 14.00" : "Tutup — Sabtu 09.00–14.00";
    } else {
      keterangan = "Tutup — Senin–Jumat 08.00–17.00";
    }

    pill.textContent = keterangan;
    pill.style.borderColor = buka ? "var(--caramel)" : "var(--latte)";
    pill.style.color = buka ? "var(--caramel)" : "rgba(38, 48, 43, 0.62)";
  }

  function boot() {
    initNav();
    initForm();
    initStatus();

    var items = document.querySelectorAll(".fade-up, .fade-in");
    if (!("IntersectionObserver" in window)) {
      Array.prototype.forEach.call(items, function (item) { item.classList.add("visible"); });
      return;
    }
    var observer = new IntersectionObserver(function (entries, self) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("visible");
        self.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });

    Array.prototype.forEach.call(items, function (item) { observer.observe(item); });
    // Ledger layanan hasil render builder dibuat setelah skrip ini berjalan.
    window.setTimeout(function () {
      Array.prototype.forEach.call(document.querySelectorAll(".fade-up:not(.visible), .fade-in:not(.visible)"), function (item) {
        observer.observe(item);
      });
    }, 120);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
