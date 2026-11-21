<?php

namespace Database\Factories;

use App\Models\Presensi;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Presensi>
 */
class PresensiFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'tanggal' => now()->toDateString(),
            'jenis' => 'hadir',
            'status_masuk' => 'tepat_waktu',
            'jam_masuk' => '07:30:00',
            'verifikasi' => 'disetujui',
        ];
    }

    public function terlambat(): static
    {
        return $this->state(fn () => ['status_masuk' => 'terlambat', 'jam_masuk' => '08:05:00']);
    }

    public function izin(string $jenis = 'izin'): static
    {
        return $this->state(fn () => [
            'jenis' => $jenis,
            'status_masuk' => null,
            'jam_masuk' => null,
            'keterangan' => fake()->sentence(),
        ]);
    }
}
