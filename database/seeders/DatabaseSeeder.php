<?php

namespace Database\Seeders;

use App\Models\Jabatan;
use App\Models\PengaturanSistem;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        Jabatan::firstOrCreate(
            ['kode_standar' => 'carik'],
            ['nama_lokal' => 'Carik', 'beban_kerja_minimal_bulanan' => 35]
        );

        Jabatan::firstOrCreate(
            ['kode_standar' => 'kasi'],
            ['nama_lokal' => 'Kepala Seksi', 'beban_kerja_minimal_bulanan' => 30]
        );

        Jabatan::firstOrCreate(
            ['kode_standar' => 'kaur'],
            ['nama_lokal' => 'Kepala Urusan', 'beban_kerja_minimal_bulanan' => 25]
        );

        $dukuh = Jabatan::firstOrCreate(
            ['kode_standar' => 'dukuh'],
            ['nama_lokal' => 'Dukuh', 'beban_kerja_minimal_bulanan' => 20]
        );

        if (!PengaturanSistem::exists()) {
            PengaturanSistem::create([
                'jam_masuk_senin_kamis' => '07:30',
                'jam_pulang_senin_kamis' => '15:45',
                'jam_masuk_jumat' => '07:30',
                'jam_pulang_jumat' => '15:30',
                'toleransi_terlambat_menit' => 15,
                'radius_meter' => 100,
                'latitude_kantor' => -7.8685125,
                'longitude_kantor' => 110.0612656,
                'batas_izin_sakit_per_bulan' => 5,
                'min_feedback_lurah_per_bulan' => 5,
                'deadline_laporan_malam' => '07:30',
                'max_ukuran_file_mb' => 5,
            ]);
        }

        User::firstOrCreate(
            ['username' => 'admin'],
            [
                'password' => Hash::make('admin123'),
                'name' => 'Admin Kalurahan',
                'role' => 'admin',
            ]
        );

        User::firstOrCreate(
            ['username' => 'lurah'],
            [
                'password' => Hash::make('lurah123'),
                'name' => 'Lurah Hargomulyo',
                'role' => 'lurah',
                'pagu_tukin' => 2500000,
            ]
        );

        User::firstOrCreate(
            ['username' => 'pamong1'],
            [
                'password' => Hash::make('pamong123'),
                'name' => 'Budi Santoso',
                'role' => 'pamong',
                'jabatan_id' => $dukuh->id,
                'padukuhan' => 'Padukuhan 1',
                'pagu_tukin' => 1500000,
            ]
        );
    }
}