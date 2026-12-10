# SIMONIKA

**Sistem Monitoring Kinerja Aparatur Pemerintah Kalurahan Hargomulyo**

Aplikasi web untuk memantau presensi dan kinerja harian pamong serta lurah, lalu menghitung rekomendasi TUKIN secara otomatis. Dikembangkan sebagai proyek mata kuliah *Proyek Aplikasi Dasar* (D-IV Teknologi Rekayasa Perangkat Lunak, UGM).

---

## Daftar Isi

- [Fitur Utama](#fitur-utama)
- [Peran Pengguna](#peran-pengguna)
- [Tech Stack](#tech-stack)
- [Aturan Bisnis](#aturan-bisnis)
- [Instalasi Lokal](#instalasi-lokal)
- [Struktur Proyek](#struktur-proyek)
- [Status Pengembangan](#status-pengembangan)
- [Di Luar Scope Semester Ini](#di-luar-scope-semester-ini)
- [Tim](#tim)

---

## Fitur Utama

| Modul | Deskripsi |
| --- | --- |
| Autentikasi multi-peran | Login berdasarkan peran, dengan nomenklatur jabatan yang bisa disesuaikan per kalurahan |
| Manajemen user & jabatan | Akun dibuat admin, lalu bisa diedit atau ditambah |
| Pengaturan sistem | Target beban kerja minimal per jabatan (SOTK), pagu TUKIN, dan parameter lain yang diatur admin |
| Presensi | Presensi datang dengan selfie dan geotag (validasi radius), tugas luar, izin/sakit, pulang awal, dan presensi pulang otomatis |
| Laporan kinerja | Rencana kerja bulanan, realisasi harian (termasuk tugas malam 1x24 jam), dan upload bukti |
| Transparansi | Pamong dapat melihat status presensi rekan |
| Dashboard Lurah | Rekap kehadiran dan kinerja pamong, serta feedback kinerja ke satu atau banyak pamong |
| Kalkulator TUKIN | Dihitung otomatis dari skor presensi dan pemenuhan beban kerja, disimpan permanen per bulan |
| Ekspor laporan | Rekap capaian kerja dan rekomendasi nilai TUKIN ke `.xlsx` / `.csv` |

---

## Peran Pengguna

| Peran | Hak akses |
| --- | --- |
| **Admin** | Kelola user, jabatan, parameter sistem, koreksi manual saat tutup buku bulanan, ekspor laporan |
| **Pamong / Dukuh** | Presensi, laporan kinerja harian, upload bukti, lihat status rekan |
| **Lurah** | Dashboard rekap, feedback kinerja ke pamong, laporan intervensi bulanan (narasi bebas) |
| **Kapanewon** | Akses read-only (dashboard ditunda) |

---

## Tech Stack

- **Backend:** Laravel (PHP)
- **Frontend:** React
- **Database:** MySQL
- **Arsitektur:** backend dan frontend dalam satu repo
- **Deployment:** Docker (`Dockerfile`, `docker-entrypoint.sh`)
- **Platform:** web app, diakses lewat browser (termasuk browser Android)

---

## Aturan Bisnis

### Presensi

- Radius presensi: **100 meter** dari titik kantor (validasi Haversine)
- Jam kerja: Senin–Kamis `07.30–15.45` WIB, Jumat `07.30–15.30` WIB
- Toleransi terlambat: **15 menit**
- Presensi pulang: **otomatis** (tanpa aksi manual)
- Tugas luar: cukup swafoto **atau** surat tugas
- Izin/sakit: cukup keterangan teks, maksimal 5 hari/bulan tanpa potongan TUKIN
- Deadline laporan tugas malam: H+1 pukul `07.30`
- Lampiran bukti: JPG / PNG / PDF, maksimal 5 MB, tanpa video

### Formula TUKIN

| Peran | Komponen |
| --- | --- |
| Pamong & Dukuh | 30% presensi + 70% kinerja |
| Lurah | 30% presensi + 65% rata-rata kinerja seluruh pamong + 5% keaktifan feedback |

Keaktifan feedback Lurah bernilai 100% jika minimal 5 feedback/bulan (ambang bisa diatur admin).

### Skema pencairan

| Skor | Persentase cair |
| --- | --- |
| ≥ 90% | 100% |
| 81–90% | 90% |
| 70–80% | 80% |
| 61–70% | 40% |
| 0–60% | 10% |

Pemotongan karena tidak lapor dihitung proporsional. Pagu nominal TUKIN per pegawai diatur admin.

---

## Instalasi Lokal

### Prasyarat

- PHP dan Composer
- Node.js dan npm
- MySQL (mis. lewat Laragon)

### Langkah

```bash
# 1. Clone repo
git clone https://github.com/MilkyTaaaaa/SIMONIKA.git
cd SIMONIKA

# 2. Install dependensi
composer install
npm install

# 3. Siapkan environment
cp .env.example .env
php artisan key:generate
```

Atur koneksi database di `.env`:

```env
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=pad-simonika
DB_USERNAME=root
DB_PASSWORD=
```

Lanjutkan:

```bash
# 4. Migrasi database
php artisan migrate

# 5. Link storage
php artisan storage:link

# 6. Jalankan aplikasi
php artisan serve
npm run dev
```

### Scheduler (presensi pulang otomatis)

Untuk development lokal:

```bash
php artisan schedule:work
```

Untuk server, daftarkan cron berikut:

```cron
* * * * * cd /path/to/SIMONIKA && php artisan schedule:run >> /dev/null 2>&1
```

---

## Status Pengembangan

Mengikuti Development Phase (DP) pada timeline resmi tim.

- [x] DP-01 — Autentikasi
- [x] DP-02 — Manajemen user & jabatan
- [x] DP-03 — Pengaturan sistem
- [x] DP-04 — Presensi (datang, tugas luar, izin, pulang awal)
- [ ] DP-04 — Presensi pulang otomatis (scheduler)
- [ ] DP-05 s/d DP-10 — Laporan kinerja, dashboard, feedback, kalkulator TUKIN
- [ ] DP-13 — Ekspor laporan `.xlsx` dan staging deployment

---

## Di Luar Scope Semester Ini

Disepakati bersama klien untuk ditunda:

- Analisis AI kesesuaian SOTK
- Mode offline
- Dashboard Bamuskal (DP-11)
- Dashboard Kapanewon (DP-12)

---

## Tim

Kelompok 7, Proyek Aplikasi Dasar:

| Peran | Keterangan |
| --- | --- |
| Project Manager | 1 orang |
| UI/UX | 1 orang |
| Frontend Developer | 1 orang |
| Backend Developer | 1 orang |

**Klien / narasumber:** Pak Amin Nugroho, Kalurahan Hargomulyo

---

## Lisensi

Proyek akademik, dikembangkan untuk keperluan perkuliahan dan Kalurahan Hargomulyo.
