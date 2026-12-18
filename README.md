# GWS.ID

Aplikasi web berbasis Node.js, Express, dan MySQL untuk informasi kesehatan, fasilitas kesehatan (faskes), skrining kesehatan mental, profil medis pengguna, serta konsultasi tenaga profesional via WhatsApp.

## Fitur Utama

- **Autentikasi & Otorisasi**: Registrasi dan login menggunakan `bcrypt` untuk hashing kata sandi serta `JWT` (berlaku 7 hari) dengan pemisahan peran (`pengguna` dan `admin`).
- **Artikel & Kategori Kesehatan**: Manajemen artikel (tambah, edit, hapus) lengkap dengan unggah gambar menggunakan `multer`, serta pengelolaan kategori.
- **Fasilitas Kesehatan (Faskes)**: Daftar dan pengelolaan data fasilitas kesehatan (alamat, koordinat lintang/bujur, telepon, jam buka, status IGD) yang juga mendukung impor massal dari file CSV.
- **Profil Medis Pengguna**: Penyimpanan data medis pribadi (tanggal lahir, jenis kelamin, golongan darah, tinggi/berat badan, alergi, riwayat penyakit, obat-obatan, kontak darurat).
- **Skrining Kesehatan Mental**: Mendukung instrumen **PHQ-9**, **GAD-7**, **DASS-21**, dan **Big Five**, lengkap dengan riwayat hasil skrining per pengguna.
- **Konsultasi via WhatsApp**: Daftar tenaga profesional mitra (dokter, psikolog, psikiater) dengan normalisasi nomor WhatsApp otomatis (`62...`).
- **Panel Admin**: Ringkasan statistik (total pengguna, artikel, faskes), rekap data pengguna beserta profil medisnya, serta CRUD artikel, kategori, faskes, dan konsultan.

## Struktur Proyek

GWS.id/
├── backend/
│ ├── database.js # koneksi MySQL
│ ├── impor_faskes.js # impor CSV fasilitas kesehatan 
│ └── index.js # Entry point server Express (API & routing)
├── data/
│ └── faskes.csv # dataset awal fasilitas kesehatan
├── database/
│ └── database.sql # skema database
├── frontend/
│ ├── bootstrap-5.3.8-dist/ # aset framework CSS/JS Bootstrap 5.3.8
│ ├── bootstrap-icons-1.11.3/ # aset ikon Bootstrap Icons 1.11.3
│ ├── uploads/ # direktori untuk gambar ketika admin menambahkan artikel dengan gambar
│ ├── image/ # aset gambar
| ├── admin.html # Halaman panel admin
| ├── app.js # logika JavaScript sisi klien
| ├── artikel.html # Halaman informasi keseharan
| ├── faskes.html # Halaman faskes
| ├── index.html # Halaman utama
| ├── konsultasi.html # Halaman konsultasi
│ ├── login.html # Halaman login
│ ├── masuk.html # Halaman registrasi
│ ├── mental.html # Halaman screening
│ ├── profil.html # Halaman profil medis pengguna
│ ├── style.css
└── package.json # Daftar dependensi dan skrip proyek

## Teknologi yang Digunakan

- **Backend:** Node.js, Express.js
- **Database:** MySQL
- **Keamanan & Upload:** `bcrypt`, `jsonwebtoken` (JWT), `multer`
- **Frontend:** HTML, JavaScript, Bootstrap v5.3.8, Bootstrap Icons v1.11.3

### 1. Prasyarat
- [Node.js](https://nodejs.org/)
- MySQL
- Git

### 2. Langkah-langkah Setup

1. **Clone repository**
   ```bash
   git clone [https://github.com/25051204042-droid/GWS.id-PBP25.git](https://github.com/25051204042-droid/GWS.id-PBP25.git)
   cd GWS.id-PBP25
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Siapkan database**
   - Nyalakan MySQL.
   - Buka phpMyAdmin (`http://localhost/phpmyadmin`), pilih tab **Import**, lalu impor file `database/database.sql`. File ini membuat database `db_gwsid` beserta semua tabelnya.
   - Sesuaikan koneksi di `backend/database.js` bila perlu. Pengaturan bawaan:
     ```js
     host: 'localhost',
     user: 'root',
     password: '',
     database: 'db_gwsid'
     ```

4. **Atur Environment Variable (`.env`)**
   Buat file `.env` di direktori utama proyek, lalu isi dengan konfigurasi berikut:
   ```env
   DB_HOST=localhost
   DB_USER=root
   DB_PASSWORD=
   DB_NAME=db_gwsid

   JWT_SECRET=isi_dengan_kode_rahasia_kamu

5. **Jalankan server**
   ```bash
   node backend/index.js
   ```
   Terminal harus menampilkan `Terhubung ke database: db_gwsid` dan `Port 3000 aktif`. Buka `http://localhost:3000` di browser.

6. **Buat Akun Admin**
   Buka `http://localhost:3000/api/buat-admin` satu kali. Akun yang dibuat:
   - **Email:** `admin@gws.id`
   - **Kata sandi:** `admin123`

   > **Catatan Keamanan:** Segera ganti kata sandi atau nonaktifkan endpoint `/api/buat-admin` setelah digunakan di lingkungan produksi.

7. **Isi data**
   Impor dataset fasilitas kesehatan:
   ```bash
   node backend/impor_faskes.js data/faskes.csv --reset
   ```
   Opsi `--reset` mengosongkan tabel sebelum impor. Dokter dan konsultan ditambahkan lewat **Panel Admin**, tab **Dokter & Konsultan**.

## Daftar Endpoint API

### Autentikasi
| Method | Endpoint | Akses | Keterangan |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/buat-admin` | Publik | Membuat akun admin pertama (`admin@gws.id`) |
| `POST` | `/api/register` | Publik | Pendaftaran akun pengguna baru + profil medis awal |
| `POST` | `/api/login` | Publik | Login dengan email/username dan password (mengembalikan JWT) |

### Artikel & Kategori
| Method | Endpoint | Akses | Keterangan |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/kategori` | Publik | Menampilkan semua kategori |
| `POST` | `/api/kategori` | Admin | Menambah kategori baru |
| `GET` | `/api/artikel` | Publik | Menampilkan semua artikel beserta nama kategori |
| `POST` | `/api/artikel` | Admin | Menambah artikel baru (mendukung upload `gambar`) |
| `PUT` | `/api/artikel/:id` | Admin | Mengedit artikel (opsional ganti `gambar`) |
| `DELETE` | `/api/artikel/:id` | Admin | Menghapus artikel |

### Fasilitas Kesehatan
| Method | Endpoint | Akses | Keterangan |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/fasilitas` | Publik | Menampilkan daftar fasilitas kesehatan |
| `POST` | `/api/fasilitas` | Admin | Menambah fasilitas kesehatan |
| `PUT` | `/api/fasilitas/:id` | Admin | Memperbarui data fasilitas kesehatan |
| `DELETE` | `/api/fasilitas/:id` | Admin | Menghapus fasilitas kesehatan |

### Profil Medis & Skrining Mental
| Method | Endpoint | Akses | Keterangan |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/profil/:id` | Login (Pemilik) | Melihat data akun dan profil medis |
| `PUT` | `/api/profil/:id` | Login (Pemilik) | Memperbarui profil dan data medis |
| `POST` | `/api/skrining` | Login | Menyimpan hasil skrining (PHQ-9, GAD-7, DASS-21, Big Five) |
| `GET` | `/api/skrining/:idPengguna` | Login (Pemilik) | Menampilkan 20 riwayat skrining terakhir |

### Konsultasi & Ringkasan Admin
| Method | Endpoint | Akses | Keterangan |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/konsultan` | Publik | Menampilkan daftar konsultan yang aktif |
| `GET` | `/api/admin/konsultan` | Admin | Menampilkan semua data konsultan |
| `POST` | `/api/konsultan` | Admin | Menambah data tenaga profesional |
| `PUT` | `/api/konsultan/:id` | Admin | Memperbarui data tenaga profesional |
| `DELETE` | `/api/konsultan/:id` | Admin | Menghapus data tenaga profesional |
| `GET` | `/api/admin/ringkasan` | Admin | Statistik total pengguna, artikel, faskes & daftar pengguna |