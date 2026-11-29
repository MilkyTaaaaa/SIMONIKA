<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('laporan_harian', function (Blueprint $table) {
            $table->enum('status', ['draft', 'terkirim'])->default('terkirim')->after('is_luar_jam_kerja');
            $table->enum('verifikasi', ['menunggu', 'disetujui', 'ditolak'])->default('menunggu')->after('status');
            $table->text('catatan_verifikasi')->nullable()->after('verifikasi');
            $table->foreignId('verified_by')->nullable()->after('catatan_verifikasi')->constrained('users')->nullOnDelete();
            $table->timestamp('verified_at')->nullable()->after('verified_by');
        });
    }

    public function down(): void
    {
        Schema::table('laporan_harian', function (Blueprint $table) {
            $table->dropForeign(['verified_by']);
            $table->dropColumn(['status', 'verifikasi', 'catatan_verifikasi', 'verified_by', 'verified_at']);
        });
    }
};