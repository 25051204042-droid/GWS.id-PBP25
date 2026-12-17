const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const bcrypt = require('bcrypt');
const db = require('./database');
const app = express();

app.use(express.json());

const jwt = require('jsonwebtoken');

// Sebaiknya simpan di file .env (process.env.JWT_SECRET)
const JWT_SECRET = process.env.JWT_SECRET || 'ganti_dengan_kunci_rahasia_panjang_dan_acak_123!';

// Middleware Pengguna: Verifikasi token JWT untuk semua pengguna yang login
function wajibLogin(req, res, next) {
  const authHeader = req.header('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ pesan: 'Harus login (token tidak ditemukan)' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded; // Berisi { id, peran, nama } dari payload token
    next();
  } catch (err) {
    return res.status(401).json({ pesan: 'Token tidak valid atau sudah kedaluwarsa' });
  }
}

// Middleware Admin: Cek req.user.peran dari token yang sudah diverifikasi
function wajibAdmin(req, res, next) {
  wajibLogin(req, res, () => {
    if (req.user.peran !== 'admin') {
      return res.status(403).json({ pesan: 'Khusus admin' });
    }
    next();
  });
}

app.use(express.static(path.join(__dirname, '../frontend')));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// KONFIGURASI PENYIMPANAN GAMBAR UPLOAD
const uploadDir = path.join(__dirname, '../frontend/uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const namaUnik = Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname);
    cb(null, namaUnik);
  }
});
const upload = multer({ storage });

// 1. BUAT AKUN ADMIN PERTAMA
app.get('/api/buat-admin', async (req, res) => {
  try {
    const hash = await bcrypt.hash('admin123', 10);
    await db.execute(
      'INSERT INTO pengguna (nama, username, email, kata_sandi_hash, peran, pengaturan_aksesibilitas) VALUES (?, ?, ?, ?, ?, ?)',
      ['Admin GWS', 'admin', 'admin@gws.id', hash, 'admin', '{}']
    );
    res.send('Akun admin berhasil dibuat! Email: admin@gws.id | Pass: admin123');
  } catch (err) {
    res.status(400).send('Akun admin sudah ada atau error: ' + err.message);
  }
});

// 2. DAFTAR AKUN BARU (REGISTER)
app.post('/api/register', async (req, res) => {
  const { nama_lengkap, username, telepon, tanggal_lahir, jenis_kelamin, email, password } = req.body;
  if (!nama_lengkap || !email || !password) return res.status(400).json({ pesan: 'Nama, email, dan kata sandi wajib diisi' });
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const hash = await bcrypt.hash(password, 10);
    const [result] = await conn.execute(
      'INSERT INTO pengguna (nama, username, email, telepon, kata_sandi_hash, peran, pengaturan_aksesibilitas) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [nama_lengkap, username, email, telepon, hash, 'pengguna', '{}']
    );

    const userId = result.insertId;
    await conn.execute(
      'INSERT INTO profil_medis (id_pengguna, tanggal_lahir, jenis_kelamin, alergi, riwayat_penyakit, obat_obatan, kontak_darurat) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [userId, tanggal_lahir, jenis_kelamin, '', '', '', '']
    );

    await conn.commit();

    const token = jwt.sign(
    { id: userId, peran: 'pengguna', nama: nama_lengkap },
    JWT_SECRET,
    { expiresIn: '7d' } // Token berlaku 7 hari
    );

    res.status(201).json({
      pesan: 'Pendaftaran berhasil!',
      user: {
        id: userId,
        nama: nama_lengkap,
        username: username,
        email: email,
        peran: 'pengguna'
      }
    });
  } catch (err) {
    await conn.rollback();
    res.status(400).json({ pesan: 'Gagal daftar: ' + err.message });
  } finally {
    conn.release();
  }
});

// 3. LOGIN
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const [rows] = await db.query(
      'SELECT * FROM pengguna WHERE email = ? OR username = ?',
      [email, email]
    );
    if (rows.length === 0) return res.status(401).json({ pesan: 'Email atau username tidak ditemukan' });

    const user = rows[0];
    const cocok = await bcrypt.compare(password, user.kata_sandi_hash);
    if (!cocok) return res.status(401).json({ pesan: 'Kata sandi salah' });

    const token = jwt.sign(
    { id: user.id, peran: user.peran, nama: user.nama },
    JWT_SECRET,
    { expiresIn: '7d' }
    );

    res.json({
      pesan: 'Login berhasil',
      user: { id: user.id, nama: user.nama, username: user.username, email: user.email, peran: user.peran }
    });
  } catch (err) {
    res.status(500).json({ pesan: 'Terjadi kesalahan server' });
  }
});

// 4. KATEGORI & ARTIKEL
app.get('/api/kategori', async (req, res) => {
  const [rows] = await db.query('SELECT * FROM kategori');
  res.json(rows);
});

app.get('/api/artikel', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT a.*, k.nama AS nama_kategori
      FROM artikel a
      JOIN kategori k ON a.id_kategori = k.id
      ORDER BY a.dibuat_pada DESC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ pesan: 'Gagal memuat artikel: ' + err.message });
  }
});

// TAMBAH ARTIKEL + GAMBAR
app.post('/api/artikel', wajibAdmin, upload.single('gambar'), async (req, res) => {
  const { id_kategori, judul, isi, tautan_sumber, status } = req.body;
  const id_penulis = req.user.id; // <-- Diambil dari JWT
  const pathGambar = req.file ? `uploads/${req.file.filename}` : 'artikel-1.jpg';

  try {
    await db.execute(
      'INSERT INTO artikel (id_penulis, id_kategori, judul, isi, tautan_sumber, gambar, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [id_penulis, id_kategori, judul, isi, tautan_sumber, pathGambar, status]
    );
    res.status(201).json({ pesan: 'Artikel & gambar berhasil disimpan' });
  } catch (err) {
    res.status(400).json({ pesan: 'Gagal menyimpan artikel: ' + err.message });
  }
});

// EDIT ARTIKEL + OPSIONAL GANTI GAMBAR
app.put('/api/artikel/:id', wajibAdmin, upload.single('gambar'), async (req, res) => {
  const { id_kategori, judul, isi, tautan_sumber, status } = req.body;

  try {
    if (req.file) {
      const pathGambar = `uploads/${req.file.filename}`;
      await db.execute(
        'UPDATE artikel SET id_kategori=?, judul=?, isi=?, tautan_sumber=?, gambar=?, status=? WHERE id=?',
        [id_kategori, judul, isi, tautan_sumber, pathGambar, status, req.params.id]
      );
    } else {
      await db.execute(
        'UPDATE artikel SET id_kategori=?, judul=?, isi=?, tautan_sumber=?, status=? WHERE id=?',
        [id_kategori, judul, isi, tautan_sumber, status, req.params.id]
      );
    }
    res.json({ pesan: 'Artikel berhasil diperbarui' });
  } catch (err) {
    res.status(400).json({ pesan: 'Gagal memperbarui artikel: ' + err.message });
  }
});

// HAPUS ARTIKEL
app.delete('/api/artikel/:id', wajibAdmin, async (req, res) => {
  await db.execute('DELETE FROM artikel WHERE id = ?', [req.params.id]);
  res.json({ pesan: 'Artikel dihapus' });
});

// 5. TAMBAH KATEGORI BARU
app.post('/api/kategori', wajibAdmin, async (req, res) => {
  const { nama } = req.body;
  if (!nama) return res.status(400).json({ pesan: 'Nama kategori wajib diisi' });
  try {
    await db.execute('INSERT INTO kategori (nama) VALUES (?)', [nama]);
    res.status(201).json({ pesan: 'Kategori ditambahkan' });
  } catch (err) {
    res.status(400).json({ pesan: 'Kategori sudah ada' });
  }
});

// 6. KELOLA FASILITAS KESEHATAN
app.get('/api/fasilitas', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM fasilitas_kesehatan ORDER BY id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ pesan: 'Gagal memuat fasilitas: ' + err.message });
  }
});

// TAMBAH FASKES
app.post('/api/fasilitas', wajibAdmin, async (req, res) => {
  const { nama, jenis, alamat, garis_lintang, garis_bujur, telepon, jam_buka, ada_igd } = req.body;
  try {
    await db.execute(
      'INSERT INTO fasilitas_kesehatan (nama, jenis, alamat, garis_lintang, garis_bujur, telepon, jam_buka, ada_igd) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [nama, jenis, alamat, garis_lintang || 0, garis_bujur || 0, telepon || '', jam_buka || '', ada_igd ? 1 : 0]
    );
    res.status(201).json({ pesan: 'Fasilitas kesehatan berhasil ditambahkan' });
  } catch (err) {
    res.status(400).json({ pesan: 'Gagal menambah fasilitas: ' + err.message });
  }
});

// EDIT FASKES
app.put('/api/fasilitas/:id', wajibAdmin, async (req, res) => {
  const { nama, jenis, alamat, garis_lintang, garis_bujur, telepon, jam_buka, ada_igd } = req.body;
  try {
    const [result] = await db.execute(
      `UPDATE fasilitas_kesehatan
       SET nama = ?, jenis = ?, alamat = ?, garis_lintang = ?, garis_bujur = ?, telepon = ?, jam_buka = ?, ada_igd = ?
       WHERE id = ?`,
      [nama, jenis, alamat, garis_lintang || 0, garis_bujur || 0, telepon || '', jam_buka || '', ada_igd ? 1 : 0, req.params.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ pesan: 'Fasilitas kesehatan tidak ditemukan' });
    }
    res.json({ pesan: 'Fasilitas kesehatan berhasil diperbarui' });
  } catch (err) {
    res.status(400).json({ pesan: 'Gagal memperbarui fasilitas: ' + err.message });
  }
});

// HAPUS FASKES
app.delete('/api/fasilitas/:id', wajibAdmin, async (req, res) => {
  await db.execute('DELETE FROM fasilitas_kesehatan WHERE id = ?', [req.params.id]);
  res.json({ pesan: 'Fasilitas kesehatan dihapus' });
});

// 7. DATA PENGGUNA & REKAP DATA MEDIS UNTUK ADMIN
app.get('/api/admin/ringkasan', wajibAdmin, async (req, res) => {
  try {
    const [[{ total_pengguna }]] = await db.query('SELECT COUNT(*) AS total_pengguna FROM pengguna');
    const [[{ total_artikel }]] = await db.query('SELECT COUNT(*) AS total_artikel FROM artikel');
    const [[{ total_faskes }]] = await db.query('SELECT COUNT(*) AS total_faskes FROM fasilitas_kesehatan');
    const [daftar_pengguna] = await db.query(`
      SELECT
        p.id,
        p.nama,
        p.username,
        p.email,
        p.telepon,
        p.peran,
        p.dibuat_pada,
        m.tanggal_lahir,
        m.jenis_kelamin,
        m.golongan_darah,
        m.tinggi_badan,
        m.berat_badan,
        m.alergi,
        m.riwayat_penyakit,
        m.obat_obatan,
        m.kontak_darurat
      FROM pengguna p
      LEFT JOIN profil_medis m ON m.id_pengguna = p.id
      ORDER BY p.dibuat_pada DESC, p.id DESC
    `);
    res.json({ total_pengguna, total_artikel, total_faskes, daftar_pengguna });
  } catch (err) {
    res.status(500).json({ pesan: 'Gagal memuat ringkasan: ' + err.message });
  }
});

// 8. PROFIL MEDIS PENGGUNA
app.get('/api/profil/:id', wajibLogin, async (req, res) => {
  if (String(req.user.id) !== String(req.params.id)) {
    return res.status(403).json({ pesan: 'Bukan akun Anda' });}
  const [rows] = await db.query(
    `SELECT p.id, p.nama, p.username, p.email, p.telepon, m.tanggal_lahir, m.jenis_kelamin, m.golongan_darah, m.tinggi_badan,
            m.berat_badan, m.alergi, m.riwayat_penyakit, m.obat_obatan, m.kontak_darurat
     FROM pengguna p LEFT JOIN profil_medis m ON m.id_pengguna = p.id WHERE p.id = ?`, [req.params.id]);
  if (!rows.length) return res.status(404).json({ pesan: 'Pengguna tidak ditemukan' });
  res.json(rows[0]);
});

//EDIT PROFIL
app.put('/api/profil/:id', wajibLogin, async (req, res) => {
  if (String(req.user.id) !== String(req.params.id)) {
    return res.status(403).json({ pesan: 'Bukan akun Anda' });}
  const {
    nama,
    telepon,
    tanggal_lahir,
    jenis_kelamin,
    golongan_darah,
    tinggi_badan,
    berat_badan,
    alergi,
    riwayat_penyakit,
    obat_obatan,
    kontak_darurat
  } = req.body;
  try {
    await db.execute('UPDATE pengguna SET nama=?, telepon=? WHERE id=?', [nama, telepon || '', req.params.id]);
    await db.execute(
      `INSERT INTO profil_medis (id_pengguna, tanggal_lahir, jenis_kelamin, golongan_darah, tinggi_badan, berat_badan, alergi, riwayat_penyakit, obat_obatan, kontak_darurat)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE tanggal_lahir=VALUES(tanggal_lahir), jenis_kelamin=VALUES(jenis_kelamin), golongan_darah=VALUES(golongan_darah),
         tinggi_badan=VALUES(tinggi_badan), berat_badan=VALUES(berat_badan), alergi=VALUES(alergi), riwayat_penyakit=VALUES(riwayat_penyakit),
         obat_obatan=VALUES(obat_obatan), kontak_darurat=VALUES(kontak_darurat)`,
      [
        req.params.id,
        tanggal_lahir || null,
        jenis_kelamin || '',
        golongan_darah || null,
        tinggi_badan || null,
        berat_badan || null,
        alergi || '',
        riwayat_penyakit || '',
        obat_obatan || '',
        kontak_darurat || ''
      ]
    );
    console.log('Profil tersimpan untuk pengguna id', req.params.id);
    res.json({ pesan: 'Profil diperbarui' });
  } catch (err) {
    console.error('Gagal simpan profil:', err.message);
    res.status(400).json({ pesan: 'Gagal memperbarui profil: ' + err.message });
  }
});

// 9. SKRINING KESEHATAN MENTAL (PHQ-9, GAD-7, DASS-21, Big Five)
app.post('/api/skrining', wajibLogin, async (req, res) => {
  const id = req.user.id; // <-- Diambil dari JWT, pasti valid
  const { skor, tingkat, jenis, instrumen, jawaban, hasil, detail } = req.body
  console.log('Data skrining diterima dari browser:', JSON.stringify(req.body));
  const JENIS_OK = ['PHQ-9', 'GAD-7', 'DASS-21', 'Big Five'];
  const rawJenis = jenis || instrumen || 'PHQ-9';
  const jenisTes = JENIS_OK.includes(rawJenis) ? rawJenis : 'PHQ-9';

  if (!Number.isFinite(Number(skor)) || !tingkat) {
    return res.status(400).json({ pesan: 'Data skrining tidak lengkap' });
  }

  try {
    const [cek] = await db.query('SELECT id FROM pengguna WHERE id = ?', [id]);
    if (!cek.length) {
      return res.status(401).json({ pesan: 'Akun tidak ditemukan di database. Keluar lalu masuk kembali.' });
    }

    const detailPayload = detail ?? jawaban ?? {};
    const [insertRes] = await db.execute(
      'INSERT INTO skrining_mental (id_pengguna, instrumen, skor, tingkat, hasil, detail) VALUES (?, ?, ?, ?, ?, ?)',
      [
        id,
        jenisTes,
        Number(skor),
        String(tingkat).slice(0, 80),
        String(hasil || tingkat).slice(0, 120),
        JSON.stringify(detailPayload)
      ]
    );

    console.log('Skrining tersimpan: pengguna', id, jenisTes, 'skor', skor, tingkat);
    res.status(201).json({
      pesan: 'Hasil skrining disimpan',
      id: insertRes.insertId,
      item: {
        id: insertRes.insertId,
        id_pengguna: Number(id),
        instrumen: jenisTes,
        jenis: jenisTes,
        skor: Number(skor),
        tingkat: String(tingkat).slice(0, 80),
        hasil: String(hasil || tingkat).slice(0, 120),
        dibuat_pada: new Date().toISOString()
      }
    });
  } catch (err) {
    console.error('Gagal simpan skrining:', err.message);
    res.status(500).json({ pesan: 'Gagal menyimpan skrining: ' + err.message });
  }
});

app.get('/api/skrining/:idPengguna', wajibLogin, async (req, res) => {
  if (String(req.user.id) !== String(req.params.idPengguna)) {
    return res.status(403).json({ pesan: 'Bukan akun Anda' });}
  try {
    const [rows] = await db.query('SELECT * FROM skrining_mental WHERE id_pengguna = ? ORDER BY dibuat_pada DESC, id DESC LIMIT 20', [req.params.idPengguna]);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ pesan: 'Gagal memuat riwayat: ' + err.message });
  }
});

// 10. KONSULTASI VIA WHATSAPP (tenaga profesional mitra)
function normalisasiWA(n) {
  let d = String(n || '').replace(/\D/g, '');
  if (d.startsWith('0')) d = '62' + d.slice(1);
  else if (d.startsWith('8')) d = '62' + d;
  return d;
}

app.get('/api/konsultan', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT id, nama, profesi, spesialisasi, nomor_wa, jam_layanan FROM konsultan WHERE aktif = 1 ORDER BY profesi, nama');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ pesan: 'Gagal memuat daftar konsultan: ' + err.message });
  }
});

app.get('/api/admin/konsultan', wajibAdmin, async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM konsultan ORDER BY profesi, nama');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ pesan: 'Gagal memuat konsultan: ' + err.message });
  }
});

app.post('/api/konsultan', wajibAdmin, async (req, res) => {
  const { nama, profesi, spesialisasi, nomor_wa, jam_layanan, aktif } = req.body;
  const nomor = normalisasiWA(nomor_wa);
  if (!nama || !['dokter', 'psikolog', 'psikiater'].includes(profesi)) return res.status(400).json({ pesan: 'Nama dan profesi wajib diisi' });
  if (nomor.length < 10 || nomor.length > 15) return res.status(400).json({ pesan: 'Nomor WhatsApp tidak valid' });
  try {
    await db.execute(
      'INSERT INTO konsultan (nama, profesi, spesialisasi, nomor_wa, jam_layanan, aktif) VALUES (?, ?, ?, ?, ?, ?)',
      [nama, profesi, spesialisasi || '', nomor, jam_layanan || '', aktif === false ? 0 : 1]
    );
    res.status(201).json({ pesan: 'Tenaga profesional ditambahkan' });
  } catch (err) {
    res.status(400).json({ pesan: 'Gagal menambah: ' + err.message });
  }
});

app.put('/api/konsultan/:id', wajibAdmin, async (req, res) => {
  const { nama, profesi, spesialisasi, nomor_wa, jam_layanan, aktif } = req.body;
  const nomor = normalisasiWA(nomor_wa);
  if (!nama || !['dokter', 'psikolog', 'psikiater'].includes(profesi)) return res.status(400).json({ pesan: 'Nama dan profesi wajib diisi' });
  if (nomor.length < 10 || nomor.length > 15) return res.status(400).json({ pesan: 'Nomor WhatsApp tidak valid' });
  try {
    const [hasil] = await db.execute(
      'UPDATE konsultan SET nama = ?, profesi = ?, spesialisasi = ?, nomor_wa = ?, jam_layanan = ?, aktif = ? WHERE id = ?',
      [nama, profesi, spesialisasi || '', nomor, jam_layanan || '', aktif === false ? 0 : 1, req.params.id]
    );
    if (hasil.affectedRows === 0) return res.status(404).json({ pesan: 'Data tidak ditemukan' });
    res.json({ pesan: 'Data konsultan diperbarui' });
  } catch (err) {
    res.status(400).json({ pesan: 'Gagal memperbarui: ' + err.message });
  }
});

app.delete('/api/konsultan/:id', wajibAdmin, async (req, res) => {
  await db.execute('DELETE FROM konsultan WHERE id = ?', [req.params.id]);
  res.json({ pesan: 'Tenaga profesional dihapus' });
});

async function pastikanSkema() {
  const kolom = {
    golongan_darah: 'VARCHAR(5)',
    tinggi_badan: 'DECIMAL(5,1)',
    berat_badan: 'DECIMAL(5,1)'
  };
  const [ada] = await db.query(
    "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'profil_medis'"
  );
  const dimiliki = new Set(ada.map(r => r.COLUMN_NAME));
  for (const [k, tipe] of Object.entries(kolom)) {
    if (!dimiliki.has(k)) {
      await db.query(`ALTER TABLE profil_medis ADD COLUMN ${k} ${tipe}`);
      console.log('Kolom ditambahkan ke profil_medis:', k);
    }
  }

  await db.query('ALTER TABLE skrining_mental MODIFY tingkat VARCHAR(80) NOT NULL');

  const [kolomSkrining] = await db.query(
    "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'skrining_mental'"
  );
  const dimilikiSkrining = new Set(kolomSkrining.map(r => r.COLUMN_NAME));

  if (!dimilikiSkrining.has('instrumen')) {
    await db.query("ALTER TABLE skrining_mental ADD COLUMN instrumen VARCHAR(50) NOT NULL DEFAULT 'PHQ-9'");
    console.log('Kolom ditambahkan ke skrining_mental: instrumen');
  }
  if (!dimilikiSkrining.has('hasil')) {
    await db.query('ALTER TABLE skrining_mental ADD COLUMN hasil VARCHAR(120) NULL');
    console.log('Kolom ditambahkan ke skrining_mental: hasil');
  }
  if (!dimilikiSkrining.has('detail')) {
    await db.query('ALTER TABLE skrining_mental ADD COLUMN detail TEXT NULL');
    console.log('Kolom ditambahkan ke skrining_mental: detail');
  }
}

pastikanSkema()
  .catch(err => console.error('PERIKSA DATABASE:', err.message))
  .finally(() => app.listen(3000, () => console.log('Port 3000 aktif')));