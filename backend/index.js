const express = require('express');
const path = require('path');
const bcrypt = require('bcrypt');
const db = require('./database');
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

// === 1. BUAT AKUN ADMIN PERTAMA ===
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

// Urutan 2: API DAFTAR AKUN BARU (REGISTER) -> GANTI YANG LAMA DENGAN INI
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
    // Mengirim data user agar langsung login otomatis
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

// === 3. API LOGIN ===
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

// === 4. API KATEGORI & ARTIKEL ===
app.get('/api/kategori', async (req, res) => {
  const [rows] = await db.query('SELECT * FROM kategori');
  res.json(rows);
});

app.get('/api/artikel', async (req, res) => {
  const [rows] = await db.query(
    'SELECT artikel.*, kategori.nama AS nama_kategori FROM artikel JOIN kategori ON artikel.id_kategori = kategori.id ORDER BY artikel.dibuat_pada DESC'
  );
  res.json(rows);
});

app.post('/api/artikel', async (req, res) => {
  const { id_penulis, id_kategori, judul, isi, tautan_sumber, status } = req.body;
  try {
    await db.execute(
      'INSERT INTO artikel (id_penulis, id_kategori, judul, isi, tautan_sumber, status) VALUES (?, ?, ?, ?, ?, ?)',
      [id_penulis, id_kategori, judul, isi, tautan_sumber, status]
    );
    res.status(201).json({ pesan: 'Artikel berhasil disimpan' });
  } catch (err) {
    res.status(400).json({ pesan: 'Gagal menyimpan artikel: ' + err.message });
  }
});

app.delete('/api/artikel/:id', async (req, res) => {
  await db.execute('DELETE FROM artikel WHERE id = ?', [req.params.id]);
  res.json({ pesan: 'Artikel dihapus' });
});

app.listen(3000, () => console.log('Port 3000 aktif'));