# SIBIMA — Sistem Bimbingan Mahasiswa

SIBIMA adalah prototipe sistem pendukung keputusan untuk deteksi dini risiko akademik dan penentuan prioritas bimbingan mahasiswa. Aplikasi menyediakan dua alur analisis:

1. **Naive Bayes + TOPSIS** — Mixed Naive Bayes mengklasifikasikan risiko akademik, kemudian alternatif dengan risiko sedang/tinggi diproses TOPSIS.
2. **TOPSIS saja** — seluruh alternatif yang dipilih langsung dirangkingkan tanpa klasifikasi Naive Bayes.

Frontend menggunakan React + Vite. Backend menggunakan Python + FastAPI. Dataset bawaan adalah dataset penelitian yang diberikan pengguna.

## Persyaratan

- Windows 10/11 64-bit.
- Python 3.14 64-bit.
- Node.js dan npm.
- Visual Studio Code.
- Koneksi internet saat pemasangan dependensi pertama kali.

## Menjalankan aplikasi di Windows

1. Ekstrak ZIP.
2. Buka folder `spk-bimbingan-akademik` melalui VS Code (**File → Open Folder**).
3. Dari File Explorer, klik dua kali `START-WEBSITE.bat`, atau dari terminal di folder proyek jalankan `./START-WEBSITE.bat`.
4. Script membuka dua terminal terpisah: backend Python 3.14 dan frontend React/Vite. Pada penggunaan pertama, paket Python dan npm akan dipasang otomatis.
5. Setelah muncul pesan `VITE ready`, buka `http://localhost:5173`.

Jangan tutup kedua jendela terminal selama aplikasi digunakan. Untuk menghentikan server, tekan `Ctrl+C` pada masing-masing terminal.

### Menjalankan manual melalui terminal VS Code

**Terminal 1 — backend (PowerShell):**

```powershell
cd backend
py -3.14 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

**Terminal 2 — frontend (PowerShell):**

```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

Alamat lokal:

- Website: `http://localhost:5173`
- Backend: `http://127.0.0.1:8000`
- Dokumentasi API: `http://127.0.0.1:8000/docs`
- Health check: `http://127.0.0.1:8000/api/health`

## Struktur proyek

```text
spk-bimbingan-akademik/
├── START-WEBSITE.bat
├── README.md
├── backend/
│   ├── .python-version
│   ├── app/main.py
│   ├── data/dataset_kelulusan_mahasiswa.csv
│   ├── requirements.txt
│   └── start_backend.bat
└── frontend/
    ├── public/contoh-input.csv
    ├── src/
    │   ├── components/       # Sidebar, Topbar, kartu dan notifikasi
    │   ├── pages/            # Dashboard, Dataset, Input, Analisis, Hasil, Laporan, Pengaturan
    │   ├── services/         # API dan penyimpanan notifikasi
    │   └── styles/global.css
    └── start_frontend.bat
```

## Fitur SIBIMA

- Dashboard ringkasan data dan distribusi label.
- Dataset bawaan, pagination, pengurutan berdasarkan IPK/semester, dan ekspor CSV.
- Input manual dengan **Nama Mahasiswa** dan delapan atribut prediktor.
- Impor CSV. Kolom Nama Mahasiswa wajib dan seluruh baris harus memiliki nama agar pencarian berdasarkan nama dapat digunakan.
- Pencarian pada daftar input dan hasil analisis **hanya berdasarkan Nama Mahasiswa**.
- Pengurutan daftar input: terbaru/terlama ditambahkan, nama A–Z/Z–A, IPK tertinggi/terendah, dan jumlah semester terbanyak/tersedikit.
- Pengurutan hasil: peringkat, nama, nilai preferensi, dan data terbaru ditambahkan.
- Notifikasi toast dan pusat notifikasi untuk data ditambahkan, CSV berhasil/gagal, data dihapus, pengaturan disimpan, serta analisis selesai/gagal. Riwayat notifikasi disimpan pada browser yang digunakan.
- Dua pilihan metode: Naive Bayes + TOPSIS atau TOPSIS saja.
- Evaluasi model, confusion matrix, klasifikasi risiko, nilai preferensi, peringkat dan kategori prioritas.
- Pengaturan bobot dan arah kriteria TOPSIS.
- Ekspor hasil analisis ke CSV dan JSON.

## Kolom aktif untuk analisis

SIBIMA menggunakan **delapan atribut prediktor** berikut; kolom `IPS Tren` dikeluarkan dari formulir, prapemrosesan, model Naive Bayes, dan perhitungan TOPSIS:

1. `IPK`
2. `Mata Kuliah 0 Lulus` (ditampilkan sebagai Mata Kuliah Tidak Lulus)
3. `Jumlah Cuti Akademik`
4. `Pekerjaan Sambil Kuliah`
5. `Jumlah Semester`
6. `IPS Rata-rata`
7. `IPS Semester Akhir`
8. `Kategori Kehadiran`

Atribut target untuk mode Naive Bayes adalah `Status Kelulusan`. Nama Mahasiswa dan ID Mahasiswa hanya metadata identitas; keduanya tidak menjadi fitur model atau kriteria TOPSIS. Jika file CSV lama masih memiliki kolom `IPS Tren`, kolom tersebut diabaikan oleh sistem.

### Bobot awal TOPSIS

Bobot awal yang digunakan untuk delapan kriteria aktif mengikuti nilai pada artikel, dengan IPS Tren dikeluarkan: IPK 5, Mata Kuliah Tidak Lulus 5, Jumlah Cuti Akademik 3, Pekerjaan Sambil Kuliah 2, Jumlah Semester 4, IPS Rata-rata 4, IPS Semester Akhir 4, dan Kategori Kehadiran 4. Total bobot awal menjadi 31 dan akan dinormalisasi dalam TOPSIS.

## Hal yang perlu diperhatikan secara akademik

1. Pemetaan label `Status Kelulusan` 0/1 harus diverifikasi dari dokumentasi dataset. Aplikasi meminta pengguna memilih kelas yang dianggap berisiko untuk Naive Bayes.
2. Artikel penelitian sebelumnya menggunakan 50 data pertama untuk eksperimen, sedangkan dataset bawaan memuat 100.000 baris. Pilihan cakupan pelatihan 50 data atau seluruh dataset tersedia di halaman Analisis.
3. Mixed Naive Bayes menggunakan Gaussian likelihood untuk enam fitur numerik dan likelihood kategorikal dengan Laplace smoothing untuk Pekerjaan Sambil Kuliah serta Kategori Kehadiran.
4. Evaluasi model menggunakan stratified split 80:20 dengan `random_state=42`.
5. Ambang kategori risiko mengikuti artikel: probabilitas `<0,40` rendah; `0,40` sampai `<0,70` sedang; `>=0,70` tinggi. Pada mode gabungan, risiko sedang dan tinggi diteruskan ke TOPSIS.
6. Penghapusan IPS Tren mengubah spesifikasi eksperimen. Metrik evaluasi, confusion matrix, peringkat, dan hasil artikel yang sebelumnya menggunakan sembilan prediktor perlu dihitung ulang sebelum dilaporkan sebagai hasil penelitian baru.
7. Arah benefit/cost awal dapat diubah pada Pengaturan dan harus divalidasi dengan dasar penelitian/pembimbing.
8. CSV bawaan tidak memuat nama asli mahasiswa. Untuk menjaga kejujuran data, SIBIMA tidak membuat nama fiktif; kolom nama dataset bawaan ditampilkan kosong. Pencarian nama hanya bekerja pada data pengguna yang memiliki nama.
9. Data input dan riwayat notifikasi prototipe disimpan pada `localStorage` browser, bukan database permanen lintas perangkat/pengguna. Sebelum publikasi, siapkan database serta perlindungan data mahasiswa.
10. Hasil API disimpan hingga 1.000 alternatif teratas untuk menjaga performa tampilan.

## Mengatasi npm di PowerShell

Jika PowerShell memblokir `npm.ps1`, gunakan perintah `npm.cmd install` dan `npm.cmd run dev`. File batch proyek sudah menggunakan `npm.cmd`; tidak perlu menonaktifkan Execution Policy.

## Publikasi

Frontend dapat dipublikasikan di Vercel dan backend di Render setelah akun, repository, URL API, variabel lingkungan, CORS, dan database disiapkan. File konfigurasi awal tersedia, tetapi deployment publik belum dikonfigurasi otomatis. Jangan mengunggah data mahasiswa yang dapat mengidentifikasi seseorang ke hosting publik tanpa izin dan perlindungan yang sesuai.
