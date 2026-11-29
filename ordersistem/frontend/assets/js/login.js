// Halaman masuk (Phase 1).
// Kredensial hanya dikirim ke POST /api/auth/login; token sesi disimpan server
// dalam cookie HttpOnly sehingga tidak pernah menyentuh localStorage.

(function () {
  'use strict';

  const ROLE_HOME = {
    admin: '/admin/index.html',
    cashier: '/kasir/index.html',
    kitchen: '/kitchen/index.html',
    waiter: '/waiter/index.html',
  };

  const REASONS = {
    expired: 'Sesi Anda berakhir. Silakan masuk kembali.',
    logout: 'Anda sudah keluar dari sesi sebelumnya.',
    switch: 'Silakan masuk dengan akun Anda.',
  };

  const form = document.getElementById('login-form');
  const usernameInput = document.getElementById('username');
  const passwordInput = document.getElementById('password');
  const toggleBtn = document.getElementById('toggle-password');
  const iconEye = document.getElementById('icon-eye');
  const iconEyeOff = document.getElementById('icon-eye-off');
  const submitBtn = document.getElementById('btn-login');
  const submitText = document.getElementById('login-submit-text');
  const spinner = document.getElementById('login-spinner');
  const errorBox = document.getElementById('login-error');
  const noticeBox = document.getElementById('login-notice');

  const params = new URLSearchParams(window.location.search);

  // Hanya terima path relatif pada origin yang sama agar parameter ?next=
  // tidak bisa dipakai mengarahkan pengguna ke situs lain.
  function safeNext() {
    const raw = params.get('next');
    if (!raw) return null;
    if (!/^\/(?!\/)/.test(raw)) return null;
    if (raw.indexOf('/login.html') === 0) return null;
    return raw;
  }

  const nextPath = safeNext();

  function showNotice(text) {
    if (!text) return;
    noticeBox.textContent = text;
    noticeBox.hidden = false;
  }

  function showError(text) {
    errorBox.textContent = text;
    errorBox.hidden = false;
    errorBox.focus && errorBox.focus();
  }

  function clearMessages() {
    errorBox.hidden = true;
    errorBox.textContent = '';
    noticeBox.hidden = true;
    noticeBox.textContent = '';
  }

  function setLoading(loading) {
    submitBtn.disabled = loading;
    spinner.hidden = !loading;
    submitText.textContent = loading ? 'Memeriksa…' : 'Masuk';
    usernameInput.disabled = loading;
    passwordInput.disabled = loading;
    toggleBtn.disabled = loading;
  }

  showNotice(REASONS[params.get('reason')]);

  toggleBtn.addEventListener('click', () => {
    const showing = passwordInput.type === 'text';
    passwordInput.type = showing ? 'password' : 'text';
    iconEye.hidden = !showing;
    iconEyeOff.hidden = showing;
    toggleBtn.setAttribute('aria-pressed', String(!showing));
    const label = showing ? 'Tampilkan password' : 'Sembunyikan password';
    toggleBtn.setAttribute('aria-label', label);
    toggleBtn.title = label;
    passwordInput.focus();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearMessages();

    const username = usernameInput.value.trim();
    const password = passwordInput.value;

    if (!username || !password) {
      showError('Username dan password wajib diisi.');
      (username ? passwordInput : usernameInput).focus();
      return;
    }

    setLoading(true);
    try {
      const data = await api.login(username, password);
      const role = data && data.user ? data.user.role : null;
      const target = nextPath || ROLE_HOME[role] || '/kasir/index.html';
      submitText.textContent = MizuSite.text('staff.masuk.berhasilMasuk', 'Berhasil masuk…');
      window.location.replace(target);
    } catch (err) {
      setLoading(false);
      // Pesan server sudah generik; tidak menyebut apakah username atau
      // password yang salah, dan tidak pernah menampilkan detail internal.
      showError(err && err.message ? err.message : 'Gagal masuk. Coba lagi.');
      passwordInput.value = '';
      passwordInput.focus();
    }
  });

  if (!nextPath) usernameInput.focus();
})();
