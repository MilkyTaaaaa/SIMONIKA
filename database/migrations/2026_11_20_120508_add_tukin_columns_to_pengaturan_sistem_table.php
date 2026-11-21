<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pengaturan_sistem', function (Blueprint $table) {
            $table->unsignedTinyInteger('bobot_presensi')->default(30);
            $table->unsignedTinyInteger('bobot_kinerja')->default(70);
            $table->json('tukin_tiers')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('pengaturan_sistem', function (Blueprint $table) {
            $table->dropColumn(['bobot_presensi', 'bobot_kinerja', 'tukin_tiers']);
        });
    }
};
