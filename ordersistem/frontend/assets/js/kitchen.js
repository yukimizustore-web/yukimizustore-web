'use strict';

const GROUPS = [
  {
    key: 'new',
    label: 'Pesanan Baru',
    description: 'Menunggu konfirmasi atau siap dimasak',
    statuses: ['pending', 'confirmed'],
    icon: 'inbox',
  },
  {
    key: 'cooking',
    label: 'Sedang Dimasak',
    description: 'Dalam proses persiapan',
    statuses: ['preparing'],
    icon: 'flame',
  },
  {
    key: 'ready',
    label: 'Siap Disajikan',
    description: 'Menunggu diantar pramusaji',
    statuses: ['ready'],
    icon: 'bell',
  },
];

const STATUS_LABEL = {
  pending: 'Menunggu Kasir',
  confirmed: 'Siap Dimasak',
  preparing: 'Dimasak',
  ready: 'Siap',
};

const TYPE_LABEL = { dine_in: 'Dine In', takeaway: 'Takeaway', delivery: 'Delivery' };

const ICONS = {
  inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11Z"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5Z"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  user: '<path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="7" r="4"/>',
  utensils: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
  bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4ZM3 6h18M16 10a4 4 0 0 1-8 0"/>',
  truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2M15 18H9M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62L17.3 8.38A1 1 0 0 0 16.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  table: '<path d="M3 9h18M5 9V6a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3M6 9v10M18 9v10"/>',
  note: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z"/>',
  play: '<polygon points="5 3 19 12 5 21 5 3"/>',
  check: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
  pause: '<rect width="4" height="16" x="6" y="4"/><rect width="4" height="16" x="14" y="4"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/>',
};

const state = {
  orders: [],
  loading: true,
  firstRender: true,
  animateColumns: true,
  seenIds: new Set(),
  newIds: new Set(),
  socketConnected: false,
  refreshTimer: null,
  filter: 'all',
  search: '',
  mobileTab: 'new',
  soundEnabled: false,
  audioContext: null,
  warningMinutes: 12,
  finalOrders: [],
  finalTotal: 0,
  finalLoading: false,
  clearAllArmed: false,
  clearAllTimer: null,
};

// Latar galaksi otonom: bintang putih melayang pelan, berkelip, dan kabut warna
// samar. Bergerak sendiri tanpa menunggu gulir; dijeda saat tab tidak terlihat.
const motion = {
  canvas: null,
  ctx: null,
  W: 0,
  H: 0,
  dpr: 1,
  stars: [],
  orbs: [],
  starSprites: [],
  orbSprites: [],
  raf: 0,
  last: 0,
  drawnAt: 0,
  time: 0,
  pending: 0,
};

const MOTION_FRAME_MS = 1000 / 30;
const MOTION_MAX_DPR = 1.5;
const MOTION_TINTS = ['255, 255, 255', '214, 248, 228', '244, 240, 210'];

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function svg(name) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
}

function setConnection(connected) {
  state.socketConnected = connected;
  const dot = document.getElementById('kd-dot');
  const text = document.getElementById('kd-conn-text');
  if (dot) dot.classList.toggle('on', connected);
  if (text) text.textContent = connected ? 'Realtime terhubung' : 'Terputus — polling aktif';
}

function showBanner(message) {
  const banner = document.getElementById('kd-banner');
  if (!banner) return;
  banner.className = message ? 'kd-banner error' : 'kd-banner';
  banner.textContent = '';
  if (message) {
    banner.innerHTML = svg('alert');
    banner.appendChild(el('span', null, message));
  }
}

function toast(message, type) {
  const region = document.getElementById('kd-toasts');
  if (!region) return;
  const item = el('div', 'kd-toast' + (type === 'error' ? ' error' : ''), message);
  region.appendChild(item);
  setTimeout(() => {
    item.classList.add('out');
    setTimeout(() => item.remove(), 260);
  }, 2600);
}

function parseCreatedAt(value) {
  if (!value) return null;
  const date = new Date(String(value).replace(' ', 'T'));
  return Number.isNaN(date.getTime()) ? null : date;
}

/* ---------- Latar galaksi otomatis ---------- */
function reducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Kanvas latar hanya hidup untuk rupa gerak dengan tingkat efek di atas nol.
// window.MizuGaya dipasang gaya-init.js; pada gaya statis kanvasnya disembunyikan
// dan loop requestAnimationFrame tidak pernah dimulai.
function gayaStatis() {
  return Boolean(window.MizuGaya) && !window.MizuGaya.bergerak();
}

const rand = (min, max) => min + Math.random() * (max - min);

function makeStarSprite(rgb) {
  const size = 64;
  const sprite = document.createElement('canvas');
  sprite.width = size;
  sprite.height = size;
  const sctx = sprite.getContext('2d');
  if (!sctx) return sprite;
  const g = sctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, `rgba(${rgb}, 1)`);
  g.addColorStop(0.16, `rgba(${rgb}, 0.72)`);
  g.addColorStop(0.42, `rgba(${rgb}, 0.14)`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  sctx.fillStyle = g;
  sctx.fillRect(0, 0, size, size);
  return sprite;
}

function makeOrbSprite(rgb) {
  const size = 256;
  const sprite = document.createElement('canvas');
  sprite.width = size;
  sprite.height = size;
  const sctx = sprite.getContext('2d');
  if (!sctx) return sprite;
  const g = sctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, `rgba(${rgb}, 0.5)`);
  g.addColorStop(0.38, `rgba(${rgb}, 0.18)`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  sctx.fillStyle = g;
  sctx.fillRect(0, 0, size, size);
  return sprite;
}

function ensureMotionAssets() {
  if (!motion.starSprites.length) motion.starSprites = MOTION_TINTS.map(makeStarSprite);
  if (!motion.orbSprites.length) {
    motion.orbSprites = [makeOrbSprite('255, 255, 255'), makeOrbSprite('150, 226, 184'), makeOrbSprite('206, 226, 150')];
  }
}

function buildStarField() {
  const { W, H } = motion;
  const count = Math.round(Math.min(180, Math.max(110, (W * H) / 8500)));
  const stars = [];
  for (let i = 0; i < count; i += 1) {
    const depth = rand(0.35, 1);
    const bright = Math.random() < 0.13;
    const tint = Math.random() < 0.09 ? 2 : Math.random() < 0.22 ? 1 : 0;
    stars.push({
      x: Math.random() * W,
      y: Math.random() * H,
      depth,
      r: Math.max(0.7, (bright ? rand(1.8, 2.9) : rand(0.8, 1.8)) * depth),
      vx: -rand(4, 14) * depth,
      vy: rand(2, 8) * depth,
      alpha: (bright ? rand(0.65, 0.95) : rand(0.35, 0.75)) * (0.65 + depth * 0.35),
      twinkle: rand(0.35, 1.4),
      phase: Math.random() * Math.PI * 2,
      sprite: tint,
    });
  }
  return stars;
}

function buildOrbs() {
  return [
    { x: 0.14, y: 0.2, rx: 0.7, ry: 0.55, alpha: 0.14, phase: 0.5, speed: 0.045, drift: 0.035, sprite: 1 },
    { x: 0.86, y: 0.78, rx: 0.62, ry: 0.5, alpha: 0.12, phase: 2.4, speed: 0.037, drift: 0.045, sprite: 2 },
    { x: 0.52, y: 0.48, rx: 0.9, ry: 0.65, alpha: 0.085, phase: 4.1, speed: 0.026, drift: 0.028, sprite: 0 },
  ];
}

function sizeMotion() {
  if (!motion.ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, MOTION_MAX_DPR);
  const W = window.innerWidth;
  const H = window.innerHeight;
  if (W === motion.W && H === motion.H && dpr === motion.dpr) return;
  motion.W = W;
  motion.H = H;
  motion.dpr = dpr;
  motion.canvas.width = Math.round(W * dpr);
  motion.canvas.height = Math.round(H * dpr);
  motion.canvas.style.width = W + 'px';
  motion.canvas.style.height = H + 'px';
  motion.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  motion.stars = buildStarField();
  motion.orbs = buildOrbs();
}

function drawMeteor(ctx, time) {
  const cycle = 23;
  const active = 1.7;
  const local = time % cycle;
  if (local > active) return;
  const t = local / active;
  const headX = motion.W * (0.92 - 0.55 * t);
  const headY = motion.H * (0.12 + 0.3 * t);
  const dx = motion.W * 0.22;
  const dy = -motion.H * 0.14;
  const fade = Math.sin(t * Math.PI);
  const g = ctx.createLinearGradient(headX, headY, headX + dx, headY + dy);
  g.addColorStop(0, `rgba(255, 255, 255, ${0.55 * fade})`);
  g.addColorStop(0.35, `rgba(214, 248, 228, ${0.18 * fade})`);
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.strokeStyle = g;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(headX, headY);
  ctx.lineTo(headX + dx, headY + dy);
  ctx.stroke();
  ctx.drawImage(motion.starSprites[0], headX - 10, headY - 10, 20, 20);
  ctx.fillStyle = `rgba(255, 255, 255, ${0.7 * fade})`;
  ctx.beginPath();
  ctx.arc(headX, headY, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawMotion(dt) {
  const ctx = motion.ctx;
  if (!ctx || motion.canvas.hidden) return;
  const { W, H } = motion;
  if (!motion.stars.length) motion.stars = buildStarField();
  if (!motion.orbs.length) motion.orbs = buildOrbs();

  if (dt > 0) {
    for (const star of motion.stars) {
      star.x += star.vx * dt;
      star.y += star.vy * dt;
      if (star.x < -24) star.x = W + 24;
      else if (star.x > W + 24) star.x = -24;
      if (star.y > H + 24) {
        star.y = -24;
        star.x = Math.random() * W;
      }
    }
  }

  const time = motion.time;
  ctx.clearRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';

  for (const orb of motion.orbs) {
    const sprite = motion.orbSprites[orb.sprite];
    if (!sprite) continue;
    const breathe = 0.86 + 0.14 * Math.sin(time * orb.speed + orb.phase);
    const ox = (orb.x + Math.sin(time * orb.speed * 0.9 + orb.phase) * orb.drift) * W;
    const oy = (orb.y + Math.cos(time * orb.speed * 0.7 + orb.phase) * orb.drift * 0.8) * H;
    const ow = W * orb.rx;
    const oh = H * orb.ry;
    ctx.globalAlpha = orb.alpha * breathe;
    ctx.drawImage(sprite, ox - ow / 2, oy - oh / 2, ow, oh);
  }

  for (const star of motion.stars) {
    const sprite = motion.starSprites[star.sprite];
    if (!sprite) continue;
    const twinkle = 0.62 + 0.38 * Math.sin(time * star.twinkle + star.phase);
    const glow = star.r * (8 + 5 * twinkle);
    ctx.globalAlpha = star.alpha * (0.55 + 0.45 * twinkle);
    ctx.drawImage(sprite, star.x - glow / 2, star.y - glow / 2, glow, glow);
    ctx.globalAlpha = star.alpha * (0.7 + 0.3 * twinkle);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.beginPath();
    ctx.arc(star.x, star.y, Math.max(0.45, star.r * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 1;
  drawMeteor(ctx, time);
  ctx.globalCompositeOperation = 'source-over';
}

function tickMotion(now) {
  motion.raf = 0;
  if (!motion.ctx || motion.canvas.hidden || reducedMotion() || document.hidden) return;
  const elapsed = motion.last ? Math.min(0.05, (now - motion.last) / 1000) : 0.016;
  motion.last = now;
  motion.time += elapsed;
  motion.pending += elapsed;
  if (!motion.drawnAt) motion.drawnAt = now - MOTION_FRAME_MS;
  if (now - motion.drawnAt >= MOTION_FRAME_MS) {
    motion.drawnAt = now;
    drawMotion(motion.pending);
    motion.pending = 0;
  }
  motion.raf = requestAnimationFrame(tickMotion);
}

function startMotion() {
  if (!motion.ctx || motion.canvas.hidden || reducedMotion() || document.hidden || motion.raf) return;
  motion.last = 0;
  motion.pending = 0;
  motion.raf = requestAnimationFrame(tickMotion);
}

function stopMotion() {
  if (motion.raf) cancelAnimationFrame(motion.raf);
  motion.raf = 0;
  motion.last = 0;
}

function applyMotionPreference() {
  const canvas = motion.canvas;
  if (!canvas) return;
  if (reducedMotion() || gayaStatis()) {
    stopMotion();
    if (motion.ctx) motion.ctx.clearRect(0, 0, motion.W, motion.H);
    canvas.hidden = true;
    return;
  }
  if (!motion.ctx) {
    motion.ctx = canvas.getContext('2d');
    if (!motion.ctx) return;
  }
  ensureMotionAssets();
  canvas.hidden = false;
  sizeMotion();
  drawMotion(0);
  startMotion();
}

function initMotion() {
  const canvas = document.getElementById('kd-motion');
  if (!canvas) return;
  motion.canvas = canvas;

  if (reducedMotion() || gayaStatis()) {
    canvas.hidden = true;
    return;
  }

  motion.ctx = canvas.getContext('2d');
  if (!motion.ctx) return;
  ensureMotionAssets();

  sizeMotion();
  drawMotion(0);
  startMotion();

  window.addEventListener('resize', () => {
    sizeMotion();
    if (!motion.raf) drawMotion(0);
    startMotion();
  }, { passive: true });

  const board = document.getElementById('kd-board');
  if (board) {
    board.addEventListener('scroll', syncActiveTab, { passive: true });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopMotion();
    else startMotion();
  });

  const query = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (query.addEventListener) query.addEventListener('change', applyMotionPreference);
  else if (query.addListener) query.addListener(applyMotionPreference);
}

function elapsedMinutes(createdAt) {
  const created = parseCreatedAt(createdAt);
  return created ? Math.max(0, Math.floor((Date.now() - created.getTime()) / 60000)) : null;
}

function elapsedLabel(createdAt) {
  const minutes = elapsedMinutes(createdAt);
  if (minutes == null) return '—';
  if (minutes < 60) return minutes + ' mnt';
  const hours = Math.floor(minutes / 60);
  return hours + ' j ' + (minutes % 60) + ' mnt';
}

function timerClass(createdAt) {
  const minutes = elapsedMinutes(createdAt);
  if (minutes == null) return '';
  if (minutes >= state.warningMinutes * 2) return 'late';
  if (minutes >= state.warningMinutes) return 'warning';
  return '';
}

function shortCode(orderCode) {
  const code = String(orderCode || '—');
  const part = code.split('-').pop();
  return '#' + (part || code);
}

function typeIcon(orderType) {
  if (orderType === 'dine_in') return 'utensils';
  if (orderType === 'delivery') return 'truck';
  return 'bag';
}

function matchesFilter(order) {
  if (state.filter !== 'all' && order.order_type !== state.filter) return false;
  if (!state.search) return true;
  const itemNames = (order.items || []).map((item) => item.product_name).join(' ');
  const haystack = [
    order.order_code,
    order.customer_name,
    order.table_number,
    order.customer_note,
    TYPE_LABEL[order.order_type],
    itemNames,
  ].join(' ').toLocaleLowerCase('id-ID');
  return haystack.includes(state.search);
}

function filteredOrders() {
  return state.orders.filter(matchesFilter);
}

function updateCounts(visibleOrders) {
  const active = document.getElementById('kd-active-count');
  const ready = document.getElementById('kd-ready-count');
  if (active) active.textContent = String(state.orders.length);
  if (ready) ready.textContent = String(state.orders.filter((order) => order.status === 'ready').length);

  GROUPS.forEach((group) => {
    const count = visibleOrders.filter((order) => group.statuses.includes(order.status)).length;
    const tabCount = document.getElementById('kd-tab-' + group.key);
    if (tabCount) tabCount.textContent = String(count);
  });
}

function metaItem(icon, text, extraClass) {
  const item = el('span', 'kd-meta-item' + (extraClass ? ' ' + extraClass : ''));
  item.innerHTML = svg(icon);
  item.appendChild(el('span', null, text));
  return item;
}

function labelAmbil(order) {
  if (order.order_type !== 'dine_in') return 'Pramusaji: siapkan untuk dibawa';
  if (order.table_number) return 'Pramusaji: antar ke Meja ' + order.table_number;
  return 'Pramusaji: ambil pesanan ini';
}

function buildAction(order) {
  const action = el('div', 'kd-action');

  if (order.status === 'pending') {
    const waiting = el('div', 'kd-waiting');
    waiting.innerHTML = svg('pause');
    waiting.appendChild(el('span', null, MizuSite.text('staff.layarDapur.menungguKonfirmasiKasir', 'Menunggu konfirmasi kasir')));
    action.appendChild(waiting);
    return action;
  }

  if (order.status === 'ready') {
    const ready = el('div', 'kd-ready-flag');
    ready.innerHTML = svg('bell');
    // Lajur kanan adalah perintah angkut untuk pramusaji, bukan status kasir:
    // dapur sudah selesai, yang ditunggu adalah pengambilan makanan.
    ready.appendChild(el('span', null, labelAmbil(order)));
    action.appendChild(ready);
    return action;
  }

  const nextStatus = order.status === 'confirmed' ? 'preparing' : 'ready';
  const label = order.status === 'confirmed' ? 'Mulai Masak' : 'Tandai Siap';
  const icon = order.status === 'confirmed' ? 'play' : 'check';
  const button = el('button', 'kd-advance');
  button.type = 'button';
  button.innerHTML = svg(icon);
  button.appendChild(el('span', null, label));
  button.addEventListener('click', () => advanceOrder(button, order, nextStatus, label, icon));
  action.appendChild(button);
  return action;
}

function buildCard(order) {
  const card = el('article', 'kd-card status-' + order.status + (state.newIds.has(order.id) ? ' is-new' : ''));
  card.dataset.createdAt = order.created_at || '';
  card.dataset.orderId = String(order.id);

  const head = el('div', 'kd-card-head');
  const identity = el('div');
  identity.appendChild(el('span', 'kd-order-short', shortCode(order.order_code)));
  const fullCode = el('span', 'kd-order-full', order.order_code || '—');
  fullCode.title = order.order_code || '';
  identity.appendChild(fullCode);
  head.appendChild(identity);
  head.appendChild(el('span', 'kd-status', STATUS_LABEL[order.status] || order.status));
  card.appendChild(head);

  const meta = el('div', 'kd-meta');
  const timer = metaItem('clock', elapsedLabel(order.created_at), 'kd-timer ' + timerClass(order.created_at));
  timer.querySelector('span').className = 'kd-timer-text';
  meta.appendChild(timer);
  meta.appendChild(metaItem('user', order.customer_name || 'Tanpa nama', 'kd-customer'));
  const typeText = order.order_type === 'dine_in' && order.table_number
    ? 'Meja ' + order.table_number
    : (TYPE_LABEL[order.order_type] || order.order_type || '—');
  meta.appendChild(metaItem(typeIcon(order.order_type), typeText));
  card.appendChild(meta);

  const items = el('ul', 'kd-items');
  (order.items || []).forEach((item) => {
    const row = el('li');
    row.appendChild(el('span', 'kd-qty', item.quantity + '×'));
    row.appendChild(el('span', 'kd-item-name', item.product_name || 'Item'));
    items.appendChild(row);
  });
  if (!(order.items || []).length) {
    const row = el('li');
    row.appendChild(el('span', 'kd-item-name', MizuSite.text('staff.layarDapur.detailItemBelumTersedia', 'Detail item belum tersedia')));
    items.appendChild(row);
  }
  card.appendChild(items);

  if (order.customer_note) {
    const note = el('div', 'kd-note');
    note.innerHTML = svg('note');
    note.appendChild(el('span', null, order.customer_note));
    card.appendChild(note);
  }

  card.appendChild(buildAction(order));
  return card;
}

function buildColumn(group, orders) {
  const enteringClass = state.animateColumns && !state.loading ? ' is-entering' : '';
  const column = el('section', 'kd-column kd-column-' + group.key + enteringClass);
  column.dataset.group = group.key;

  const head = el('header', 'kd-column-head');
  const title = el('div', 'kd-column-title');
  title.appendChild(el('span', 'kd-column-dot'));
  const copy = el('div');
  copy.appendChild(el('h2', null, group.label));
  copy.appendChild(el('p', null, group.description));
  title.appendChild(copy);
  head.appendChild(title);
  head.appendChild(el('span', 'kd-count', String(orders.length)));
  column.appendChild(head);

  const list = el('div', 'kd-list');
  if (state.loading) {
    list.appendChild(el('div', 'kd-skeleton'));
    list.appendChild(el('div', 'kd-skeleton'));
  } else if (!orders.length) {
    const empty = el('div', 'kd-empty');
    empty.innerHTML = svg(group.icon);
    const hasQuery = state.filter !== 'all' || Boolean(state.search);
    empty.appendChild(el('span', null, hasQuery ? 'Tidak ada pesanan yang cocok' : 'Tidak ada pesanan'));
    list.appendChild(empty);
  } else {
    orders.forEach((order) => list.appendChild(buildCard(order)));
  }
  column.appendChild(list);
  return column;
}

function render() {
  const board = document.getElementById('kd-board');
  if (!board) return;

  const boardLeft = board.scrollLeft;
  const scrollPositions = {};
  board.querySelectorAll('.kd-column').forEach((column) => {
    const list = column.querySelector('.kd-list');
    if (list) scrollPositions[column.dataset.group] = list.scrollTop;
  });

  const visible = filteredOrders();
  board.textContent = '';
  GROUPS.forEach((group) => {
    const orders = visible.filter((order) => group.statuses.includes(order.status));
    const column = buildColumn(group, orders);
    board.appendChild(column);
    const list = column.querySelector('.kd-list');
    if (list && scrollPositions[group.key] != null) list.scrollTop = scrollPositions[group.key];
  });
  board.scrollLeft = boardLeft;
  updateCounts(visible);
  syncActiveTab();
  if (!state.loading) state.animateColumns = false;
}

// Tab bawah hanya penanda kolom yang sedang terlihat di papan mendatar.
function syncActiveTab() {
  const board = document.getElementById('kd-board');
  if (!board) return;
  const columns = Array.from(board.querySelectorAll('.kd-column'));
  if (!columns.length) return;
  let active = columns[0];
  let best = Infinity;
  columns.forEach((column) => {
    const distance = Math.abs(column.offsetLeft - board.offsetLeft - board.scrollLeft);
    if (distance < best) {
      best = distance;
      active = column;
    }
  });
  state.mobileTab = active.dataset.group;
  document.querySelectorAll('.kd-mobile-tab').forEach((tab) => {
    tab.classList.toggle('active', tab.dataset.tab === state.mobileTab);
  });
}

/* ---------- Pesanan selesai/dibatalkan ---------- */
function setFinalCount(total) {
  const value = Number.isFinite(total) ? Math.max(0, total) : 0;
  state.finalTotal = value;
  const badge = document.getElementById('kd-final-count');
  if (badge) badge.textContent = String(value);
  const button = document.getElementById('kd-final-button');
  if (button) {
    button.title = value
      ? value + ' pesanan selesai/dibatalkan siap dikeluarkan'
      : 'Tidak ada pesanan selesai atau dibatalkan';
  }
}

async function refreshFinalCount() {
  try {
    const data = await api.getKitchenFinalOrders();
    setFinalCount(Number(data && data.total) || 0);
  } catch (error) {
    // Hitungan dibiarkan apa adanya; tombol tetap bisa membuka daftar.
  }
}

function finalTimeLabel(value) {
  const date = parseCreatedAt(value);
  if (!date) return '—';
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function buildFinalRow(order) {
  const row = el('div', 'kd-final-row');

  const info = el('div');
  info.appendChild(el('span', 'kd-final-code', order.order_code || '—'));
  const meta = el('span', 'kd-final-meta');
  const done = order.status === 'completed';
  meta.appendChild(el('span', 'kd-final-status ' + (done ? 'completed' : 'cancelled'), done ? 'Selesai' : 'Dibatalkan'));
  const typeText = order.order_type === 'dine_in' && order.table_number
    ? 'Meja ' + order.table_number
    : (TYPE_LABEL[order.order_type] || order.order_type || '—');
  meta.appendChild(document.createTextNode([
    order.customer_name || 'Tanpa nama',
    typeText,
    finalTimeLabel(order.updated_at || order.created_at),
  ].join(' · ')));
  info.appendChild(meta);
  row.appendChild(info);

  const button = el('button', 'kd-clear-one');
  button.type = 'button';
  button.innerHTML = svg('trash');
  button.appendChild(el('span', null, MizuSite.text('staff.layarDapur.keluarkan', 'Keluarkan')));
  button.addEventListener('click', () => clearFinalOrder(order, button));
  row.appendChild(button);
  return row;
}

function renderFinalList() {
  const list = document.getElementById('kd-final-list');
  if (!list) return;
  list.textContent = '';

  if (state.finalLoading) {
    list.appendChild(el('div', 'kd-skeleton'));
    return;
  }
  if (!state.finalOrders.length) {
    const empty = el('div', 'kd-empty');
    empty.innerHTML = svg('check');
    empty.appendChild(el('span', null, MizuSite.text('staff.layarDapur.tidakAdaPesananSelesai2', 'Tidak ada pesanan selesai atau dibatalkan.')));
    list.appendChild(empty);
    return;
  }
  if (state.finalTotal > state.finalOrders.length) {
    list.appendChild(el('p', 'kd-final-note', MizuSite.text('staff.layarDapur.menampilkan', 'Menampilkan') + " " + state.finalOrders.length + ' pesanan terbaru dari ' + state.finalTotal + '.'));
  }
  state.finalOrders.forEach((order) => list.appendChild(buildFinalRow(order)));
}

function resetClearAll() {
  clearTimeout(state.clearAllTimer);
  state.clearAllArmed = false;
  const button = document.getElementById('kd-clear-all');
  if (!button) return;
  button.classList.remove('confirming');
  button.textContent = MizuSite.text('staff.layarDapur.keluarkanSemua', 'Keluarkan semua');
  button.disabled = state.finalLoading || !state.finalOrders.length;
}

function armClearAll() {
  if (state.clearAllArmed) return true;
  state.clearAllArmed = true;
  const button = document.getElementById('kd-clear-all');
  if (button) {
    button.classList.add('confirming');
    button.textContent = MizuSite.text('staff.layarDapur.klikLagiUntukKeluarkan', 'Klik lagi untuk keluarkan');
  }
  clearTimeout(state.clearAllTimer);
  state.clearAllTimer = setTimeout(resetClearAll, 4000);
  return false;
}

async function loadFinalOrders() {
  state.finalLoading = true;
  renderFinalList();
  try {
    const data = await api.getKitchenFinalOrders();
    state.finalOrders = Array.isArray(data && data.orders) ? data.orders : [];
    setFinalCount(Number(data && data.total) || 0);
    showBanner('');
  } catch (error) {
    state.finalOrders = [];
    showBanner(error.message || 'Gagal memuat pesanan selesai.');
    toast('Daftar pesanan selesai gagal dimuat.', 'error');
  }
  state.finalLoading = false;
  renderFinalList();
  resetClearAll();
}

async function clearFinalOrder(order, button) {
  if (button.disabled) return;
  button.disabled = true;
  button.textContent = '';
  button.appendChild(el('span', 'kd-spinner'));

  try {
    await api.clearOrderFromDashboard(order.id);
    showBanner('');
    toast('Pesanan ' + shortCode(order.order_code) + ' dipindah ke Riwayat.');
    await loadFinalOrders();
  } catch (error) {
    showBanner(error.message || 'Gagal mengeluarkan pesanan dari daftar.');
    toast('Pesanan gagal dikeluarkan.', 'error');
    button.disabled = false;
    button.innerHTML = svg('trash');
    button.appendChild(el('span', null, MizuSite.text('staff.layarDapur.keluarkan', 'Keluarkan')));
  }
}

async function clearAllFinalOrders() {
  if (state.finalLoading || !state.finalOrders.length) return;
  if (!armClearAll()) return;

  const button = document.getElementById('kd-clear-all');
  if (button) {
    button.disabled = true;
    button.classList.remove('confirming');
    button.textContent = MizuSite.text('staff.layarDapur.mengeluarkan', 'Mengeluarkan…');
  }

  try {
    const result = await api.clearFinishedFromDashboard();
    const cleared = Number(result && result.cleared) || 0;
    showBanner('');
    toast(cleared ? cleared + ' pesanan dipindah ke Riwayat.' : 'Tidak ada pesanan yang perlu dikeluarkan.');
    await loadFinalOrders();
  } catch (error) {
    showBanner(error.message || 'Gagal mengeluarkan pesanan selesai.');
    toast('Pembersihan daftar gagal.', 'error');
    resetClearAll();
  }
}

function openFinalOrders() {
  const modal = document.getElementById('kd-final-modal');
  if (!modal) return;
  modal.hidden = false;
  document.getElementById('kd-final-close').focus();
  loadFinalOrders();
}

function closeFinalOrders() {
  const modal = document.getElementById('kd-final-modal');
  if (modal) modal.hidden = true;
  resetClearAll();
}

function updateTimers() {
  document.querySelectorAll('.kd-card').forEach((card) => {
    const timer = card.querySelector('.kd-timer');
    const text = card.querySelector('.kd-timer-text');
    if (!timer || !text) return;
    timer.classList.remove('warning', 'late');
    const cls = timerClass(card.dataset.createdAt);
    if (cls) timer.classList.add(cls);
    text.textContent = elapsedLabel(card.dataset.createdAt);
  });
}

async function advanceOrder(button, order, nextStatus, label, icon) {
  if (button.disabled) return;
  button.disabled = true;
  button.textContent = '';
  button.appendChild(el('span', 'kd-spinner'));
  button.appendChild(el('span', null, MizuSite.text('staff.layarDapur.memproses', 'Memproses…')));

  try {
    await api.updateOrderStatus(order.id, nextStatus);
    showBanner('');
    toast(nextStatus === 'ready' ? 'Pesanan ditandai siap.' : 'Pesanan mulai dimasak.');
    await load();
  } catch (error) {
    showBanner(error.message || 'Gagal memperbarui status pesanan.');
    toast('Status pesanan gagal diperbarui.', 'error');
    button.disabled = false;
    button.innerHTML = svg(icon);
    button.appendChild(el('span', null, label));
  }
}

function updateSeenIds(orders) {
  const currentIds = new Set(orders.map((order) => order.id));
  state.newIds = new Set();
  if (!state.firstRender) {
    currentIds.forEach((id) => {
      if (!state.seenIds.has(id)) state.newIds.add(id);
    });
  }
  state.seenIds = currentIds;
}

function beep() {
  if (!state.soundEnabled) return;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    if (!state.audioContext) state.audioContext = new AudioContext();
    const context = state.audioContext;
    if (context.state === 'suspended') context.resume();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(760, context.currentTime);
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.16, context.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.24);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.25);
  } catch (error) {
    state.soundEnabled = false;
    syncSoundControls();
  }
}

/* ---------- Blok rupa (harmoni/profesional) ---------- */
// Semua angka dihitung dari antrean yang baru dimuat load(); tidak ada
// permintaan tambahan dan tidak ada nilai karangan.
function muatBlokGaya() {
  if (!window.MizuGaya) return;
  const antrean = state.orders.filter((o) => o.status === 'pending' || o.status === 'preparing');
  const porsi = state.orders.reduce((t, o) =>
    t + (o.items || []).reduce((s, i) => s + (Number(i.quantity) || 0), 0), 0);
  const terlama = antrean.length
    ? Math.max.apply(null, antrean.map((o) => elapsedMinutes(o.created_at)))
    : 0;
  const siap = state.orders.filter((o) => o.status === 'ready').length;
  MizuGaya.blok('dapur', [
    { nama: 'antrean', label: 'Pesanan dalam antrean', nilai: state.orders.length ? MizuGaya.angka(state.orders.length) : null },
    { nama: 'porsi', label: 'Porsi sedang dikerjakan', nilai: porsi ? MizuGaya.angka(porsi) : null },
    { nama: 'terlama', label: 'Antrean terlama', nilai: terlama ? MizuGaya.angka(Math.round(terlama)) + ' menit' : null },
    { nama: 'siap', label: 'Siap diantar', nilai: siap ? MizuGaya.angka(siap) : null },
  ]);
}

async function load(options) {
  try {
    const orders = await api.getKitchenOrders();
    const nextOrders = Array.isArray(orders) ? orders : [];
    updateSeenIds(nextOrders);
    state.orders = nextOrders;
    state.loading = false;
    showBanner('');
    render();
    muatBlokGaya();
    if (state.newIds.size) {
      beep();
      if (!options || !options.silent) toast(state.newIds.size + ' pesanan baru masuk.');
    }
    state.firstRender = false;
  } catch (error) {
    state.loading = false;
    showBanner(error.message || 'Gagal memuat antrean dapur.');
    render();
  }
  refreshFinalCount();
}

function scheduleRefresh() {
  clearTimeout(state.refreshTimer);
  state.refreshTimer = setTimeout(() => load(), 280);
}

function initRealtime() {
  if (typeof io === 'undefined') {
    setConnection(false);
    return;
  }
  const socket = io();
  socket.on('connect', () => {
    setConnection(true);
    socket.emit('kasir:watch');
    scheduleRefresh();
  });
  socket.on('disconnect', () => setConnection(false));
  socket.on('connect_error', () => setConnection(false));
  socket.on('order:created', scheduleRefresh);
  socket.on('order:status-updated', scheduleRefresh);
}

function tickClock() {
  const now = new Date();
  const clock = document.getElementById('kd-clock');
  const date = document.getElementById('kd-date');
  if (clock) {
    clock.textContent = [now.getHours(), now.getMinutes(), now.getSeconds()]
      .map((value) => String(value).padStart(2, '0'))
      .join(':');
  }
  if (date) {
    date.textContent = now.toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }
}

function syncSoundControls() {
  const button = document.getElementById('kd-sound');
  const setting = document.getElementById('kd-sound-setting');
  if (button) {
    button.classList.toggle('active', state.soundEnabled);
    button.setAttribute('aria-label', state.soundEnabled ? 'Nonaktifkan suara notifikasi' : 'Aktifkan suara notifikasi');
    button.title = state.soundEnabled ? 'Suara aktif' : 'Suara nonaktif';
  }
  if (setting) setting.checked = state.soundEnabled;
}

function setSound(enabled) {
  state.soundEnabled = Boolean(enabled);
  syncSoundControls();
  toast(state.soundEnabled ? 'Suara pesanan baru diaktifkan.' : 'Suara pesanan baru dinonaktifkan.');
}

function openSettings() {
  const modal = document.getElementById('kd-settings-modal');
  if (!modal) return;
  modal.hidden = false;
  document.getElementById('kd-density').focus();
}

function closeSettings() {
  const modal = document.getElementById('kd-settings-modal');
  if (modal) modal.hidden = true;
}

function initControls() {
  document.querySelectorAll('.kd-filter').forEach((button) => {
    button.addEventListener('click', () => {
      state.filter = button.dataset.filter || 'all';
      document.querySelectorAll('.kd-filter').forEach((item) => item.classList.toggle('active', item === button));
      render();
    });
  });

  const search = document.getElementById('kd-search');
  if (search) {
    search.addEventListener('input', () => {
      state.search = search.value.trim().toLocaleLowerCase('id-ID');
      render();
    });
  }

  const refresh = document.getElementById('kd-refresh');
  if (refresh) {
    refresh.addEventListener('click', async () => {
      if (refresh.disabled) return;
      refresh.disabled = true;
      refresh.classList.add('spin');
      await load({ silent: true });
      setTimeout(() => {
        refresh.disabled = false;
        refresh.classList.remove('spin');
      }, 350);
    });
  }

  const board = document.getElementById('kd-board');
  document.querySelectorAll('.kd-mobile-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      state.mobileTab = tab.dataset.tab || 'new';
      document.querySelectorAll('.kd-mobile-tab').forEach((item) => item.classList.toggle('active', item === tab));
      const target = board && board.querySelector('.kd-column[data-group="' + state.mobileTab + '"]');
      if (target) {
        board.scrollTo({
          left: target.offsetLeft - board.offsetLeft,
          behavior: reducedMotion() ? 'auto' : 'smooth',
        });
      }
    });
  });

  const finalButton = document.getElementById('kd-final-button');
  if (finalButton) finalButton.addEventListener('click', openFinalOrders);
  const finalClose = document.getElementById('kd-final-close');
  if (finalClose) finalClose.addEventListener('click', closeFinalOrders);
  const finalModal = document.getElementById('kd-final-modal');
  if (finalModal) {
    finalModal.addEventListener('click', (event) => {
      if (event.target === finalModal) closeFinalOrders();
    });
  }
  const clearAllButton = document.getElementById('kd-clear-all');
  if (clearAllButton) clearAllButton.addEventListener('click', clearAllFinalOrders);

  const soundButton = document.getElementById('kd-sound');
  if (soundButton) soundButton.addEventListener('click', () => setSound(!state.soundEnabled));

  const settingsButton = document.getElementById('kd-settings');
  const settingsClose = document.getElementById('kd-settings-close');
  const settingsModal = document.getElementById('kd-settings-modal');
  if (settingsButton) settingsButton.addEventListener('click', openSettings);
  if (settingsClose) settingsClose.addEventListener('click', closeSettings);
  if (settingsModal) {
    settingsModal.addEventListener('click', (event) => {
      if (event.target === settingsModal) closeSettings();
    });
  }

  const density = document.getElementById('kd-density');
  if (density) {
    density.addEventListener('change', () => document.body.classList.toggle('kd-compact', density.value === 'compact'));
  }

  const soundSetting = document.getElementById('kd-sound-setting');
  if (soundSetting) soundSetting.addEventListener('change', () => setSound(soundSetting.checked));

  const warning = document.getElementById('kd-warning');
  if (warning) {
    warning.addEventListener('change', () => {
      const value = Math.min(60, Math.max(5, Number.parseInt(warning.value, 10) || 12));
      warning.value = String(value);
      state.warningMinutes = value;
      updateTimers();
    });
  }

  const fullscreen = document.getElementById('kd-fullscreen');
  if (fullscreen) {
    fullscreen.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch (error) {
        toast('Layar penuh tidak dapat diaktifkan.', 'error');
      }
    });
    document.addEventListener('fullscreenchange', () => fullscreen.classList.toggle('active', Boolean(document.fullscreenElement)));
  }

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const finalModal = document.getElementById('kd-final-modal');
    if (finalModal && !finalModal.hidden) {
      closeFinalOrders();
      return;
    }
    closeSettings();
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  await MizuSite.ready;
  tickClock();
  render();
  initMotion();
  initControls();
  syncSoundControls();
  load();
  initRealtime();

  setInterval(tickClock, 1000);
  setInterval(updateTimers, 15000);
  setInterval(() => {
    if (!state.socketConnected && document.visibilityState === 'visible') load({ silent: true });
  }, 15000);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') load({ silent: true });
  });
});
