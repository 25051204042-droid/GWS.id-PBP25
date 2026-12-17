CREATE DATABASE IF NOT EXISTS db_gwsid CHARACTER SET utf8mb4;
USE db_gwsid;

CREATE TABLE IF NOT EXISTS pengguna (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nama VARCHAR(100) NOT NULL,
  username VARCHAR(50) UNIQUE,
  email VARCHAR(100) NOT NULL UNIQUE,
  telepon VARCHAR(20),
  kata_sandi_hash VARCHAR(255) NOT NULL,
  peran ENUM('pengguna','admin') DEFAULT 'pengguna',
  pengaturan_aksesibilitas JSON,
  dibuat_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS profil_medis (
  id INT AUTO_INCREMENT PRIMARY KEY,
  id_pengguna INT NOT NULL UNIQUE,
  tanggal_lahir DATE,
  jenis_kelamin VARCHAR(20),
  golongan_darah VARCHAR(5),
  tinggi_badan DECIMAL(5,1),
  berat_badan DECIMAL(5,1),
  alergi TEXT,
  riwayat_penyakit TEXT,
  obat_obatan TEXT,
  kontak_darurat VARCHAR(150),
  FOREIGN KEY (id_pengguna) REFERENCES pengguna(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS kategori (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nama VARCHAR(80) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS artikel (
  id INT AUTO_INCREMENT PRIMARY KEY,
  id_penulis INT,
  id_kategori INT NOT NULL,
  judul VARCHAR(200) NOT NULL,
  isi TEXT NOT NULL,
  tautan_sumber VARCHAR(300),
  gambar VARCHAR(200),
  status ENUM('terbit','draf') DEFAULT 'draf',
  dibuat_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (id_kategori) REFERENCES kategori(id)
);

CREATE TABLE IF NOT EXISTS fasilitas_kesehatan (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nama VARCHAR(150) NOT NULL,
  jenis VARCHAR(50),
  alamat VARCHAR(255),
  garis_lintang DECIMAL(10,7) DEFAULT 0,
  garis_bujur DECIMAL(10,7) DEFAULT 0,
  telepon VARCHAR(30),
  jam_buka VARCHAR(80),
  ada_igd TINYINT(1) DEFAULT 0
);

CREATE TABLE IF NOT EXISTS konsultan (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nama VARCHAR(120) NOT NULL,
  profesi ENUM('dokter','psikolog','psikiater') NOT NULL,
  spesialisasi VARCHAR(150),
  nomor_wa VARCHAR(20) NOT NULL,
  jam_layanan VARCHAR(100),
  aktif TINYINT(1) DEFAULT 1
);

CREATE TABLE IF NOT EXISTS skrining_mental (
  id INT AUTO_INCREMENT PRIMARY KEY,
  id_pengguna INT NOT NULL,
  jenis VARCHAR(20) DEFAULT 'PHQ-9',
  skor INT NOT NULL,
  tingkat VARCHAR(80) NOT NULL,
  detail TEXT,
  dibuat_pada TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (id_pengguna) REFERENCES pengguna(id) ON DELETE CASCADE
);

INSERT IGNORE INTO kategori (nama) VALUES ('Kesehatan Mental'),('Gizi'),('Pertolongan Pertama');
