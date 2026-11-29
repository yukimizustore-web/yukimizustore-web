// Panel admin — akun karyawan & kinerja per akun.
// Semua data berasal dari API (/api/users, /api/users/performance).
// Tidak ada angka contoh: tabel kosong berarti memang belum ada data.

(function () {
  'use strict';

  const ROLE_LABEL = { admin: 'Admin', cashier: 'Kasir', kitchen: 'Dapur', waiter: 'Pramusaji' };
  const ROLE_CLASS = { admin: 'r-admin', cashier: 'r-cashier', kitchen: 'r-kitchen', waiter: 'r-waiter' };

  let currentUser = null;
  let users = [];
  let performanceLoaded = false;
  let passwordTarget = null;
  let statusTarget = null;

  const $ = (id) => document.getElementById(id);

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function rupiah(value) {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(Number(value) || 0);
  }

  function wibDate(offsetDays = 0) {
    const d = new Date(Date.now() + 7 * 60 * 60 * 1000);
    d.setUTCDate(d.getUTCDate() + offsetDays);
    return d.toISOString().slice(0, 10);
  }

  function formatDateOnly(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(String(dateStr).slice(0, 10) + 'T00:00:00Z');
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
  }

  function formatMinutes(total) {
    const minutes = Math.max(0, Math.round(Number(total) || 0));
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (!h) return m + ' mnt';
    return m ? h + ' j ' + m + ' mnt' : h + ' j';
  }

  function initials(name) {
    const parts = String(name || '?').trim().split(/\s+/).slice(0, 2);
    return parts.map((p) => p.charAt(0)).join('').toUpperCase() || '?';
  }

  function showToast(message, kind) {
    const region = $('toasts');
    const toast = el('div', 'toast' + (kind === 'err' ? ' err' : ''));
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('viewBox', '0 0 24 24');
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML =
      kind === 'err'
        ? '<circle cx="12" cy="12" r="9"></circle><path d="M12 8v5"></path><path d="M12 16h.01"></path>'
        : '<path d="M20 6 9 17l-5-5"></path>';
    toast.appendChild(icon);
    toast.appendChild(el('span', null, message));
    region.appendChild(toast);
    setTimeout(() => {
      toast.classList.add('out');
      setTimeout(() => toast.remove(), 260);
    }, 3400);
  }

  function showBox(id, message) {
    const box = $(id);
    if (!box) return;
    if (message) {
      box.textContent = message;
      box.hidden = false;
    } else {
      box.textContent = '';
      box.hidden = true;
    }
  }

  function setBusy(button, busy, textWhenBusy) {
    if (!button) return;
    if (busy) {
      button.dataset.label = button.textContent;
      button.disabled = true;
      if (textWhenBusy) button.textContent = textWhenBusy;
    } else {
      button.disabled = false;
      if (button.dataset.label) {
        button.textContent = button.dataset.label;
        delete button.dataset.label;
      }
    }
  }

  // ===== Tab =====
  function switchTab(name) {
    document.querySelectorAll('.tab').forEach((tab) => {
      const active = tab.dataset.tab === name;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
    });
    $('panel-akun').classList.toggle('active', name === 'akun');
    $('panel-kinerja').classList.toggle('active', name === 'kinerja');
    if (name === 'kinerja' && !performanceLoaded) loadPerformance();
  }

  // ===== Daftar akun =====
  function renderSkeleton() {
    const body = $('users-body');
    body.textContent = '';
    for (let i = 0; i < 3; i += 1) {
      const tr = el('tr', 'skeleton-row');
      for (let c = 0; c < 6; c += 1) {
        const td = el('td');
        td.appendChild(el('div', 'skeleton'));
        tr.appendChild(td);
      }
      body.appendChild(tr);
    }
    $('users-empty').hidden = true;
  }

  function filteredUsers() {
    const term = ($('user-search').value || '').trim().toLowerCase();
    if (!term) return users;
    return users.filter((u) => {
      const haystack = [u.name, u.username, ROLE_LABEL[u.role] || u.role].join(' ').toLowerCase();
      return haystack.includes(term);
    });
  }

  function actionButton(label, handler, extraClass) {
    const btn = el('button', 'btn btn-ghost btn-sm' + (extraClass ? ' ' + extraClass : ''), label);
    btn.type = 'button';
    btn.addEventListener('click', handler);
    return btn;
  }

  function renderUsers() {
    const body = $('users-body');
    body.textContent = '';
    const list = filteredUsers();
    $('tab-count-users').textContent = String(users.length);
    $('users-empty').hidden = list.length > 0;
    if (!list.length) {
      $('users-empty-text').textContent = users.length
        ? 'Tidak ada akun yang cocok dengan pencarian.'
        : 'Belum ada akun. Tekan Tambah Akun untuk membuat akun pertama.';
    }

    list.forEach((u) => {
      const tr = document.createElement('tr');

      const tdPerson = el('td');
      const person = el('div', 'cell-person');
      person.appendChild(el('span', 'avatar', initials(u.name)));
      const info = el('span');
      const nameLine = el('span', 'p-name', u.name);
      if (u.id === currentUser.id) {
        const you = el('span', 'p-you', MizuSite.text('staff.panelAdmin.anda', 'Anda'));
        nameLine.appendChild(you);
      }
      info.appendChild(nameLine);
      info.appendChild(el('span', 'p-sub', ROLE_LABEL[u.role] || u.role));
      person.appendChild(info);
      tdPerson.appendChild(person);
      tr.appendChild(tdPerson);

      const tdUser = el('td');
      tdUser.appendChild(el('span', 'mono', u.username));
      tr.appendChild(tdUser);

      const tdRole = el('td');
      tdRole.appendChild(el('span', 'role-badge ' + (ROLE_CLASS[u.role] || ''), ROLE_LABEL[u.role] || u.role));
      tr.appendChild(tdRole);

      const tdStatus = el('td');
      const active = Number(u.is_active) === 1;
      tdStatus.appendChild(el('span', 'status-badge ' + (active ? 's-on' : 's-off'), active ? 'Aktif' : 'Nonaktif'));
      tr.appendChild(tdStatus);

      const tdDate = el('td', 'mono', formatDateOnly(u.created_at));
      tr.appendChild(tdDate);

      const tdActions = el('td');
      const actions = el('div', 'row-actions');
      actions.appendChild(actionButton('Edit', () => openAccountDialog(u)));
      actions.appendChild(actionButton('Reset Password', () => openPasswordDialog(u)));
      if (u.id === currentUser.id) {
        const self = el('button', 'btn btn-ghost btn-sm', active ? 'Nonaktifkan' : 'Aktifkan');
        self.type = 'button';
        self.disabled = true;
        self.title = 'Akun sendiri tidak dapat dinonaktifkan.';
        actions.appendChild(self);
      } else {
        actions.appendChild(
          actionButton(active ? 'Nonaktifkan' : 'Aktifkan', () => openStatusDialog(u, active))
        );
      }
      tdActions.appendChild(actions);
      tr.appendChild(tdActions);

      body.appendChild(tr);
    });
  }

  // ===== Blok rupa (harmoni/profesional) =====
  // Diambil dari daftar akun yang baru dimuat loadUsers() — tanpa permintaan
  // tambahan dan tanpa nilai karangan.
  function muatBlokGaya() {
    if (!window.MizuGaya) return;
    const list = Array.isArray(users) ? users : [];
    const aktif = list.filter((u) => Number(u.is_active) === 1);
    const hitung = (role) => aktif.filter((u) => u.role === role).length;
    MizuGaya.blok('admin', [
      { nama: 'akun', label: 'Total akun staf', nilai: list.length ? MizuGaya.angka(list.length) : null },
      { nama: 'akunAktif', label: 'Akun aktif', nilai: aktif.length ? MizuGaya.angka(aktif.length) : null },
      { nama: 'kasirAktif', label: 'Kasir aktif', nilai: hitung('cashier') ? MizuGaya.angka(hitung('cashier')) : null },
      { nama: 'pramusajiAktif', label: 'Pramusaji aktif', nilai: hitung('waiter') ? MizuGaya.angka(hitung('waiter')) : null },
    ]);
  }

  async function loadUsers() {
    showBox('users-error', '');
    renderSkeleton();
    try {
      users = await api.getUsers();
      renderUsers();
      muatBlokGaya();
    } catch (err) {
      $('users-body').textContent = '';
      $('users-empty').hidden = true;
      showBox('users-error', err && err.message ? err.message : 'Gagal memuat daftar akun.');
    }
  }

  // ===== Dialog akun =====
  function openAccountDialog(user) {
    showBox('akun-error', '');
    $('akun-id').value = user ? String(user.id) : '';
    $('akun-name').value = user ? user.name : '';
    $('akun-username').value = user ? user.username : '';
    $('akun-role').value = user ? user.role : 'cashier';
    $('akun-password').value = '';
    const editing = Boolean(user);
    $('akun-title').textContent = editing ? 'Ubah Akun' : 'Tambah Akun';
    $('akun-password-wrap').hidden = editing;
    $('akun-edit-note').hidden = !editing;
    const self = editing && user.id === currentUser.id;
    $('akun-role').disabled = self;
    $('akun-role-hint').hidden = !self;
    $('btn-akun-save').textContent = editing ? 'Simpan Perubahan' : 'Buat Akun';
    $('dialog-akun').showModal();
    ($('akun-name').value ? $('akun-username') : $('akun-name')).focus();
  }

  async function submitAccountForm(event) {
    event.preventDefault();
    const id = $('akun-id').value;
    const name = $('akun-name').value.trim();
    const username = $('akun-username').value.trim();
    const role = $('akun-role').value;
    const password = $('akun-password').value;
    const saveBtn = $('btn-akun-save');

    showBox('akun-error', '');
    if (!name) return showBox('akun-error', 'Nama tampilan wajib diisi.');
    if (!/^[a-z0-9._-]{3,32}$/i.test(username)) {
      return showBox('akun-error', 'Username tidak valid (3-32 karakter; huruf, angka, titik, strip, underscore).');
    }
    if (!id) {
      if (password.length < 8) return showBox('akun-error', 'Password minimal 8 karakter.');
      if (password.trim().toLowerCase() === username.toLowerCase()) {
        return showBox('akun-error', 'Password tidak boleh sama dengan username.');
      }
    }

    setBusy(saveBtn, true, 'Menyimpan…');
    try {
      if (id) {
        await api.updateUser(id, { name, username, role });
        showToast('Akun ' + username + ' diperbarui.');
      } else {
        await api.createUser({ name, username, role, password });
        showToast('Akun ' + username + ' berhasil dibuat.');
      }
      $('dialog-akun').close();
      await loadUsers();
    } catch (err) {
      showBox('akun-error', err && err.message ? err.message : 'Gagal menyimpan akun.');
    } finally {
      setBusy(saveBtn, false);
    }
  }

  // ===== Dialog reset password =====
  function openPasswordDialog(user) {
    passwordTarget = user;
    showBox('pw-error', '');
    $('pw-target-id').value = String(user.id);
    $('pw-new').value = '';
    $('pw-confirm').value = '';
    $('password-title').textContent = MizuSite.text('staff.panelAdmin.resetPassword', 'Reset Password');
    $('pw-target-note').textContent =
      MizuSite.text('staff.panelAdmin.tetapkanPasswordBaruUntuk', 'Tetapkan password baru untuk') + " " + user.name + ' (' + user.username + ').';
    $('dialog-password').showModal();
    $('pw-new').focus();
  }

  async function submitPasswordForm(event) {
    event.preventDefault();
    const password = $('pw-new').value;
    const confirm = $('pw-confirm').value;
    const saveBtn = $('btn-pw-save');
    showBox('pw-error', '');

    if (!passwordTarget) return;
    if (password.length < 8) return showBox('pw-error', 'Password minimal 8 karakter.');
    if (password !== confirm) return showBox('pw-error', 'Ulangi password dengan benar.');

    setBusy(saveBtn, true, 'Menyimpan…');
    try {
      const data = await api.resetUserPassword(passwordTarget.id, password);
      $('dialog-password').close();
      showToast(data && data.self
        ? 'Password Anda diperbarui. Silakan masuk kembali.'
        : 'Password ' + passwordTarget.username + ' diperbarui.');
      if (data && data.self) {
        setTimeout(() => {
          window.location.replace('/login.html?reason=switch');
        }, 1200);
      }
    } catch (err) {
      showBox('pw-error', err && err.message ? err.message : 'Gagal memperbarui password.');
    } finally {
      setBusy(saveBtn, false);
    }
  }

  // ===== Dialog aktif / nonaktif =====
  function openStatusDialog(user, active) {
    statusTarget = { user, active };
    showBox('status-error', '');
    $('status-title').textContent = active ? 'Nonaktifkan Akun' : 'Aktifkan Akun';
    $('status-text').textContent = active
      ? 'Nonaktifkan akun ' + user.name + ' (' + user.username + ')? Karyawan tidak bisa masuk sampai akun diaktifkan kembali. Riwayat kerja tetap tersimpan.'
      : 'Aktifkan kembali akun ' + user.name + ' (' + user.username + ')? Karyawan bisa masuk lagi dengan password terakhirnya.';
    const confirmBtn = $('btn-status-confirm');
    confirmBtn.textContent = active ? 'Nonaktifkan' : 'Aktifkan';
    confirmBtn.classList.toggle('btn-danger', active);
    $('dialog-status').showModal();
  }

  async function confirmStatusChange() {
    if (!statusTarget) return;
    const { user, active } = statusTarget;
    const confirmBtn = $('btn-status-confirm');
    setBusy(confirmBtn, true, 'Menyimpan…');
    try {
      await api.updateUser(user.id, { is_active: active ? 0 : 1 });
      $('dialog-status').close();
      showToast('Akun ' + user.username + (active ? ' dinonaktifkan.' : ' diaktifkan kembali.'));
      await loadUsers();
    } catch (err) {
      showBox('status-error', err && err.message ? err.message : 'Gagal mengubah status akun.');
    } finally {
      setBusy(confirmBtn, false);
    }
  }

  // ===== Kinerja =====
  function setRangeChips(days) {
    document.querySelectorAll('.chip[data-days]').forEach((chip) => {
      chip.classList.toggle('active', Number(chip.dataset.days) === days);
    });
  }

  function applyPreset(days) {
    $('perf-from').value = wibDate(-(days - 1));
    $('perf-to').value = wibDate(0);
    setRangeChips(days);
    loadPerformance();
  }

  function personCell(u) {
    const td = el('td');
    const person = el('div', 'cell-person');
    person.appendChild(el('span', 'avatar', initials(u.name)));
    const info = el('span');
    const nameLine = el('span', 'p-name', u.name);
    if (!u.is_active) nameLine.appendChild(el('span', 'p-you', MizuSite.text('staff.panelAdmin.nonaktif', 'Nonaktif')));
    info.appendChild(nameLine);
    info.appendChild(el('span', 'p-sub', (ROLE_LABEL[u.role] || u.role) + ' · ' + u.username));
    person.appendChild(info);
    td.appendChild(person);
    return td;
  }

  // Pramusaji dinilai dari tugasnya sendiri, bukan kolom kasir yang selalu 0.
  function renderWaiterRows(rows) {
    const body = $('perf-waiter-body');
    body.textContent = '';
    $('perf-waiter-empty').hidden = rows.length > 0;

    rows.forEach((u) => {
      const tr = document.createElement('tr');
      tr.appendChild(personCell(u));
      tr.appendChild(el('td', 'num', String(u.active_days) + ' hari'));
      tr.appendChild(el('td', 'num', u.orders_served));
      tr.appendChild(el('td', 'num', u.bills_confirmed));
      tr.appendChild(el('td', 'num', u.audit_actions));
      body.appendChild(tr);
    });
  }

  function renderStaffRows(rows) {
    const body = $('perf-body');
    body.textContent = '';
    $('perf-empty').hidden = rows.length > 0;

    rows.forEach((u) => {
      const tr = document.createElement('tr');
      tr.appendChild(personCell(u));
      tr.appendChild(el('td', 'num', u.orders_handled));
      tr.appendChild(el('td', 'num', u.orders_closed));
      tr.appendChild(el('td', 'num', rupiah(u.revenue_closed)));
      const shiftText = String(u.shifts) + (u.active_shifts ? ' (1 berjalan)' : '');
      tr.appendChild(el('td', 'num', shiftText));
      tr.appendChild(el('td', 'num', formatMinutes(u.shift_minutes)));
      tr.appendChild(el('td', 'num', u.audit_actions));
      body.appendChild(tr);
    });
  }

  function renderPerformance(data) {
    const totals = data.totals || {};
    $('stat-handled').textContent = String(totals.orders_handled || 0);
    $('stat-closed').textContent = String(totals.orders_closed || 0);
    $('stat-revenue').textContent = rupiah(totals.revenue_closed);
    $('stat-hours').textContent = formatMinutes(totals.shift_minutes);
    $('stat-waiter-active').textContent = String(totals.active_waiters || 0);
    $('stat-served').textContent = String(totals.orders_served || 0);
    $('stat-bills').textContent = String(totals.bills_confirmed || 0);

    const rows = data.users || [];
    renderWaiterRows(rows.filter((u) => u.role === 'waiter'));
    renderStaffRows(rows.filter((u) => u.role !== 'waiter'));

    const range = data.range || {};
    $('perf-caption').textContent =
      MizuSite.text('staff.panelAdmin.rentang', 'Rentang:') + " " + formatDateOnly(range.from) + ' – ' + formatDateOnly(range.to) +
      ' · data dihitung server, bukan di browser.';

    const dup = (data.notes && data.notes.duplicate_names) || [];
    const warn = $('perf-dup-warning');
    if (dup.length) {
      $('perf-dup-text').textContent =
        MizuSite.text('staff.panelAdmin.namaTampilanBerikutDipakai', 'Nama tampilan berikut dipakai lebih dari satu akun, sehingga angkanya tergabung:') + " " + dup.join(', ') +
        '. Beri nama tampilan yang berbeda agar kinerja terbaca per orang.';
      warn.hidden = false;
    } else {
      warn.hidden = true;
    }

    $('perf-note').textContent =
      ((data.notes && data.notes.attribution) || '') +
      ' Perubahan nama tampilan tidak mengubah jejak aksi lama; angka lama tetap tercatat dengan nama saat aksi terjadi.';
  }

  async function loadPerformance() {
    const from = $('perf-from').value || wibDate(-6);
    const to = $('perf-to').value || wibDate(0);
    showBox('perf-error', '');
    $('perf-caption').textContent = MizuSite.text('staff.panelAdmin.rentangMemuat', 'Rentang: memuat…');
    try {
      const data = await api.getUserPerformance({ from, to });
      performanceLoaded = true;
      renderPerformance(data);
    } catch (err) {
      showBox('perf-error', err && err.message ? err.message : 'Gagal memuat data kinerja.');
      $('perf-caption').textContent = MizuSite.text('staff.panelAdmin.rentangGagalDimuat', 'Rentang: gagal dimuat.');
      // Jangan biarkan angka rentang sebelumnya tampak seperti data rentang ini.
      $('perf-body').textContent = '';
      $('perf-waiter-body').textContent = '';
      $('perf-empty').hidden = true;
      $('perf-waiter-empty').hidden = true;
      ['stat-handled', 'stat-closed', 'stat-revenue', 'stat-hours', 'stat-waiter-active', 'stat-served', 'stat-bills'].forEach((id) => {
        $(id).textContent = '—';
      });
      $('perf-dup-warning').hidden = true;
    }
  }

  // ===== Pemasangan event =====
  function bindEvents() {
    document.querySelectorAll('.tab').forEach((tab) => {
      tab.addEventListener('click', () => switchTab(tab.dataset.tab));
    });

    $('user-search').addEventListener('input', renderUsers);
    $('btn-refresh-users').addEventListener('click', loadUsers);
    $('btn-add-user').addEventListener('click', () => openAccountDialog(null));

    $('form-akun').addEventListener('submit', submitAccountForm);
    $('btn-akun-cancel').addEventListener('click', () => $('dialog-akun').close());
    $('btn-akun-batal').addEventListener('click', () => $('dialog-akun').close());

    $('form-password').addEventListener('submit', submitPasswordForm);
    $('btn-pw-cancel').addEventListener('click', () => $('dialog-password').close());
    $('btn-pw-batal').addEventListener('click', () => $('dialog-password').close());

    $('btn-status-cancel').addEventListener('click', () => $('dialog-status').close());
    $('btn-status-batal').addEventListener('click', () => $('dialog-status').close());
    $('btn-status-confirm').addEventListener('click', confirmStatusChange);

    document.querySelectorAll('.chip[data-days]').forEach((chip) => {
      chip.addEventListener('click', () => applyPreset(Number(chip.dataset.days)));
    });
    $('btn-apply-range').addEventListener('click', () => {
      setRangeChips(0);
      loadPerformance();
    });
  }

  function init() {
    $('perf-from').value = wibDate(-6);
    $('perf-to').value = wibDate(0);
    bindEvents();
    loadUsers();
  }

  if (window.MizuAuth && window.MizuAuth.ready) {
    window.MizuAuth.ready.then(async (user) => {
      if (!user) return;
      currentUser = user;
      await MizuSite.ready;
      init();
    });
  }
})();
