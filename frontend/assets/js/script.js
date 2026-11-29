"use strict";

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function initReveal() {
  const els = document.querySelectorAll(".reveal");
  if (prefersReducedMotion || !("IntersectionObserver" in window)) {
    els.forEach((el) => el.classList.add("in"));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
  );
  els.forEach((el) => io.observe(el));
}

function initHeader() {
  const header = document.getElementById("header");
  const progress = document.getElementById("progressBar");
  if (!header || !progress) return;
  let ticking = false;

  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      header.classList.toggle("scrolled", window.scrollY > 40);
      const max = document.documentElement.scrollHeight - innerHeight;
      progress.style.width = (max > 0 ? (window.scrollY / max) * 100 : 0) + "%";
      ticking = false;
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

function initActiveNav() {
  const links = document.querySelectorAll(".nav-link");
  const path = window.location.pathname;
  const page = path.split("/").pop() || "index.html";

  links.forEach((l) => {
    const href = l.getAttribute("href");
    if (!href) return;
    const isActive = href === page || (page === "" && href === "index.html");
    l.classList.toggle("active", isActive);
  });

  if (page === "index.html" || page === "") {
    const map = new Map();
    links.forEach((l) => {
      const id = l.getAttribute("href");
      if (id && id.startsWith("#")) {
        const section = document.querySelector(id);
        if (section) map.set(section, l);
      }
    });
    if (map.size === 0) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            links.forEach((l) => l.classList.remove("active"));
            map.get(entry.target)?.classList.add("active");
          }
        });
      },
      { rootMargin: "-40% 0px -55% 0px" }
    );
    map.forEach((_, section) => io.observe(section));
  }
}

function initMobileMenu() {
  const toggle = document.getElementById("navToggle");
  const menu = document.getElementById("mobileMenu");
  if (!toggle || !menu) return;

  function close() {
    toggle.classList.remove("open");
    menu.classList.remove("open");
    document.body.classList.remove("no-scroll");
    toggle.setAttribute("aria-expanded", "false");
  }

  toggle.addEventListener("click", () => {
    const isOpen = menu.classList.toggle("open");
    toggle.classList.toggle("open", isOpen);
    document.body.classList.toggle("no-scroll", isOpen);
    toggle.setAttribute("aria-expanded", String(isOpen));
  });

  menu.querySelectorAll("a").forEach((a) => a.addEventListener("click", close));
}

function initFaq() {
  document.querySelectorAll(".faq-item").forEach((item) => {
    const btn = item.querySelector(".faq-q");
    if (!btn) return;
    btn.addEventListener("click", () => {
      const isOpen = item.classList.contains("open");
      document.querySelectorAll(".faq-item.open").forEach((other) => {
        other.classList.remove("open");
        other.querySelector(".faq-q")?.setAttribute("aria-expanded", "false");
      });
      item.classList.toggle("open", !isOpen);
      btn.setAttribute("aria-expanded", String(!isOpen));
    });
  });
}

function initCounters() {
  const nums = document.querySelectorAll(".stat-num");
  if (!nums.length) return;

  const animate = (el) => {
    const target = parseInt(el.dataset.target, 10) || 0;
    const prefix = el.dataset.prefix || "";
    const suffix = el.dataset.suffix || "";

    if (prefersReducedMotion) {
      el.innerHTML = `${prefix}${target}<span class="accent">${suffix}</span>`;
      return;
    }

    const dur = 1300;
    const start = performance.now();

    (function tick(now) {
      const p = Math.min((now - start) / dur, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      el.innerHTML = `${prefix}${Math.round(target * eased)}<span class="accent">${suffix}</span>`;
      if (p < 1) requestAnimationFrame(tick);
    })(start);
  };

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          animate(entry.target);
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.6 }
  );

  nums.forEach((n) => io.observe(n));
}

function initRoleRotator() {
  const el = document.getElementById("roleRotator");
  if (!el || prefersReducedMotion) return;

  const roles = ["Web Developer", "UI Designer", "Chatbot Builder", "Pixel Game Dev"];
  let i = 0;

  function rotate() {
    el.classList.add("swap");
    setTimeout(() => {
      i = (i + 1) % roles.length;
      el.textContent = roles[i];
      el.classList.remove("swap");
    }, 350);
    setTimeout(rotate, 2600);
  }
  setTimeout(rotate, 2600);
}

function initCopyEmail() {
  const btn = document.getElementById("copyEmail");
  if (!btn) return;
  const label = btn.querySelector("span");
  const original = label ? label.textContent : "Salin";
  const email = "yukimizustore@gmail.com";

  btn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(email);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = email;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    btn.classList.add("copied");
    if (label) label.textContent = "Tersalin!";
    setTimeout(() => {
      btn.classList.remove("copied");
      if (label) label.textContent = original;
    }, 1600);
  });
}

function initYear() {
  const el = document.getElementById("year");
  if (el) el.textContent = new Date().getFullYear();
}

function initTheme() {
  const toggle = document.getElementById("themeToggle");
  const toggleMobile = document.getElementById("themeToggleMobile");
  const body = document.body;

  const savedTheme = localStorage.getItem("yuki-theme");
  let currentTheme = savedTheme || "dark";

  if (currentTheme === "light") {
    body.setAttribute("data-theme", "light");
  } else {
    body.removeAttribute("data-theme");
  }

  function switchTheme() {
    if (body.getAttribute("data-theme") === "light") {
      body.removeAttribute("data-theme");
      localStorage.setItem("yuki-theme", "dark");
    } else {
      body.setAttribute("data-theme", "light");
      localStorage.setItem("yuki-theme", "light");
    }
  }

  if (toggle) toggle.addEventListener("click", switchTheme);
  if (toggleMobile) toggleMobile.addEventListener("click", switchTheme);
}

/* Latar bentuk ambient — kanvas fixed di belakang konten, bergerak
   mengikuti gulir. Pola diadaptasi dari customer-motion.js Mizu: hanya
   digambar saat gulir berubah lalu loop tidur sendiri; mati total bila
   pengguna memilih prefers-reduced-motion. */
function initAmbientBackdrop() {
  if (prefersReducedMotion || !("IntersectionObserver" in window)) return;
  if (document.getElementById("ykAmbient")) return;

  const A = { ctx: null, canvas: null, W: 0, H: 0, dpr: 1, docH: 0,
    scroll: 0, smooth: 0, shapes: [], raf: null, dirty: true, idleSince: 0 };

  // Rantai "r, g, b" — terpisah dari token hex agar bisa dipakai di ctx.
  const INKS = {
    dark: { accent: "16, 185, 129", accent2: "52, 211, 153", faint: "104, 118, 110" },
    light: { accent: "5, 150, 105", accent2: "16, 185, 129", faint: "120, 130, 125" },
  };
  let INK = INKS.dark;

  function readInk() {
    INK = document.body.getAttribute("data-theme") === "light" ? INKS.light : INKS.dark;
  }

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  function buildShapes() {
    const { W, H } = A;
    const area = Math.max(320, W);
    // at = posisi gulir (0..1) bentuk masuk viewport, fy = jangkar vertikal,
    // k = kekuatan paralaks.
    return [
      { kind: "half", side: "right", at: 0.03, fy: 0.4, k: 1.15, x: W + 30, r: Math.min(area * 0.26, 330), rgb: INK.accent, alpha: 0.16, width: 2.6 },
      { kind: "dots", at: 0.12, fy: 0.62, k: 0.7, x: area * 0.06, gap: 24, cols: 5, rows: 4, r: 2.1, rgb: INK.faint, alpha: 0.16 },
      { kind: "line", at: 0.22, fy: 0.3, k: 1.3, dx1: 0.94, dy1: -0.1, dx2: 0.56, dy2: 0.26, rgb: INK.accent2, alpha: 0.2, width: 2.2 },
      { kind: "ring", at: 0.34, fy: 0.34, k: 1.45, x: area * 0.88, r: 44, rgb: INK.accent, alpha: 0.2, width: 2.4, phase: 0.9 },
      { kind: "half", side: "left", at: 0.46, fy: 0.52, k: 1.2, x: -40, r: Math.min(area * 0.2, 250), rgb: INK.accent2, alpha: 0.16, width: 2.6 },
      { kind: "arc", at: 0.58, fy: 0.6, k: 1.05, x: area * 0.5, r: Math.min(area * 0.36, 400), a0: Math.PI * 0.12, a1: Math.PI * 0.88, rgb: INK.faint, alpha: 0.12, width: 2.8 },
      { kind: "ring", at: 0.72, fy: 0.46, k: -1.2, x: area * 0.12, r: 58, rgb: INK.accent, alpha: 0.16, width: 2.2, phase: 1.3 },
      { kind: "half", side: "right", at: 0.86, fy: 0.5, k: 1.3, x: W + 50, r: Math.min(area * 0.18, 220), rgb: INK.accent2, alpha: 0.14, width: 2.6 },
      // Lajur tengah: bentuk kecil yang menembus kartu transparan.
      { kind: "ring", at: 0.06, fy: 0.58, k: 1.1, x: W * 0.42, r: 30, rgb: INK.accent2, alpha: 0.2, width: 2, phase: 1.1 },
      { kind: "diamond", at: 0.17, fy: 0.72, k: 0.9, x: W * 0.6, s: 20, rgb: INK.accent, alpha: 0.2, width: 2, rot: 1 },
      { kind: "wave", at: 0.28, fy: 0.48, k: 1.15, x: W * 0.28, len: Math.min(W * 0.4, 420), amp: 10, waves: 3, rgb: INK.accent2, alpha: 0.2, width: 2 },
      { kind: "dots", at: 0.39, fy: 0.4, k: 0.85, x: W * 0.46, gap: 22, cols: 4, rows: 3, r: 2, rgb: INK.accent, alpha: 0.16 },
      { kind: "ring", at: 0.5, fy: 0.3, k: 1.35, x: W * 0.62, r: Math.min(W * 0.09, 74), rgb: INK.accent2, alpha: 0.15, width: 2.2, phase: 0.7 },
      { kind: "diamond", at: 0.63, fy: 0.5, k: 1.1, x: W * 0.36, s: 28, rgb: INK.accent, alpha: 0.14, width: 2, rot: -1 },
      { kind: "wave", at: 0.77, fy: 0.64, k: 1, x: W * 0.44, len: Math.min(W * 0.34, 360), amp: 12, waves: 2.5, rgb: INK.accent2, alpha: 0.17, width: 2 },
      { kind: "ring", at: 0.93, fy: 0.38, k: 1.2, x: W * 0.52, r: 40, rgb: INK.accent, alpha: 0.18, width: 2.2, phase: 1.5 },
    ];
  }

  function measure() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const W = window.innerWidth;
    const H = window.innerHeight;
    const docH = Math.max(document.documentElement.scrollHeight, H);
    const resized = A.W !== W || A.H !== H || A.dpr !== dpr;
    const heightChanged = docH !== A.docH;
    A.W = W; A.H = H; A.dpr = dpr; A.docH = docH;
    if (resized || heightChanged) {
      A.canvas.width = Math.round(W * dpr);
      A.canvas.height = Math.round(H * dpr);
      A.canvas.style.width = W + "px";
      A.canvas.style.height = H + "px";
      A.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      A.shapes = buildShapes();
    }
    A.dirty = true;
  }

  function draw() {
    const ctx = A.ctx;
    if (!ctx) return;
    const { W, H, shapes, smooth } = A;
    ctx.clearRect(0, 0, W, H);
    const max = Math.max(1, A.docH - H);
    const p = clamp01(smooth / max);
    const phase = p * 6.2;

    for (const s of shapes) {
      const y = H * s.fy + (s.at - p) * H * s.k;
      if (y < -H * 0.9 || y > H * 1.9) continue;
      const t = easeOut(clamp01((p - (s.at - 0.16)) / 0.16));
      ctx.lineWidth = s.width;
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgb(" + s.rgb + ")";

      if (s.kind === "half") {
        const slide = (1 - t) * (s.side === "right" ? 1 : -1) * s.r * 0.4;
        ctx.save();
        ctx.globalAlpha = s.alpha * t;
        ctx.beginPath();
        if (s.side === "right") ctx.arc(s.x + slide, y, s.r, Math.PI * 0.5, Math.PI * 1.5);
        else ctx.arc(s.x + slide, y, s.r, -Math.PI * 0.5, Math.PI * 0.5);
        ctx.stroke();
        ctx.restore();
      } else if (s.kind === "line") {
        const x1 = W * s.dx1, x2 = W * s.dx2;
        const y1 = y + H * s.dy1, y2 = y + H * s.dy2;
        const mx = x1 + (x2 - x1) * t, my = y1 + (y2 - y1) * t;
        ctx.save();
        ctx.globalAlpha = s.alpha;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(mx, my);
        ctx.stroke();
        if (t > 0.02) {
          ctx.beginPath();
          ctx.arc(mx, my, 2.6, 0, Math.PI * 2);
          ctx.fillStyle = "rgb(" + s.rgb + ")";
          ctx.fill();
        }
        ctx.restore();
      } else if (s.kind === "arc") {
        ctx.save();
        ctx.globalAlpha = s.alpha * t;
        ctx.beginPath();
        ctx.arc(s.x, y, s.r, s.a0, s.a0 + (s.a1 - s.a0) * t);
        ctx.stroke();
        ctx.restore();
      } else if (s.kind === "ring") {
        const wob = Math.sin(phase * s.phase + s.at * 9) * 5;
        ctx.save();
        ctx.globalAlpha = s.alpha * t;
        ctx.beginPath();
        ctx.arc(s.x + wob, y, s.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = s.alpha * 0.55 * t;
        ctx.beginPath();
        ctx.arc(s.x + wob, y, s.r * 0.62, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (s.kind === "diamond") {
        const size = s.s * (0.6 + 0.4 * t);
        ctx.save();
        ctx.globalAlpha = s.alpha * t;
        ctx.translate(s.x, y);
        ctx.rotate(Math.PI / 4 + phase * 0.55 * s.rot);
        ctx.strokeRect(-size, -size, size * 2, size * 2);
        ctx.globalAlpha = s.alpha * 0.5 * t;
        ctx.strokeRect(-size * 0.45, -size * 0.45, size * 0.9, size * 0.9);
        ctx.restore();
      } else if (s.kind === "wave") {
        const len = s.len * t;
        ctx.save();
        ctx.globalAlpha = s.alpha;
        ctx.beginPath();
        for (let d = 0; d <= len; d += 6) {
          const yy = y + Math.sin((d / s.len) * Math.PI * 2 * s.waves + phase * 1.6) * s.amp;
          if (d === 0) ctx.moveTo(s.x + d, yy);
          else ctx.lineTo(s.x + d, yy);
        }
        ctx.stroke();
        ctx.restore();
      } else if (s.kind === "dots") {
        ctx.save();
        ctx.fillStyle = "rgb(" + s.rgb + ")";
        for (let c = 0; c < s.cols; c += 1) {
          for (let row = 0; row < s.rows; row += 1) {
            ctx.globalAlpha = s.alpha * t * (0.45 + 0.55 * Math.sin((c + row) * 1.3 + phase * 1.4));
            ctx.beginPath();
            ctx.arc(s.x + c * s.gap, y + row * s.gap, s.r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }
  }

  function readScroll() {
    const el = document.scrollingElement || document.documentElement;
    return window.scrollY || (el ? el.scrollTop : 0) || 0;
  }

  function frame() {
    A.raf = null;
    const scroll = readScroll();
    if (scroll !== A.scroll) { A.scroll = scroll; A.dirty = true; A.idleSince = 0; }
    const rest = A.scroll - A.smooth;
    if (Math.abs(rest) > 0.4) {
      A.smooth += rest * 0.14;
      A.dirty = true;
    } else if (A.smooth !== A.scroll) {
      A.smooth = A.scroll;
      A.dirty = true;
    }
    if (document.documentElement.scrollHeight !== A.docH) measure();
    if (A.dirty) { draw(); A.dirty = false; A.idleSince = performance.now(); }
    if (A.idleSince && performance.now() - A.idleSince > 700) return;
    A.raf = requestAnimationFrame(frame);
  }

  function wake() {
    A.dirty = true;
    if (A.raf === null) A.raf = requestAnimationFrame(frame);
  }

  const canvas = document.createElement("canvas");
  canvas.id = "ykAmbient";
  canvas.className = "yk-ambient";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) { canvas.remove(); return; }
  A.canvas = canvas;
  A.ctx = ctx;

  readInk();
  A.scroll = A.smooth = readScroll();
  measure();
  window.addEventListener("scroll", wake, { passive: true });
  window.addEventListener("resize", () => { measure(); wake(); }, { passive: true });

  // Konten (project grid) dirender setelah DOMContentLoaded; tinggi dokumen
  // baru stabil beberapa saat kemudian.
  setTimeout(() => { measure(); wake(); }, 600);
  setTimeout(() => { measure(); wake(); }, 1800);

  // Tema terang memakai tinta lebih gelap; bentuk dibangun ulang seketika.
  new MutationObserver(() => {
    readInk();
    A.shapes = buildShapes();
    wake();
  }).observe(document.body, { attributes: true, attributeFilter: ["data-theme"] });

  wake();
}

function initToTop() {
  const btn = document.getElementById("toTop");
  if (!btn) return;
  btn.addEventListener("click", (e) => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

function initHeadlineFx() {
  const hero = document.querySelector(".hero-title");
  if (hero && !hero.classList.contains("yk-ice")) {
    const isi = hero.innerHTML;
    const stack = document.createElement("span");
    stack.className = "yk-ice-stack";
    stack.innerHTML =
      '<span class="yk-ice-copy yk-ice-aura" aria-hidden="true">' + isi + "</span>" +
      '<span class="yk-ice-copy yk-tear-top" aria-hidden="true">' + isi + "</span>" +
      '<span class="yk-ice-copy yk-tear-bot" aria-hidden="true">' + isi + "</span>" +
      '<span class="yk-ice-base">' + isi + "</span>";
    hero.textContent = "";
    hero.classList.add("yk-ice");
    hero.appendChild(stack);
  }

  if (prefersReducedMotion) return;

  document.querySelectorAll(".fx-melt").forEach((el) => {
    if (el.dataset.ykSplit) return;
    el.dataset.ykSplit = "1";
    let i = 0;
    const pecah = (node) => {
      Array.from(node.childNodes).forEach((anak) => {
        if (anak.nodeType === 3) {
          const frag = document.createDocumentFragment();
          Array.from(anak.textContent).forEach((huruf) => {
            if (/\s/.test(huruf)) {
              frag.appendChild(document.createTextNode(huruf));
              return;
            }
            const span = document.createElement("span");
            span.className = "yk-char";
            span.style.setProperty("--i", i++);
            span.textContent = huruf;
            frag.appendChild(span);
          });
          anak.replaceWith(frag);
        } else if (anak.nodeType === 1) {
          pecah(anak);
        }
      });
    };
    pecah(el);
  });
}

function initEasterEgg() {
  const styleTitle = "color: #10b981; font-size: 32px; font-weight: 900; font-family: monospace; text-shadow: 0 0 10px rgba(16, 185, 129, 0.5);";
  const styleText = "color: #a4a8b0; font-size: 14px; font-family: sans-serif; line-height: 1.6;";
  console.log("%c✦ YUKI ✦", styleTitle);
  console.log(
    "%cHalo, sesama tukang ngoprek! Seneng ngeliat ada yang iseng ngecek Inspect Element.\n\nDaripada pusing benerin bootloop habis nge-flash custom kernel, atau mentok nyari setelan Magisk yang pas, mending kita kolaborasi aja.\n\nSaya suka banget hal-hal berbau optimasi performa. Kalau butuh temen ngobrol soal project atau mau kerja bareng, langsung sapa saya di WA ya!", 
    styleText
  );
}

document.addEventListener("DOMContentLoaded", () => {
  initReveal();
  initHeader();
  initActiveNav();
  initMobileMenu();
  initFaq();
  initCounters();
  initRoleRotator();
  initCopyEmail();
  initYear();
  initTheme();
  initToTop();
  initAmbientBackdrop();
  initHeadlineFx();
  initEasterEgg();
});