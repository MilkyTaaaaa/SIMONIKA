<?php

namespace Tests\Feature;

use App\Models\Jabatan;
use App\Models\PengaturanSistem;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class SimonikaApiTest extends TestCase
{
    use RefreshDatabase;

    private Jabatan $jabatan;

    private User $admin;

    private User $lurah;

    private User $pamong;

    protected function setUp(): void
    {
        parent::setUp();

        $this->jabatan = Jabatan::create([
            'kode_standar' => 'kasi',
            'nama_lokal' => 'Kepala Seksi',
            'beban_kerja_minimal_bulanan' => 20,
        ]);

        PengaturanSistem::create([
            'jam_masuk_senin_kamis' => '07:30',
            'jam_pulang_senin_kamis' => '15:45',
            'jam_masuk_jumat' => '07:30',
            'jam_pulang_jumat' => '15:30',
            'toleransi_terlambat_menit' => 15,
            'radius_meter' => 5000,
            'latitude_kantor' => -7.800000,
            'longitude_kantor' => 110.200000,
            'batas_izin_sakit_per_bulan' => 5,
            'deadline_laporan_malam' => '07:30',
            'max_ukuran_file_mb' => 5,
            'bobot_presensi' => 30,
            'bobot_kinerja' => 70,
        ]);

        $this->admin = User::factory()->admin()->create([
            'username' => 'admin',
            'password' => Hash::make('admin123'),
        ]);

        $this->lurah = User::factory()->lurah()->create([
            'username' => 'lurah',
            'password' => Hash::make('lurah123'),
        ]);

        $this->pamong = User::factory()->pamong()->create([
            'username' => 'pamong',
            'password' => Hash::make('pamong123'),
            'jabatan_id' => $this->jabatan->id,
            'pagu_tukin' => 2000000,
        ]);
    }

    public function test_login_me_and_logout_work_with_database_users(): void
    {
        $res = $this->postJson('/api/auth/login', [
            'username' => 'pamong',
            'password' => 'pamong123',
        ]);

        $res->assertOk()
            ->assertJsonPath('user.username', 'pamong')
            ->assertJsonPath('user.jabatan.nama_lokal', 'Kepala Seksi');

        $token = $res->json('token');

        $this->withToken($token)
            ->getJson('/api/me')
            ->assertOk()
            ->assertJsonPath('username', 'pamong');

        $this->withToken($token)
            ->postJson('/api/auth/logout')
            ->assertOk();
    }

    public function test_role_authorization_blocks_pamong_from_admin_and_lurah_endpoints(): void
    {
        $this->actingAs($this->pamong, 'sanctum');

        $this->getJson('/api/users')->assertForbidden();
        $this->getJson('/api/presensi/pemantauan')->assertForbidden();
        $this->getJson('/api/kinerja/rekap')->assertForbidden();
        $this->getJson('/api/kinerja/tukin')->assertForbidden();
        $this->putJson('/api/pengaturan-sistem', ['radius_meter' => 100])->assertForbidden();
        $this->postJson('/api/feedback', [
            'periode' => '2026-11',
            'jenis' => 'individu',
            'catatan' => 'Tes',
            'penerima_ids' => [$this->pamong->id],
        ])->assertForbidden();
    }

    public function test_empty_database_returns_zero_stats_and_empty_lists(): void
    {
        $this->actingAs($this->pamong, 'sanctum');

        $this->getJson('/api/presensi/saya/riwayat')
            ->assertOk()
            ->assertJsonCount(0, 'items');

        $this->getJson('/api/presensi/saya/rekap')
            ->assertOk()
            ->assertJsonPath('totalHadir', 0)
            ->assertJsonPath('tepatWaktu', 0)
            ->assertJsonPath('terlambat', 0);

        $this->getJson('/api/kegiatan')
            ->assertOk()
            ->assertJsonCount(0, 'data');

        $this->actingAs($this->admin, 'sanctum');

        $this->getJson('/api/dashboard')
            ->assertOk()
            ->assertJsonPath('statistik.hadirHariIni', 0)
            ->assertJsonCount(0, 'presensiHariIni');
    }

    public function test_presensi_masuk_validates_geofence_and_saves_to_database(): void
    {
        $this->actingAs($this->pamong, 'sanctum');

        // Di luar radius (> 5000m)
        $this->postJson('/api/presensi/masuk', [
            'latitude' => -7.000000,
            'longitude' => 110.200000,
        ])->assertStatus(422);

        // Di dalam radius kantor
        $this->postJson('/api/presensi/masuk', [
            'latitude' => -7.800100,
            'longitude' => 110.200100,
        ])->assertCreated();

        $this->assertDatabaseHas('presensi', [
            'user_id' => $this->pamong->id,
            'jenis' => 'hadir',
        ]);

        // Presensi kedua di hari yang sama ditolak
        $this->postJson('/api/presensi/masuk', [
            'latitude' => -7.800100,
            'longitude' => 110.200100,
        ])->assertStatus(422);

        $this->getJson('/api/presensi/saya/riwayat')
            ->assertOk()
            ->assertJsonCount(1, 'items');
    }

    public function test_kegiatan_crud_submit_and_tukin_calculation(): void
    {
        $this->actingAs($this->pamong, 'sanctum');

        $create = $this->postJson('/api/kegiatan', [
            'tanggal' => now()->toDateString(),
            'nama' => 'Verifikasi SPJ BKK',
            'lokasi' => 'Balai Kalurahan',
            'kategori' => 'Rencana Harian',
            'deskripsi' => 'Verifikasi berkas SPJ tahap II',
            'status' => 'draft',
        ])->assertCreated();

        $id = $create->json('data.id');

        $this->postJson("/api/kegiatan/{$id}/kirim")->assertOk();

        $this->getJson('/api/kinerja/saya')
            ->assertOk()
            ->assertJsonPath('ringkasan.realisasi', 1)
            ->assertJsonPath('ringkasan.target', 20);

        $this->actingAs($this->admin, 'sanctum');

        $this->putJson('/api/pengaturan-sistem', [
            'bobot_presensi' => 40,
            'bobot_kinerja' => 60,
        ])->assertOk();

        $this->getJson('/api/kinerja/tukin')
            ->assertOk()
            ->assertJsonPath('konfigurasi.bobot_presensi', 40)
            ->assertJsonPath('konfigurasi.bobot_kinerja', 60);
    }

    public function test_lurah_can_create_feedback_and_laporan_intervensi(): void
    {
        $this->actingAs($this->lurah, 'sanctum');

        $this->postJson('/api/feedback', [
            'periode' => now()->format('Y-m'),
            'jenis' => 'individu',
            'catatan' => 'Pertahankan kedisiplinan kerja.',
            'penerima_ids' => [$this->pamong->id],
        ])->assertCreated();

        $this->postJson('/api/laporan-intervensi', [
            'periode' => now()->format('Y-m'),
            'ringkasan' => 'Pendampingan penyusunan SPJ bulanan.',
            'kendala' => 'Tidak ada kendala berarti.',
        ])->assertCreated();

        $this->actingAs($this->pamong, 'sanctum');

        $this->getJson('/api/feedback')
            ->assertOk()
            ->assertJsonCount(1, 'data');

        $this->actingAs($this->admin, 'sanctum');

        $this->getJson('/api/laporan-intervensi')
            ->assertOk()
            ->assertJsonCount(1, 'data');

        $this->getJson('/api/kinerja/rekap')
            ->assertOk()
            ->assertJsonStructure(['evaluasiLurah' => ['nama', 'skor', 'presensiLurahPersen', 'rataRataKinerjaPamong', 'feedbackPersen']]);
    }

    public function test_pamong_and_lurah_presensi_are_isolated_by_role_and_user(): void
    {
        $this->actingAs($this->pamong, 'sanctum');
        $pamongPresensi = $this->postJson('/api/presensi/masuk', [
            'latitude' => -7.800100,
            'longitude' => 110.200100,
        ])->assertCreated();
        $pamongPresensiId = $pamongPresensi->json('data.id');

        // Lurah belum presensi -> data pribadi Lurah harus kosong (tidak mengambil data Pamong)
        $this->actingAs($this->lurah, 'sanctum');
        $this->getJson('/api/presensi/saya/hari-ini')
            ->assertOk()
            ->assertJsonPath('datang', null)
            ->assertJsonPath('statusLabel', null);
        $this->getJson('/api/presensi/saya/riwayat')
            ->assertOk()
            ->assertJsonCount(0, 'items');
        $this->getJson('/api/presensi/saya/rekap')
            ->assertOk()
            ->assertJsonPath('totalHadir', 0);

        // Lurah tidak boleh mengakses detail presensi Pamong atau endpoint pemantauan Admin
        $this->getJson("/api/presensi/{$pamongPresensiId}")->assertForbidden();
        $this->getJson('/api/presensi/pemantauan')->assertForbidden();

        // Lurah melakukan presensi sendiri dengan mekanisme yang sama
        $lurahPresensi = $this->postJson('/api/presensi/masuk', [
            'latitude' => -7.800100,
            'longitude' => 110.200100,
        ])->assertCreated();
        $lurahPresensiId = $lurahPresensi->json('data.id');

        $this->getJson('/api/presensi/saya/hari-ini')
            ->assertOk()
            ->assertJsonPath('id', $lurahPresensiId);
        $this->getJson('/api/presensi/saya/riwayat')
            ->assertOk()
            ->assertJsonCount(1, 'items')
            ->assertJsonPath('items.0.id', $lurahPresensiId);
        $this->getJson('/api/presensi/saya/rekap')
            ->assertOk()
            ->assertJsonPath('totalHadir', 1);

        // Pamong tidak boleh mengakses detail presensi Lurah
        $this->actingAs($this->pamong, 'sanctum');
        $this->getJson("/api/presensi/{$lurahPresensiId}")->assertForbidden();
        $this->getJson('/api/presensi/saya/riwayat')
            ->assertOk()
            ->assertJsonCount(1, 'items')
            ->assertJsonPath('items.0.id', $pamongPresensiId);
    }

    public function test_uat_master_tukin_validation_sakit_quota_draft_and_lurah_verification(): void
    {
        // B-5: Tolak tier TUKIN > 100% (10.000%) atau bobot != 100%
        $this->actingAs($this->admin, 'sanctum');
        $this->putJson('/api/pengaturan-sistem', [
            'bobot_presensi' => 40,
            'bobot_kinerja' => 40,
        ])->assertStatus(422);

        $this->putJson('/api/pengaturan-sistem', [
            'bobot_presensi' => 30,
            'bobot_kinerja' => 70,
            'tukin_tiers' => [
                ['min' => 90, 'max' => 100, 'persen' => 10000, 'kategori' => 'Maksimal'],
            ],
        ])->assertStatus(422);

        // C-4 & C-N3: Presensi Sakit tercatat sebagai 'sakit' & kuota > 5 hari ditolak
        $this->actingAs($this->pamong, 'sanctum');
        $this->postJson('/api/presensi/izin', [
            'jenis' => 'sakit',
            'tanggalMulai' => now()->toDateString(),
            'tanggalSelesai' => now()->toDateString(),
            'keterangan' => 'Demam tinggi',
        ])->assertCreated()
            ->assertJsonPath('data.jenis', 'sakit');

        // Tanggal bentrok ditolak
        $this->postJson('/api/presensi/izin', [
            'jenis' => 'izin',
            'tanggalMulai' => now()->toDateString(),
            'tanggalSelesai' => now()->toDateString(),
            'keterangan' => 'Urusan keluarga',
        ])->assertStatus(422);

        // Melebihi kuota 5 hari/bulan ditolak
        $this->postJson('/api/presensi/izin', [
            'jenis' => 'cuti',
            'tanggalMulai' => now()->addDays(1)->toDateString(),
            'tanggalSelesai' => now()->addDays(6)->toDateString(),
            'keterangan' => 'Cuti panjang',
        ])->assertStatus(422);

        // C-5 & D-3: Draft tidak menambah poin kinerja; kirim -> Lurah verifikasi disetujui -> terkunci
        $draft = $this->postJson('/api/kegiatan', [
            'tanggal' => now()->toDateString(),
            'nama' => 'Rencana Bulanan Pelayanan',
            'kategori' => 'Rencana Bulanan',
            'deskripsi' => 'Menyusun rencana kerja bulanan',
            'status' => 'draft',
        ])->assertCreated();
        $kegId = $draft->json('data.id');

        $this->getJson('/api/kinerja/saya')
            ->assertOk()
            ->assertJsonPath('ringkasan.realisasi', 0);

        $this->postJson("/api/kegiatan/{$kegId}/kirim")->assertOk();

        $this->getJson('/api/kinerja/saya')
            ->assertOk()
            ->assertJsonPath('ringkasan.realisasi', 1);

        // Pamong tidak boleh verifikasi sendiri
        $this->patchJson("/api/kegiatan/{$kegId}/verifikasi", [
            'verifikasi' => 'disetujui',
        ])->assertForbidden();

        // Lurah menyetujui laporan
        $this->actingAs($this->lurah, 'sanctum');
        $this->patchJson("/api/kegiatan/{$kegId}/verifikasi", [
            'verifikasi' => 'disetujui',
        ])->assertOk()
            ->assertJsonPath('data.verifikasi', 'disetujui');

        // Laporan yang sudah disetujui tidak boleh diedit Pamong
        $this->actingAs($this->pamong, 'sanctum');
        $this->putJson("/api/kegiatan/{$kegId}", [
            'nama' => 'Ubah setelah disetujui',
        ])->assertStatus(422);
    }
}
