<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Feedback;
use App\Models\Kegiatan;
use App\Models\PengaturanSistem;
use App\Models\Presensi;
use App\Models\User;
use App\Services\KinerjaCalculator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class DashboardController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user()->load('jabatan');
        $pengaturan = PengaturanSistem::aktif();

        if ($user->role === 'admin') {
            return $this->adminDashboard($pengaturan);
        }

        if ($user->role === 'lurah') {
            return $this->lurahDashboard($user, $pengaturan);
        }

        return $this->pamongDashboard($user, $pengaturan);
    }

    private function pamongDashboard(User $user, ?PengaturanSistem $pengaturan): JsonResponse
    {
        $now = now();
        $today = $now->toDateString();
        $bulan = $now->copy()->startOfMonth();

        $presensiHariIni = Presensi::where('user_id', $user->id)
            ->whereDate('tanggal', $today)
            ->first();

        $agenda = Kegiatan::where('user_id', $user->id)
            ->orderByDesc('tanggal')
            ->orderByDesc('id')
            ->limit(5)
            ->get()
            ->map(fn (Kegiatan $k) => [
                'id' => $k->id,
                'day' => Carbon::parse($k->tanggal)->format('d'),
                'month' => Carbon::parse($k->tanggal)->locale('id')->translatedFormat('M'),
                'title' => $k->nama,
                'desc' => $k->deskripsi ?: $k->lokasi ?: '—',
                'status' => $k->status,
            ])
            ->values();

        $rekanHariIni = Presensi::with('user.jabatan')
            ->whereDate('tanggal', $today)
            ->where('user_id', '!=', $user->id)
            ->orderBy('jam_masuk')
            ->limit(6)
            ->get()
            ->map(function (Presensi $p) use ($today) {
                $name = $p->user?->name ?? 'Aparatur';
                $parts = preg_split('/\s+/', trim($name));
                $initials = strtoupper(substr($parts[0] ?? '', 0, 1).substr($parts[1] ?? '', 0, 1));
                $agendaHariIni = Kegiatan::where('user_id', $p->user_id)
                    ->whereDate('tanggal', $today)
                    ->value('nama');

                return [
                    'id' => $p->id,
                    'initials' => $initials ?: 'AP',
                    'name' => $name,
                    'role' => $p->user?->jabatan?->nama_lokal ?? ucfirst((string) $p->user?->role),
                    'timeStatus' => ($p->jam_masuk ? substr($p->jam_masuk, 0, 5).' WIB' : '—').' • '.$p->statusLabel(),
                    'agenda' => $agendaHariIni ?: ($p->keterangan ?: $p->lokasi_tugas ?: '—'),
                ];
            })
            ->values();

        $kinerja = (new KinerjaCalculator($pengaturan))->hitung($user, $bulan);

        $feedbackTerbaru = Feedback::with('lurah')
            ->whereHas('penerima', fn ($q) => $q->where('users.id', $user->id))
            ->orderByDesc('created_at')
            ->limit(3)
            ->get()
            ->map(fn (Feedback $f) => [
                'id' => $f->id,
                'catatan' => $f->catatan,
                'tanggal' => $f->created_at?->locale('id')->translatedFormat('d M Y'),
                'author' => $f->lurah?->name ?? 'Lurah',
            ])
            ->values();

        return response()->json([
            'role' => 'pamong',
            'pengaturan' => $pengaturan,
            'presensiHariIni' => $presensiHariIni ? [
                'jenis' => $presensiHariIni->jenis,
                'statusLabel' => $presensiHariIni->statusLabel(),
                'jamMasuk' => $presensiHariIni->jam_masuk ? substr($presensiHariIni->jam_masuk, 0, 5) : null,
                'jamPulang' => $presensiHariIni->jam_pulang ? substr($presensiHariIni->jam_pulang, 0, 5) : null,
            ] : null,
            'kinerja' => $kinerja,
            'agendaList' => $agenda,
            'rekanList' => $rekanHariIni,
            'feedbackTerbaru' => $feedbackTerbaru,
        ]);
    }

    private function lurahDashboard(User $lurah, ?PengaturanSistem $pengaturan): JsonResponse
    {
        $now = now();
        $today = $now->toDateString();
        $bulan = $now->copy()->startOfMonth();

        $pamongUsers = User::with('jabatan')
            ->where('role', 'pamong')
            ->where('is_aktif', true)
            ->orderBy('name')
            ->get();

        $todayRows = Presensi::whereDate('tanggal', $today)
            ->whereIn('user_id', $pamongUsers->pluck('id'))
            ->get();

        $hadir = $todayRows->where('jenis', 'hadir')->where('status_masuk', 'tepat_waktu')->count();
        $terlambat = $todayRows->where('jenis', 'hadir')->where('status_masuk', 'terlambat')->count();
        $izin = $todayRows->whereIn('jenis', ['izin', 'sakit', 'cuti'])->count();
        $tugasLuar = $todayRows->where('jenis', 'tugas_luar')->count();

        $calc = new KinerjaCalculator($pengaturan);
        $kinerjaAll = $calc->hitungBanyak($pamongUsers, $bulan);
        $kinerjaRows = $kinerjaAll->map(fn (array $r) => [
            'userId' => $r['userId'],
            'name' => $r['nama'],
            'jabatan' => $r['jabatan'] ?? 'Pamong',
            'target' => $r['target'],
            'realisasi' => $r['realisasi'],
            'capaian' => "{$r['kinerjaPersen']}%",
        ])->values();

        $totalTarget = $kinerjaAll->sum('target');
        $totalRealisasi = $kinerjaAll->sum('realisasi');
        $rataRataCapaian = $kinerjaAll->count() > 0 ? round($kinerjaAll->avg('kinerjaPersen'), 1) : 0;

        $lurahStats = $calc->hitung($lurah, $bulan);
        $presensiLurahPersen = $lurahStats['presensiPersen'] ?? 0;

        $feedbackCount = Feedback::where('lurah_id', $lurah->id)
            ->where('periode', $now->format('Y-m'))
            ->count();
        $pamongDiberiFeedback = Feedback::where('lurah_id', $lurah->id)
            ->where('periode', $now->format('Y-m'))
            ->withCount('penerima')
            ->get()
            ->pluck('penerima')
            ->flatten()
            ->pluck('id')
            ->unique()
            ->count();
        $feedbackPersen = $pamongUsers->count() > 0
            ? min(100, round($pamongDiberiFeedback / $pamongUsers->count() * 100, 1))
            : 0;

        $skorEvaluasi = round(
            0.30 * $presensiLurahPersen + 0.65 * $rataRataCapaian + 0.05 * $feedbackPersen,
            1
        );

        return response()->json([
            'role' => 'lurah',
            'pengaturan' => $pengaturan,
            'rekapHariIni' => [
                'totalAparatur' => $pamongUsers->count(),
                'hadir' => $hadir,
                'terlambat' => $terlambat,
                'izin' => $izin,
                'tugasLuar' => $tugasLuar,
            ],
            'ringkasanKinerja' => [
                'totalTarget' => $totalTarget,
                'totalRealisasi' => $totalRealisasi,
                'rataRataCapaian' => $rataRataCapaian,
            ],
            'pamongList' => $kinerjaRows,
            'evaluasiLurah' => [
                'skor' => $skorEvaluasi,
                'presensiLurahPersen' => $presensiLurahPersen,
                'rataRataKinerjaPamong' => $rataRataCapaian,
                'feedbackPersen' => $feedbackPersen,
            ],
            'feedbackBulanIni' => [
                'jumlah' => $feedbackCount,
                'persen' => $feedbackPersen,
            ],
        ]);
    }

    private function adminDashboard(?PengaturanSistem $pengaturan): JsonResponse
    {
        $now = now();
        $today = $now->toDateString();
        $bulan = $now->copy()->startOfMonth();

        $aparatur = User::with('jabatan')
            ->whereIn('role', ['pamong', 'lurah'])
            ->where('is_aktif', true)
            ->get();
        $totalAparatur = $aparatur->count();

        $todayPresensi = Presensi::with('user.jabatan')
            ->whereDate('tanggal', $today)
            ->orderBy('jam_masuk')
            ->get();

        $tepatWaktu = $todayPresensi->where('jenis', 'hadir')->where('status_masuk', 'tepat_waktu')->count();
        $terlambat = $todayPresensi->where('jenis', 'hadir')->where('status_masuk', 'terlambat')->count();
        $izin = $todayPresensi->whereIn('jenis', ['izin', 'sakit', 'cuti'])->count();
        $tugasLuar = $todayPresensi->where('jenis', 'tugas_luar')->count();
        $hadirHariIni = $tepatWaktu + $terlambat + $tugasLuar;

        $presensiRows = $todayPresensi->map(fn (Presensi $p) => [
            'id' => $p->id,
            'nama' => $p->user?->name ?? '—',
            'jabatan' => $p->user?->jabatan?->nama_lokal ?? ucfirst((string) $p->user?->role),
            'jam' => $p->jam_masuk ? substr($p->jam_masuk, 0, 5).' WIB' : '—',
            'jenis' => Presensi::JENIS_LABEL[$p->jenis] ?? $p->jenis,
            'bukti' => $p->foto_masuk ? 'Swafoto Wajah' : ($p->lampiran_nama ?: ($p->keterangan ? 'Alasan' : '—')),
            'status' => $p->statusLabel(),
            'statusKode' => $p->statusKode(),
            'radius' => $p->jarak_masuk_meter !== null ? "{$p->jarak_masuk_meter}m dari Balai" : ($p->lokasi_tugas ?? '—'),
        ])->values();

        $kinerjaRows = (new KinerjaCalculator($pengaturan))->hitungBanyak($aparatur, $bulan);
        $totalTarget = $kinerjaRows->sum('target');
        $totalRealisasi = $kinerjaRows->sum('realisasi');
        $capaianPersen = $totalTarget > 0 ? min(100, round($totalRealisasi / $totalTarget * 100, 1)) : 0;

        return response()->json([
            'role' => 'admin',
            'pengaturan' => $pengaturan,
            'statistik' => [
                'totalAparatur' => $totalAparatur,
                'hadirHariIni' => $hadirHariIni,
                'tepatWaktu' => $tepatWaktu,
                'terlambat' => $terlambat,
                'izin' => $izin,
                'tugasLuar' => $tugasLuar,
                'totalTarget' => $totalTarget,
                'totalRealisasi' => $totalRealisasi,
                'capaianPersen' => $capaianPersen,
                'periodeLabel' => $bulan->copy()->locale('id')->translatedFormat('F Y'),
                'bobotPresensi' => $pengaturan?->bobot_presensi,
                'bobotKinerja' => $pengaturan?->bobot_kinerja,
            ],
            'presensiHariIni' => $presensiRows,
        ]);
    }
}
