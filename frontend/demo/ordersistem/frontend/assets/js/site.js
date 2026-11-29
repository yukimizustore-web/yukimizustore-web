// Identitas situs: satu sumber dari GET /api/site (backend/config/site.config.json).
// Tugasnya dua: menerapkan palet/font ke CSS variable, dan mengisi teks bertanda
// data-site* pada halaman. Halaman tetap tampil normal bila endpoint gagal —
// teks default di HTML dibiarkan apa adanya.

(function () {
  var data = null;

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function values() {
    if (!data) return {};
    return {
      name: data.brand.name,
      shortName: data.brand.shortName,
      posName: data.brand.posName,
      kitchenName: data.brand.kitchenName,
      description: data.brand.description,
      hours: data.contact.hours,
      phone: data.contact.phone,
      address: data.contact.address,
      year: new Date().getFullYear(),
    };
  }

  function fill(tpl, extra) {
    var v = values();
    if (extra) {
      Object.keys(extra).forEach(function (key) {
        if (Object.prototype.hasOwnProperty.call(extra, key)) v[key] = extra[key];
      });
    }
    return String(tpl).replace(/\{(\w+)\}/g, function (m, key) {
      return Object.prototype.hasOwnProperty.call(v, key) ? v[key] : m;
    });
  }

  // "why.items.0.title" -> isi data.content, '' bila tidak ada. Hanya kunci
  // milik objek itu sendiri yang dibaca, jadi kunci asing dari config tidak
  // bisa menyinggung properti internal.
  function pick(source, dotted) {
    var cur = source;
    var parts = String(dotted).split('.');
    for (var i = 0; i < parts.length; i++) {
      if (!cur || typeof cur !== 'object') return '';
      if (!Object.prototype.hasOwnProperty.call(cur, parts[i])) return '';
      cur = cur[parts[i]];
    }
    return typeof cur === 'string' ? cur : '';
  }

  // "#0F7A55" -> "15, 122, 85" (format yang dipakai kanvas ambient & rgba()).
  function rgb(hex) {
    var h = String(hex || '').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (h.length !== 6) return '';
    var n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255].join(', ');
  }

  // Template warna (atribut data-preset yang dipasang gaya-init.js) dan palet
  // situs tidak boleh berebut: palet ini ditulis sebagai style INLINE di <html>,
  // yang mengalahkan selektor mana pun di gaya.css. Tanpa gerbang ini, memilih
  // template warna akan terasa mati begitu instalasi punya palet tersimpan.
  // Aturannya eksplisit: preset selain rimba = warna datang dari lapisan gaya;
  // preset rimba = palet kustom berlaku penuh seperti sebelumnya.
  function templateWarnaAktif() {
    var preset = document.documentElement.getAttribute('data-preset');
    return Boolean(preset) && preset !== 'rimba';
  }

  function tulisToken(mapel) {
    var root = document.documentElement;
    Object.keys(mapel).forEach(function (name) {
      if (mapel[name]) root.style.setProperty(name, mapel[name]);
    });
  }

  // Melewatkan penulisan SAJA tidak cukup. Palet bisa terlanjur ditulis inline
  // sebelum gaya-init sempat memasang data-preset (mana yang lebih dulu adalah
  // soal waktu, jadi gejalanya muncul sebatas kadang-kadang). Style inline
  // mengalahkan selektor mana pun di gaya.css dan tidak pernah surut sendiri,
  // maka saat preset aktif token milik palet harus dicabut, bukan dilewati.
  function cabutToken(mapel) {
    var root = document.documentElement;
    Object.keys(mapel).forEach(function (name) { root.style.removeProperty(name); });
  }

  function applyPalette() {
    var root = document.documentElement;
    var web = data.palette.web || {};
    // customer-theme.js menentukan tema lewat [data-theme="gelap"] di <html>.
    var gelap = root.getAttribute('data-theme') === 'gelap';
    var w = (gelap && web.dark) || web.light || {};
    var pos = data.palette.pos || {};
    var fw = data.fonts.web || {};
    var fp = data.fonts.pos || {};
    var posRgb = rgb(pos.brand);
    var warna = {
      // Halaman pelanggan (customer-premium.css) + tokens lama (global.css).
      '--mz-green': w.brand,
      '--mz-green-deep': w.brandDark,
      '--mz-green-soft': w.brandSoft,
      '--mz-sand': w.accent,
      '--mz-sand-deep': w.accentDeep,
      '--mz-sand-soft': w.accentSoft,
      '--mz-forest': w.forest,
      '--mz-forest-2': w.forest2,
      '--mz-forest-3': w.forest3,
      '--mz-btn': w.button,
      '--mz-btn-hover': w.buttonHover,
      '--mz-ink-green': rgb(w.brand),
      '--mz-ink-sand': rgb(w.accent),
      // Di tema gelap, tinta forest harus terang agar bentuk kanvas terlihat.
      '--mz-ink-forest': rgb(gelap ? w.brandDark : w.forest),
      // Hanya halaman lama (global.css) yang masih memakai --color-* terang.
      '--color-primary': gelap ? w.brand : w.legacyBrand,
      '--color-primary-dark': gelap ? w.brandDark : w.legacyBrandDark,
      '--color-primary-light': gelap ? w.brand : w.legacyBrandLight,
      '--color-accent': gelap ? w.accent : w.legacyAccent,
      '--color-accent-light': gelap ? w.accentSoft : w.legacyAccentLight,
      '--color-success': gelap ? w.brand : w.legacyBrand,
      // Area staf: kasir & login (--pos-*), pramusaji (--wt-*), admin (--adm-*).
      '--pos-primary': pos.brand,
      '--pos-primary-dark': pos.brandDark,
      '--pos-primary-soft': pos.brandSoft,
      '--pos-primary-deep': pos.brandDeep,
      '--pos-brand-hover': pos.brandHoverLight,
      '--pos-grad-brand': 'linear-gradient(140deg, ' + pos.brandLight + ', ' + pos.brandDark + ')',
      '--pos-accent': pos.accent,
      '--pos-accent-soft': pos.accentSoft,
      '--pos-ink-green': posRgb,
      '--pos-ink-gold': rgb(pos.accent),
      '--pos-ink-deep': rgb(pos.brandDeep),
      '--wt-primary': pos.brand,
      '--wt-primary-dark': pos.brandDark,
      '--wt-primary-soft': pos.brandSoft,
      '--wt-accent': pos.accent,
      '--wt-accent-soft': pos.accentSoft,
      '--adm-primary': pos.brand,
      '--adm-primary-dark': pos.brandDark,
      '--adm-primary-soft': pos.brandSoft,
      '--adm-accent': pos.accent,
      '--adm-accent-soft': pos.accentSoft,
    };
    // Bukan urusan template warna, jadi selalu ditulis apa pun presetnya.
    var tetap = {
      // Tipografi.
      '--font-heading': fw.display,
      '--font-body': fw.body,
      '--mizu-font-display': fw.display,
      '--mizu-font-body': fw.body,
      '--mizu-font-pos-display': fp.display,
      '--mizu-font-pos-body': fp.body,
      // Dipakai CSS yang butuh nama merek sebagai teks (content: var(--site-name)).
      '--site-name': '"' + String(data.brand.name).replace(/["\\]/g, '') + '"',
    };
    if (posRgb) {
      warna['--mizu-pos-focus-ring'] = '0 0 0 3.5px rgba(' + posRgb + ', 0.16)';
      warna['--wt-focus'] = '0 0 0 3.5px rgba(' + posRgb + ', 0.18)';
      warna['--adm-focus'] = '0 0 0 3.5px rgba(' + posRgb + ', 0.18)';
    }
    if (templateWarnaAktif()) cabutToken(warna); else tulisToken(warna);
    tulisToken(tetap);
  }

  // Atribut yang terbaca pengguna tapi bukan isi elemen: kolom cari, label
  // aksesibilitas, tooltip, dan teks alternatif gambar.
  var TEXT_ATTRIBUTES = ['placeholder', 'aria-label', 'title', 'alt'];

  // Rupa yang punya lapisan CSS. Atributnya dibaca dari data-style yang dipasang
  // gaya-init.js — sumber yang sama dengan yang memilih bentuk halaman — supaya
  // naskah tidak pernah bicara dengan suara rupa lain bila config dan atribut
  // sedang berbeda (misalnya gaya-init belum disalin ulang).
  var RUPA = ['gerak', 'harmoni', 'profesional'];

  function varianAktif() {
    if (!data || !data.varian) return null;
    var rupa = document.documentElement.getAttribute('data-style');
    if (RUPA.indexOf(rupa) < 0) return null;
    var tambalan = data.varian[rupa];
    return tambalan && typeof tambalan === 'object' ? tambalan : null;
  }

  function contentText(key, extra) {
    var tambalan = varianAktif();
    var teks = tambalan ? pick(tambalan, key) : '';
    if (teks) return fill(teks, extra);
    return fill(pick(data.content || {}, key), extra);
  }

  function applyText() {
    var v = values();

    document.querySelectorAll('[data-site]').forEach(function (el) {
      var key = el.getAttribute('data-site');
      if (key === 'brand') {
        var words = v.name.split(/\s+/);
        var last = words.length > 1 ? words.pop() : '';
        el.innerHTML = esc(words.join(' ')) + (last ? ' <em>' + esc(last) + '</em>' : '');
      } else if (key === 'first') {
        var node = el.firstChild;
        if (node && node.nodeType === 3) node.nodeValue = v.shortName;
      } else if (Object.prototype.hasOwnProperty.call(v, key) && v[key]) {
        el.textContent = v[key];
      }
    });

    document.querySelectorAll('[data-site-tpl]').forEach(function (el) {
      el.textContent = fill(el.getAttribute('data-site-tpl'));
    });

    // Teks yang bisa diedit per instalasi (blok content di site.config.json).
    // Server lama tanpa blok content mengirim '' di sini, jadi teks HTML
    // bawaan tetap dipakai.
    document.querySelectorAll('[data-site-text]').forEach(function (el) {
      var text = contentText(el.getAttribute('data-site-text'));
      if (!text) return;
      if (el.tagName === 'META') el.setAttribute('content', text);
      else el.textContent = text;
    });

    TEXT_ATTRIBUTES.forEach(function (attr) {
      document.querySelectorAll('[data-site-text-' + attr + ']').forEach(function (el) {
        var text = contentText(el.getAttribute('data-site-text-' + attr));
        if (text) el.setAttribute(attr, text);
      });
    });

    var title = document.querySelector('title[data-site-title]');
    if (title && !title.hasAttribute('data-site-text')) {
      document.title = fill(title.getAttribute('data-site-title'));
    }

    var desc = document.querySelector('meta[data-site-desc]');
    if (desc && !desc.hasAttribute('data-site-text')) {
      desc.setAttribute('content', fill(desc.getAttribute('data-site-desc')));
    }

    if (data.brand.favicon) {
      var icon = document.querySelector('link[rel="icon"]');
      if (icon) icon.setAttribute('href', data.brand.favicon);
    }
  }

  function run() {
    if (!data) return;
    try {
      applyText();
    } catch (err) {
      console.warn('[site] gagal menerapkan teks:', err);
    }
  }

  function ready(fn) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', fn);
    } else {
      fn();
    }
  }

  var promise = fetch('/api/site', { credentials: 'same-origin' })
    .then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
    .then(function (json) {
      if (!json || !json.success || !json.data) throw new Error('payload tidak valid');
      data = json.data;
      applyPalette();
      // Tombol tema mengganti data-theme saat halaman terbuka; palet ikut berganti.
      new MutationObserver(applyPalette).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme'],
      });
      ready(run);
      return data;
    })
    .catch(function (err) {
      console.warn('[site] identitas situs tidak termuat, memakai teks default:', err.message);
      return null;
    });

  window.MizuSite = {
    ready: promise,
    get data() {
      return data;
    },
    name: function () {
      return data ? data.brand.name : '';
    },
    shortName: function () {
      return data ? data.brand.shortName : '';
    },
    fill: fill,
    esc: esc,
    // Dipakai renderer JavaScript. Bila identitas belum termuat, teks bawaan
    // pemanggil yang dipakai supaya halaman tetap berfungsi seperti sebelumnya.
    text: function (key, fallback, extra) {
      var text = data ? contentText(key, extra) : '';
      if (text) return text;
      return fallback === undefined || fallback === null ? '' : fill(String(fallback), extra);
    },
  };
})();
