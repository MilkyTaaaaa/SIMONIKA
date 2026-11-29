<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pengaturan_sistem', function (Blueprint $table) {
            $table->unsignedTinyInteger('bobot_presensi')->default(30)->after('min_feedback_lurah_per_bulan');
            $table->unsignedTinyInteger('bobot_kinerja')->default(70)->after('bobot_presensi');
            $table->json('tukin_tiers')->nullable()->after('bobot_kinerja');
        });

        DB::table('pengaturan_sistem')
            ->whereNull('tukin_tiers')
            ->update([
                'tukin_tiers' => json_encode([
                    ['min' => 90, 'max' => 100, 'persen' => 100, 'kategori' => 'Maksimal'],
                    ['min' => 81, 'max' => 89,  'persen' => 90,  'kategori' => 'Baik Sekali'],
                    ['min' => 70, 'max' => 80,  'persen' => 80,  'kategori' => 'Standar'],
                    ['min' => 61, 'max' => 69,  'persen' => 40,  'kategori' => 'Cukup'],
                    ['min' => 0,  'max' => 60,  'persen' => 10,  'kategori' => 'Evaluasi'],
                ]),
            ]);
    }

    public function down(): void
    {
        Schema::table('pengaturan_sistem', function (Blueprint $table) {
            $table->dropColumn(['bobot_presensi', 'bobot_kinerja', 'tukin_tiers']);
        });
    }
};