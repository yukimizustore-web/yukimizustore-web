// Auth guard (Phase 1) — pemeriksaan sesi untuk halaman INTERNAL saja.
//
// Dimuat di <head> sebelum skrip halaman, sehingga status pemeriksaan bisa
// ditandai lebih awal dan isi internal tidak sempat terlihat.
//
// PENTING: pemeriksaan di sini hanya untuk UX. Otoritas sebenarnya ada di
// backend (requireAuth / requirePermission); halaman ini tidak pernah
// memutuskan izin berdasarkan variabel JavaScript semata.
//
// Konfigurasi per halaman (opsional), ditulis sebelum tag script ini:
//   window.MIZU_PAGE = { roles: ['admin', 'cashier'], home: '/kasir/index.html' };

(function () {
  'use strict';

  var LOGIN_PATH = '/login.html';
  var ROLE_LABELS = { admin: 'Administrator', cashier: 'Kasir', kitchen: 'Dapur', waiter: 'Pramusaji' };
  // Rumah masing-masing role — dipakai tombol "Kembali" pada layar akses
  // ditolak supaya tidak mengarahkan pengguna ke halaman yang memang
  // bukan wilayah kerjanya (dan berputar di layar yang sama).
  var ROLE_HOME = {
    admin: '/admin/index.html',
    cashier: '/kasir/index.html',
    kitchen: '/kitchen/index.html',
    waiter: '/waiter/index.html',
  };

  var config = window.MIZU_PAGE || {};
  var allowedRoles = Array.isArray(config.roles) && config.roles.length ? config.roles : null;
  var homePath = config.home || '/kasir/index.html';

  var root = document.documentElement;
  root.setAttribute('data-auth-state', 'checking');

  var redirected = false;

  function styleOnce() {
    if (document.getElementById('auth-guard-style')) return;
    var css = [
      // Sembunyikan seluruh isi halaman sampai pemeriksaan sesi selesai,
      // supaya data internal tidak sempat terlihat oleh yang belum masuk.
      'html[data-auth-state="checking"] body > *:not(.auth-screen),',
      'html[data-auth-state="denied"] body > *:not(.auth-screen) { visibility: hidden; }',
      '.auth-screen {',
      '  position: fixed; inset: 0; z-index: 9999;',
      '  display: flex; align-items: center; justify-content: center; padding: 24px;',
      '  background: var(--pos-bg, #F6F7F5);',
      '  color: var(--pos-text, #20211F);',
      '  font-family: inherit;',
      '}',
      '.auth-card {',
      '  width: 100%; max-width: 380px; text-align: center;',
      '  background: var(--pos-surface, #FFFFFF);',
      '  border: 1px solid var(--pos-border, #E4E6E1);',
      '  border-radius: 14px; padding: 28px 24px;',
      '  box-shadow: 0 12px 32px rgba(32, 33, 31, 0.08);',
      '}',
      '.auth-card h2 { margin: 0 0 8px; font-size: 1.05rem; }',
      '.auth-card p { margin: 0 0 18px; font-size: 0.85rem; color: var(--pos-muted, #73766F); }',
      '.auth-actions { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }',
      '.auth-btn {',
      '  border: 1px solid var(--pos-border, #E4E6E1); background: var(--pos-surface, #FFFFFF);',
      '  color: inherit; border-radius: 10px; padding: 9px 16px;',
      '  font-size: 0.82rem; font-weight: 600; cursor: pointer; text-decoration: none;',
      '}',
      '.auth-btn-primary {',
      '  background: var(--pos-primary, #4F7358); border-color: var(--pos-primary, #4F7358); color: #fff;',
      '}',
      '.auth-spinner {',
      '  width: 26px; height: 26px; margin: 0 auto 14px; border-radius: 50%;',
      '  border: 3px solid var(--pos-border, #E4E6E1);',
      '  border-top-color: var(--pos-primary, #4F7358);',
      '  animation: auth-spin 0.8s linear infinite;',
      '}',
      '@keyframes auth-spin { to { transform: rotate(360deg); } }',
    ].join('\n');
    var style = document.createElement('style');
    style.id = 'auth-guard-style';
    style.textContent = css;
    (document.head || root).appendChild(style);
  }

  function whenBodyReady(fn) {
    if (document.body) {
      fn();
      return;
    }
    document.addEventListener('DOMContentLoaded', fn, { once: true });
  }

  var screenEl = null;

  function removeScreen() {
    if (screenEl && screenEl.parentNode) screenEl.parentNode.removeChild(screenEl);
    screenEl = null;
  }

  function showScreen(opts) {
    styleOnce();
    removeScreen();
    var screen = document.createElement('div');
    screen.className = 'auth-screen';
    screen.id = 'auth-screen';
    screenEl = screen;

    var card = document.createElement('div');
    card.className = 'auth-card';

    if (opts.loading) {
      var spinner = document.createElement('div');
      spinner.className = 'auth-spinner';
      spinner.setAttribute('aria-hidden', 'true');
      card.appendChild(spinner);
    }

    var title = document.createElement('h2');
    title.textContent = opts.title;
    card.appendChild(title);

    if (opts.message) {
      var msg = document.createElement('p');
      msg.textContent = opts.message;
      card.appendChild(msg);
    }

    var actions = document.createElement('div');
    actions.className = 'auth-actions';
    (opts.actions || []).forEach(function (action) {
      var el = document.createElement(action.href ? 'a' : 'button');
      el.className = 'auth-btn' + (action.primary ? ' auth-btn-primary' : '');
      el.textContent = action.label;
      if (action.href) {
        el.href = action.href;
      } else {
        el.type = 'button';
        el.addEventListener('click', action.onClick);
      }
      actions.appendChild(el);
    });
    card.appendChild(actions);

    screen.appendChild(card);
    whenBodyReady(function () {
      // Hanya pasang bila layar ini belum digantikan layar lain.
      if (screenEl === screen) document.body.appendChild(screen);
    });
  }

  function loginHref(reason) {
    var next = encodeURIComponent(window.location.pathname + window.location.search);
    var href = LOGIN_PATH + '?next=' + next;
    if (reason) href += '&reason=' + encodeURIComponent(reason);
    return href;
  }

  function goLogin(reason) {
    if (redirected) return;
    redirected = true;
    root.setAttribute('data-auth-state', 'redirecting');
    window.location.replace(loginHref(reason));
  }

  function deny(message, user) {
    root.setAttribute('data-auth-state', 'denied');
    showScreen({
      title: 'Akses ditolak',
      message: message,
      actions: [
        { label: 'Kembali', href: (user && ROLE_HOME[user.role]) || homePath },
        { label: 'Ganti akun', primary: true, onClick: function () { goLogin('switch'); } },
      ],
    });
  }

  function roleLabel(role) {
    return ROLE_LABELS[role] || role || '—';
  }

  // Dipanggil api.js saat ada respons 401 (sesi berakhir di tengah pemakaian).
  function handleUnauthorized() {
    if (redirected) return;
    showScreen({
      loading: true,
      title: 'Sesi berakhir',
      message: 'Mengembalikan Anda ke halaman masuk…',
      actions: [],
    });
    goLogin('expired');
  }

  async function logout() {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err) {
      // Sesi tetap dibuang di sisi browser; server menolak token yang sudah dicabut.
    }
    goLogin('logout');
  }

  function renderUser(user) {
    var nameEl = document.getElementById('user-name');
    var roleEl = document.getElementById('user-role');
    if (nameEl) nameEl.textContent = user.name || user.username || '—';
    if (roleEl) roleEl.textContent = roleLabel(user.role);

    // Sembunyikan tautan navigasi yang bukan wilayah kerjanya, mis. menu
    // "Dapur" di sidebar kasir tidak ditampilkan untuk role cashier.
    var links = document.querySelectorAll('[data-nav-roles]');
    Array.prototype.forEach.call(links, function (link) {
      var roles = (link.getAttribute('data-nav-roles') || '').split(/[,\s]+/).filter(Boolean);
      if (roles.length && roles.indexOf(user.role) === -1) link.remove();
    });

    var btn = document.getElementById('btn-logout');
    if (btn) {
      btn.hidden = false;
      btn.addEventListener('click', function () {
        btn.disabled = true;
        logout();
      });
    }
  }

  var MizuAuth = {
    user: null,
    roleLabel: roleLabel,
    handleUnauthorized: handleUnauthorized,
    logout: logout,
    loginHref: loginHref,
    ready: null,
  };
  window.MizuAuth = MizuAuth;

  styleOnce();
  showScreen({ loading: true, title: 'Memeriksa sesi', message: null, actions: [] });

  MizuAuth.ready = fetch('/api/auth/me', { credentials: 'same-origin' })
    .then(function (res) {
      if (res.status === 401) {
        goLogin(null);
        return null;
      }
      return res.json().then(function (body) {
        if (!res.ok || !body || !body.success || !body.data || !body.data.user) {
          goLogin(null);
          return null;
        }
        return body.data.user;
      });
    })
    .catch(function () {
      // Server tidak terjangkau: jangan paksa keluar, biarkan halaman
      // menampilkan kondisi koneksi apa adanya.
      root.setAttribute('data-auth-state', 'ready');
      removeScreen();
      return null;
    })
    .then(function (user) {
      if (!user || redirected) return user;

      if (allowedRoles && allowedRoles.indexOf(user.role) === -1) {
        deny('Akun ' + roleLabel(user.role) + ' tidak memiliki akses ke halaman ini.', user);
        return user;
      }

      MizuAuth.user = user;
      root.setAttribute('data-auth-state', 'ready');
      removeScreen();
      whenBodyReady(function () {
        renderUser(user);
      });
      return user;
    });
})();
