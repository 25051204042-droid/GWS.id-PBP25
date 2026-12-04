const mysql = require('mysql2');

const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',          
    password: '',          
    database: 'db_gwsid'     
});

// Cek apakah koneksi berhasil
db.connect((err) => {
    if (err) {
        console.error('Gagal terhubung ke MySQL:', err.message);
        return;
    }
    console.log('Berhasil terhubung ke database MySQL!');
});

module.exports = db;