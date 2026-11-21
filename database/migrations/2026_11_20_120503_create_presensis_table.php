<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Satu baris per aparatur per tanggal kerja.
     */
    public function up(): void
    {
        Schema::create('presensi', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->date('tanggal');
            $table->enum('jenis', ['hadir', 'tugas_luar', 'izin', 'sakit', 'cuti']);
            $table->enum('status_masuk', ['tepat_waktu', 'terlambat'])->nullable();

            $table->time('jam_masuk')->nullable();
            $table->decimal('latitude_masuk', 10, 7)->nullable();
            $table->decimal('longitude_masuk', 10, 7)->nullable();
            $table->unsignedInteger('jarak_masuk_meter')->nullable();
            $table->string('foto_masuk')->nullable();

            $table->time('jam_pulang')->nullable();
            $table->decimal('latitude_pulang', 10, 7)->nullable();
            $table->decimal('longitude_pulang', 10, 7)->nullable();
            $table->unsignedInteger('jarak_pulang_meter')->nullable();
            $table->string('foto_pulang')->nullable();
            $table->boolean('pulang_awal')->default(false);
            $table->text('alasan_pulang_awal')->nullable();

            $table->string('lokasi_tugas')->nullable();
            $table->text('keterangan')->nullable();
            $table->string('lampiran')->nullable();
            $table->string('lampiran_nama')->nullable();

            $table->enum('verifikasi', ['menunggu', 'disetujui', 'ditolak'])->default('disetujui');
            $table->timestamps();

            $table->unique(['user_id', 'tanggal']);
            $table->index('tanggal');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('presensi');
    }
};
