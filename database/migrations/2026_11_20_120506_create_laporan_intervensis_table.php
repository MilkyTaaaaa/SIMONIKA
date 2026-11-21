<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Laporan intervensi / pembinaan bulanan oleh Lurah.
     */
    public function up(): void
    {
        Schema::create('laporan_intervensi', function (Blueprint $table) {
            $table->id();
            $table->foreignId('lurah_id')->constrained('users')->cascadeOnDelete();
            $table->string('periode', 7); // YYYY-MM
            $table->text('ringkasan');
            $table->text('kendala')->nullable();
            $table->text('output')->nullable();
            $table->text('outcome')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('laporan_intervensi');
    }
};
