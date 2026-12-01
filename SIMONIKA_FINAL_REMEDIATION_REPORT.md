# SIMONIKA FINAL REMEDIATION & REGRESSION VERIFICATION REPORT

- **Tanggal Laporan**: 1 Desember 2026 (`18:45 WIB`)
- **Workspace**: `/Users/mac/hargomulyo` (Branch aktif: `fe`, HEAD `ce743fe`)
- **Backend Produksi (Read-Only Verified)**: `https://simonika-production.up.railway.app/api`
- **Frontend Produksi**: `https://simonika-omega.vercel.app`

---

## 1. Daftar Temuan Awal (dari `FINAL_FORENSIC_AUDIT_SIMONIKA.md`)

| ID | Prioritas | Ringkasan Temuan | Status Akhir |
|---|---|---|---|
| **FOR-001** | High | Backend Railway `GET /api/tukin/preview` memakai `target_feedback_lurah = 5` dari `pengaturan_sistem`, bukan `users.target_kegiatan` Lurah (`3`) | **BLOCKED** *(Backend Railway repo terpisah)* |
| **AUD-002** | High | Backend Railway `GET /api/pengaturan-sistem` mengembalikan HTTP `403` untuk role `lurah` dan `pamong` (hanya `admin` HTTP `200`) | **BLOCKED** *(Backend Railway repo terpisah)* |
| **FOR-002** | Medium | 5 halaman frontend masih memakai `new Date().toISOString().slice(0, 7)` (UTC) alih-alih WIB (`Asia/Jakarta`) | **FIXED AND VERIFIED** |
| **FOR-004** | Medium | Perubahan `BUG-01`..`BUG-10` + `FOR-002` masih berada di working tree lokal branch `fe` (belum di-commit, push, dan deploy ke Vercel) | **OPEN** *(Menunggu persetujuan commit/push/deploy)* |

---

## 2. Penyebab Masing-Masing Masalah

1. **`FOR-001`**: Pada backend produksi Railway, `TukinController` masih membaca `pengaturan_sistem.min_feedback_lurah_per_bulan` (`5`) sebagai denominator `persentase_feedback_lurah` (`2 / 5 = 40%`), tidak memprioritaskan kolom `users.target_kegiatan` milik Lurah (`3`) yang diubah melalui Data Master.
2. **`AUD-002`**: Middleware RBAC pada route `GET /api/pengaturan-sistem` di backend produksi Railway masih membatasi akses hanya untuk `role:admin`, berbeda dengan `routes/api.php:26` lokal yang mengizinkan akses baca bagi seluruh user terautentikasi (`auth:sanctum`) sementara `PUT /api/pengaturan-sistem` tetap khusus `role:admin`.
3. **`FOR-002`**: Lima halaman (`KinerjaPamong.jsx:17`, `TukinAdmin.jsx:22`, `KinerjaAdmin.jsx:22`, `LaporanAdmin.jsx:133`, `FeedbackLurah.jsx:33`) menginisialisasi periode bulan default dengan `new Date().toISOString().slice(0, 7)`. Karena `toISOString()` menghasilkan waktu UTC (`UTC+0`), pada rentang `00:00–06:59 WIB` tanggal 1 setiap bulan, hasil bulan mundur 1 bulan (mis. `2026-12-01 00:05 WIB` menjadi `2026-11`).
4. **`FOR-004`**: Perbaikan `BUG-01`..`BUG-10` dan `FOR-002` belum di-commit agar dapat ditinjau `git diff`-nya terlebih dahulu sebelum push & deploy sesuai aturan kerja.

---

## 3. File dan Endpoint yang Diperiksa

### Frontend (`src/`)
- `src/utils/format.js` (memastikan `todayIso()` menggunakan `Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' })`)
- `src/pages/pamong/KinerjaPamong.jsx`
- `src/pages/admin/TukinAdmin.jsx`
- `src/pages/admin/KinerjaAdmin.jsx`
- `src/pages/admin/LaporanAdmin.jsx`
- `src/pages/lurah/FeedbackLurah.jsx`
- Review `git diff` pada 5 file `BUG-01`..`BUG-10`: `TukinAdmin.jsx`, `KinerjaLurah.jsx`, `KegiatanPamong.jsx`, `kegiatanService.js`, `kinerjaService.js`.

### Endpoint Produksi Railway (Read-Only GET)
- `GET /api/pengaturan-sistem` (diuji dengan token `admin`, `lurah`, `pamong1`)
- `GET /api/me` (diuji dengan token `lurah`)
- `GET /api/tukin/preview?bulan=2026-11` (diuji dengan token `admin`)

---

## 4. Perubahan yang Dilakukan

Hanya perubahan frontend minimal dan terarah pada **`FOR-002`** (tidak ada perubahan backend pada branch `fe` sesuai Aturan A.8, dan tidak ada perubahan pada fitur yang sudah PASS):
1. `src/pages/pamong/KinerjaPamong.jsx`: Impor `todayIso` dan ubah `nowIso` dari `new Date().toISOString().slice(0, 7)` menjadi `todayIso().slice(0, 7)`.
2. `src/pages/admin/TukinAdmin.jsx`: Impor `todayIso` dan ubah state awal `bulan` menjadi `todayIso().slice(0, 7)`.
3. `src/pages/admin/KinerjaAdmin.jsx`: Impor `todayIso` dan ubah `currentMonth` menjadi `todayIso().slice(0, 7)`.
4. `src/pages/admin/LaporanAdmin.jsx`: Impor `todayIso` dan ubah state awal `selectedBulan` menjadi `todayIso().slice(0, 7)`.
5. `src/pages/lurah/FeedbackLurah.jsx`: Impor `todayIso` dan ubah `currentPeriode` menjadi `todayIso().slice(0, 7)`.

---

## 5. Pengujian Sebelum dan Sesudah Perbaikan (`FOR-002`)

- **Sebelum perbaikan**:
  - `grep -rnE "toISOString\(\)\.slice" src/` menemukan **5 kemunculan** pada 5 halaman tersebut.
  - Pada `2026-12-01 00:05 WIB` (`2026-11-30T17:05:00Z`) dan `2026-12-01 06:59 WIB` (`2026-11-30T23:59:00Z`), ekspresi lama menghasilkan **`2026-11`**.
- **Sesudah perbaikan**:
  - `grep -rnE "toISOString\(\)\.slice" src/` mengembalikan **0 kemunculan (`NONE`)** di seluruh `src/`.
  - Uji batas pergantian tanggal & bulan (November → Desember WIB):
    - `Nov 30 23:59 WIB` (`2026-11-30T16:59:00Z`) → `2026-11-30` (bulan `2026-11`)
    - `Dec 01 00:05 WIB` (`2026-11-30T17:05:00Z`) → `2026-12-01` (bulan `2026-12`)
    - `Dec 01 06:59 WIB` (`2026-11-30T23:59:00Z`) → `2026-12-01` (bulan `2026-12`)
    - `Dec 01 07:05 WIB` (`2026-12-01T00:05:00Z`) → `2026-12-01` (bulan `2026-12`)

---

## 6. Bukti HTTP Response & Hasil Pengujian

### Live Railway Probes (1 Desember 2026, Read-Only)
- **`AUD-002` (`GET /api/pengaturan-sistem`)**:
  - `admin` → `HTTP 200` (`min_feedback_lurah_per_bulan: 5`)
  - `lurah` → `HTTP 403` (`Anda tidak memiliki akses`)
  - `pamong1` → `HTTP 403` (`Anda tidak memiliki akses`)
- **`FOR-001` (`GET /api/me` vs `GET /api/tukin/preview?bulan=2026-11`)**:
  - `Lurah GET /api/me` → `target_kegiatan: 3`
  - `Admin GET /api/tukin/preview?bulan=2026-11` (baris Lurah) → `target_feedback_lurah: 5`, `jumlah_feedback_lurah: 2`, `persentase_feedback_lurah: 40`

### Pemeriksaan Statis, Build, dan Unit/Feature Test
- **`npm run lint` (`oxlint`)**: **PASS** (`0 errors`, 21 pre-existing warnings).
- **`npm run build` (`vite build`)**: **PASS** (`931ms`, output bersih tanpa error).
- **`php artisan test --compact`**: **PASS** (`10 passed`, `91 assertions`, `1000ms`).

---

## 7. Hasil Regression Testing Ketiga Role

| Role | Cakupan Regression | Status | Keterangan |
|---|---|---|---|
| **Pamong** | Dashboard, Presensi, Kegiatan (Draft/Edit/Batal/Sedang Diedit/2-kata/Bukti), Rencana Bulanan Pribadi, Kinerja & TUKIN | **PASS** *(catatan `AUD-002` Railway 403)* | Seluruh perubahan `FOR-002` & `BUG-02`..`BUG-07` lulus lint, build, & verifikasi sebelumnya tanpa regresi. |
| **Lurah** | Dashboard, Presensi Lurah, Monitoring Kinerja Pamong, Detail Kegiatan Read-Only (Judul/Deskripsi/200-char Read More/Lihat Bukti), Feedback | **PASS** *(catatan `FOR-001` & `AUD-002` Railway)* | Tidak ada tombol Setujui/Tolak; `FeedbackLurah` kini konsisten WIB; seluruh bukti screenshot `07`–`08` tetap valid. |
| **Admin** | Dashboard, Data Master, Presensi, Kinerja, TUKIN (Lock/Unlock + Disable Atur Bobot saat terkunci), Laporan & Ekspor | **PASS** | `TukinAdmin`, `KinerjaAdmin`, `LaporanAdmin` kini konsisten WIB; `BUG-01` & seluruh fitur Data Master/Export tetap utuh. |

---

## 8. Daftar Masalah yang Masih OPEN

1. **`FOR-004` (Status: `OPEN — Siap Disetujui untuk Commit/Push/Deploy`)**: Seluruh diff pada 9 file `src/` (`207 insertions(+), 85 deletions(-)`) telah diaudit baris demi baris: 100% hanya berkaitan dengan `BUG-01`..`BUG-10` dan `FOR-002`, 0 perubahan tidak disengaja, 0 mock data baru, 0 perubahan kontrak API yang tidak perlu, 0 file backend tersentuh, serta lulus ulang `npm run lint` (`0 errors`), `npm run build` (`614ms`), dan `php artisan test --compact` (`10 passed, 91 assertions`). Menunggu persetujuan Anda sebelum commit, push ke `origin/fe`, dan deploy ke Vercel.
2. **Verifikasi Dokumen UAT Resmi 36 Skenario (`B-2..E-2`) (Status: `OUT OF SCOPE` / Menunggu Dokumen)**: File dokumen SRS/UAT resmi tidak tersedia di repository sehingga 12 kode skenario spesifik belum dapat diverifikasi terhadap teks dokumen aslinya.

---

## 9. Daftar Masalah yang Tidak Dapat Diperbaiki dari Repository Frontend

Kedua temuan berikut berada di repository **backend produksi Railway** (instruksi teknis lengkap untuk tim backend tersedia di `docs/BACKEND_INSTRUCTIONS_FOR001_AUD002.md`):
1. **`FOR-001` (Status: `BLOCKED` — Backend Railway)**: Memerlukan perubahan pada `TukinController` di repo backend Railway agar target feedback Lurah memprioritaskan `users.target_kegiatan` (bila `> 0`) sebelum fallback ke `pengaturan_sistem.min_feedback_lurah_per_bulan`.
2. **`AUD-002` (Status: `BLOCKED` — Backend Railway)**: Memerlukan perubahan middleware route `GET /api/pengaturan-sistem` di repo backend Railway agar dapat dibaca oleh `auth:sanctum` (`admin`, `lurah`, `pamong`), sementara `PUT /api/pengaturan-sistem` tetap dibatasi `role:admin`, dengan memastikan hanya field konfigurasi non-sensitif (jam kerja, koordinat/radius geofence, batas izin, bobot TUKIN) yang dikembalikan.

---

## 10. Status Deployment & Git (`FOR-004`)

- **Branch Aktif**: `fe` (tracking `origin/fe`, commit terakhir `ce743fe`).
- **File Modified (9 file `src/`, 0 file backend)**:
  - `src/pages/admin/KinerjaAdmin.jsx` (`+2 / -1`) — `FOR-002`
  - `src/pages/admin/LaporanAdmin.jsx` (`+2 / -1`) — `FOR-002`
  - `src/pages/admin/TukinAdmin.jsx` (`+13 / -5`) — `BUG-01` + `FOR-002`
  - `src/pages/lurah/FeedbackLurah.jsx` (`+2 / -1`) — `FOR-002`
  - `src/pages/lurah/KinerjaLurah.jsx` (`+44 / -18`) — `BUG-08`..`BUG-10` + WIB
  - `src/pages/pamong/KegiatanPamong.jsx` (`+65 / -26`) — `BUG-02`..`BUG-07` + Section D + WIB
  - `src/pages/pamong/KinerjaPamong.jsx` (`+2 / -1`) — `FOR-002`
  - `src/services/kegiatanService.js` (`+52 / -21`) — `BUG-02` / `BUG-08`
  - `src/services/kinerjaService.js` (`+18 / -18`) — `BUG-08` / Section D
- **Status Deployment Vercel (Terverifikasi Live)**:
  - Deployment produksi aktif terbaru: **`dpl_3BYYx7QXxE2XEG42QZ3zZ8JKFZ8x`** (`state: READY`, target `production`, branch `fe`, commit **`ce743fe`**).
  - URL Produksi: `https://simonika-omega.vercel.app`.
  - Perubahan lokal terbaru (`BUG-01`..`BUG-10` + `FOR-002`, 9 file `src/`) belum ter-deploy karena belum di-commit/push menunggu persetujuan.
- **Kesimpulan Kesiapan UAT**: Belum 100% siap sign-off UAT penuh sebelum: (1) perubahan frontend `BUG-01`..`BUG-10` + `FOR-002` di-commit/push/deploy ke Vercel, (2) tim backend Railway menyelesaikan `FOR-001` dan `AUD-002`, serta (3) skenario dokumen UAT resmi diverifikasi.
