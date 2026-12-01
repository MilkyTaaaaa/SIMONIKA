# Instruksi Perbaikan Backend Produksi Railway — `FOR-001` & `AUD-002`

Dokumen ini ditujukan untuk pengembang backend **SIMONIKA** (repo produksi Railway: `https://simonika-production.up.railway.app/api`) sebagai tindak lanjut temuan `FOR-001` dan `AUD-002` pada `FINAL_FORENSIC_AUDIT_SIMONIKA.md`. Perubahan ini terpisah dari branch frontend `fe` (Vercel).

---

## 1. `FOR-001` — Sinkronisasi Target Feedback Lurah pada Kalkulasi TUKIN

### Kondisi Aktual (Terverifikasi Live 1 Desember 2026)
- Admin mengubah `target_kegiatan` Lurah melalui Data Master (`PUT /api/users/{lurahId}`), sehingga `GET /api/me` untuk Lurah mengembalikan `target_kegiatan: 3`.
- Namun, `GET /api/tukin/preview?bulan=2026-11` pada baris Lurah masih mengembalikan:
  - `target_feedback_lurah: 5`
  - `jumlah_feedback_lurah: 2`
  - `persentase_feedback_lurah: 40` *(dihitung dari `2 / 5`)*
- Akibatnya, persentase progres feedback Lurah di sisi Lurah (`2 / 3 = 67%`) berbeda dari skor komponen feedback Lurah pada `KinerjaAdmin` & `TukinAdmin` (`40%`).

### File / Komponen Backend yang Harus Diperiksa
- `app/Http/Controllers/Api/TukinController.php` (atau service kalkulasi TUKIN yang dipanggil oleh `GET /api/tukin/preview`, `GET /api/tukin`, `POST /api/tukin/lock`, dan `GET /api/export/tukin`).
- `app/Models/User.php` (kolom `target_kegiatan`).
- `app/Models/PengaturanSistem.php` (kolom `min_feedback_lurah_per_bulan`).

### Perilaku yang Diharapkan
1. Saat menghitung komponen feedback Lurah, prioritaskan nilai `users.target_kegiatan` milik user Lurah bila bernilai `> 0`:
   ```php
   $targetFeedbackLurah = ($lurah->target_kegiatan !== null && (int) $lurah->target_kegiatan > 0)
       ? (int) $lurah->target_kegiatan
       : (int) ($pengaturan->min_feedback_lurah_per_bulan ?? 5);
   ```
2. Hitung `persentase_feedback_lurah` menggunakan `$targetFeedbackLurah` tersebut (`min(100, round(($jumlahFeedback / $targetFeedbackLurah) * 100, 2))`, aman terhadap pembagian nol).
3. Kembalikan nilai `$targetFeedbackLurah` yang konsisten pada field `target_feedback_lurah` (baris Lurah) maupun `target_minimal_feedback_lurah` pada response `GET /api/tukin/preview` dan `GET /api/tukin`.
4. Jangan mengubah rumus bobot evaluasi Lurah (`30% Presensi + 65% Rata-rata Kinerja Pamong + 5% Feedback`).

### Skenario Pengujian (`FOR-001`)
1. Login sebagai `admin`, ubah `target_kegiatan` Lurah menjadi `3` via `PUT /api/users/2`.
2. Panggil `GET /api/tukin/preview?bulan=2026-11` (dengan 2 feedback tersimpan pada bulan tersebut).
3. **Expected**: Baris Lurah mengembalikan `target_feedback_lurah: 3`, `jumlah_feedback_lurah: 2`, `persentase_feedback_lurah: 66.67` (atau `67`), dan `skor_akhir` ikut terhitung dari persentase tersebut.
4. Ubah `target_kegiatan` Lurah menjadi `5` (atau `null` agar fallback ke `pengaturan_sistem.min_feedback_lurah_per_bulan = 5`), panggil ulang `GET /api/tukin/preview?bulan=2026-11`.
5. **Expected**: `target_feedback_lurah: 5`, `persentase_feedback_lurah: 40`.

---

## 2. `AUD-002` — Akses Read-Only `GET /api/pengaturan-sistem` untuk Lurah & Pamong

### Kondisi Aktual (Terverifikasi Live 1 Desember 2026)
- `GET /api/pengaturan-sistem` sebagai `admin` → **HTTP 200**.
- `GET /api/pengaturan-sistem` sebagai `lurah` → **HTTP 403** (`Anda tidak memiliki akses`).
- `GET /api/pengaturan-sistem` sebagai `pamong1` → **HTTP 403** (`Anda tidak memiliki akses`).
- Akibatnya, frontend Pamong & Lurah tidak dapat memuat koordinat kantor (`latitude_kantor`, `longitude_kantor`, `radius_meter`) untuk validasi geofence client-side di `CaptureModal`, `batas_izin_sakit_per_bulan` di `IzinModal`, maupun jam kerja dinamis di `DashboardPamong` & `PresensiLurah`.

### File / Komponen Backend yang Harus Diperiksa
- `routes/api.php` (grouping middleware `role:admin` vs `auth:sanctum`).
- `app/Http/Controllers/Api/PengaturanSistemController.php` (method `show()` dan `update()`).
- Middleware `RoleMiddleware` / policy terkait bila ada pengecekan role di dalam controller.

### Perilaku yang Diharapkan
1. Pindahkan route `GET /api/pengaturan-sistem` ke dalam grup `middleware('auth:sanctum')` (di luar `role:admin`), sehingga **Admin, Lurah, dan Pamong** yang sudah login dapat membacanya.
2. Pertahankan `PUT /api/pengaturan-sistem` tetap di dalam `middleware('role:admin')` — Lurah dan Pamong **wajib tetap mendapat HTTP 403** jika mencoba mengubah pengaturan.
3. Pastikan response `GET /api/pengaturan-sistem` hanya mengembalikan field konfigurasi operasional non-sensitif (`jam_masuk_*`, `jam_pulang_*`, `toleransi_terlambat_menit`, `radius_meter`, `latitude_kantor`, `longitude_kantor`, `batas_izin_sakit_per_bulan`, `min_feedback_lurah_per_bulan`, `bobot_presensi`, `bobot_kinerja`, `tukin_tiers`, `deadline_laporan_malam`, `max_ukuran_file_mb`) dan tidak mengekspos kredensial/secret apa pun.

### Skenario Pengujian (`AUD-002`)
1. `GET /api/pengaturan-sistem` tanpa token → **Expected: HTTP 401**.
2. `GET /api/pengaturan-sistem` dengan token `admin` → **Expected: HTTP 200** + JSON konfigurasi lengkap.
3. `GET /api/pengaturan-sistem` dengan token `lurah` → **Expected: HTTP 200** + JSON konfigurasi lengkap.
4. `GET /api/pengaturan-sistem` dengan token `pamong1` → **Expected: HTTP 200** + JSON konfigurasi lengkap.
5. `PUT /api/pengaturan-sistem` dengan token `lurah` dan `pamong1` → **Expected: HTTP 403** (akses ubah tetap ditolak).
6. `PUT /api/pengaturan-sistem` dengan token `admin` → **Expected: HTTP 200** (perubahan tersimpan).
