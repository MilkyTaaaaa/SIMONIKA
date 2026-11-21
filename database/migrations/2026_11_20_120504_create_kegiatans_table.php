<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Kegiatan / laporan harian kinerja aparatur.
     */
    public function up(): void
    {
        Schema::create('kegiatan', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->date('tanggal');
            $table->string('nama');
            $table->string('lokasi')->nullable();
            $table->string('kategori')->nullable();
            $table->text('deskripsi')->nullable();
            $table->string('output')->nullable();
            $table->text('kendala')->nullable();
            $table->string('bukti')->nullable();
            $table->string('bukti_nama')->nullable();
            $table->unsignedInteger('bukti_ukuran')->nullable();
            $table->boolean('is_malam')->default(false);
            $table->enum('status', ['draft', 'terkirim'])->default('draft');
            $table->timestamp('dikirim_at')->nullable();
            $table->enum('verifikasi', ['menunggu', 'disetujui', 'ditolak'])->default('menunggu');
            $table->text('catatan_verifikasi')->nullable();
            $table->foreignId('diverifikasi_oleh')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['user_id', 'tanggal']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('kegiatan');
    }
};
