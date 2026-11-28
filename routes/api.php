<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\FeedbackController;
use App\Http\Controllers\Api\JabatanController;
use App\Http\Controllers\Api\KegiatanController;
use App\Http\Controllers\Api\KinerjaController;
use App\Http\Controllers\Api\LaporanIntervensiController;
use App\Http\Controllers\Api\PengaturanSistemController;
use App\Http\Controllers\Api\PresensiController;
use App\Http\Controllers\Api\UserController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::post('/auth/login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/me', fn (Request $request) => $request->user()->load('jabatan'));

    // Dashboard teragregasi sesuai role
    Route::get('/dashboard', [DashboardController::class, 'index']);

    // Pengaturan sistem & daftar jabatan dapat dibaca oleh seluruh user terautentikasi
    Route::get('/pengaturan-sistem', [PengaturanSistemController::class, 'show']);
    Route::get('/jabatan', [JabatanController::class, 'index']);

    // Presensi pribadi & rekan hari ini
    Route::get('/presensi/saya/hari-ini', [PresensiController::class, 'myToday']);
    Route::get('/presensi/saya/rekap', [PresensiController::class, 'mySummary']);
    Route::get('/presensi/saya/riwayat', [PresensiController::class, 'myHistory']);
    Route::get('/presensi/saya/kuota-izin', [PresensiController::class, 'izinQuota']);
    Route::get('/presensi/rekan/status-hari-ini', [PresensiController::class, 'peerStatus']);
    Route::post('/presensi/masuk', [PresensiController::class, 'masuk']);
    Route::post('/presensi/pulang', [PresensiController::class, 'pulang']);
    Route::post('/presensi/tugas-luar', [PresensiController::class, 'tugasLuar']);
    Route::post('/presensi/izin', [PresensiController::class, 'izin']);

    // Kegiatan pribadi (Pamong/Lurah) & monitoring (Admin/Lurah ditangani di controller)
    Route::get('/kegiatan', [KegiatanController::class, 'index']);
    Route::post('/kegiatan', [KegiatanController::class, 'store']);
    Route::put('/kegiatan/{kegiatan}', [KegiatanController::class, 'update']);
    Route::delete('/kegiatan/{kegiatan}', [KegiatanController::class, 'destroy']);
    Route::post('/kegiatan/{kegiatan}/kirim', [KegiatanController::class, 'kirim']);

    // Kinerja pribadi & detail
    Route::get('/kinerja/saya', [KinerjaController::class, 'saya']);
    Route::get('/kinerja/{user}', [KinerjaController::class, 'detail'])->whereNumber('user');

    // Feedback (Lurah melihat/mengirim; Pamong hanya melihat miliknya)
    Route::get('/feedback', [FeedbackController::class, 'index']);
    Route::patch('/feedback/{feedback}/baca', [FeedbackController::class, 'markRead']);

    // Pemantauan Presensi (Khusus Admin)
    Route::middleware('role:admin')->group(function () {
        Route::get('/presensi/pemantauan/rekap', [PresensiController::class, 'monitoringSummary']);
        Route::get('/presensi/pemantauan', [PresensiController::class, 'monitoringList']);
    });

    // Pemantauan & Rekap Kinerja (Khusus Admin & Lurah)
    Route::middleware('role:admin,lurah')->group(function () {
        Route::get('/users', [UserController::class, 'index']);
        Route::get('/kinerja/rekap', [KinerjaController::class, 'rekap']);
        Route::patch('/kegiatan/{kegiatan}/verifikasi', [KegiatanController::class, 'verifikasi']);
        Route::get('/laporan-intervensi', [LaporanIntervensiController::class, 'index']);
    });

    // Detail presensi (Admin atau pemiliknya sendiri - dicek di controller)
    Route::get('/presensi/{presensi}', [PresensiController::class, 'show'])->whereNumber('presensi');

    // Khusus Lurah: kirim feedback & laporan intervensi
    Route::middleware('role:lurah')->group(function () {
        Route::post('/feedback', [FeedbackController::class, 'store']);
        Route::post('/laporan-intervensi', [LaporanIntervensiController::class, 'store']);
    });

    // Khusus Admin: kelola user, jabatan, pengaturan sistem, & TUKIN
    Route::middleware('role:admin')->group(function () {
        Route::put('/pengaturan-sistem', [PengaturanSistemController::class, 'update']);
        Route::put('/jabatan/{jabatan}', [JabatanController::class, 'update']);
        Route::get('/kinerja/tukin', [KinerjaController::class, 'tukin']);

        Route::post('/users', [UserController::class, 'store']);
        Route::put('/users/{user}', [UserController::class, 'update']);
        Route::delete('/users/{user}', [UserController::class, 'destroy']);
    });
});
