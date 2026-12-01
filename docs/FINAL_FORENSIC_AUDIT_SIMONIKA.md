# FULL FORENSIC AUDIT SIMONIKA
## UAT Compliance, SRS Traceability, Dynamic Data Verification & Cross-Role Consistency

- **Tanggal Audit**: 1 Desember 2026 (`04:08 WIB`)
- **Workspace**: `/Users/mac/hargomulyo` (Branch: `fe`, base commit `ce743fe` + working changes `BUG-01` s.d. `BUG-10`)
- **Backend Produksi Diaudit (Read-Only GET)**: `https://simonika-production.up.railway.app/api`
- **Frontend Produksi**: `https://simonika-omega.vercel.app`
- **Sifat Audit**: **100% Read-Only** — tidak ada perubahan source code, tidak ada mutasi database produksi, tidak ada password/token yang dicantumkan.

---

## BAB I — Executive Summary

### 1.1 Kondisi Umum Proyek
Aplikasi **SIMONIKA Kalurahan Hargomulyo** (React 19 + Vite 8 + React Router 7 + Laravel Sanctum API) telah mencapai tingkat integrasi tinggi pada ketiga role utama (**Pamong**, **Lurah**, **Admin**). Tidak terdapat mock data yang aktif di runtime (`USE_MOCK_PRESENSI = false`, `MOCK_MODULES = []`). Seluruh 10 perbaikan UX/bug terbaru PM (`BUG-01` s.d. `BUG-10`) dan 6 dari 7 temuan audit sebelumnya (`AUD-001`, `AUD-003`–`AUD-007`) telah diimplementasikan dan terverifikasi; sementara `AUD-002` masih terkendala RBAC `GET /api/pengaturan-sistem` (`HTTP 403`) di backend produksi Railway.

### 1.2 Ringkasan Kuantitatif

| Metrik | Jumlah |
|---|---:|
| Total halaman aktif ter-route (`src/App.jsx`) | **16 halaman** (4 Pamong, 4 Lurah, 6 Admin, 1 Login, 1 AccessDenied) |
| Total halaman legacy tidak ter-route | **2 halaman** (`DataMasterPage.jsx`, `PresensiPage.jsx`) |
| Total fitur diaudit | **40 fitur** |
| Fitur **DINAMIS** | **35 fitur** |
| Fitur **DINAMIS SEBAGIAN** | **5 fitur** |
| Fitur **SEMI-DINAMIS / STATIS** | **0 fitur** |
| Total temuan aktif (termasuk temuan forensik baru) | **7 temuan** (0 Critical, 2 High, 2 Medium, 2 Low, 1 Informational) |
| Tingkat Kesiapan UAT | **READY WITH CONDITIONS** |

### 1.3 Temuan Forensik Baru (Belum Tercatat pada Audit Sebelumnya)
1. **`FOR-001` [High — Cross-Role Sync Backend Railway]**: Saat `users.target_kegiatan` Lurah diubah di Data Master (terbaca aktual `3` di `GET /api/me`), frontend Lurah (`DashboardLurah`, `KinerjaLurah`, `FeedbackLurah`) menghitung progres dengan target `3` (`2/3 = 67%`), **namun backend Railway `GET /api/tukin/preview` tetap menghitung `target_feedback_lurah: 5` (`2/5 = 40%`)** dari `pengaturan_sistem.min_feedback_lurah_per_bulan`. Akibatnya, skor komponen feedback Lurah di `KinerjaAdmin`/`TukinAdmin` (`40%`) berbeda dari progres feedback di sisi Lurah (`67%`).
2. **`FOR-002` [Medium — UTC vs WIB Month Mismatch pada 5 Halaman]**: Ditemukan 5 halaman yang masih memakai `new Date().toISOString().slice(0, 7)` (UTC) alih-alih `todayIso().slice(0, 7)` (WIB): `KinerjaPamong.jsx:17`, `TukinAdmin.jsx:22`, `KinerjaAdmin.jsx:22`, `LaporanAdmin.jsx:133`, dan `FeedbackLurah.jsx:33`. Pada rentang `00:00–07:00 WIB` tanggal 1 awal bulan, ke-5 halaman ini default ke bulan sebelumnya (`2026-11`), sedangkan halaman lain sudah menggunakan `2026-12`.
3. **`FOR-003` [Informational — Field `jumlah_bulan_ini` Unscoped untuk Pamong]**: `GET /api/feedback?bulan=2026-11` untuk Pamong sudah benar memfilter `data` ke 1 baris milik Pamong login, namun field `jumlah_bulan_ini` masih mengembalikan total seluruh kalurahan (`2`). Tidak bocor ke UI karena `DashboardPamong` hanya membaca array `data`.

---

## BAB II — Inventarisasi Dokumentasi

Pencarian menyeluruh di workspace (`/Users/mac/hargomulyo`) menemukan dokumen berikut:

| No | File | Jenis / Versi | Isi Penting | Relevansi |
|---|---|---|---|---|
| 1 | `docs/AUDIT_FRONTEND_DYNAMIC_UAT_SIMONIKA.md` | Audit FE (30 Nov 2026) | Inventarisasi 38 fitur, 27 probe GET Railway, temuan `AUD-001`..`AUD-007` | Tinggi (baseline perbandingan) |
| 2 | `FINAL_VALIDATION_SIMONIKA.md` | Laporan Validasi (30 Nov 2026) | Verifikasi perbaikan `AUD-001`..`AUD-007` & hasil lint/build/PHPUnit | Tinggi |
| 3 | `referensi-desain/*.png` & Figma `YAgYKJmKboOJ0WGJxaTFRd` | Desain UI HIFI Arya | Referensi layout Pamong, Lurah, Admin, Detail Entri Kegiatan (`740:40267`) | Tinggi |
| 4 | `AGENTS.md` / `CLAUDE.md` | Panduan Laravel Boost | Konvensi PHP/Laravel/Pint/PHPUnit | Sedang |
| 5 | `README.md` | Template bawaan Vite | Belum memuat dokumentasi proyek SIMONIKA | Rendah |
| 6 | **Dokumen SRS & UAT Resmi (36 skenario, B-2..E-2)** | **Tidak ditemukan di repository** | Tidak ada file `.pdf`/`.docx`/`.md` dokumen SRS maupun daftar 36 skenario UAT di dalam `/Users/mac/hargomulyo` | **Catatan Penting**: Skenario `B-2, B-3, B-4, B-5, C-4, C-5, C-6, C-N3, D-3, D-5, E-1, E-2` tidak dapat dikutip deskripsi resminya tanpa file dokumen UAT asli; seluruh verifikasi di BAB VI & VII berbasis kode, API aktual, dan catatan UAT/PM yang tersedia. |

---

## BAB III — Inventarisasi Frontend

### 3.1 Route Aktif (`src/App.jsx`)
- **Publik**: `/` & `/login` (`login.jsx`), `/akses-ditolak` (`AccessDeniedPage.jsx`), `*` (redirect `/`).
- **Role Pamong (`permission="selfPresensi"`)**:
  - `/dashboardpamong` & `/dashboard` → `DashboardPamong.jsx` (`dashboardService.js`)
  - `/presensipamong` & `/presensi` → `PresensiPamong.jsx` → `PresensiPamongView.jsx`, `CaptureModal.jsx`, `CameraCapture.jsx`, `TugasLuarModal.jsx`, `IzinModal.jsx`, `PresensiDetailModal.jsx` (`presensiService.js`)
  - `/kegiatanpamong` & `/kegiatan` → `KegiatanPamong.jsx` (`kegiatanService.js`, `kinerjaService.js`)
  - `/kinerjapamong` & `/kinerja` → `KinerjaPamong.jsx` (`kinerjaService.js`)
- **Role Lurah (`permission="peerStatus"`)**:
  - `/dashboardlurah` → `DashboardLurah.jsx` (`dashboardService.js`)
  - `/presensilurah` → `PresensiLurah.jsx` (`presensiService.js`, `pengaturanService.js`)
  - `/kinerjalurah` (termasuk `?tab=lurah` dan `?pamongId={id}`) → `KinerjaLurah.jsx` (`kinerjaService.js`, `dashboardService.js`, `feedbackService.js`)
  - `/feedbacklurah` & `/feedback` → `FeedbackLurah.jsx` (`feedbackService.js`, `kinerjaService.js`)
- **Role Admin (`permission="dataMaster"`)**:
  - `/dashboardadmin` → `DashboardAdmin.jsx` (`dashboardService.js`)
  - `/datamasteradmin` & `/data-master` → `DataMasterAdmin.jsx` (`dataMasterService.js`)
  - `/presensiadmin` → `PresensiAdmin.jsx` (`presensiService.js`, `dataMasterService.js`)
  - `/kinerjaadmin` → `KinerjaAdmin.jsx` (`kinerjaService.js`, `presensiService.js`, `feedbackService.js`, `dataMasterService.js`)
  - `/tukinadmin` → `TukinAdmin.jsx` (`kinerjaService.js`, `pengaturanService.js`)
  - `/laporanadmin` → `LaporanAdmin.jsx` (`kegiatanService.js`, `feedbackService.js`, `apiClient.js`)
- **Halaman Legacy Tidak Ter-route**: `src/pages/DataMasterPage.jsx`, `src/pages/PresensiPage.jsx` (tidak merusak runtime).

---

## BAB IV — Dynamic Data Audit & Status `AUD-001`..`AUD-007` + PM `BUG-01`..`BUG-10`

### 4.1 Verifikasi Ulang `AUD-001` s.d. `AUD-007`

| ID | Fokus Audit | Status Saat Ini | Bukti Kode & API |
|---|---|---|---|
| **AUD-001** | Kinerja & TUKIN Pamong | **FIXED AND VERIFIED** | `kinerjaService.js:13-152` membaca `GET /api/tukin` (`target: 30, realisasi: 2, skor: 4.67, nominal: 150000` — identik 100% dengan `Admin TUKIN`), memfilter `draft`/`ditolak`, & mengaktifkan filter bulan/tahun di `KinerjaPamong.jsx`. *(Catatan kecil: `KinerjaPamong.jsx:17` masih UTC `toISOString().slice(0,7)` → dicatat di `FOR-002`).* |
| **AUD-002** | `GET /api/pengaturan-sistem` Pamong & Lurah | **PARTIALLY FIXED (Backend Dependency)** | Frontend (`CaptureModal.jsx:28`, `PresensiLurah.jsx:42`, `presensiService.js:189`, `dashboardService.js:68,136`) sudah memanggil `GET /api/pengaturan-sistem` secara aman, namun Railway **masih mengembalikan HTTP 403** untuk `pamong` dan `lurah` (Admin HTTP 200). |
| **AUD-003** | Izin Multi-Hari & GPS Tugas Luar | **FIXED AND VERIFIED (Static/Code)** | `presensiService.js:228-262` melakukan iterasi seluruh hari kerja `Mon–Fri`; `createTugasLuar` menghapus koordinat palsu `-7.8, 110.2`; `TugasLuarModal.jsx:40-42` mewajibkan GPS aktual. *(Mutasi multi-hari belum diuji ke Railway demi aturan read-only).* |
| **AUD-004** | Keterlambatan Dashboard Lurah | **FIXED AND VERIFIED** | `dashboardService.js:64,73-78` mengambil `GET /api/presensi?date_from=today&date_to=today` (HTTP 200 untuk Lurah) dan menghitung `is_terlambat` aktual (tidak lagi `terlambat: 0`). |
| **AUD-005** | Filter Halaman Admin | **FIXED AND VERIFIED** | `PresensiAdmin.jsx`, `KinerjaAdmin.jsx`, `LaporanAdmin.jsx` memuat dropdown jabatan dari `GET /api/jabatan`, meneruskan filter tanggal/bulan ke API, dan menghapus field edit unsupported (`output`/`kendala`) di `LaporanAdmin`. |
| **AUD-006** | Rencana Bulanan Pamong & Dashboard Pamong | **FIXED AND VERIFIED** | `KegiatanPamong.jsx` menyediakan form `/api/rencana-bulanan` sebagai catatan pribadi (tidak ditampilkan ke Lurah); `DashboardPamong.jsx:155-190` menampilkan kartu Target, Realisasi & Capaian %. |
| **AUD-007** | Feedback & Laporan Intervensi | **FIXED AND VERIFIED** | `feedbackService.js:68-137` mem-parsing `Kendala:`, `Output:`, `Outcome:` dari `narasi` aktual dan membedakan `Kolektif` vs `Individu`. |

### 4.2 Verifikasi Temuan Baru PM (`BUG-01`..`BUG-10`)
Seluruh **10 item (`BUG-01` s.d. `BUG-10` + teks Rencana Bulanan)** telah **FIXED AND VERIFIED** dengan bukti screenshot di `docs/audit-evidence/01-tukin-terbuka.png` s.d. `08-lurah-detail-expanded.png`:
- `TukinAdmin.jsx`: `Atur Bobot TUKIN` disabled saat `isLocked === true`, modal terblokir, status persisten setelah reload.
- `KegiatanPamong.jsx` & `kegiatanService.js`: Judul & deskripsi terpisah; card draft memotong deskripsi 2 kata + `...`; judul form dinamis (`Tambah Laporan Kegiatan` / `Edit Draf Kegiatan`); form reset otomatis pasca simpan/update; tombol `Batal Edit`; badge `Sedang Diedit`; teks Rencana Bulanan sebagai catatan pribadi.
- `KinerjaLurah.jsx` & `kinerjaService.js`: Detail read-only (0 tombol Setujui/Tolak), Rencana kegiatan menampilkan tanggal + tipe laporan + judul, Realisasi menampilkan deskripsi dengan batas 200 karakter + tombol `Baca Selengkapnya` / `Tampilkan Lebih Sedikit` independen per card, dan `Bukti pendukung tercatat` + `Lihat Bukti` utuh.

### 4.3 Audit Hardcoded & Mock Data (`src/`)
- **Mock aktif di runtime**: **0** (`src/mocks/presensiMock.js` & `src/mocks/dataMasterMock.js` adalah dead code tidak terimpor).
- **Konstanta bisnis yang diperbolehkan**: `WORK_HOURS` & `MAX_UPLOAD_MB` di `src/config/presensi.js` (tampilan/batas file); bobot tetap evaluasi Lurah `30% / 65% / 5%` di `DashboardLurah` & `KinerjaLurah`.
- **Fallback akibat Railway 403 (`AUD-002`)**: `max = 5` di `presensiService.js:194` dan `GEOFENCE.lat/lng = null` di `src/config/presensi.js:6-7` (hanya aktif karena Railway menolak `GET /pengaturan-sistem` untuk non-Admin).
- **Fallback defensive minor**: `PresensiPamong.jsx:8` (`user || { name: "Pamong Hargomulyo", ... }`) tidak pernah aktif di balik `ProtectedRoute`.

---

## BAB V — API & Backend Audit (Live Read-Only Railway Probes)

Ringkasan hasil probe `GET` langsung ke `https://simonika-production.up.railway.app/api` (detail lengkap pada `docs/SIMONIKA_API_AUDIT.csv`):
- **Admin**: `/me` (200), `/users` (200), `/jabatan` (200), `/pengaturan-sistem` (200), `/presensi` (200), `/presensi/rekap` (200), `/monitoring/bulanan` (200), `/tukin/preview` (200), `/laporan-intervensi` (200), `/export/presensi` (200 CSV), `/export/tukin` (200 CSV), `/export/laporan-harian` (200 CSV).
- **Lurah**: `/me` (200), `/presensi/hari-ini` (200), `/presensi` (200), `/monitoring/bulanan` (200), `/tukin/preview` (200), `/feedback` (200), `/laporan-intervensi` (200), `/laporan-harian` (200), `/rencana-bulanan` (200), **`/pengaturan-sistem` (403)**.
- **Pamong**: `/me` (200), `/presensi` (200), `/presensi/rekap` (200), `/presensi/hari-ini` (200), `/laporan-harian` (200), `/tukin` (200), `/feedback` (200), `/rencana-bulanan` (200), **`/pengaturan-sistem` (403)**.
- **Perbedaan Kontrak Lokal vs Railway**: `routes/api.php` lokal masih menggunakan skema route lama (`/kegiatan`, `/presensi/saya/*`, `/kinerja/*`, tanpa `/export/*`), sedangkan frontend (`src/config/api.js`) terhubung 100% ke kontrak Railway (`/laporan-harian`, `/presensi/rekap`, `/monitoring/bulanan`, `/tukin/*`, `/export/*`).

---

## BAB VI — SRS Traceability Matrix

*(Detail lengkap dalam bentuk tabel tersedia di `docs/SIMONIKA_UAT_TRACEABILITY.csv`.)*
- **Autentikasi & RBAC (3 Role: Admin, Lurah, Pamong)**: **Terbukti Benar** (`ProtectedRoute`, `RoleRoute`, `authService`).
- **Manajemen Data Master & Master Jabatan SOTK**: **Terbukti Benar** (`DataMasterAdmin`, `dataMasterService`).
- **Presensi Geofencing, Live Selfie Anti-Galeri, Tugas Luar, Izin/Sakit/Cuti**: **Terbukti Sebagian** (Live camera anti-galeri & isolasi akun PASS; geofence client-side & kuota dinamis menunggu Railway membuka `GET /pengaturan-sistem` read-only).
- **Rencana Bulanan Pribadi & Laporan Kegiatan Harian (Draft vs Kirim +1 Poin)**: **Terbukti Benar** (`KegiatanPamong`, `kegiatanService`).
- **Monitoring Kinerja, Detail Read-Only & Feedback Lurah**: **Terbukti Benar di FE** (dengan catatan `FOR-001` pada kalkulasi backend `tukin/preview` Lurah).
- **Kalkulasi TUKIN, Lock/Unlock & Export Laporan**: **Terbukti Benar** (`TukinAdmin`, `KinerjaPamong`, `LaporanAdmin`).
- **Fitur di Luar Implementasi Saat Ini (Section J)**:
  - **Analisis AI SOTK**: Belum ada endpoint backend maupun modul UI.
  - **Mode Offline & Sinkronisasi**: Belum ada Service Worker / IndexedDB offline queue.
  - **Role Bamuskal & Kapanewon**: Tidak terdapat pada `src/App.jsx` maupun `rolePermissions.js` (hanya 3 role).

---

## BAB VII — UAT Verification Matrix

Karena file dokumen UAT resmi (daftar 36 skenario termasuk kode `B-2, B-3, B-4, B-5, C-4, C-5, C-6, C-N3, D-3, D-5, E-1, E-2`) **tidak ditemukan di workspace**, setiap kode skenario yang tidak memiliki definisi tertulis di repository ditandai **`Not Tested / Dokumen UAT Tidak Ditemukan di Repo`** pada `docs/SIMONIKA_UAT_TRACEABILITY.csv` agar tidak mengarang deskripsi skenario. Seluruh skenario fungsional inti yang memiliki bukti langsung dari pengujian browser & API tercatat dengan status objektif (`Passed`, `Blocked`, atau `Not Tested`).

---

## BAB VIII — Cross-Role Consistency

Bukti live `GET` Railway untuk periode **`2026-11`** (detail pada `docs/SIMONIKA_CROSS_ROLE_MATRIX.csv`):

| Entitas Data | Pamong (`pamong1` / Budi) | Lurah (`lurah`) | Admin (`admin`) | Status Konsistensi |
|---|---|---|---|---|
| Target & Realisasi Kegiatan Budi (`2026-11`) | Target `30`, Realisasi `2` (`GET /tukin`) | Target `30`, Realisasi `2`, `7%` (`GET /monitoring/bulanan`) | Target `30`, Realisasi `2`, `7%` (`GET /monitoring/bulanan` & `GET /tukin/preview`) | **KONSISTEN 100%** |
| Skor & Nominal TUKIN Budi (`2026-11`) | Skor `4.67`, Nominal `Rp150.000` (`GET /tukin`) | — | Skor `4.67`, Nominal `Rp150.000` (`GET /tukin/preview`) | **KONSISTEN 100%** |
| Target & Persentase Feedback Lurah (`2026-11`) | — | `GET /me` → `target_kegiatan: 3` → FE tampil `2/3 (67%)` | `GET /tukin/preview` → `target_feedback_lurah: 5`, `persentase_feedback_lurah: 40%` | **TIDAK KONSISTEN (`FOR-001`)** — Backend `tukin/preview` belum membaca `users.target_kegiatan` Lurah |
| Periode Bulan Default (`00:00–07:00 WIB` tgl 1) | `DashboardPamong` & `KegiatanPamong`: `2026-12`; `KinerjaPamong`: `2026-11` | `DashboardLurah` & `KinerjaLurah`: `2026-12`; `FeedbackLurah`: `2026-11` | `DashboardAdmin` & `PresensiAdmin`: `2026-12`; `TukinAdmin`, `KinerjaAdmin`, `LaporanAdmin`: `2026-11` | **TIDAK KONSISTEN (`FOR-002`)** |

---

## BAB IX — Bug dan Temuan

1. **`FOR-001` [High] — Ketidaksinkronan Target Feedback Lurah antara `users.target_kegiatan` dan `GET /api/tukin/preview`**
   - **Role/Halaman**: Lurah & Admin (`DashboardLurah`, `KinerjaLurah`, `KinerjaAdmin`, `TukinAdmin`).
   - **Root Cause**: Backend Railway `TukinController` menghitung `target_feedback_lurah` dari `pengaturan_sistem.min_feedback_lurah_per_bulan` (`5`), bukan `users.target_kegiatan` (`3`).
   - **Rekomendasi**: Sinkronkan backend Railway `TukinController` agar memprioritaskan `lurah.target_kegiatan` (bila > 0) sebelum fallback ke `pengaturan_sistem.min_feedback_lurah_per_bulan`.
2. **`AUD-002` [High] — `GET /api/pengaturan-sistem` mengembalikan HTTP 403 untuk Pamong & Lurah di Railway**
   - **Role/Halaman**: Pamong & Lurah (`CaptureModal`, `PresensiLurah`, `IzinModal`, `DashboardPamong`).
   - **Lokasi FE**: `src/components/presensi/CaptureModal.jsx:28`, `src/services/presensiService.js:189`.
   - **Rekomendasi**: Buka akses read-only `GET /api/pengaturan-sistem` di Railway untuk semua role terautentikasi (pertahankan `PUT` khusus `admin`).
3. **`FOR-002` [Medium] — 5 Halaman Masih Menggunakan Tanggal/Bulan UTC (`toISOString().slice(0, 7)`)**
   - **Lokasi**: `KinerjaPamong.jsx:17`, `TukinAdmin.jsx:22`, `KinerjaAdmin.jsx:22`, `LaporanAdmin.jsx:133`, `FeedbackLurah.jsx:33`.
   - **Dampak**: Pada `00:00–07:00 WIB` tanggal 1 setiap bulan, default bulan mundur 1 bulan dibanding halaman yang memakai `todayIso()`.
   - **Rekomendasi**: Ganti ke `todayIso().slice(0, 7)` dari `src/utils/format.js`.
4. **`FOR-004` [Medium] — Perubahan Terbaru (`BUG-01`..`BUG-10`) Belum Di-commit & Di-deploy ke Vercel Produksi**
   - **Bukti**: `git status -sb` menunjukkan 5 file `src/` (`TukinAdmin.jsx`, `KinerjaLurah.jsx`, `KegiatanPamong.jsx`, `kegiatanService.js`, `kinerjaService.js`) masih berstatus modified di working tree lokal.
   - **Rekomendasi**: Setelah `FOR-002` diperbaiki, commit, push ke `origin/fe`, dan deploy ke Vercel (`simonika-omega.vercel.app`).
5. **`FOR-005` [Low] — File Legacy & Mock Dead Code Masih Ada di Repository**
   - **Lokasi**: `src/mocks/presensiMock.js`, `src/mocks/dataMasterMock.js`, `src/pages/DataMasterPage.jsx`, `src/pages/PresensiPage.jsx`.
   - **Dampak**: Tidak aktif di runtime, namun menambah kebingungan pemeliharaan.
6. **`FOR-006` [Low] — Kontrak Backend Lokal (`routes/api.php`) Tidak Sinkron dengan Railway**
   - **Lokasi**: `routes/api.php` lokal vs `src/config/api.js`.
   - **Dampak**: Pengujian mutasi lokal memakai endpoint berbeda dari frontend.
7. **`FOR-003` [Informational] — `GET /api/feedback` Field `jumlah_bulan_ini` Unscoped untuk Pamong**
   - **Bukti**: Railway mengembalikan `jumlah_bulan_ini: 2` meski `data` hanya 1 baris milik `pamong1`. Tidak memengaruhi UI saat ini.

---

## BAB X — Daftar Fitur yang Sudah Benar (JANGAN DIUBAH)

1. Autentikasi multi-role (`login.jsx`, `AuthContext`, `ProtectedRoute`, `RoleRoute`).
2. CRUD Data Master Aparatur (termasuk NIP, Target per user, Pagu TUKIN) & Auto-Target dari Master Jabatan (`DataMasterAdmin.jsx`).
3. Pengaturan Master Jabatan & Target Minimal Bulanan (`DataMasterAdmin.jsx`).
4. Pengaturan Bobot TUKIN, Section B tiers (0–100%), Lock/Unlock TUKIN, dan disable `Atur Bobot TUKIN` saat terkunci (`TukinAdmin.jsx` — `BUG-01`).
5. Formula Bobot TUKIN dinamis pada `DashboardAdmin.jsx`.
6. Presensi Pamong & Lurah terisolasi per akun, Live Camera-only tanpa galeri (`CameraCapture.jsx`), GPS aktual Tugas Luar (`TugasLuarModal.jsx`), dan loop izin multi-hari (`presensiService.js`).
7. Form Kegiatan Pamong: pemisahan Judul/Deskripsi, pemotongan 2 kata + `...` pada card draft, state Tambah vs Edit, `Batal Edit`, badge `Sedang Diedit`, validasi Draft tanpa bukti vs Kirim (+1 Poin) wajib bukti (`KegiatanPamong.jsx` — `BUG-02`..`BUG-07`).
8. Rencana Kegiatan Bulanan pribadi Pamong (`KegiatanPamong.jsx`) yang tidak ditampilkan ke Lurah.
9. Detail Kinerja Lurah read-only (0 tombol Setujui/Tolak), pemisahan Rencana Kegiatan & Realisasi, limit 200 karakter + `Baca Selengkapnya` / `Tampilkan Lebih Sedikit` per card, serta `Bukti pendukung tercatat` + `Lihat Bukti` (`KinerjaLurah.jsx` — `BUG-08`..`BUG-10`).
10. Kalkulasi & sinkronisasi Kinerja/TUKIN Pamong dengan `GET /api/tukin` (`KinerjaPamong.jsx`, `kinerjaService.js`).
11. Dashboard Pamong (termasuk Ringkasan Kinerja Bulanan) & Dashboard Lurah (termasuk keterlambatan aktual).
12. Filter jabatan dinamis dari Master Jabatan & filter periode pada `PresensiAdmin`, `KinerjaAdmin`, `LaporanAdmin`, serta Export CSV/Excel/PDF dari Railway.

---

## BAB XI — Final Backlog

| Prioritas | Kategori | Item | Dependency |
|---|---|---|---|
| **P1 (High)** | Menunggu Perubahan Backend | `FOR-001`: Sinkronkan `TukinController` Railway agar target feedback Lurah membaca `users.target_kegiatan` | Tim Backend Railway |
| **P1 (High)** | Menunggu Perubahan Backend | `AUD-002`: Buka read-only `GET /api/pengaturan-sistem` di Railway untuk `pamong` & `lurah` | Tim Backend Railway |
| **P2 (Medium)** | Wajib Diperbaiki (FE) | `FOR-002`: Ganti `new Date().toISOString().slice(0, 7)` → `todayIso().slice(0, 7)` di 5 halaman | Frontend (5 baris) |
| **P2 (Medium)** | Wajib Diperbaiki (Deploy) | `FOR-004`: Commit, push, dan deploy 5 file perbaikan `BUG-01`..`BUG-10` + `FOR-002` ke Vercel | Setelah `FOR-002` |
| **P3 (Low)** | Menunggu Environment Testing | Uji mutasi E2E izin multi-hari & upload bukti di environment staging (bukan produksi) | Staging DB |
| **P3 (Low)** | Perlu Investigasi / Konfirmasi PM | Konfirmasi dokumen UAT 36 skenario (`B-2`..`E-2`) & ruang lingkup Analisis AI, Mode Offline, Bamuskal/Kapanewon | PM / Dokumen UAT |
| **—** | Tidak Perlu Diubah | Seluruh 12 kelompok fitur pada BAB X | — |

---

## BAB XII — Kesimpulan Kesiapan UAT

**Keputusan: `READY WITH CONDITIONS`**

**Alasan**:
- Seluruh 16 halaman aktif di 3 role (**Pamong**, **Lurah**, **Admin**) sudah dinamis, bebas mock data, lulus lint (`0 errors`) & build, konsisten 100% untuk perhitungan TUKIN Pamong (`Admin` = `Lurah` = `Pamong`), dan seluruh 10 bug UX terbaru PM (`BUG-01`..`BUG-10`) telah terverifikasi PASS.

**Syarat Sebelum Sign-Off UAT Penuh**:
1. Perbaiki `FOR-002` (5 baris `todayIso().slice(0, 7)` di frontend) lalu commit, push, dan deploy ke Vercel (`FOR-004`).
2. Tim backend Railway menyelesaikan 2 penyesuaian kecil: `FOR-001` (`TukinController` membaca `users.target_kegiatan` Lurah) dan `AUD-002` (akses read-only `GET /api/pengaturan-sistem` untuk `pamong`/`lurah`).
3. Lampirkan dokumen UAT resmi (36 skenario `B-2`..`E-2`) bila diperlukan verifikasi formal satu per satu terhadap teks resmi UAT.
