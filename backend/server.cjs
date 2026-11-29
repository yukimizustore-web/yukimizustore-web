// Server utama ProjectWeb untuk pengembangan lokal: sajikan situs + Tanya AI di satu proses.
// Port 8080. Kunci Groq hanya hidup di proses ini (environment), TIDAK pernah dikirim ke browser.
// Start:  export GROQ_API_KEY=xxxx && node server-utama/server.cjs
// Mode uji tanpa kunci:  export AI_MOCK=1 && node server-utama/server.cjs
const fs = require("fs");
const http = require("http");
const path = require("path");
const crypto = require("crypto");
const { tanya } = require("./groq-chat.cjs");

// ---- Muat konfigurasi .env otomatis
function muatEnv() {
  const envFiles = [
    path.join(__dirname, ".env"),
    path.join(__dirname, "..", ".env")
  ];
  for (const envPath of envFiles) {
    if (fs.existsSync(envPath)) {
      try {
        const isi = fs.readFileSync(envPath, "utf8");
        for (const line of isi.split(/\r?\n/)) {
          const p = line.trim();
          if (!p || p.startsWith("#")) continue;
          const idx = p.indexOf("=");
          if (idx > 0) {
            const k = p.slice(0, idx).trim();
            let v = p.slice(idx + 1).trim();
            if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
              v = v.slice(1, -1);
            }
            if (!(k in process.env)) process.env[k] = v;
          }
        }
      } catch {}
    }
  }
}
muatEnv();

const WEBROOT = path.resolve(__dirname, "..");
const PORT = Number(process.env.PORT || 8080);
const BIND = process.env.MAIN_HOST || "127.0.0.1";
const MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
const API_KEY = process.env.GROQ_API_KEY || "";
const MOCK = process.env.AI_MOCK === "1";
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || "";
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const PANEL = "/panel-kotak-masuk";

// ---- SAMA seperti whitelist rilis (zzz-siap-rilis.cjs). Opt-in: di luar daftar = 404.
// Jadi .env, backend, database, builder, dan folder server-utama itu sendiri tidak pernah tersaji.
const BERKAS_AKAR = ["index.html", "about.html", "service.html", "contact.html", "faq.html",
                    "portofolio.html", "robots.txt", "sitemap.xml", "site.webmanifest"];
const FOLDER = ["assets",
                "demo/index.html", "demo/starter.html", "demo/bisnis.html", "demo/premium.html",
                "demo/assets", "demo/pamer",
                "demo/agency", "demo/business", "demo/company", "demo/hostly", "demo/vps",
                "demo/ordersistem/frontend"];
const TERLARANG = [/(^|\/)\.env$/i, /\.env\.(?!example)/i, /(^|\/)node_modules\//i, /(^|\/)backend\//i,
                   /(^|\/)builder\//i, /(^|\/)builder-premium\//i, /(^|\/)backend-ordersistem\//i,
                   /(^|\/)_tools\//i, /(^|\/)proyek-klien\//i, /(^|\/)sumber\//i, /(^|\/)instans-klien\//i,
                   /(^|\/)server-utama\//i,
                   /\.(db|sqlite|sqlite3)$/i, /\.log$/i, /\.bak(-.*)?$/i,
                   /\.(map|tsbuildinfo)$/i, /(^|\/)zzz-/, /(^|\/)backup/, /_backup/, /(\.pre\.|\.pre-)/];

const MIME = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg", ".gif": "image/gif", ".svg": "image/svg+xml", ".webp": "image/webp",
  ".ico": "image/x-icon", ".woff": "font/woff", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8", ".map": "application/json; charset=utf-8"
};

const KONTEKS = JSON.parse(fs.readFileSync(path.join(__dirname, "konteks-proyek.json"), "utf8"));

const DATA = process.env.AI_DATA_DIR ? path.resolve(process.env.AI_DATA_DIR) : path.join(__dirname, "data");
const DIR_RIWAYAT = path.join(DATA, "percakapan");
const BERKAS_KOTAK = path.join(DATA, "kotak-masuk.jsonl");
fs.mkdirSync(DIR_RIWAYAT, { recursive: true });

// ---- batas & penjaga
const MAKS_PANJANG = 600;          // karakter per pertanyaan
const MAKS_BADAN = 8 * 1024;       // byte permintaan
const JEDA_PER_IP = 5 * 60 * 1000; // jendela rate-limit
const MAKS_PER_JEDA = Number(process.env.AI_RATE_MAX || 15);
const MAKS_SIMPAN = 40;            // entri riwayat tersimpan per pengunjung
const ID_PENGUNJUNG = /^[A-Za-z0-9_-]{8,64}$/;

const percobaanIp = new Map();
function kenaBatas(ip) {
  const kini = Date.now();
  const list = (percobaanIp.get(ip) || []).filter((t) => kini - t < JEDA_PER_IP);
  if (list.length >= MAKS_PER_JEDA) { percobaanIp.set(ip, list); return true; }
  list.push(kini);
  percobaanIp.set(ip, list);
  return false;
}

function fileRiwayat(id) { return path.join(DIR_RIWAYAT, id + ".json"); }
function bacaRiwayat(id) {
  try {
    const arr = JSON.parse(fs.readFileSync(fileRiwayat(id), "utf8"));
    return Array.isArray(arr) ? arr.slice(-MAKS_SIMPAN) : [];
  } catch { return []; }
}
function simpanRiwayat(id, arr) {
  fs.writeFileSync(fileRiwayat(id), JSON.stringify(arr.slice(-MAKS_SIMPAN), null, 2) + "\n");
}
function catatKotakMasuk(catatan) {
  fs.appendFileSync(BERKAS_KOTAK, JSON.stringify(catatan) + "\n");
}
function bacaKotakMasuk(batas = 200) {
  let baris = [];
  try { baris = fs.readFileSync(BERKAS_KOTAK, "utf8").split("\n").filter(Boolean); } catch { return []; }
  const out = [];
  for (const b of baris.slice(-batas).reverse()) { try { out.push(JSON.parse(b)); } catch { /* baris rusak dilewati */ } }
  return out;
}

function corsHeaders(req) {
  const origin = req ? (req.headers.origin || (req.headers.referer ? new URL(req.headers.referer).origin : "")) : "";
  if (!origin) return {};
  if (ALLOWED_ORIGINS.includes("*") || ALLOWED_ORIGINS.includes(origin) || samaAsal(req)) {
    return {
      "access-control-allow-origin": origin,
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "content-type, authorization",
      "access-control-allow-credentials": "true"
    };
  }
  return {};
}

function json(res, kode, objek, req = null) {
  const teks = JSON.stringify(objek);
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "content-length": Buffer.byteLength(teks),
    ...(req ? corsHeaders(req) : {})
  };
  res.writeHead(kode, headers);
  res.end(teks);
}
function salah(res, kode, pesan, req = null) { return json(res, kode, { ok: false, error: pesan }, req); }
function ubahTeks(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function samaAsal(req) {
  const host = String(req.headers.host || "");
  const kandidat = req.headers.origin || (req.headers.referer ? new URL(req.headers.referer).origin : "");
  if (!kandidat) return false;
  if (ALLOWED_ORIGINS.includes("*")) return true;
  if (ALLOWED_ORIGINS.some((o) => kandidat === o || kandidat.startsWith(o))) return true;
  try { return new URL(kandidat).host === host; } catch { return false; }
}
function ipAsal(req) {
  const h = req.socket.remoteAddress || "?";
  return String(h).replace(/^::ffff:/, "");
}

function tokenCocok(diberikan) {
  if (!ADMIN_TOKEN) return false;
  const a = crypto.createHash("sha256").update(String(diberikan || "")).digest();
  const b = crypto.createHash("sha256").update(ADMIN_TOKEN).digest();
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// ---- halaman admin kotak masuk (hanya lokal, butuh ADMIN_TOKEN)
function TautanPanel(idPengunjung) {
  const dasar = "?kunci=" + encodeURIComponent(ADMIN_TOKEN);
  return idPengunjung ? dasar + "&id=" + encodeURIComponent(idPengunjung) : dasar;
}

function panel(req, res, url) {
  if (!ADMIN_TOKEN) return salah(res, 503, "ADMIN_TOKEN belum diset. Start ulang dengan: export ADMIN_TOKEN=...");
  if (!tokenCocok(url.searchParams.get("kunci"))) return salah(res, 403, "Kata kunci panel salah.");
  const masuk = bacaKotakMasuk(Number(url.searchParams.get("batas") || 200));
  if (url.searchParams.get("format") === "json") return json(res, 200, { ok: true, jumlah: masuk.length, catatan: masuk });

  const id = url.searchParams.get("id");
  let thread = "";
  if (id && ID_PENGUNJUNG.test(id)) {
    thread = bacaRiwayat(id).map((m) =>
      `<div class="m ${ubahTeks(m.peran)}"><b>${ubahTeks(m.peran)}</b><span>${ubahTeks(m.teks)}</span><i>${ubahTeks(m.waktu || "")}</i></div>`).join("") ||
      "<p>Tidak ada riwayat untuk id itu.</p>";
  }
  const baris = masuk.map((c) => `<tr>
      <td>${ubahTeks(c.waktu)}</td>
      <td><a href="${TautanPanel(c.id)}">${ubahTeks(c.id)}</a></td>
      <td>${ubahTeks(c.halaman)}</td>
      <td class="q">${ubahTeks(c.pertanyaan)}</td>
      <td>${ubahTeks(c.jawaban)}</td>
      <td>${ubahTeks(c.model)}${c.galat ? " · " + ubahTeks(c.galat) : ""}</td>
    </tr>`).join("");
  const html = `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Kotak Masuk Tanya AI</title><style>
body{font:14px/1.55 system-ui,sans-serif;background:#0b0f0d;color:#e6f0ea;margin:0;padding:24px}
h1{font-size:18px;margin:0 0 4px}p.sub{color:#8aa396;margin:0 0 18px}
table{border-collapse:collapse;width:100%;font-size:12.5px}
th,td{border-bottom:1px solid #1d2a23;padding:8px;vertical-align:top;text-align:left}
th{color:#8aa396;font-weight:600}td.q{color:#b9f2d6;max-width:320px}
a{color:#10b981}.m{border-left:3px solid #1d2a23;padding:6px 10px;margin:6px 0}
.m.user{border-color:#10b981}.m.model{border-color:#3b82f6}.m b{display:block;color:#8aa396;font-size:11px;text-transform:uppercase}
.m i{display:block;color:#5f7a6d;font-size:11px;font-style:normal}
</style></head><body>
<h1>Kotak Masuk Tanya AI</h1>
<p class="sub">${masuk.length} catatan terakhir · server 8080 · hanya bisa dibuka dengan ADMIN_TOKEN</p>
${thread ? `<h2 style="font-size:15px">Riwayat ${ubahTeks(id)}</h2>${thread}<hr style="border:0;border-top:1px solid #1d2a23;margin:20px 0">` : ""}
<table><thead><tr><th>Waktu</th><th>Pengunjung</th><th>Halaman</th><th>Pertanyaan</th><th>Jawaban</th><th>Model</th></tr></thead>
<tbody>${baris || '<tr><td colspan="6">Belum ada pertanyaan.</td></tr>'}</tbody></table>
</body></html>`;
  res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "content-length": Buffer.byteLength(html) });
  res.end(html);
}

async function chat(req, res) {
  if (req.headers["content-type"] !== "application/json" &&
      !String(req.headers["content-type"] || "").startsWith("application/json"))
    return salah(res, 415, "Tipe konten harus application/json.", req);
  if (!samaAsal(req)) return salah(res, 403, "Hanya permintaan dari halaman situs ini.", req);
  if (!MOCK && !API_KEY) return salah(res, 503, "AI belum aktif: GROQ_API_KEY belum diset.", req);
  const ip = ipAsal(req);
  if (kenaBatas(ip)) return salah(res, 429, "Terlalu banyak pertanyaan. Coba lagi beberapa menit.", req);

  let badan = "";
  req.on("data", (c) => { badan += c; if (Buffer.byteLength(badan) > MAKS_BADAN) { req.destroy(); } });
  req.on("end", async () => {
    let data;
    try { data = JSON.parse(badan || "{}"); } catch { return salah(res, 400, "Badan permintaan bukan JSON.", req); }
    const id = String(data.id || "");
    const pertanyaan = String(data.pesan || "").replace(/\s+/g, " ").trim().slice(0, MAKS_PANJANG);
    const halaman = String(data.halaman || "").slice(0, 80);
    if (!ID_PENGUNJUNG.test(id)) return salah(res, 400, "Penanda pengunjung tidak sah.", req);
    if (pertanyaan.length < 2) return salah(res, 400, "Pertanyaan terlalu pendek.", req);

    const riwayat = bacaRiwayat(id);
    const waktu = new Date().toISOString();
    let jawaban, model, galat = null;
    try {
      const hasil = await tanya({ pertanyaan, riwayat, konteks: KONTEKS, apiKey: API_KEY, model: MODEL, mock: MOCK });
      jawaban = hasil.teks; model = hasil.model;
    } catch (e) {
      galat = String(e.message || e).slice(0, 200);
      jawaban = "Maaf, jawaban dari AI sedang tidak bisa diambil. Bisa hubungi langsung lewat WhatsApp atau email " + KONTEKS.identitas.email + ".";
      model = "galat";
    }
    simpanRiwayat(id, riwayat.concat([{ peran: "user", teks: pertanyaan, waktu }, { peran: "model", teks: jawaban, waktu }]));
    try { catatKotakMasuk({ waktu, id, halaman, pertanyaan, jawaban, model, galat }); } catch { /* catatan tidak boleh menggagalkan jawaban */ }
    json(res, 200, { ok: true, balasan: jawaban, model, mock: MOCK, waktu }, req);
  });
  req.on("error", () => { /* sambungan putus: biarkan */ });
}

function resetRiwayat(req, res, url) {
  if (!samaAsal(req)) return salah(res, 403, "Hanya permintaan dari halaman situs ini.", req);
  const id = String(url.searchParams.get("id") || "");
  if (!ID_PENGUNJUNG.test(id)) return salah(res, 400, "Penanda pengunjung tidak sah.", req);
  try { fs.rmSync(fileRiwayat(id), { force: true }); } catch { /* kalau tidak ada, anggap bersih */ }
  json(res, 200, { ok: true, riwayat: 0 }, req);
}

function status(res, req = null) {
  json(res, 200, {
    ok: Boolean(MOCK || API_KEY),
    aktif: MOCK || Boolean(API_KEY),
    mock: MOCK,
    model: MOCK ? "mock" : MODEL,
    punyaKunci: Boolean(API_KEY),
    konteks: { paket: KONTEKS.paket_website.length, faq: KONTEKS.faq.length, sistem: KONTEKS.custom_system.jenis.length }
  }, req);
}

// ---- penyaji statis: dinormalisasi DULU, baru whitelist opt-in + penolak
// Urutan penting: rel dihitung dari path yang sudah disimplify, supaya "/assets/../x"
// tidak pernah lolos pencocokan awalan folder hanya karena namanya dimulai "assets/".
function terjemah(urlPath) {
  let p = decodeURIComponent(urlPath.split("?")[0]);
  if (p.indexOf("\0") !== -1) return null;
  if (p.endsWith("/")) p += "index.html";
  if (!/^\/[A-Za-z0-9._/ -]*$/.test(p)) return null;
  const mutlak = path.resolve(WEBROOT, "." + p);
  if (mutlak !== WEBROOT && !mutlak.startsWith(WEBROOT + path.sep)) return null;
  const rel = path.relative(WEBROOT, mutlak).replace(/\\/g, "/") || "index.html";
  const diZin = BERKAS_AKAR.includes(rel) || FOLDER.some((e) => rel === e || rel.startsWith(e + "/"));
  if (!diZin) {
    // URL bersih: "/service" -> "service.html". Hanya diizinkan bila nama dengan
    // .html memang ada di whitelist, jadi tidak ada jalur baru yang terbuka.
    const html = rel + ".html";
    const boleh = !path.extname(rel) &&
      (BERKAS_AKAR.includes(html) || FOLDER.some((e) => e === html || e.startsWith(html + "/"))) &&
      !TERLARANG.some((r) => r.test(html));
    return boleh ? { rel: html, mutlak: path.join(WEBROOT, html) } : null;
  }
  if (TERLARANG.some((r) => r.test(rel))) return null;
  return { rel, mutlak };
}

function sajikan(req, res, mutlak, rel) {
  let stat;
  try { stat = fs.statSync(mutlak); } catch { return notFound(res, rel); }
  if (stat.isDirectory()) {
    const ind = path.join(mutlak, "index.html");
    try { if (fs.statSync(ind).isFile()) return sajikan(req, res, ind, rel + "/index.html"); } catch { /* lanjut 404 */ }
    return notFound(res, rel);
  }
  if (req.method !== "GET" && req.method !== "HEAD") return salah(res, 405, "Metode tidak didukung untuk berkas.");
  const ek = path.extname(mutlak).toLowerCase();
  res.writeHead(200, {
    "content-type": MIME[ek] || "application/octet-stream",
    "content-length": stat.size,
    "cache-control": ek === ".html" ? "no-cache" : "public, max-age=60"
  });
  if (req.method === "HEAD") return res.end();
  fs.createReadStream(mutlak).pipe(res);
}
function notFound(res, rel) {
  const teks = JSON.stringify({ ok: false, error: "Tidak disajikan server utama: " + rel });
  res.writeHead(404, { "content-type": "application/json; charset=utf-8", "content-length": Buffer.byteLength(teks) });
  res.end(teks);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://" + (req.headers.host || "localhost"));
  const rute = url.pathname;
  try {
    if (req.method === "OPTIONS" && rute.startsWith("/api/")) {
      res.writeHead(204, { ...corsHeaders(req), "content-length": 0 });
      return res.end();
    }
    if (rute === "/api/ai/status" && req.method === "GET") return status(res, req);
    if (rute === "/api/ai/chat" && req.method === "POST") return chat(req, res);
    if (rute === "/api/ai/reset" && req.method === "POST") return resetRiwayat(req, res, url);
    if (rute === PANEL && req.method === "GET") return panel(req, res, url);
    if (rute.startsWith("/api/")) return salah(res, 404, "Endpoint AI tidak dikenal.");
    const peta = terjemah(rute);
    if (!peta) return notFound(res, rute);
    return sajikan(req, res, peta.mutlak, peta.rel);
  } catch (e) {
    return salah(res, 500, "Galat server: " + String(e.message || e).slice(0, 120));
  }
});

server.listen(PORT, BIND, () => {
  console.log("Server utama  : http://" + BIND + ":" + PORT);
  console.log("Tanya AI      : " + (MOCK ? "MODE TIRUAN (AI_MOCK=1)" : API_KEY ? "aktif, model " + MODEL : "MATI — GROQ_API_KEY belum diset"));
  console.log("Kotak masuk   : " + (ADMIN_TOKEN ? "http://" + BIND + ":" + PORT + PANEL + "?kunci=... (kunci dari environment)" : "MATI — ADMIN_TOKEN belum diset"));
  console.log("Data percakapan: " + DIR_RIWAYAT);
});
