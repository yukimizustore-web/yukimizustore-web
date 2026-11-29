/* ============================================================
   RUANGSERVER — skrip halaman "Panel Pribadi"
   Tanpa dependensi. Formulir diserahterimakan ke WhatsApp.
   ============================================================ */

(function () {
  "use strict";

  var WA_FALLBACK = "6283832375981";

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
        band.classList.toggle("is-stuck", window.scrollY > 20);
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

    var sections = document.querySelectorAll("section[id]");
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
      var brand = configText("brand.name", "RuangServer");
      var nilai = function (id) {
        var node = form.querySelector("#" + id);
        return node ? node.value.trim() : "";
      };
      var nama = nilai("nama");
      var kontak = nilai("email");
      var situasi = nilai("pesan");
      var target = nilai("target");

      if (!nama || !kontak || !situasi) {
        tampilkan("Isi nama, kontak, dan situasinya dulu.", "error");
        return;
      }

      var baris = [
        "Halo " + brand + ", saya mau bicara soal server saya.",
        "nama: " + nama,
        "kontak: " + kontak,
        "situasi: " + situasi
      ];
      if (target) baris.push("butuh_sebelum: " + target);

      window.open("https://wa.me/" + waNumber() + "?text=" + encodeURIComponent(baris.join("\n")), "_blank", "noopener");
      tampilkan("WhatsApp terbuka dengan isian ini — kirim pesannya di jendela itu.", "success");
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

  function observe(observer, nodes) {
    Array.prototype.forEach.call(nodes, function (node) { observer.observe(node); });
  }

  function boot() {
    initNav();
    initForm();

    var semua = document.querySelectorAll(".fade-up, .fade-in");
    if (!("IntersectionObserver" in window)) {
      Array.prototype.forEach.call(semua, function (node) { node.classList.add("visible"); });
      return;
    }

    var observer = new IntersectionObserver(function (entries, self) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("visible");
        self.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });

    observe(observer, semua);
    // Baris paket hasil render builder dibuat setelah skrip ini berjalan.
    window.setTimeout(function () {
      observe(observer, document.querySelectorAll(".fade-up:not(.visible), .fade-in:not(.visible)"));
    }, 120);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
