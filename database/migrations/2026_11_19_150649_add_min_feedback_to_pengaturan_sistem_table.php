<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pengaturan_sistem', function (Blueprint $table) {
            $table->unsignedInteger('min_feedback_lurah_per_bulan')
                ->default(5)
                ->after('batas_izin_sakit_per_bulan');
        });
    }

    public function down(): void
    {
        Schema::table('pengaturan_sistem', function (Blueprint $table) {
            $table->dropColumn('min_feedback_lurah_per_bulan');
        });
    }
};