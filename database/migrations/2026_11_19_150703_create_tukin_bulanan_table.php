<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tukin_bulanan', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users');
            $table->string('bulan', 7); // Format Y-m, contoh: 2026-11
            $table->string('role_saat_hitung', 20);
            $table->string('jabatan_nama')->nullable();

            // Komponen Presensi (30%)
            $table->unsignedInteger('hari_kerja');
            $table->unsignedInteger('jumlah_hadir');
            $table->unsignedInteger('jumlah_izin_diakui');
            $table->decimal('persentase_presensi', 5, 2);

            // Komponen Kinerja (70% Pamong / 65% Lurah)
            $table->unsignedInteger('target_kegiatan')->nullable();
            $table->unsignedInteger('realisasi_kegiatan')->nullable();
            $table->decimal('persentase_kinerja', 5, 2);

            // Komponen Feedback Khusus Lurah (5%) & Intervensi Administratif
            $table->unsignedInteger('jumlah_feedback_lurah')->nullable();
            $table->decimal('persentase_feedback_lurah', 5, 2)->nullable();
            $table->boolean('sudah_laporan_intervensi')->nullable();

            // Hasil Akhir & Nominal Rupiah
            $table->decimal('skor_akhir', 5, 2);
            $table->unsignedTinyInteger('persentase_tukin'); // 100, 90, 80, 40, atau 10
            $table->unsignedBigInteger('pagu_tukin')->default(0);
            $table->unsignedBigInteger('nominal_tukin')->default(0);

            $table->foreignId('locked_by')->constrained('users');
            $table->timestamp('locked_at');
            $table->timestamps();

            $table->unique(['user_id', 'bulan']);
            $table->index('bulan');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tukin_bulanan');
    }
};