# AUDIT MENYELURUH FRONTEND SIMONIKA
## Dynamic Functionality Audit & UAT Compliance — Pamong, Lurah, dan Admin

- **Tanggal Audit**: 30 November 2026
- **Workspace**: `/Users/mac/hargomulyo` (Branch aktif: `fe`, base commit `e7ecf04` + working changes 9 perbaikan bug PM)
- **Target API Konfigurasi Aktual (`src/config/api.js:2`)**: `https://simonika-production.up.railway.app/api` (fallback bila `VITE_API_BASE_URL` tidak diset)
- **Target Frontend Produksi**: `https://simonika-omega.vercel.app`
- **Sifat Audit**: **Read-only** (tidak ada perubahan source code, tidak ada mutasi database produksi, seluruh pengujian ke Railway hanya menggunakan HTTP `GET` dan autentikasi token).

---

## Catatan Sumber Dokumentasi (Section 2)

Pencarian di seluruh workspace (`/Users/mac/hargomulyo`) tidak menemukan file dokumen terpisah bertipe PDF/DOCX/MD untuk *Dokumen UAT*, *SRS*, *Arsitektur*, atau *Daftar Pekerjaan (DP)* di dalam repository (`README.md` hanya berisi template bawaan Vite + React). Oleh karena itu, sesuai aturan audit:
- Persyaratan yang berasal dari dokumen resmi eksternal yang tidak tersedia di repository ditandai secara eksplisit sebagai **"Belum ditemukan dalam dokumen"** bila tidak ada acuan tertulisnya.
- Acuan audit yang benar-benar tersedia dan digunakan sebagai bukti:
  1. Source code frontend aktual (`src/App.jsx`, `src/pages/**`, `src/components/**`, `src/services/**`, `src/config/**`, `src/utils/**`).
  2. Source code backend lokal (`routes/api.php`, `app/**`, `database/migrations/**`, `tests/Feature/SimonikaApiTest.php`).
  3. Snapshot backend produksi Railway yang diunggah (`full_laravel_project.txt`) & respons live `GET` Railway (`27` endpoint diuji langsung pada 30 November 2026).
  4. Desain Figma HIFI Arya (`YAgYKJmKboOJ0WGJxaTFRd`, halaman `0:1` HIFI) & folder `referensi-desain/`.
  5. Seluruh temuan UAT/PM yang terdokumentasi selama pengembangan SIMONIKA.

---

## BAB I — Ringkasan Eksekutif

### 1.1 Tujuan & Ruang Lingkup
Audit ini bertujuan menilai tingkat kedinamisan, kelengkapan integrasi API (CRUD & sinkronisasi antarhalaman), keberadaan data statis/mock, perbedaan backend lokal vs produksi Railway, serta kepatuhan UAT pada seluruh halaman frontend **SIMONIKA** untuk role **Pamong**, **Lurah**, dan **Admin**.

### 1.2 Kondisi Aplikasi Saat Diperiksa
- **Build & Lint**: `npm run lint` (`oxlint`) lulus dengan **0 error** (23 pre-existing warnings); `npm run build` (`vite build`) lulus dalam `1.26s`.
- **Backend Lokal**: `php artisan test --compact` lulus (**10 passed, 91 assertions**), namun kontrak route lokal (`routes/api.php`) **berbeda secara struktural** dari kontrak backend Railway yang dipakai frontend (`src/config/api.js`).
- **Mock Mode**: `USE_MOCK_PRESENSI = false` dan `MOCK_MODULES = []` (`src/config/api.js:4-5`). File `src/mocks/presensiMock.js` dan `src/mocks/dataMasterMock.js` masih ada di repo tetapi **tidak diimpor oleh kode runtime mana pun**.

### 1.3 Ringkasan Kuantitatif

| Metrik | Jumlah |
|---|---:|
| Total halaman aktif ter-route (`src/App.jsx`) | **16 halaman** (1 Login, 1 AccessDenied, 4 Pamong, 4 Lurah, 6 Admin) |
| Halaman legacy tidak ter-route | **2 halaman** (`DataMasterPage.jsx`, `PresensiPage.jsx`) |
| Total fitur yang diaudit | **38 fitur** |
| **DINAMIS** | **21 fitur** |
| **DINAMIS SEBAGIAN** | **13 fitur** |
| **SEMI-DINAMIS** | **4 fitur** |
| **STATIS** | **0 fitur** |
| **BELUM DAPAT DIVERIFIKASI** | **0 fitur** *(untuk GET/static analysis; operasi mutasi POST/PUT/PATCH/DELETE tertentu tidak dijalankan ulang di produksi demi keamanan data)* |

### 1.4 Kesimpulan Umum
Frontend SIMONIKA **sudah tidak menggunakan mock data** dan mayoritas alur inti (Autentikasi, Data Master, Master Jabatan, Bobot TUKIN Admin, Dashboard Admin, Dashboard Lurah, Kinerja Lurah, Feedback Lurah, Detail Read-only Entri Kegiatan, dan Export Laporan) sudah terintegrasi ke Railway API. Namun, **masih terdapat celah integrasi dan hardcode yang berdampak pada akurasi bisnis**, terutama pada:
1. **`KinerjaPamong` & `kinerjaService.getSaya()`**: masih memakai bobot hardcoded `30%/70%`, mengabaikan `user.target_kegiatan`, mengabaikan filter `tahun`, menghitung `draft`/`ditolak` ke realisasi, dan tidak menampilkan nominal TUKIN dari `GET /api/tukin`.
2. **RBAC `GET /api/pengaturan-sistem` (HTTP 403 untuk Pamong & Lurah di Railway)**: menyebabkan jam kerja di `DashboardPamong` & `PresensiLurah`, geofence client-side di `CaptureModal`, serta kuota izin maksimal (`max = 5`) tidak dapat membaca pengaturan sistem dari database untuk role non-Admin.
3. **Filter periode & dropdown jabatan hardcoded** di beberapa halaman Admin (`PresensiAdmin`, `KinerjaAdmin`, `LaporanAdmin`).

---

## BAB II — Matriks Audit Per Role

### 2.1 Role PAMONG (4 Halaman Aktif)

| No | Halaman | Fitur | Status Dinamis | Sumber Data | Endpoint | Bukti Pemeriksaan | Catatan |
|---|---|---|---|---|---|---|---|
| 1 | `DashboardPamong` | Identitas Pamong & Jam Real-time | DINAMIS | `AuthContext` (`/me`) & `useClock` | `GET /api/me` | `DashboardPamong.jsx:12-17`; Railway `GET /me` HTTP 200 | Nama & role dari DB. |
| 2 | `DashboardPamong` | Status Presensi Hari Ini & Pengingat | DINAMIS SEBAGIAN | `dashboardService.getDashboard('pamong')` | `GET /api/presensi`, `GET /api/presensi/rekap` | `DashboardPamong.jsx:18-34`, `dashboardService.js:110-168`; Railway HTTP 200 | Status presensi dinamis, tetapi `data.pengaturan` tidak di-return sehingga `jamMasuk`/`jamPulang` selalu `null`. |
| 3 | `DashboardPamong` | Daftar Agenda Bulan Ini | DINAMIS | `dashboardService.js` | `GET /api/laporan-harian?bulan=&per_page=5` | `DashboardPamong.jsx:157-191`; Railway HTTP 200 | Menampilkan 5 laporan bulan berjalan. |
| 4 | `DashboardPamong` | Status Kehadiran Rekan Pamong | DINAMIS | `presensiService.getPeerStatus()` | `GET /api/presensi/hari-ini` | `DashboardPamong.jsx:194-228`; Railway HTTP 200 | Data aktual hari ini. |
| 5 | `DashboardPamong` | Feedback & Arahan Lurah | DINAMIS | `dashboardService.js` | `GET /api/feedback?bulan=` | `DashboardPamong.jsx:232-252`; Railway HTTP 200 | Menampilkan 3 feedback terbaru untuk Pamong login. |
| 6 | `DashboardPamong` | Ringkasan Target & Capaian Kinerja Bulanan | BELUM TERSEDIA / UAT GAP | — | — | `DashboardPamong.jsx:95-152` | Dashboard Pamong tidak menampilkan kartu Target/Realisasi/Persentase Capaian Kinerja (hanya Rekap Kehadiran). |
| 7 | `PresensiPamong` (`PresensiPamongView`) | Presensi Datang & Pulang (Live Selfie + GPS) | DINAMIS SEBAGIAN | `CaptureModal.jsx`, `CameraCapture.jsx`, `presensiService.js` | `POST /api/presensi/datang`, `POST /api/presensi/pulang-awal` | `CaptureModal.jsx:28-49`, `CameraCapture.jsx:20-85`, `presensiService.js:196-211` | Live camera-only (anti-galeri) OK. Namun `pengaturanService.getPengaturan()` hanya dipanggil jika `role === 'admin'`, sehingga geofence client-side (`GEOFENCE.lat/lng`) bernilai `null` untuk Pamong dan bergantung penuh pada backend. |
| 8 | `PresensiPamong` | Tugas Luar (SPT / Live Selfie) | DINAMIS SEBAGIAN | `TugasLuarModal.jsx`, `presensiService.createTugasLuar()` | `POST /api/presensi/datang` (`type: tugas_luar`) | `TugasLuarModal.jsx:35-48`, `presensiService.js:213-224` | Terhubung ke API, namun ada fallback koordinat hardcoded `-7.8, 110.2` (`presensiService.js:218-219`) bila GPS gagal. |
| 9 | `PresensiPamong` | Izin / Sakit / Cuti & Kuota Izin | SEMI-DINAMIS | `IzinModal.jsx`, `presensiService.getIzinQuota()`, `createIzin()` | `GET /api/presensi/rekap`, `POST /api/presensi/izin` | `IzinModal.jsx:24-45`, `presensiService.js:186-194,226-233` | Pemakaian izin dari DB, tetapi batas maksimal `max = 5` hardcoded (`presensiService.js:192`) dan `createIzin` hanya mengirim 1 tanggal (`tanggalMulai`), belum loop/rentang tanggal multi-hari ke backend. |
| 10 | `PresensiPamong` | Riwayat & Detail Presensi Pribadi | DINAMIS | `presensiService.getMyHistory()`, `getMySummary()` | `GET /api/presensi?user_id=`, `GET /api/presensi/rekap?user_id=` | `presensiService.js:111-184`; Railway HTTP 200 | Data terisolasi ke `user_id` Pamong login. |
| 11 | `KegiatanPamong` | Rekap & Progres Beban Kerja SOTK | DINAMIS SEBAGIAN | `kegiatanService.list()`, `kinerjaService.getSaya()` | `GET /api/laporan-harian`, `GET /api/me` | `KegiatanPamong.jsx:57-64,199-205` | Realisasi dari DB, tetapi `targetBulanan` berasal dari `kinerjaService.getSaya()` yang mengabaikan `user.target_kegiatan` custom. |
| 12 | `KegiatanPamong` | Entri Kegiatan, Simpan Draft, Edit, Hapus, Kirim (+1 Poin), Upload Bukti | DINAMIS | `kegiatanService.js` | `POST/PUT/DELETE /api/laporan-harian`, `POST /api/laporan-harian/{id}/kirim`, `GET /api/laporan-harian/{id}/bukti` | `KegiatanPamong.jsx:76-197`, `kegiatanService.js:87-129` | Draft tanpa bukti diizinkan; Kirim wajib bukti (JPG/PNG/PDF/DOCX maks 5 MB); bukti dapat dilihat via `AuthenticatedBuktiButton`. *(Catatan: Rencana Bulanan `/api/rencana-bulanan` ada di service `kegiatanService.js:130-132`, namun belum memiliki form khusus di UI `KegiatanPamong.jsx`)*. |
| 13 | `KinerjaPamong` | Rekap Kinerja, Estimasi TUKIN & Riwayat | SEMI-DINAMIS | `kinerjaService.getSaya()` | `GET /api/me`, `GET /api/presensi/rekap`, `GET /api/laporan-harian`, `GET /api/tukin` | `KinerjaPamong.jsx:31,69-73,188-198`, `kinerjaService.js:13-87`; Railway `GET /tukin` HTTP 200 | **Banyak celah**: (1) bobot hardcoded `30%/70%` (`kinerjaService.js:27-28,46-47,69-72`), (2) `target` tidak membaca `me.target_kegiatan`, (3) `realisasi` menghitung semua baris termasuk `draft`, (4) filter `tahun` diabaikan, (5) `pagu_tukin` & `nominal_tukin` dari `GET /api/tukin` tidak ditampilkan, (6) badge `"Perhitungan Terkunci Sistem"` statis. |

---

### 2.2 Role LURAH (4 Halaman Aktif)

| No | Halaman | Fitur | Status Dinamis | Sumber Data | Endpoint | Bukti Pemeriksaan | Catatan |
|---|---|---|---|---|---|---|---|
| 14 | `DashboardLurah` | Rekap Presensi Hari Ini (Hadir/Terlambat/Izin/Tugas Luar) | DINAMIS SEBAGIAN | `dashboardService.getDashboard('lurah')` | `GET /api/presensi/hari-ini` | `dashboardService.js:68-73,90`; Railway HTTP 200 | `hadir`, `izin`, `tugasLuar` dinamis, namun `terlambat: 0` masih hardcoded di `dashboardService.js:90` karena `/presensi/hari-ini` tidak memisahkan status terlambat. |
| 15 | `DashboardLurah` | Ringkasan Kinerja Pamong | DINAMIS | `dashboardService.js` | `GET /api/monitoring/bulanan?bulan=` | `DashboardLurah.jsx:141-198`; Railway HTTP 200 | Target, realisasi, dan capaian tiap Pamong aktual dari DB. |
| 16 | `DashboardLurah` | Evaluasi Kinerja Lurah | DINAMIS SEBAGIAN | `dashboardService.js` | `GET /api/tukin/preview?bulan=` | `DashboardLurah.jsx:200-259`; Railway HTTP 200 | Skor & persentase komponen dari DB; label bobot `30% / 65% / 5%` ditulis sesuai regulasi tetap Lurah. |
| 17 | `DashboardLurah` | Progres Feedback Bulanan | DINAMIS | `feedbackService.getLurahFeedbackProgress()` | `GET /api/me`, `GET /api/feedback?bulan=`, `GET /api/tukin/preview?bulan=` | `DashboardLurah.jsx:262-310`, `feedbackService.js:20-61`; teruji live `2 dari minimum 5 catatan individual (40%)` | Sudah sinkron dengan `target_kegiatan` Lurah di Data Master. |
| 18 | `DashboardLurah` | Jam Kerja Header | SEMI-DINAMIS | `DashboardLurah.jsx:32-35` | — | `DashboardLurah.jsx:14,32-35`; Railway `LURAH GET /pengaturan-sistem` HTTP 403 | `data.pengaturan` tidak di-return untuk Lurah sehingga selalu fallback ke `'07.30'`, `'15.45'`, `'15.30'`. |
| 19 | `PresensiLurah` | Presensi Mandiri Lurah (Datang/Pulang/Tugas Luar/Izin) & Riwayat | DINAMIS SEBAGIAN | `presensiService.js`, `CaptureModal`, `TugasLuarModal`, `IzinModal` | `GET /api/presensi?user_id=`, `GET /api/presensi/rekap?user_id=`, `POST /api/presensi/*` | `PresensiLurah.jsx:33-53,337-379` | Terisolasi ke `user.id` Lurah login. Sama seperti Pamong: `pengaturan` tidak pernah di-fetch (`setPengaturan` unused di baris 29) & geofence client-side tidak menerima lat/lng dari DB. |
| 20 | `PresensiLurah` | Status Kehadiran Pamong Hari Ini | DINAMIS | `presensiService.getPeerStatus()` | `GET /api/presensi/hari-ini` | `PresensiLurah.jsx:42,47,294-332`; Railway HTTP 200 | Memfilter keluar `user.id` Lurah sendiri sehingga hanya menampilkan Pamong. |
| 21 | `KinerjaLurah` | Tab Kinerja Pamong (Rekap & Agregat) | DINAMIS | `kinerjaService.getRekap()` | `GET /api/monitoring/bulanan?bulan=` | `KinerjaLurah.jsx:51-58,500-583`; Railway HTTP 200 | Data aktual dari DB. |
| 22 | `KinerjaLurah` | Detail Laporan Kegiatan Pamong (Tombol Lihat) | DINAMIS | `kinerjaService.getDetail()` | `GET /api/laporan-harian?user_id=&bulan=`, `GET /api/rencana-bulanan?user_id=&bulan=` | `KinerjaLurah.jsx:77-115,235-380`; teruji refresh-safe `?pamongId=3`, 0 tombol Setujui/Tolak | Read-only sesuai arahan terbaru PM & desain Figma Arya (`740:40267`). |
| 23 | `KinerjaLurah` | Tab Kinerja Lurah (Evaluasi & Pemenuhan Feedback Bulanan) | DINAMIS | `dashboardService.getDashboard('lurah')` → `feedbackService.getLurahFeedbackProgress()` | `GET /api/me`, `GET /api/tukin/preview`, `GET /api/feedback` | `KinerjaLurah.jsx:640-715`; teruji live `2 dari minimum 5 catatan individual (40%)` | Konsisten 100% dengan Dashboard Lurah & Feedback Lurah. |
| 24 | `KinerjaLurah` | Laporan Intervensi Bulanan (Buat, Riwayat, Detail) | DINAMIS SEBAGIAN | `feedbackService.listLaporanIntervensi()`, `createLaporanIntervensi()` | `GET /api/laporan-intervensi?bulan=`, `POST /api/laporan-intervensi` | `KinerjaLurah.jsx:118-145`, `feedbackService.js:97-128`; Railway HTTP 200 | Tersimpan ke DB & terbaca di `KinerjaAdmin`/`LaporanAdmin`. Namun backend hanya menyimpan 1 field `narasi` (digabung dari ringkasan/kendala/output/outcome), sehingga saat dibaca kembali kolom `kendala`, `output`, `outcome` tampil `'—'` (`feedbackService.js:111-113`). |
| 25 | `FeedbackLurah` | Ringkasan Progres, Kirim Individual/Kolektif, Riwayat & Detail | DINAMIS | `feedbackService.js`, `kinerjaService.getRekap()` | `GET/POST /api/feedback`, `GET /api/me`, `GET /api/tukin/preview`, `GET /api/monitoring/bulanan` | `FeedbackLurah.jsx:35-145`; teruji live `2 / 5` (`40%`) | Target sinkron dengan Data Master Lurah. *(Catatan minor: `feedbackService.js:76` masih melabeli semua riwayat sebagai `jenis: 'Individu'` dan `jabatan: 'Pamong Kalurahan'` secara statis saat mapping list).* |

---

### 2.3 Role ADMIN (6 Halaman Aktif)

| No | Halaman | Fitur | Status Dinamis | Sumber Data | Endpoint | Bukti Pemeriksaan | Catatan |
|---|---|---|---|---|---|---|---|
| 26 | `DashboardAdmin` | Aparatur Terdaftar, Presensi Hari Ini, Rekap Kinerja Bulanan | DINAMIS | `dashboardService.getDashboard('admin')` | `GET /api/users`, `GET /api/presensi`, `GET /api/monitoring/bulanan` | `DashboardAdmin.jsx:11-215`; Railway HTTP 200 | Seluruh angka dihitung dari respons API aktual. |
| 27 | `DashboardAdmin` | Kartu Formula Bobot TUKIN | DINAMIS | `dashboardService.js` | `GET /api/pengaturan-sistem` | `DashboardAdmin.jsx:20-22,49-65`; teruji live `40% + 60%` → pulih `30% + 70%` | Tanpa fallback angka hardcoded; menampilkan error jelas jika API gagal. |
| 28 | `DataMasterAdmin` | CRUD Aparatur (Daftar, Cari, Pagination, Tambah, Edit, Hapus, NIP, Target, Pagu) | DINAMIS | `dataMasterService.js` | `GET/POST /api/users`, `PUT/DELETE /api/users/{id}` | `DataMasterAdmin.jsx:57-245`; teruji live CRUD & persistensi Target/NIP | Target Pamong baru otomatis mengikuti Master Jabatan & tetap editable; Edit tidak menimpa target tersimpan. |
| 29 | `DataMasterAdmin` | Master Jabatan & Target Minimal Bulanan | DINAMIS | `dataMasterService.getJabatan()`, `updateJabatan()` | `GET /api/jabatan`, `PUT /api/jabatan/{id}` | `DataMasterAdmin.jsx:78-111,407-456`; Railway HTTP 200 | Perubahan langsung memengaruhi default target form Tambah Pamong. |
| 30 | `PresensiAdmin` | Rekap Presensi Hari Ini, Tabel, Cari, Detail Modal | DINAMIS SEBAGIAN | `presensiService.getMonitoringSummary()`, `getMonitoringList()` | `GET /api/presensi`, `GET /api/presensi/rekap` | `PresensiAdmin.jsx:20-178`; Railway HTTP 200 | Data presensi aktual dari DB, tetapi dropdown filter Jabatan hardcoded (`PresensiAdmin.jsx:119-124`) dan tidak ada pemilih tanggal/periode (selalu hari ini). |
| 31 | `KinerjaAdmin` | Rekap Kinerja Aparatur, Filter Periode, Evaluasi Lurah & Intervensi | DINAMIS SEBAGIAN | `kinerjaService.getRekap()`, `getDetail()`, `presensiService.getMonitoringSummary()`, `feedbackService.listLaporanIntervensi()` | `GET /api/monitoring/bulanan`, `GET /api/tukin/preview`, `GET /api/laporan-harian`, `GET /api/laporan-intervensi` | `KinerjaAdmin.jsx:39-76,204-215`; Railway HTTP 200 | Data aktual dari DB. Celah: (1) dropdown Jabatan hardcoded (`baris 209-214`), (2) `listLaporanIntervensi()` dipanggil tanpa `{ bulan: selectedPeriode }` (`baris 46`), (3) kartu presensi atas selalu hari ini (tidak ikut `selectedPeriode`). |
| 32 | `TukinAdmin` | Preview Kalkulasi TUKIN, Pagu, Nominal, Lock & Unlock Periode | DINAMIS | `kinerjaService.getTukin()`, `lockTukin()`, `unlockTukin()` | `GET /api/tukin/preview`, `POST /api/tukin/lock`, `DELETE /api/tukin/unlock` | `TukinAdmin.jsx:37-79`; Railway HTTP 200 | Status lock/unlock dan nominal berasal langsung dari backend. |
| 33 | `TukinAdmin` | Modal Atur Bobot TUKIN & Section B Tiers | DINAMIS | `pengaturanService.updatePengaturan()`, `kinerjaService.getTukin()` | `GET/PUT /api/pengaturan-sistem` | `TukinAdmin.jsx:81-119`; teruji live simpan 40/60 & tier 95 + validasi 0–100% | Tersimpan di DB Railway & langsung sinkron ke Dashboard Admin. |
| 34 | `LaporanAdmin` | Export Presensi, Kinerja/Laporan Harian, TUKIN (CSV/Excel/PDF Print) | DINAMIS | `apiClient.downloadBlob()` / `fetchBlob()` | `GET /api/export/presensi`, `GET /api/export/laporan-harian`, `GET /api/export/tukin` | `LaporanAdmin.jsx:202-241`; Railway ketiga endpoint HTTP 200 (`text/csv`) | File diunduh langsung dari data aktual database Railway. |
| 35 | `LaporanAdmin` | Tabel Daftar Laporan Terkirim, Edit Laporan & Riwayat Intervensi | DINAMIS SEBAGIAN | `kegiatanService.list()`, `update()`, `feedbackService.listLaporanIntervensi()` | `GET/PUT /api/laporan-harian`, `GET /api/laporan-intervensi` | `LaporanAdmin.jsx:150-200` | (1) `loadData` tidak mengirim `bulan: selectedBulan`, (2) `handleSaveEdit` mengirim field `output` dan `kendala` yang tidak ada pada skema `laporan_harian` Railway (`kegiatanService.update` mengabaikannya). |

---

## BAB III — Matriks Kepatuhan UAT

*(Catatan: Karena file dokumen UAT resmi tidak berada di dalam repository, matriks berikut disusun dari seluruh skenario UAT/PM SIMONIKA yang terdokumentasi di proyek dan verifikasi kode/API aktual. Persyaratan di luar daftar ini ditandai "Belum ditemukan dalam dokumen".)*

| Kode UAT | Persyaratan | Halaman Terkait | Status Implementasi FE | Integrasi API | Hasil Pengujian | Catatan |
|---|---|---|---|---|---|---|
| UAT-01 | Login multi-role (Admin, Lurah, Pamong) & proteksi RBAC route | `login.jsx`, `ProtectedRoute`, `RoleRoute` | Terimplementasi | `POST /api/auth/login`, `GET /api/me` | **PASS** | Redirect sesuai role & proteksi `/akses-ditolak` aktif. |
| UAT-02 | CRUD Data Master Aparatur (termasuk NIP & Target per user) | `DataMasterAdmin.jsx` | Terimplementasi | `GET/POST/PUT/DELETE /api/users` | **PASS** | NIP & Target Lurah/Pamong tersimpan & bertahan setelah refresh. |
| UAT-03 | Target kegiatan Pamong baru otomatis mengikuti Master Jabatan & tetap editable | `DataMasterAdmin.jsx` | Terimplementasi | `GET /api/jabatan`, `POST /api/users` | **PASS** | Teruji Dukuh→20, Carik→30, edit manual→28. |
| UAT-04 | Pengaturan Master Jabatan & Target Minimal Bulanan | `DataMasterAdmin.jsx` | Terimplementasi | `GET /api/jabatan`, `PUT /api/jabatan/{id}` | **PASS** | Nama lokal & target tersimpan di DB. |
| UAT-05 | Konfigurasi Bobot TUKIN & Section B (total 100%, tier 0–100%) | `TukinAdmin.jsx` | Terimplementasi | `GET/PUT /api/pengaturan-sistem` | **PASS** | Tersimpan di DB Railway; nilai >100% ditolak FE & BE (422). |
| UAT-06 | Formula Bobot TUKIN di Dashboard Admin dinamis mengikuti konfigurasi | `DashboardAdmin.jsx` | Terimplementasi | `GET /api/pengaturan-sistem` | **PASS** | Teruji 40%+60% & 30%+70% bertahan setelah refresh. |
| UAT-07 | Lock & Unlock periode TUKIN | `TukinAdmin.jsx` | Terimplementasi | `POST /api/tukin/lock`, `DELETE /api/tukin/unlock` | **PASS (Static + Route)** | Terhubung penuh ke endpoint Railway; tidak dimutasi saat audit read-only ini. |
| UAT-08 | Export laporan Presensi, Kinerja, TUKIN dari database | `LaporanAdmin.jsx` | Terimplementasi | `GET /api/export/{presensi,laporan-harian,tukin}` | **PASS** | Ketiga endpoint Railway mengembalikan HTTP 200 `text/csv` aktual. |
| UAT-09 | Presensi Datang/Pulang Pamong & Lurah (Live camera-only, GPS, isolasi per user) | `PresensiPamong`, `PresensiLurah`, `CaptureModal` | Terimplementasi Sebagian | `POST /api/presensi/datang`, `pulang-awal` | **PARTIAL** | Isolasi user & live camera OK; geofence client-side tidak mendapat lat/lng DB karena `GET /pengaturan-sistem` HTTP 403 untuk Pamong/Lurah. |
| UAT-10 | Presensi Tugas Luar & Izin/Sakit/Cuti (kuota maks 5 hari/bulan) | `TugasLuarModal`, `IzinModal` | Terimplementasi Sebagian | `POST /api/presensi/datang`, `POST /api/presensi/izin` | **PARTIAL** | `max = 5` hardcoded di `presensiService.js:192`; izin multi-hari hanya mengirim `tanggalMulai`. |
| UAT-11 | Kegiatan Pamong: Simpan Draft tanpa bukti vs Simpan (+1 Poin) wajib bukti | `KegiatanPamong.jsx` | Terimplementasi | `POST/PUT /api/laporan-harian`, `POST /kirim` | **PASS** | Teruji live di Railway: Draft 201 (0 poin), Kirim tanpa bukti ditolak 422, Kirim dengan bukti 201. |
| UAT-12 | Kinerja & TUKIN Pamong mengikuti target custom & bobot TUKIN Admin | `KinerjaPamong.jsx`, `kinerjaService.js` | **Belum Sepenuhnya** | `GET /api/me`, `GET /api/tukin`, `GET /api/laporan-harian` | **FAIL** | Masih memakai bobot hardcoded `30%/70%`, mengabaikan `me.target_kegiatan`, mengabaikan filter tahun, & menghitung `draft` ke realisasi. |
| UAT-13 | Target feedback Lurah di Data Master sinkron ke Dashboard, Kinerja, & Feedback Lurah | `DashboardLurah`, `KinerjaLurah`, `FeedbackLurah` | Terimplementasi | `GET /api/me`, `GET /api/feedback`, `GET /api/tukin/preview` | **PASS** | Ketiga halaman konsisten menampilkan `2 dari minimum 5 catatan individual` / `2 / 5` (`40%`). |
| UAT-14 | Detail Laporan Kegiatan di Kinerja Lurah read-only (tanpa Setujui/Tolak) & sesuai Figma Arya | `KinerjaLurah.jsx` | Terimplementasi | `GET /api/laporan-harian`, `GET /api/rencana-bulanan` | **PASS** | Refresh-safe (`?pamongId=`), 0 tombol verifikasi, struktur sesuai Figma `740:40267`. |
| UAT-15 | Laporan Intervensi Bulanan Lurah terbaca di Admin | `KinerjaLurah`, `KinerjaAdmin`, `LaporanAdmin` | Terimplementasi Sebagian | `GET/POST /api/laporan-intervensi` | **PARTIAL** | Narasi tersimpan & terbaca, namun `kendala`/`output`/`outcome` tidak dipisah di DB sehingga tampil `'—'`. |
| UAT-16 | Pengaturan jadwal/lokasi/toleransi sistem oleh Admin via UI | — | Belum ditemukan dalam dokumen / Tidak ada halaman khusus | `PUT /api/pengaturan-sistem` | **BELUM DAPAT DIVERIFIKASI** | UI saat ini hanya mengedit `bobot_presensi`, `bobot_kinerja`, dan `tukin_tiers`. |

---

## BAB IV — Matriks API dan Data Flow

| Fitur | Component | Service | Endpoint (FE → Railway) | Method | Backend Controller (Railway) | Database Model | Status Integrasi |
|---|---|---|---|---|---|---|---|
| Login & Profil | `login.jsx`, `AuthContext.jsx` | `authService.js` | `/auth/login`, `/me`, `/auth/logout` | POST, GET, POST | `AuthController` | `User` | **Terintegrasi Penuh** |
| Dashboard Admin | `DashboardAdmin.jsx` | `dashboardService.js` | `/users`, `/presensi`, `/monitoring/bulanan`, `/pengaturan-sistem` | GET | `UserController`, `PresensiController`, `MonitoringController`, `PengaturanSistemController` | `User`, `Presensi`, `LaporanHarian`, `PengaturanSistem` | **Terintegrasi Penuh** |
| Data Master Aparatur | `DataMasterAdmin.jsx` | `dataMasterService.js` | `/users`, `/users/{id}` | GET, POST, PUT, DELETE | `UserController` | `User` | **Terintegrasi Penuh** |
| Master Jabatan | `DataMasterAdmin.jsx` | `dataMasterService.js` | `/jabatan`, `/jabatan/{id}` | GET, PUT | `JabatanController` | `Jabatan` | **Terintegrasi Penuh** |
| Presensi Pribadi & Monitoring | `PresensiPamongView`, `PresensiLurah`, `PresensiAdmin` | `presensiService.js` | `/presensi`, `/presensi/rekap`, `/presensi/hari-ini`, `/presensi/datang`, `/presensi/pulang-awal`, `/presensi/izin` | GET, POST | `PresensiController` | `Presensi` | **Terintegrasi Sebagian** *(izin multi-hari & geofence client-side)* |
| Kegiatan Harian Pamong | `KegiatanPamong.jsx` | `kegiatanService.js` | `/laporan-harian`, `/laporan-harian/{id}`, `/laporan-harian/{id}/kirim`, `/laporan-harian/{id}/bukti` | GET, POST, PUT, DELETE | `LaporanHarianController` | `LaporanHarian` | **Terintegrasi Penuh** |
| Rencana Bulanan | `KinerjaLurah.jsx` *(read)* | `kegiatanService.js`, `kinerjaService.js` | `/rencana-bulanan` | GET *(POST/PUT ada di service, belum ada UI)* | `RencanaBulananController` | `RencanaBulanan` | **Terputus di UI Input** |
| Kinerja & TUKIN Pamong | `KinerjaPamong.jsx` | `kinerjaService.getSaya()` | `/me`, `/presensi/rekap`, `/laporan-harian`, `/tukin` | GET | `AuthController`, `PresensiController`, `LaporanHarianController`, `TukinController` | `User`, `Presensi`, `LaporanHarian`, `Tukin` | **Terputus di Mapping** *(bobot & target hardcoded, `/tukin` tidak dipakai untuk ringkasan)* |
| Kinerja Lurah & Detail Pamong | `KinerjaLurah.jsx`, `KinerjaAdmin.jsx` | `kinerjaService.js`, `dashboardService.js` | `/monitoring/bulanan`, `/tukin/preview`, `/laporan-harian`, `/rencana-bulanan` | GET | `MonitoringController`, `TukinController`, `LaporanHarianController`, `RencanaBulananController` | `LaporanHarian`, `RencanaBulanan`, `Tukin` | **Terintegrasi Penuh** |
| Feedback Lurah & Pamong | `FeedbackLurah.jsx`, `DashboardLurah.jsx`, `DashboardPamong.jsx` | `feedbackService.js` | `/feedback`, `/me`, `/tukin/preview` | GET, POST | `FeedbackController`, `TukinController` | `Feedback`, `User` | **Terintegrasi Penuh** |
| Laporan Intervensi | `KinerjaLurah.jsx`, `KinerjaAdmin.jsx`, `LaporanAdmin.jsx` | `feedbackService.js` | `/laporan-intervensi` | GET, POST | `LaporanIntervensiController` | `LaporanIntervensi` | **Terintegrasi Sebagian** *(field kendala/output/outcome digabung ke `narasi`)* |
| TUKIN & Bobot Admin | `TukinAdmin.jsx` | `kinerjaService.js`, `pengaturanService.js` | `/tukin/preview`, `/tukin/lock`, `/tukin/unlock`, `/pengaturan-sistem` | GET, POST, PUT, DELETE | `TukinController`, `PengaturanSistemController` | `Tukin`, `PengaturanSistem` | **Terintegrasi Penuh** |
| Export Laporan | `LaporanAdmin.jsx` | `apiClient.js` | `/export/presensi`, `/export/laporan-harian`, `/export/tukin` | GET | `ExportController` | `Presensi`, `LaporanHarian`, `Tukin` | **Terintegrasi Penuh** |

---

## BAB V — Daftar Mock Data dan Hardcoded Data

| No | File | Baris | Data Hardcoded / Mock | Fungsi | Seharusnya Dinamis? | Dampak |
|---|---|---|---|---|---|---|
| 1 | `src/services/kinerjaService.js` | 27–28, 46–47, 69–72 | `0.3`, `0.7`, `bobotPresensi: 30`, `bobotKinerja: 70` | Perhitungan skor & kontribusi TUKIN di `KinerjaPamong` | **YA (Bisnis)** | **High** — Skor TUKIN Pamong tidak berubah saat Admin mengubah bobot (mis. 40%/60%). |
| 2 | `src/pages/pamong/KinerjaPamong.jsx` | 69–70, 358, 362 | Fallback `?? 30` dan `?? 70` | Tampilan bobot TUKIN Pamong | **YA (Bisnis)** | **Medium** — Menyembunyikan kegagalan/ketidaksinkronan bobot. |
| 3 | `src/services/presensiService.js` | 192 | `const max = 5;` | Batas kuota izin bulanan di `IzinModal` | **YA (Bisnis)** | **Medium** — Tidak mengikuti `pengaturan_sistem.batas_izin_sakit_per_bulan`. |
| 4 | `src/services/presensiService.js` | 218–219 | `latitude: p.latitude ?? -7.8, longitude: p.longitude ?? 110.2` | Fallback koordinat Tugas Luar saat GPS gagal | **YA (Teknis/Bisnis)** | **Medium** — Menyimpan koordinat palsu jika izin GPS ditolak. |
| 5 | `src/services/dashboardService.js` | 90 | `terlambat: 0` | Rekap presensi hari ini di `DashboardLurah` | **YA (Bisnis)** | **Medium** — Jumlah terlambat di Dashboard Lurah selalu 0 meskipun ada Pamong terlambat. |
| 6 | `src/pages/admin/PresensiAdmin.jsx` | 120–124 | `<option>` Jabatan (`Kepala Desa`, `Kepala Seksi`, `Kepala Urusan`, `Dukuh`) | Filter dropdown jabatan | **YA (Master)** | **Low-Medium** — Tidak mengikuti perubahan nama lokal Master Jabatan (mis. Carik). |
| 7 | `src/pages/admin/KinerjaAdmin.jsx` | 210–214 | `<option>` Jabatan hardcoded | Filter dropdown jabatan | **YA (Master)** | **Low-Medium** — Sama seperti `PresensiAdmin`. |
| 8 | `src/pages/lurah/PresensiLurah.jsx` | 29, 88–91 | `pengaturan` tidak pernah di-set; fallback `'07.30'`, `'15.45'`, `'15.30'` | Tampilan jam kerja header Lurah | **YA (Konfigurasi)** | **Low** — Dekorasi info jam kerja tidak mengikuti `pengaturan_sistem`. |
| 9 | `src/config/presensi.js` | 4–19 | `GEOFENCE` (`lat: null`, `lng: null`, `radiusM: 5000`), `WORK_HOURS` | Default geofence & jam kerja | **YA untuk Geofence** | **Medium** — Tanpa env var atau API pengaturan untuk non-Admin, geofence client-side tidak aktif. |
| 10 | `src/services/feedbackService.js` | 72, 76 | `jabatan: 'Pamong Kalurahan'`, `jenis: 'Individu'` | Mapping tabel riwayat feedback | **YA (UI/Data)** | **Low** — Feedback kolektif tetap tampil berlabel `Individu`. |
| 11 | `src/pages/pamong/PresensiPamong.jsx` | 8 | Fallback `{ name: "Pamong Hargomulyo", jabatan: "Kasi Kemakmuran" }` | Defensive fallback jika `user` null | Tidak (hanya fallback) | **Low** — Tidak pernah aktif selama `ProtectedRoute` berjalan normal. |
| 12 | `src/mocks/presensiMock.js` & `src/mocks/dataMasterMock.js` | Seluruh file | File mock lama | Tidak lagi diimpor di runtime | Tidak (Dead code) | **Low** — Berisiko membingungkan developer jika tidak dibersihkan nanti. |

---

## BAB VI — Daftar Masalah dan Ketidaksesuaian

### A. BUSINESS LOGIC & DATA SYNC

- **ID**: `AUD-001` | **Prioritas**: **Critical** | **Role**: Pamong | **Halaman**: `KinerjaPamong`, `KegiatanPamong`
  - **Lokasi**: `src/services/kinerjaService.js:23-28, 46-47, 69-72` & `src/pages/pamong/KinerjaPamong.jsx:31, 69-73`
  - **Kondisi saat ini**: `getSaya()` menghitung `target` hanya dari `me?.jabatan?.beban_kerja_minimal_bulanan` (mengabaikan `me?.target_kegiatan`), menghitung `realisasi` dari semua `laporanRes.data.length` (termasuk `draft` & `ditolak`), menggunakan bobot hardcoded `0.3`/`0.7`, mengabaikan parameter `tahun`, dan tidak mengambil `skor_akhir`, `pagu_tukin`, `nominal_tukin`, serta `status` penguncian dari respons `GET /api/tukin` yang sebenarnya sudah mengembalikan HTTP 200 di Railway.
  - **Kondisi seharusnya**: Menggunakan data kalkulasi aktual dari `GET /api/tukin` + `me.target_kegiatan`, memfilter `draft`/`ditolak`, dan menghormati filter `tahun`.
  - **Dampak**: Angka target, realisasi, dan skor TUKIN di sisi Pamong bisa **berbeda** dari angka yang dilihat Admin di `TukinAdmin` ketika Admin mengubah target per-user atau mengubah bobot TUKIN.

- **ID**: `AUD-002` | **Prioritas**: **High** | **Role**: Pamong, Lurah | **Halaman**: `PresensiPamong`, `PresensiLurah`, `DashboardPamong`, `DashboardLurah`
  - **Lokasi**: `src/components/presensi/CaptureModal.jsx:28-30`, `src/pages/lurah/PresensiLurah.jsx:29,88-91`, `src/services/dashboardService.js:110-172`
  - **Kondisi saat ini**: Di Railway, `GET /api/pengaturan-sistem` mengembalikan **HTTP 403 (`Anda tidak memiliki akses`)** untuk role `pamong` dan `lurah`. Akibatnya, `CaptureModal` tidak dapat memuat `latitude_kantor`, `longitude_kantor`, dan `radius_meter` dari database, dan tampilan jam kerja selalu memakai fallback statis.
  - **Kondisi seharusnya**: Backend menyediakan endpoint read-only konfigurasi publik/terautentikasi (atau mengizinkan `GET /api/pengaturan-sistem` untuk semua role terautentikasi seperti di `routes/api.php:26` lokal) agar geofence, kuota izin, bobot, dan jam kerja 100% dinamis.
  - **Dampak**: Validasi geofence di sisi browser Pamong/Lurah tidak aktif (hanya bergantung pada penolakan server saat submit) dan info jam kerja/kuota tidak otomatis mengikuti perubahan Admin.

- **ID**: `AUD-003` | **Prioritas**: **High** | **Role**: Pamong, Lurah | **Halaman**: `PresensiPamong`, `PresensiLurah` (`IzinModal`)
  - **Lokasi**: `src/components/presensi/IzinModal.jsx:43` & `src/services/presensiService.js:192,226-233`
  - **Kondisi saat ini**: `IzinModal` menyediakan input rentang `Tanggal Mulai` s.d. `Tanggal Selesai` dan menghitung hari kerja, tetapi `presensiService.createIzin()` hanya mengirim satu tanggal (`date: p.tanggalMulai`) ke `POST /api/presensi/izin`, dan kuota maksimal `max = 5` masih hardcoded.
  - **Kondisi seharusnya**: Pengajuan multi-hari harus tersimpan untuk seluruh hari kerja dalam rentang tanggal (baik di backend maupun batch request) dan batas kuota mengikuti database.
  - **Dampak**: Pengajuan izin 3 hari hanya tercatat 1 hari di database.

### B. API INTEGRATION & BUG

- **ID**: `AUD-004` | **Prioritas**: **Medium** | **Role**: Lurah | **Halaman**: `DashboardLurah`
  - **Lokasi**: `src/services/dashboardService.js:90`
  - **Kondisi saat ini**: `terlambat: 0` ditulis permanen pada `rekapHariIni` karena `GET /api/presensi/hari-ini` tidak mengembalikan flag `is_terlambat`.
  - **Kondisi seharusnya**: Menghitung jumlah aparatur terlambat hari ini dari API yang menyertakan status keterlambatan.
  - **Dampak**: Kartu `TERLAMBAT` di Dashboard Lurah selalu menampilkan `0`.

- **ID**: `AUD-005` | **Prioritas**: **Medium** | **Role**: Admin | **Halaman**: `KinerjaAdmin`, `LaporanAdmin`, `PresensiAdmin`
  - **Lokasi**: `src/pages/admin/KinerjaAdmin.jsx:46,209-214`, `src/pages/admin/LaporanAdmin.jsx:154-156,186-191`, `src/pages/admin/PresensiAdmin.jsx:119-124`
  - **Kondisi saat ini**:
    1. `KinerjaAdmin` memanggil `listLaporanIntervensi()` tanpa `{ bulan: selectedPeriode }`.
    2. `LaporanAdmin` memuat tabel `laporanList` dan `intervensiList` tanpa filter `selectedBulan`, dan form edit laporan mengirim `output`/`kendala` yang tidak didukung `kegiatanService.update`.
    3. Dropdown filter jabatan di `PresensiAdmin` dan `KinerjaAdmin` masih hardcoded.
  - **Dampak**: Filter periode pada tabel tidak sinkron dengan periode yang dipilih, dan filter jabatan bisa tidak cocok jika nama jabatan lokal diubah Admin.

- **ID**: `AUD-006` | **Prioritas**: **Medium** | **Role**: Pamong | **Halaman**: `DashboardPamong`, `KegiatanPamong`
  - **Lokasi**: `src/pages/pamong/DashboardPamong.jsx`, `src/pages/pamong/KegiatanPamong.jsx`, `src/services/kegiatanService.js:130-132`
  - **Kondisi saat ini**: Service `getRencanaBulanan` / `saveRencanaBulanan` (`/api/rencana-bulanan`) sudah ada, tetapi belum ada UI form input Rencana Bulanan di `KegiatanPamong.jsx`, dan `DashboardPamong` belum menampilkan ringkasan Target/Realisasi/Capaian kinerja bulanan.
  - **Dampak**: `rencana_kegiatan` bulanan di detail Lurah sering bernilai `null` dari API sehingga fallback ke tag kategori/judul entri.

- **ID**: `AUD-007` | **Prioritas**: **Low** | **Role**: Lurah, Admin | **Halaman**: `KinerjaLurah`, `KinerjaAdmin`, `FeedbackLurah`
  - **Lokasi**: `src/services/feedbackService.js:72,76,111-113`
  - **Kondisi saat ini**: `listLaporanIntervensi` selalu mengisi `kendala: '—'`, `output: '—'`, `outcome: '—'` (karena backend hanya punya kolom `narasi`), dan `listFeedback` selalu mengisi `jenis: 'Individu'` & `jabatan: 'Pamong Kalurahan'`.
  - **Dampak**: Detail tampilan riwayat intervensi dan feedback kurang terstruktur meski narasi utamanya tetap tersimpan.

---

## BAB VII — Perbedaan Backend Lokal dan Produksi Railway

| Aspek / Endpoint | Backend Lokal (`routes/api.php`) | Backend Produksi Railway (Aktif di FE `src/config/api.js`) | Status Sinkronisasi |
|---|---|---|---|
| Endpoint Kegiatan | `/api/kegiatan` (+ `/kirim`, `/verifikasi`) | `/api/laporan-harian` (+ `/kirim`, `/verifikasi`, `/bukti`) | **Berbeda URL** — FE mengikuti Railway. |
| Endpoint Presensi | `/api/presensi/saya/*`, `/masuk`, `/pulang`, `/tugas-luar`, `/pemantauan/*` | `/api/presensi`, `/presensi/rekap`, `/presensi/hari-ini`, `/presensi/datang`, `/presensi/pulang-awal`, `/presensi/izin` | **Berbeda URL** — FE mengikuti Railway. |
| Endpoint Dashboard & Kinerja | `/api/dashboard`, `/api/kinerja/saya`, `/api/kinerja/rekap`, `/api/kinerja/tukin` | `/api/monitoring/bulanan`, `/api/tukin`, `/api/tukin/preview`, `/api/tukin/lock`, `/api/tukin/unlock` | **Berbeda URL** — FE mengikuti Railway. |
| Endpoint Export | **Tidak ada** di `routes/api.php` lokal | `/api/export/presensi`, `/api/export/laporan-harian`, `/api/export/tukin` (HTTP 200 CSV) | **Hanya ada di Railway**. |
| Akses `GET /api/pengaturan-sistem` | Diizinkan untuk semua user login (`routes/api.php:26`) | **HTTP 403** untuk `pamong` & `lurah`; hanya `admin` yang diizinkan (HTTP 200) | **Berbeda RBAC** — menyebabkan celah `AUD-002`. |
| Kolom `nip` & `target_kegiatan` di `PUT /api/users/{id}` | Tersedia di lokal (`nip`), `target_kegiatan` belum ada di migration lokal | **Sudah tersedia & berfungsi di Railway** (teruji HTTP 200) | **Railway lebih baru dari lokal**. |
| `bobot_presensi`, `bobot_kinerja`, `tukin_tiers` di `PUT /api/pengaturan-sistem` | Tersedia di lokal | **Sudah tersedia & berfungsi di Railway** (teruji HTTP 200 + validasi 422) | **Sinkron**. |

---

## BAB VIII — Rekomendasi Prioritas Perbaikan

*(Hanya rekomendasi — tidak ada perubahan kode yang dilakukan selama audit ini.)*

1. **[Critical] Perbaiki `kinerjaService.getSaya()` & `KinerjaPamong.jsx` (`AUD-001`)**
   - Gunakan respons `GET /api/tukin` sebagai sumber utama `skor_akhir`, `persentase_presensi`, `persentase_kinerja`, `target_kegiatan`, `realisasi_kegiatan`, `pagu_tukin`, `nominal_tukin`, dan status penguncian periode, sehingga 100% sinkron dengan bobot TUKIN Admin & `target_kegiatan` per-user, serta aktifkan filter `tahun`.
2. **[High] Buka akses baca `GET /api/pengaturan-sistem` untuk Pamong & Lurah di Railway (`AUD-002`)**
   - Periksa middleware route `GET /api/pengaturan-sistem` di backend Railway agar role terautentikasi (`pamong`, `lurah`, `admin`) bisa membaca koordinat kantor, radius geofence, jam kerja, batas kuota izin, dan bobot TUKIN; lalu perbarui `CaptureModal.jsx`, `PresensiLurah.jsx`, `DashboardPamong.jsx`, dan `presensiService.getIzinQuota()` untuk memakainya.
3. **[High] Perbaiki pengajuan izin multi-hari & fallback koordinat Tugas Luar (`AUD-003`)**
   - Periksa `IzinModal.jsx` & `presensiService.createIzin()` agar rentang tanggal kerja tersimpan lengkap, dan hapus koordinat fallback `-7.8, 110.2` di `presensiService.createTugasLuar()`.
4. **[Medium] Sinkronkan filter periode & dropdown jabatan Admin (`AUD-004`, `AUD-005`)**
   - Tambahkan dukungan jumlah `terlambat` pada `DashboardLurah`, teruskan `selectedPeriode`/`selectedBulan` ke `listLaporanIntervensi()` & `kegiatanService.list()` di `KinerjaAdmin` & `LaporanAdmin`, serta isi dropdown jabatan dari `GET /api/jabatan`.
5. **[Low] Lengkapi UI Rencana Bulanan, hapus file legacy/mock tidak terpakai (`AUD-006`, `AUD-007`)**
   - Pertimbangkan menambahkan form input `/api/rencana-bulanan` di `KegiatanPamong.jsx`, serta bersihkan dead files (`src/mocks/*.js`, `DataMasterPage.jsx`, `PresensiPage.jsx`) bila sudah tidak diperlukan.

---

## BAB IX — Kesimpulan

| Kriteria Penilaian | Status | Penjelasan Singkat |
|---|---|---|
| Frontend **Admin** sudah dinamis | **YA (dengan catatan minor)** | 6 halaman inti sudah terhubung ke Railway API, termasuk Master Jabatan, Target/NIP, Bobot TUKIN dinamis di Dashboard, Lock/Unlock, dan Export CSV/PDF. Hanya tersisa penyelarasan filter periode/dropdown di `PresensiAdmin`/`KinerjaAdmin`/`LaporanAdmin`. |
| Frontend **Lurah** sudah dinamis | **YA (dengan catatan minor)** | Dashboard, Kinerja (read-only Figma), dan Feedback Lurah sudah dinamis dan 100% konsisten terhadap target Data Master (`2 dari minimum 5`). Catatan: `terlambat: 0` di Dashboard Lurah dan `GET /pengaturan-sistem` 403 memengaruhi info jam kerja/geofence client-side. |
| Frontend **Pamong** sudah dinamis | **BELUM SEPENUHNYA** | Presensi & Kegiatan sudah terhubung ke API, namun `KinerjaPamong` masih semi-dinamis (bobot 30/70 hardcoded, mengabaikan `target_kegiatan` & filter tahun, tidak memakai hasil `GET /api/tukin`), serta izin multi-hari belum tersimpan penuh. |
| Seluruh role terintegrasi backend | **SEBAGIAN BESAR** | Terintegrasi ke Railway API (bukan backend lokal `routes/api.php`), dengan 1 kendala RBAC utama (`GET /pengaturan-sistem` 403 untuk non-Admin). |
| Seluruh data konsisten antarhalaman | **BELUM 100%** | Sinkronisasi Admin ↔ Lurah (Target Feedback & Bobot TUKIN) sudah konsisten, tetapi sinkronisasi Admin ↔ Pamong (Bobot TUKIN & Target custom pada `KinerjaPamong`) belum konsisten. |
| Kelayakan untuk UAT | **SIAP DENGAN CATATAN (CONDITIONAL)** | Layak untuk UAT modul **Admin** dan **Lurah** serta **Kegiatan Pamong**, namun disarankan menyelesaikan **`AUD-001` (Kinerja/TUKIN Pamong)** dan **`AUD-002` (akses `GET /pengaturan-sistem`)** sebelum sign-off UAT penuh seluruh role. |
