<?php
session_start();
$conn = mysqli_connect("localhost", "root", "", "db_bioskop");
if (!$conn) {
    die("Koneksi database gagal: " . mysqli_connect_error());
}