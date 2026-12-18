// Muat variabel lingkungan dari file .env ke process.env
require('dotenv').config();

const fs = require('fs');
// Ambil argumen CLI: <file.csv> serta flag opsional --dry dan --reset
const [, , berkas, ...opsi] = process.argv;
const DRY = opsi.includes('--dry');
const RESET = opsi.includes('--reset');
if (!berkas) {
  console.log('Pemakaian: node impor_faskes.js <file.csv> [--dry] [--reset]');
  process.exit(1);
}

// Daftar nama kolom alternatif di CSV agar fleksibel saat dipetakan ke tabel DB
const ALIAS = {
  nama: ['nama', 'namafaskes', 'namarumahsakit', 'namafasilitas', 'name', 'rumahsakit', 'faskes'],
  jenis: ['jenis', 'jenisfaskes', 'tipe', 'type', 'amenity', 'kategori'],
  alamat: ['alamat', 'address', 'alamatlengkap', 'addrfull'],
  jalan: ['addrstreet', 'jalan', 'street'],
  garis_lintang: ['lintang', 'garislintang', 'latitude', 'lat', 'y'],
  garis_bujur: ['bujur', 'garisbujur', 'longitude', 'lon', 'lng', 'long', 'x'],
  telepon: ['telepon', 'telp', 'notelp', 'nomortelepon', 'phone', 'tel', 'kontak'],
  jam_buka: ['jambuka', 'jamoperasional', 'openinghours', 'jam'],
  ada_igd: ['adaigd', 'igd', 'emergency', 'gawatdarurat']
};

// Parser CSV manual: hapus BOM, deteksi pemisah (, atau ;), dan dukung tanda kutip ganda
function parseCSV(teks) {
  teks = teks.replace(/^\uFEFF/, '');
  const baris1 = teks.split(/\r?\n/, 1)[0];
  const pemisah = (baris1.match(/;/g) || []).length > (baris1.match(/,/g) || []).length ? ';' : ',';
  const hasil = [];
  let baris = [], sel = '', kutip = false;
  for (let i = 0; i < teks.length; i++) {
    const c = teks[i];
    if (kutip) {
      if (c === '"' && teks[i + 1] === '"') { sel += '"'; i++; }
      else if (c === '"') kutip = false;
      else sel += c;
    } else if (c === '"') kutip = true;
    else if (c === pemisah) { baris.push(sel); sel = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && teks[i + 1] === '\n') i++;
      baris.push(sel); sel = '';
      if (baris.some(x => x.trim() !== '')) hasil.push(baris);
      baris = [];
    } else sel += c;
  }
  baris.push(sel);
  if (baris.some(x => x.trim() !== '')) hasil.push(baris);
  return hasil;
}

// Normalisasi string header/alias & konversi koordinat (mendukung koma desimal)
const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const angka = v => {
  if (v === undefined || v === null || String(v).trim() === '') return null;
  const n = Number(String(v).trim().replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

// Kamus penyeragaman jenis fasilitas kesehatan (termasuk istilah OSM/Inggris)
const JENIS = {
  hospital: 'Rumah Sakit',
  'rumah sakit': 'Rumah Sakit',
  'rumah sakit umum': 'Rumah Sakit',
  'rumah sakit khusus': 'Rumah Sakit',
  rsu: 'Rumah Sakit',
  rsud: 'Rumah Sakit',
  rs: 'Rumah Sakit',
  clinic: 'Klinik',
  klinik: 'Klinik',
  'balai pengobatan': 'Klinik',
  pharmacy: 'Apotek',
  apotek: 'Apotek',
  apotik: 'Apotek',
  doctors: 'Dokter',
  doctor: 'Dokter',
  dokter: 'Dokter',
  'praktik dokter': 'Dokter',
  dentist: 'Dokter Gigi',
  'dokter gigi': 'Dokter Gigi',
  health_post: 'Puskesmas',
  puskesmas: 'Puskesmas',
  pustu: 'Puskesmas'
};

// Konversi nilai boolean teks ke flag IGD
const bool = v => /^(1|ya|y|true|ada|yes)$/i.test(String(v || '').trim());

// Tebak jenis faskes dari pola nama jika kolom jenis kosong/umum
function deteksiDariNama(nama) {
  const n = String(nama || '').trim().toLowerCase();
  if (!n) return '';
  if (/^(drg\.?|dokter\s*gigi)\b/.test(n) || /\bdrg\.?\b/.test(n)) return 'Dokter Gigi';
  if (/^(dr\.?|dokter|praktek\s*dr\.?|praktik\s*dr\.?)\b/.test(n) || /\bdr\.\s*[a-z]/.test(n)) return 'Dokter';
  if (/\b(puskesmas|pustu|puskemas)\b/.test(n)) return 'Puskesmas';
  if (/\b(apotek|apotik|pharmacy|kimia\s*farma|k24|century|guardian)\b/.test(n)) return 'Apotek';
  if (/\b(klinik|clinic|balai\s*pengobatan|medical\s*center|pratama|utama)\b/.test(n)) return 'Klinik';
  if (/\b(rumah\s*sakit|rsu|rsud|hospital)\b/.test(n) || /^rs(\s+|\.)/i.test(n)) return 'Rumah Sakit';
  return '';
}

function normalisasiJenis(raw, nama) {
  const bersih = String(raw || '').trim();
  const kunci = bersih.toLowerCase().replace(/\s+/g, ' ');
  if (JENIS[kunci]) return JENIS[kunci];
  if (bersih && kunci !== 'fasilitas' && kunci !== 'umum' && kunci !== 'yes' && kunci !== 'true') {
    return bersih;
  }
  return deteksiDariNama(nama) || 'Umum';
}

// Cocokkan indeks kolom header CSV dengan target kolom database
function petakanKolom(header) {
  const peta = {};
  header.forEach((h, i) => {
    const k = norm(h);
    for (const [tujuan, daftar] of Object.entries(ALIAS)) {
      if (peta[tujuan] === undefined && daftar.includes(k)) peta[tujuan] = i;
    }
  });
  return peta;
}

async function main() {
  // Baca & validasi header CSV
  const baris = parseCSV(fs.readFileSync(berkas, 'utf8'));
  if (baris.length < 2) throw new Error('CSV kosong atau tidak punya baris data.');
  const peta = petakanKolom(baris[0]);
  if (peta.nama === undefined) throw new Error('Kolom nama tidak ditemukan. Header CSV: ' + baris[0].join(' | '));
  console.log('Pemetaan kolom:', Object.fromEntries(Object.entries(peta).map(([k, i]) => [k, baris[0][i]])));

  const data = [];
  const sudahAda = new Set(); // Deduplikasi internal CSV berdasarkan nama + koordinat
  const rekapJenis = {};
  let dilewati = 0;

  // Bersihkan, validasi, dan potong panjang tiap baris sesuai batas kolom DB
  for (const r of baris.slice(1)) {
    const ambil = k => (peta[k] === undefined ? '' : (r[peta[k]] || '').trim());
    const nama = ambil('nama');
    if (!nama) { dilewati++; continue; }
    const lat = angka(ambil('garis_lintang'));
    const lng = angka(ambil('garis_bujur'));
    const koordinatValid = lat !== null && lng !== null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
    const jenis = normalisasiJenis(ambil('jenis'), nama);
    rekapJenis[jenis] = (rekapJenis[jenis] || 0) + 1;
    const alamat = ambil('alamat') || ambil('jalan');
    const kunci = `${nama.toLowerCase()}|${lat}|${lng}`;
    if (sudahAda.has(kunci)) { dilewati++; continue; }
    sudahAda.add(kunci);
    data.push([
      nama.slice(0, 150),
      jenis.slice(0, 50),
      alamat.slice(0, 255),
      koordinatValid ? lat : 0,
      koordinatValid ? lng : 0,
      ambil('telepon').slice(0, 30),
      ambil('jam_buka').slice(0, 80),
      // Jika kolom IGD tidak ada di CSV, defaultkan 1 untuk Rumah Sakit
      peta.ada_igd !== undefined ? (bool(ambil('ada_igd')) ? 1 : 0) : (/rumah\s*sakit|^rs\b|hospital/i.test(jenis + ' ' + nama) ? 1 : 0)
    ]);
  }
  console.log(`Terbaca ${data.length} baris valid, ${dilewati} dilewati (nama kosong atau duplikat).`);
  console.log('Rekap jenis:', rekapJenis);
  console.log('Contoh:', data.slice(0, 3));
  if (DRY) return console.log('Mode --dry: tidak ada data yang ditulis.');

  // Koneksi DB baru dimuat setelah --dry agar simulasi tidak butuh DB aktif
  const db = require('./database');
  if (RESET) {
    await db.query('DELETE FROM fasilitas_kesehatan');
    console.log('Tabel dikosongkan.');
  } else {
    // Saring baris yang sudah ada di database agar tidak duplikat
    const [ada] = await db.query('SELECT nama, garis_lintang, garis_bujur FROM fasilitas_kesehatan');
    const kunciAda = new Set(ada.map(r => `${String(r.nama).toLowerCase()}|${Number(r.garis_lintang)}|${Number(r.garis_bujur)}`));
    for (let i = data.length - 1; i >= 0; i--) {
      if (kunciAda.has(`${data[i][0].toLowerCase()}|${data[i][3]}|${data[i][4]}`)) data.splice(i, 1);
    }
    console.log(`Setelah dibandingkan dengan database: ${data.length} baris baru.`);
  }

  // Insert batch per 500 baris untuk menjaga ukuran query tetap aman
  const KOLOM = 'nama, jenis, alamat, garis_lintang, garis_bujur, telepon, jam_buka, ada_igd';
  let masuk = 0;
  for (let i = 0; i < data.length; i += 500) {
    const potong = data.slice(i, i + 500);
    await db.query(`INSERT INTO fasilitas_kesehatan (${KOLOM}) VALUES ?`, [potong]);
    masuk += potong.length;
  }
  console.log(`Selesai: ${masuk} fasilitas diimpor.`);
  process.exit(0);
}

main().catch(e => { console.error('Gagal:', e.message); process.exit(1); });