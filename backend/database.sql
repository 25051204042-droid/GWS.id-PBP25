CREATE TABLE IF NOT EXISTS pengguna (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nama VARCHAR(120) NOT NULL,
    email VARCHAR(191) NOT NULL UNIQUE,
    kata_sandi_hash TEXT,
    id_google VARCHAR(191) UNIQUE,
    peran ENUM('pengguna', 'admin') NOT NULL DEFAULT 'pengguna',
    pengaturan_aksesibilitas LONGTEXT NOT NULL,
    dibuat_pada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS kategori (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nama VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS artikel (
    id INT AUTO_INCREMENT PRIMARY KEY,
    id_penulis INT,
    id_kategori INT NOT NULL,
    judul VARCHAR(200) NOT NULL,
    isi TEXT NOT NULL,
    tautan_sumber TEXT NOT NULL,
    status ENUM('draf', 'terbit') NOT NULL DEFAULT 'draf',
    dibuat_pada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_artikel_penulis FOREIGN KEY (id_penulis) REFERENCES pengguna(id) ON DELETE SET NULL,
    CONSTRAINT fk_artikel_kategori FOREIGN KEY (id_kategori) REFERENCES kategori(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS fasilitas_kesehatan (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nama VARCHAR(180) NOT NULL,
    jenis ENUM('Rumah Sakit', 'Puskesmas', 'Ambulans') NOT NULL,
    alamat TEXT NOT NULL,
    garis_lintang DOUBLE NOT NULL,
    garis_bujur DOUBLE NOT NULL,
    telepon VARCHAR(40) NOT NULL DEFAULT '',
    jam_buka VARCHAR(100) NOT NULL DEFAULT '',
    ada_igd TINYINT(1) NOT NULL DEFAULT 0,
    data_demo TINYINT(1) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS profil_medis (
    id INT AUTO_INCREMENT PRIMARY KEY,
    id_pengguna INT NOT NULL UNIQUE,
    tanggal_lahir DATE,
    golongan_darah VARCHAR(12),
    tinggi_badan DECIMAL(5, 1),
    berat_badan DECIMAL(5, 1),
    alergi TEXT NOT NULL,
    riwayat_penyakit TEXT NOT NULL,
    obat_obatan TEXT NOT NULL,
    kontak_darurat TEXT NOT NULL,
    CONSTRAINT fk_profil_pengguna FOREIGN KEY (id_pengguna) REFERENCES pengguna(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS skrining_mental (
    id INT AUTO_INCREMENT PRIMARY KEY,
    id_pengguna INT NOT NULL,
    jawaban LONGTEXT NOT NULL,
    skor INT NOT NULL,
    hasil ENUM('Minimal', 'Ringan', 'Sedang', 'Berat') NOT NULL,
    instrumen VARCHAR(20) NOT NULL DEFAULT 'GAD-7',
    dibuat_pada TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_skrining_pengguna FOREIGN KEY (id_pengguna) REFERENCES pengguna(id) ON DELETE CASCADE
);

CREATE INDEX idx_skrining_pengguna_tanggal ON skrining_mental (id_pengguna, dibuat_pada DESC);