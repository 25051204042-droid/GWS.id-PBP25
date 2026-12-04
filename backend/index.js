const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const bcrypt = require('bcrypt');
const db = require('./database');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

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

// 2. API DAFTAR AKUN BARU (REGISTER)
app.post('/api/register', async (req, res) => {
  const { nama_lengkap, username, telepon, tanggal_lahir, jenis_kelamin, email, password } = req.body;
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

// 3. API LOGIN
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

    res.json({
      pesan: 'Login berhasil',
      user: { id: user.id, nama: user.nama, username: user.username, email: user.email, peran: user.peran }
    });
  } catch (err) {
    res.status(500).json({ pesan: 'Terjadi kesalahan server' });
  }
});

// 4. API KATEGORI & ARTIKEL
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

// TAMBAH ARTIKEL BARU + GAMBAR
app.post('/api/artikel', upload.single('gambar'), async (req, res) => {
  const { id_penulis, id_kategori, judul, isi, tautan_sumber, status } = req.body;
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
app.put('/api/artikel/:id', upload.single('gambar'), async (req, res) => {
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

app.delete('/api/artikel/:id', async (req, res) => {
  await db.execute('DELETE FROM artikel WHERE id = ?', [req.params.id]);
  res.json({ pesan: 'Artikel dihapus' });
});

// 5. TAMBAH KATEGORI BARU
app.post('/api/kategori', async (req, res) => {
  const { nama } = req.body;
  if (!nama) return res.status(400).json({ pesan: 'Nama kategori wajib diisi' });
  try {
    await db.execute('INSERT INTO kategori (nama) VALUES (?)', [nama]);
    res.status(201).json({ pesan: 'Kategori ditambahkan' });
  } catch (err) {
    res.status(400).json({ pesan: 'Kategori sudah ada' });
  }
});

// 6. KELOLA FASILITAS KESEHATAN (GET, POST, DELETE)
app.get('/api/fasilitas', async (req, res) => {
  const [rows] = await db.query('SELECT * FROM fasilitas_kesehatan ORDER BY id DESC');
  res.json(rows);
});

app.post('/api/fasilitas', async (req, res) => {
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

app.delete('/api/fasilitas/:id', async (req, res) => {
  await db.execute('DELETE FROM fasilitas_kesehatan WHERE id = ?', [req.params.id]);
  res.json({ pesan: 'Fasilitas kesehatan dihapus' });
});

// 7. DATA PENGGUNA & REKAP SKRINING MENTAL UNTUK ADMIN 
app.get('/api/admin/ringkasan', async (req, res) => {
  try {
    const [[{ total_pengguna }]] = await db.query('SELECT COUNT(*) AS total_pengguna FROM pengguna');
    const [[{ total_artikel }]] = await db.query('SELECT COUNT(*) AS total_artikel FROM artikel');
    const [[{ total_faskes }]] = await db.query('SELECT COUNT(*) AS total_faskes FROM fasilitas_kesehatan');
    const [daftar_pengguna] = await db.query('SELECT id, nama, username, email, telepon, peran, dibuat_pada FROM pengguna ORDER BY dibuat_pada DESC');
    res.json({ total_pengguna, total_artikel, total_faskes, daftar_pengguna });
  } catch (err) {
    res.status(500).json({ pesan: 'Gagal memuat ringkasan' });
  }
});

app.listen(3000, () => console.log('Port 3000 aktif'));