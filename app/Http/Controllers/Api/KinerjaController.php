<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Feedback;
use App\Models\Kegiatan;
use App\Models\PengaturanSistem;
use App\Models\User;
use App\Services\KinerjaCalculator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;

class KinerjaController extends Controller
{
    public function saya(Request $request): JsonResponse
    {
        $user = $request->user();
        $bulan = $request->filled('bulan')
            ? Carbon::createFromFormat('Y-m', $request->string('bulan'))->startOfMonth()
            : now()->startOfMonth();
        $tahun = $request->integer('tahun', $bulan->year);

        $calc = new KinerjaCalculator;
        $ringkasan = $calc->hitung($user, $bulan);

        // Daftar kegiatan terealisasi pada bulan aktif
        $realisasiList = Kegiatan::where('user_id', $user->id)
            ->whereBetween('tanggal', [$bulan->toDateString(), $bulan->copy()->endOfMonth()->toDateString()])
            ->where('status', 'terkirim')
            ->orderByDesc('tanggal')
            ->get()
            ->map(fn (Kegiatan $k) => [
                'id' => $k->id,
                'tgl' => Carbon::parse($k->tanggal)->locale('id')->translatedFormat('d F'),
                'nama' => $k->nama,
                'lokasi' => $k->lokasi,
                'deskripsi' => $k->deskripsi,
                'status' => $k->verifikasi === 'disetujui' ? 'Disetujui' : ($k->verifikasi === 'ditolak' ? 'Ditolak' : 'Selesai'),
                'buktiUrl' => $k->bukti ? Storage::disk('public')->url($k->bukti) : null,
                'buktiNama' => $k->bukti_nama,
            ])
            ->values();

        // Riwayat per bulan dalam tahun terpilih (hanya bulan yang memiliki catatan presensi atau kegiatan)
        $riwayat = [];
        for ($m = 1; $m <= 12; $m++) {
            $mCarbon = Carbon::create($tahun, $m, 1)->startOfMonth();
            if ($mCarbon->isFuture() && $mCarbon->month !== now()->month) {
                continue;
            }
            $row = $calc->hitung($user, $mCarbon);
            if ($row['totalHadir'] > 0 || $row['realisasi'] > 0) {
                $riwayat[] = [
                    'id' => $row['periode'],
                    'periode' => $row['periodeLabel'],
                    'periodeKode' => $row['periode'],
                    'target' => $row['target'],
                    'realisasi' => $row['realisasi'],
                    'capaian' => "{$row['kinerjaPersen']}%",
                    'tukin' => $row['skor'] !== null ? "{$row['skor']}%" : '—',
                    'detail' => $row,
                ];
            }
        }

        return response()->json([
            'ringkasan' => $ringkasan,
            'realisasiList' => $realisasiList,
            'riwayat' => array_reverse($riwayat),
        ]);
    }

    public function rekap(Request $request): JsonResponse
    {
        $bulan = $request->filled('bulan')
            ? Carbon::createFromFormat('Y-m', $request->string('bulan'))->startOfMonth()
            : now()->startOfMonth();

        $query = User::with('jabatan')
            ->whereIn('role', ['pamong', 'lurah'])
            ->where('is_aktif', true);

        if ($request->filled('jabatan')) {
            $jabatan = strtolower($request->string('jabatan'));
            $query->whereHas('jabatan', fn ($j) => $j->whereRaw('LOWER(kode_standar) = ? OR LOWER(nama_lokal) LIKE ?', [$jabatan, "%{$jabatan}%"]));
        }

        if ($request->filled('search')) {
            $q = '%'.strtolower($request->string('search')).'%';
            $query->whereRaw('LOWER(name) LIKE ?', [$q]);
        }

        $users = $query->orderBy('name')->get();
        $calc = new KinerjaCalculator;
        $rows = $calc->hitungBanyak($users, $bulan);

        $lurah = User::where('role', 'lurah')->where('is_aktif', true)->first();
        $evaluasiLurah = null;
        if ($lurah) {
            $pamongUsers = User::with('jabatan')->where('role', 'pamong')->where('is_aktif', true)->get();
            $pamongKinerja = $calc->hitungBanyak($pamongUsers, $bulan);
            $rataPamong = $pamongKinerja->count() > 0 ? round($pamongKinerja->avg('kinerjaPersen'), 1) : 0;
            $lurahStats = $calc->hitung($lurah, $bulan);
            $presensiLurah = $lurahStats['presensiPersen'] ?? 0;

            $pamongDiberiFeedback = Feedback::where('lurah_id', $lurah->id)
                ->where('periode', $bulan->format('Y-m'))
                ->with('penerima')
                ->get()
                ->pluck('penerima')
                ->flatten()
                ->pluck('id')
                ->unique()
                ->count();
            $feedbackPersen = $pamongUsers->count() > 0
                ? min(100, round($pamongDiberiFeedback / $pamongUsers->count() * 100, 1))
                : 0;

            $evaluasiLurah = [
                'nama' => $lurah->name,
                'jabatan' => $lurah->jabatan?->nama_lokal ?? 'Lurah',
                'skor' => round(0.30 * $presensiLurah + 0.65 * $rataPamong + 0.05 * $feedbackPersen, 1),
                'presensiLurahPersen' => $presensiLurah,
                'rataRataKinerjaPamong' => $rataPamong,
                'feedbackPersen' => $feedbackPersen,
            ];
        }

        return response()->json([
            'periode' => $bulan->format('Y-m'),
            'periodeLabel' => $bulan->copy()->locale('id')->translatedFormat('F Y'),
            'data' => $rows,
            'evaluasiLurah' => $evaluasiLurah,
        ]);
    }

    public function tukin(Request $request): JsonResponse
    {
        $bulan = $request->filled('bulan')
            ? Carbon::createFromFormat('Y-m', $request->string('bulan'))->startOfMonth()
            : now()->startOfMonth();

        $pengaturan = PengaturanSistem::aktif();
        $query = User::with('jabatan')
            ->whereIn('role', ['pamong', 'lurah'])
            ->where('is_aktif', true);

        if ($request->filled('jabatan')) {
            $jabatan = strtolower($request->string('jabatan'));
            $query->whereHas('jabatan', fn ($j) => $j->whereRaw('LOWER(kode_standar) = ? OR LOWER(nama_lokal) LIKE ?', [$jabatan, "%{$jabatan}%"]));
        }

        if ($request->filled('search')) {
            $q = '%'.strtolower($request->string('search')).'%';
            $query->whereRaw('LOWER(name) LIKE ?', [$q]);
        }

        $users = $query->orderBy('name')->get();
        $rows = (new KinerjaCalculator($pengaturan))->hitungBanyak($users, $bulan);

        return response()->json([
            'periode' => $bulan->format('Y-m'),
            'periodeLabel' => $bulan->copy()->locale('id')->translatedFormat('F Y'),
            'konfigurasi' => $pengaturan ? [
                'bobot_presensi' => $pengaturan->bobot_presensi,
                'bobot_kinerja' => $pengaturan->bobot_kinerja,
                'tukin_tiers' => $pengaturan->tiers(),
            ] : null,
            'data' => $rows,
        ]);
    }

    public function detail(Request $request, User $user): JsonResponse
    {
        $auth = $request->user();
        if (! $auth->isRole('admin', 'lurah') && $auth->id !== $user->id) {
            return response()->json(['message' => 'Anda tidak memiliki akses melihat detail kinerja aparatur ini.'], 403);
        }

        $bulan = $request->filled('bulan')
            ? Carbon::createFromFormat('Y-m', $request->string('bulan'))->startOfMonth()
            : now()->startOfMonth();

        $summary = (new KinerjaCalculator)->hitung($user, $bulan);

        $kegiatan = Kegiatan::where('user_id', $user->id)
            ->whereBetween('tanggal', [$bulan->toDateString(), $bulan->copy()->endOfMonth()->toDateString()])
            ->where('status', 'terkirim')
            ->orderByDesc('tanggal')
            ->get()
            ->map(fn (Kegiatan $k) => [
                'id' => $k->id,
                'tgl' => Carbon::parse($k->tanggal)->locale('id')->translatedFormat('d F Y'),
                'nama' => $k->nama,
                'lokasi' => $k->lokasi,
                'deskripsi' => $k->deskripsi,
                'output' => $k->output,
                'bukti' => $k->bukti_nama ?? '—',
                'buktiUrl' => $k->bukti ? Storage::disk('public')->url($k->bukti) : null,
                'status' => $k->verifikasi === 'disetujui' ? 'Disetujui' : ($k->verifikasi === 'ditolak' ? 'Ditolak' : 'Selesai'),
                'verifikasi' => $k->verifikasi,
            ])
            ->values();

        return response()->json([
            'ringkasan' => $summary,
            'kegiatan' => $kegiatan,
        ]);
    }
}
