<?php

namespace Database\Factories;

use App\Models\Kegiatan;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Kegiatan>
 */
class KegiatanFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'tanggal' => now()->toDateString(),
            'nama' => fake()->sentence(4),
            'lokasi' => fake()->city(),
            'kategori' => 'Pelayanan Publik',
            'deskripsi' => fake()->paragraph(),
            'status' => 'draft',
            'verifikasi' => 'menunggu',
        ];
    }

    public function terkirim(): static
    {
        return $this->state(fn () => ['status' => 'terkirim', 'dikirim_at' => now()]);
    }

    public function disetujui(): static
    {
        return $this->terkirim()->state(fn () => ['verifikasi' => 'disetujui']);
    }
}
