// CLI administrasi akun (Phase 1) — membuat akun awal & mengganti password.
//
// Dipakai manual oleh pemilik sistem, BUKAN saat server start, agar password
// tidak pernah ditimpa otomatis ketika aplikasi dijalankan ulang.
//
// Contoh:
//   MIZU_USER_PASSWORD='...' node database/seed-users.js create yuki cashier "Yuki Kasir"
//   MIZU_USER_PASSWORD='...' node database/seed-users.js create dapur1 kitchen "Dapur 1"
//   MIZU_ADMIN_USERNAME=admin MIZU_ADMIN_PASSWORD='...' node database/seed-users.js create-first-admin
//   node database/seed-users.js set-password yuki        (password dibaca dari env/stdin)
//   node database/seed-users.js set-active yuki 0
//   node database/seed-users.js list
//
// Keamanan: password tidak pernah ditulis ke log, tidak pernah disimpan
// plaintext, dan tidak pernah dikirim ke luar proses ini.

const readline = require('readline');
const db = require('./database');
const User = require('../models/user.model');
const Session = require('../models/session.model');

const MIN_PASSWORD_LENGTH = 8;

function usage() {
  console.log(
    [
      'Pemakaian:',
      '  node database/seed-users.js list',
      '  node database/seed-users.js create <username> <role: admin|cashier|kitchen|waiter> [namaTampilan]',
      '  node database/seed-users.js create-first-admin',
      '  node database/seed-users.js set-password <username>',
      '  node database/seed-users.js set-active <username> <0|1>',
      '',
      'Password dibaca dari variabel lingkungan MIZU_USER_PASSWORD',
      '(atau MIZU_ADMIN_PASSWORD untuk create-first-admin), atau dari stdin.',
    ].join('\n')
  );
}

// Baca password: env dulu, lalu stdin (pipe/prompt). Tidak pernah di-echo.
function readPassword(envVar) {
  const fromEnv = process.env[envVar] || process.env.MIZU_USER_PASSWORD;
  if (fromEnv) return Promise.resolve(fromEnv);

  if (!process.stdin.isTTY) {
    return new Promise((resolve) => {
      let data = '';
      process.stdin.setEncoding('utf8');
      process.stdin.on('data', (chunk) => {
        data += chunk;
      });
      process.stdin.on('end', () => resolve(data.replace(/\r?\n$/, '')));
      process.stdin.resume();
    });
  }

  return new Promise((resolve) => {
    // Prompt interaktif: input terlihat di terminal, jadi disarankan memakai
    // MIZU_USER_PASSWORD bila terminal ini dapat dilihat orang lain.
    process.stderr.write('Password (input terlihat di terminal; Ctrl+C untuk batal): ');
    const rl = readline.createInterface({ input: process.stdin, output: process.stderr });
    rl.question('', (answer) => {
      rl.close();
      process.stderr.write('\n');
      resolve(String(answer || '').replace(/\r?\n$/, ''));
    });
  });
}

function validatePassword(password, username) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    return `Password minimal ${MIN_PASSWORD_LENGTH} karakter.`;
  }
  if (password.trim().toLowerCase() === String(username).trim().toLowerCase()) {
    return 'Password tidak boleh sama dengan username.';
  }
  if (/^(password|12345678|admin123|mizu1234)$/i.test(password)) {
    return 'Password terlalu umum. Gunakan password yang tidak mudah ditebak.';
  }
  return null;
}

function mask(value) {
  return value ? '•'.repeat(Math.min(12, Math.max(4, value.length))) : '(kosong)';
}

async function main() {
  // Tunggu schema + migrasi selesai agar kolom is_active/user_id sudah ada.
  await db.ready;

  const [command, ...args] = process.argv.slice(2);

  switch (command) {
    case 'list': {
      const users = await User.list();
      if (!users.length) {
        console.log('Belum ada akun. Jalankan: node database/seed-users.js create-first-admin');
        return;
      }
      console.log('id | username | nama | role | aktif');
      for (const u of users) {
        console.log(`${u.id} | ${u.username} | ${u.name} | ${u.role} | ${u.is_active ? 'ya' : 'tidak'}`);
      }
      return;
    }

    case 'create-first-admin': {
      const username = (process.env.MIZU_ADMIN_USERNAME || 'admin').trim();
      const password = process.env.MIZU_ADMIN_PASSWORD;
      if (!password) {
        console.error('MIZU_ADMIN_PASSWORD wajib diisi untuk create-first-admin.');
        process.exitCode = 1;
        return;
      }
      await createUser(username, 'admin', process.env.MIZU_ADMIN_NAME || 'Administrator', password);
      return;
    }

    case 'create': {
      const [username, role, displayName] = args;
      if (!username || !role) {
        usage();
        process.exitCode = 1;
        return;
      }
      const password = await readPassword('MIZU_USER_PASSWORD');
      await createUser(username, role, displayName || username, password);
      return;
    }

    case 'set-password': {
      const [username] = args;
      if (!username) {
        usage();
        process.exitCode = 1;
        return;
      }
      const user = await User.findByUsername(username);
      if (!user) {
        console.error(`Akun "${username}" tidak ditemukan.`);
        process.exitCode = 1;
        return;
      }
      const password = await readPassword('MIZU_USER_PASSWORD');
      const problem = validatePassword(password, user.username);
      if (problem) {
        console.error(problem);
        process.exitCode = 1;
        return;
      }
      await User.setPassword(user.id, password);
      // Cabut semua sesi milik akun ini agar password lama tidak bisa dipakai lagi.
      const revoked = await Session.revokeAllForUser(user.id);
      console.log(`Password "${user.username}" diperbarui. ${revoked} sesi dicabut.`);
      return;
    }

    case 'set-active': {
      const [username, flag] = args;
      const user = username ? await User.findByUsername(username) : null;
      if (!user || (flag !== '0' && flag !== '1')) {
        usage();
        process.exitCode = 1;
        return;
      }
      await User.setActive(user.id, flag === '1' ? 1 : 0);
      if (flag === '0') await Session.revokeAllForUser(user.id);
      console.log(`Akun "${user.username}" sekarang ${flag === '1' ? 'aktif' : 'nonaktif'}.`);
      return;
    }

    default:
      usage();
      process.exitCode = command ? 1 : 0;
  }
}

async function createUser(username, role, displayName, password) {
  const cleanUsername = String(username || '').trim();
  if (!User.isValidUsername(cleanUsername)) {
    console.error('Username tidak valid (3-32 karakter; huruf, angka, titik, strip, underscore).');
    process.exitCode = 1;
    return;
  }
  if (!User.ROLES.includes(role)) {
    console.error(`Role tidak valid. Pilih salah satu: ${User.ROLES.join(', ')}.`);
    process.exitCode = 1;
    return;
  }

  const problem = validatePassword(password, cleanUsername);
  if (problem) {
    console.error(problem);
    process.exitCode = 1;
    return;
  }

  const existing = await User.findByUsername(cleanUsername);
  if (existing) {
    console.error(
      `Akun "${cleanUsername}" sudah ada dan TIDAK ditimpa. ` +
        'Gunakan `set-password` untuk mengganti passwordnya.'
    );
    process.exitCode = 1;
    return;
  }

  const created = await User.create({
    name: String(displayName || cleanUsername).trim(),
    username: cleanUsername,
    password,
    role,
    is_active: 1,
  });

  // Hanya metadata yang dicetak — password/hash tidak pernah ditampilkan.
  console.log(
    `Akun dibuat: ${created.username} (${created.name}) role=${created.role} password=${mask(password)}`
  );
}

main()
  .catch((err) => {
    console.error('Gagal:', err.message);
    process.exitCode = 1;
  })
  .finally(() => {
    db.close();
  });
