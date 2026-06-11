# Capstone-B4-Kelompok6-baselineArchitecture

📌 **Deskripsi**
Proyek ini merupakan implementasi baseline architecture untuk sistem backend sederhana yang mensimulasikan fitur yang digunakan perbankan seperti cek saldo, transfer, dan transaksi. Sistem ini juga digunakan untuk pengujian performa (load testing) menggunakan k6.

**⚙️ Tech Stack**
1. Golang (Backend API)
2. Docker & Docker Compose
3. PostgreSQL
4. k6 (Load Testing)

**📁 Project Structure**
baseline-architecture/
│
├── backend-api/        # Source code backend (Golang)
├── db/                 # Inisialisasi database (init.sql)
├── k6-scripts/         # Script load testing
├── docker-compose.yml  # Konfigurasi service
└── cpu_mem_log.txt     # Log penggunaan resource

**🚀 How to Run**
1. Clone Repository
git clone https://github.com/vanvan05/Capstone-B4-Kelompok6-baselineArchitecture.git

cd baseline-architecture

2. Run Project
🔹 Opsi 1: Menggunakan Docker
docker-compose up --build
Akses:
* Backend API → http://localhost:8080

🔹 Opsi 2: Menjalankan Backend Secara Manual
1. Masuk ke folder backend:
cd backend-api
2. Jalankan aplikasi:
go run main.go
Backend akan berjalan di:
http://localhost:8080

**🧪 Load Testing (k6)**
🔹 Menjalankan k6
1. Pastikan k6 sudah terinstall di lokal.
2. Contoh menjalankan test:
run -e RATE=280 -e DURATION=5m k6-scripts/load_test_mixed.js

🔹 Parameter Environment
Script ini mendukung konfigurasi melalui environment variable:
RATE → jumlah request per detik (RPS)
DURATION → durasi testing (contoh: 1m, 5m, 10m)

🔹 Daftar Script Testing
* load_test_cek_saldo.js → simulasi cek saldo
* load_test_transfer.js → simulasi transfer
* load_test_transaksi.js → simulasi transaksi
* load_test_mixed.js → kombinasi berbagai endpoint
