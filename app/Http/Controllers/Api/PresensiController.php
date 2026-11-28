<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Kegiatan;
use App\Models\Presensi;
use App\Models\User;
use App\Services\KinerjaCalculator;
use App\Services\PresensiRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;

class PresensiController extends Controller
{
    public function myToday(Request $request): JsonResponse
    {
        $today = now()->toDateString();
        $row = Presensi::where('user_id', $request->user()->id)
            ->whereDate('tanggal', $today)
            ->first();

        if (! $row) {
            return response()->json([
                'datang' => null,
                'pulang' => null,
                'tugasLuar' => null,
                'izin' => null,
                'statusLabel' => null,
            ]);
        }

        return response()->json([
            'id' => $row->id,
            'datang' => $row->jenis === 'hadir' && $row->jam_masuk ? [
                'waktu' => substr($row->jam_masuk, 0, 5),
                'status' => $row->status_masuk,
            ] : null,
            'pulang' => $row->jam_pulang ? [
                'waktu' => substr($row->jam_pulang, 0, 5),
                'pulangAwal' => $row->pulang_awal,
            ] : null,
            'tugasLuar' => $row->jenis === 'tugas_luar' ? [
                'lokasi' => $row->lokasi_tugas,
                'status' => $row->verifikasi,
            ] : null,
            'izin' => in_array($row->jenis, ['izin', 'sakit', 'cuti'], true) ? [
                'jenis' => $row->jenis,
                'status' => $row->verifikasi,
            ] : null,
            'statusLabel' => $row->statusLabel(),
        ]);
    }

    public function mySummary(Request $request): JsonResponse
    {
        $bulan = $request->filled('bulan')
            ? Carbon::createFromFormat('Y-m', $request->string('bulan'))->startOfMonth()
            : now()->startOfMonth();

        $calc = (new KinerjaCalculator)->hitung($request->user(), $bulan);

        $terlambatTerakhir = Presensi::where('user_id', $request->user()->id)
            ->whereBetween('tanggal', [$bulan->toDateString(), $bulan->copy()->endOfMonth()->toDateString()])
            ->where('jenis', 'hadir')
            ->where('status_masuk', 'terlambat')
            ->orderByDesc('tanggal')
            ->first();

        return response()->json([
            'periode' => $calc['periode'],
            'periodeLabel' => $calc['periodeLabel'],
            'totalHariKerja' => $calc['hariKerja'],
            'totalHadir' => $calc['totalHadir'],
            'tepatWaktu' => $calc['tepatWaktu'],
            'terlambat' => $calc['terlambat'],
            'izin' => $calc['izin'],
            'tugasLuar' => $calc['tugasLuar'],
            'catatanTerlambat' => $terlambatTerakhir
                ? substr((string) $terlambatTerakhir->jam_masuk, 0, 5).' WIB pada '.Carbon::parse($terlambatTerakhir->tanggal)->locale('id')->translatedFormat('d M')
                : null,
        ]);
    }

    public function myHistory(Request $request): JsonResponse
    {
        $perPage = min(100, max(1, $request->integer('perPage', 20)));
        $paginator = Presensi::where('user_id', $request->user()->id)
            ->orderByDesc('tanggal')
            ->orderByDesc('id')
            ->paginate($perPage);

        $items = $paginator->getCollection()->map(fn (Presensi $p) => $this->formatHistoryRow($p))->values();

        return response()->json([
            'items' => $items,
            'total' => $paginator->total(),
            'page' => $paginator->currentPage(),
            'perPage' => $paginator->perPage(),
        ]);
    }

    public function izinQuota(Request $request): JsonResponse
    {
        $rules = PresensiRules::fromDatabase();
        $max = (int) $rules->pengaturan->batas_izin_sakit_per_bulan;
        $terpakai = Presensi::where('user_id', $request->user()->id)
            ->whereBetween('tanggal', [now()->startOfMonth()->toDateString(), now()->endOfMonth()->toDateString()])
            ->whereIn('jenis', ['izin', 'sakit', 'cuti'])
            ->count();

        return response()->json([
            'maksimalPerBulan' => $max,
            'terpakai' => $terpakai,
            'sisa' => max(0, $max - $terpakai),
        ]);
    }

    public function masuk(Request $request): JsonResponse
    {
        $rules = PresensiRules::fromDatabase();
        $maxKb = (int) $rules->pengaturan->max_ukuran_file_mb * 1024;

        $validated = $request->validate([
            'latitude' => 'required|numeric|between:-90,90',
            'longitude' => 'required|numeric|between:-180,180',
            'foto' => "nullable|file|mimes:jpg,jpeg,png,webp|max:{$maxKb}",
        ]);

        $now = now();
        $today = $now->toDateString();
        $existing = Presensi::where('user_id', $request->user()->id)->whereDate('tanggal', $today)->first();
        if ($existing) {
            return response()->json(['message' => 'Anda sudah melakukan presensi atau pengajuan hari ini.'], 422);
        }

        $jarak = $rules->jarakKeKantor((float) $validated['latitude'], (float) $validated['longitude']);
        if (! $rules->dalamRadius($jarak)) {
            return response()->json([
                'message' => "Lokasi Anda berada di luar radius kantor ({$jarak}m dari maksimal {$rules->pengaturan->radius_meter}m).",
            ], 422);
        }

        $fotoPath = $this->storeUpload($request->file('foto'), 'presensi/foto');
        $statusMasuk = $rules->statusMasuk($now);

        $presensi = Presensi::create([
            'user_id' => $request->user()->id,
            'tanggal' => $today,
            'jenis' => 'hadir',
            'status_masuk' => $statusMasuk,
            'jam_masuk' => $now->format('H:i:s'),
            'latitude_masuk' => $validated['latitude'],
            'longitude_masuk' => $validated['longitude'],
            'jarak_masuk_meter' => $jarak,
            'foto_masuk' => $fotoPath,
            'verifikasi' => 'disetujui',
        ]);

        return response()->json([
            'message' => 'Presensi datang berhasil dicatat pada pukul '.$now->format('H:i').' WIB.',
            'data' => $this->formatHistoryRow($presensi),
        ], 201);
    }

    public function pulang(Request $request): JsonResponse
    {
        $rules = PresensiRules::fromDatabase();
        $maxKb = (int) $rules->pengaturan->max_ukuran_file_mb * 1024;

        $validated = $request->validate([
            'latitude' => 'required|numeric|between:-90,90',
            'longitude' => 'required|numeric|between:-180,180',
            'alasanPulangAwal' => 'nullable|string|max:500',
            'foto' => "nullable|file|mimes:jpg,jpeg,png,webp|max:{$maxKb}",
        ]);

        $now = now();
        $presensi = Presensi::where('user_id', $request->user()->id)
            ->whereDate('tanggal', $now->toDateString())
            ->first();

        if (! $presensi || ! in_array($presensi->jenis, ['hadir', 'tugas_luar'], true)) {
            return response()->json(['message' => 'Anda belum melakukan presensi datang hari ini.'], 422);
        }

        if ($presensi->jam_pulang) {
            return response()->json(['message' => 'Anda sudah melakukan presensi pulang hari ini.'], 422);
        }

        $jarak = $rules->jarakKeKantor((float) $validated['latitude'], (float) $validated['longitude']);
        if (! $rules->dalamRadius($jarak)) {
            return response()->json([
                'message' => "Lokasi Anda berada di luar radius kantor ({$jarak}m dari maksimal {$rules->pengaturan->radius_meter}m).",
            ], 422);
        }

        $pulangAwal = $rules->isPulangAwal($now);
        if ($pulangAwal && empty(trim((string) ($validated['alasanPulangAwal'] ?? '')))) {
            return response()->json(['message' => 'Alasan pulang awal wajib diisi sebelum jam pulang resmi.'], 422);
        }

        $fotoPath = $this->storeUpload($request->file('foto'), 'presensi/foto');

        $presensi->update([
            'jam_pulang' => $now->format('H:i:s'),
            'latitude_pulang' => $validated['latitude'],
            'longitude_pulang' => $validated['longitude'],
            'jarak_pulang_meter' => $jarak,
            'foto_pulang' => $fotoPath,
            'pulang_awal' => $pulangAwal,
            'alasan_pulang_awal' => $pulangAwal ? trim((string) $validated['alasanPulangAwal']) : null,
        ]);

        return response()->json([
            'message' => 'Presensi pulang berhasil dicatat pada pukul '.$now->format('H:i').' WIB.',
            'data' => $this->formatHistoryRow($presensi->fresh()),
        ]);
    }

    public function tugasLuar(Request $request): JsonResponse
    {
        $rules = PresensiRules::fromDatabase();
        $maxKb = (int) $rules->pengaturan->max_ukuran_file_mb * 1024;

        $request->merge([
            'lokasi' => $request->input('lokasi') ?? $request->input('instansi'),
        ]);

        $validated = $request->validate([
            'lokasi' => 'required|string|max:255',
            'keterangan' => 'required|string|max:1000',
            'nomorSpt' => 'nullable|string|max:100',
            'lampiran' => "nullable|file|mimes:pdf,jpg,jpeg,png|max:{$maxKb}",
            'dokumen' => "nullable|file|mimes:pdf,jpg,jpeg,png|max:{$maxKb}",
            'foto' => "nullable|file|mimes:jpg,jpeg,png,webp|max:{$maxKb}",
        ]);

        $now = now();
        $today = $now->toDateString();
        $existing = Presensi::where('user_id', $request->user()->id)->whereDate('tanggal', $today)->first();
        if ($existing) {
            return response()->json(['message' => 'Anda sudah memiliki catatan presensi hari ini.'], 422);
        }

        $file = $request->file('lampiran') ?? $request->file('dokumen') ?? $request->file('foto');
        $path = $this->storeUpload($file, 'presensi/lampiran');
        $keterangan = ! empty($validated['nomorSpt'])
            ? "[SPT: {$validated['nomorSpt']}] {$validated['keterangan']}"
            : $validated['keterangan'];

        $presensi = Presensi::create([
            'user_id' => $request->user()->id,
            'tanggal' => $today,
            'jenis' => 'tugas_luar',
            'jam_masuk' => $now->format('H:i:s'),
            'lokasi_tugas' => $validated['lokasi'],
            'keterangan' => $keterangan,
            'lampiran' => $path,
            'lampiran_nama' => $file?->getClientOriginalName(),
            'verifikasi' => 'disetujui',
        ]);

        return response()->json([
            'message' => 'Presensi tugas luar berhasil dicatat.',
            'data' => $this->formatHistoryRow($presensi),
        ], 201);
    }

    public function izin(Request $request): JsonResponse
    {
        $rules = PresensiRules::fromDatabase();
        $maxKb = (int) $rules->pengaturan->max_ukuran_file_mb * 1024;

        $request->merge([
            'keterangan' => $request->input('keterangan') ?? $request->input('alasan'),
        ]);

        $validated = $request->validate([
            'jenis' => 'required|in:izin,sakit,cuti',
            'keterangan' => 'required|string|max:1000',
            'tanggal' => 'nullable|date',
            'tanggalMulai' => 'nullable|date',
            'tanggalSelesai' => 'nullable|date|after_or_equal:tanggalMulai',
            'lampiran' => "nullable|file|mimes:pdf,jpg,jpeg,png|max:{$maxKb}",
        ]);

        $mulai = Carbon::parse($validated['tanggalMulai'] ?? $validated['tanggal'] ?? now()->toDateString())->startOfDay();
        $selesai = Carbon::parse($validated['tanggalSelesai'] ?? $mulai->toDateString())->startOfDay();

        $dates = [];
        for ($d = $mulai->copy(); $d->lessThanOrEqualTo($selesai); $d->addDay()) {
            $dates[] = $d->toDateString();
        }

        $existing = Presensi::where('user_id', $request->user()->id)->whereIn('tanggal', $dates)->first();
        if ($existing) {
            return response()->json(['message' => 'Sudah ada catatan presensi atau izin pada rentang tanggal tersebut.'], 422);
        }

        $terpakai = Presensi::where('user_id', $request->user()->id)
            ->whereBetween('tanggal', [$mulai->copy()->startOfMonth()->toDateString(), $mulai->copy()->endOfMonth()->toDateString()])
            ->whereIn('jenis', ['izin', 'sakit', 'cuti'])
            ->count();

        $batas = (int) $rules->pengaturan->batas_izin_sakit_per_bulan;
        if ($terpakai + count($dates) > $batas) {
            return response()->json(['message' => 'Kuota pengajuan izin/sakit/cuti bulan ini tidak mencukupi (tersisa '.max(0, $batas - $terpakai)." dari {$batas} hari)."], 422);
        }

        $file = $request->file('lampiran');
        $path = $this->storeUpload($file, 'presensi/lampiran');

        $created = null;
        foreach ($dates as $tgl) {
            $created = Presensi::create([
                'user_id' => $request->user()->id,
                'tanggal' => $tgl,
                'jenis' => $validated['jenis'],
                'keterangan' => $validated['keterangan'],
                'lampiran' => $path,
                'lampiran_nama' => $file?->getClientOriginalName(),
                'verifikasi' => 'disetujui',
            ]);
        }

        return response()->json([
            'message' => 'Pengajuan '.$validated['jenis'].' berhasil dikirim.',
            'data' => $this->formatHistoryRow($created),
        ], 201);
    }

    public function peerStatus(Request $request): JsonResponse
    {
        $today = now()->toDateString();
        $rows = Presensi::with('user.jabatan')
            ->whereDate('tanggal', $today)
            ->where('user_id', '!=', $request->user()->id)
            ->whereHas('user', fn ($q) => $q->where('role', 'pamong'))
            ->orderBy('jam_masuk')
            ->get();

        $agendaByUser = Kegiatan::whereDate('tanggal', $today)
            ->whereIn('user_id', $rows->pluck('user_id'))
            ->get()
            ->keyBy('user_id');

        $items = $rows->map(function (Presensi $p) use ($agendaByUser) {
            $status = $p->jenis === 'hadir' ? 'hadir' : $p->jenis;
            $agenda = $agendaByUser->get($p->user_id);

            return [
                'id' => $p->id,
                'userId' => $p->user_id,
                'nama' => $p->user?->name,
                'jabatan' => $p->user?->jabatan?->nama_lokal ?? 'Aparatur',
                'status' => $status,
                'statusLabel' => $p->statusLabel(),
                'jamDatang' => $p->jam_masuk ? substr($p->jam_masuk, 0, 5).' WIB' : null,
                'lokasi' => $p->lokasi_tugas ?: ($p->jenis === 'hadir' ? 'Balai Kalurahan Hargomulyo' : null),
                'agenda' => $agenda?->nama ?? $p->keterangan,
            ];
        })->values();

        return response()->json(['items' => $items]);
    }

    public function monitoringSummary(Request $request): JsonResponse
    {
        $tanggal = $request->filled('tanggal')
            ? Carbon::parse($request->string('tanggal'))->toDateString()
            : now()->toDateString();

        $rows = Presensi::whereDate('tanggal', $tanggal)->get();
        $totalAparatur = User::whereIn('role', ['pamong', 'lurah'])->where('is_aktif', true)->count();

        return response()->json([
            'tanggal' => $tanggal,
            'totalAparatur' => $totalAparatur,
            'tepatWaktu' => $rows->where('jenis', 'hadir')->where('status_masuk', 'tepat_waktu')->count(),
            'terlambat' => $rows->where('jenis', 'hadir')->where('status_masuk', 'terlambat')->count(),
            'tugasLuar' => $rows->where('jenis', 'tugas_luar')->count(),
            'izinSakitCuti' => $rows->whereIn('jenis', ['izin', 'sakit', 'cuti'])->count(),
        ]);
    }

    public function monitoringList(Request $request): JsonResponse
    {
        $tanggal = $request->filled('tanggal')
            ? Carbon::parse($request->string('tanggal'))->toDateString()
            : now()->toDateString();

        $query = Presensi::with('user.jabatan')
            ->whereDate('tanggal', $tanggal);

        if ($request->filled('search')) {
            $q = '%'.strtolower($request->string('search')).'%';
            $query->whereHas('user', fn ($u) => $u->whereRaw('LOWER(name) LIKE ?', [$q]));
        }

        if ($request->filled('jabatan')) {
            $jabatan = strtolower($request->string('jabatan'));
            $query->whereHas('user.jabatan', fn ($j) => $j->whereRaw('LOWER(kode_standar) = ? OR LOWER(nama_lokal) LIKE ?', [$jabatan, "%{$jabatan}%"]));
        }

        if ($request->filled('status')) {
            $status = $request->string('status')->toString();
            if (in_array($status, ['tepat_waktu', 'terlambat'], true)) {
                $query->where('jenis', 'hadir')->where('status_masuk', $status);
            } elseif ($status === 'izin') {
                $query->whereIn('jenis', ['izin', 'sakit', 'cuti']);
            } else {
                $query->where('jenis', $status);
            }
        }

        $perPage = min(100, max(1, $request->integer('perPage', 20)));
        $paginator = $query->orderBy('jam_masuk')->paginate($perPage);
        $totalAparatur = User::whereIn('role', ['pamong', 'lurah'])->where('is_aktif', true)->count();

        $items = $paginator->getCollection()->map(fn (Presensi $p) => $this->formatMonitoringRow($p))->values();

        return response()->json([
            'items' => $items,
            'total' => $paginator->total(),
            'page' => $paginator->currentPage(),
            'perPage' => $paginator->perPage(),
            'totalAparatur' => $totalAparatur,
            'tanggal' => $tanggal,
        ]);
    }

    public function show(Request $request, Presensi $presensi): JsonResponse
    {
        $user = $request->user();
        if (! $user->isRole('admin') && $presensi->user_id !== $user->id) {
            return response()->json(['message' => 'Anda tidak memiliki akses melihat detail presensi ini.'], 403);
        }

        $presensi->load('user.jabatan');

        return response()->json($this->formatMonitoringRow($presensi));
    }

    private function storeUpload(?UploadedFile $file, string $dir): ?string
    {
        if (! $file) {
            return null;
        }

        return $file->store($dir, 'public');
    }

    /**
     * @return array<string, mixed>
     */
    private function formatHistoryRow(Presensi $p): array
    {
        $tanggalLabel = Carbon::parse($p->tanggal)->locale('id')->translatedFormat('l, d M Y');
        $lampiranUrl = $p->lampiran ? Storage::disk('public')->url($p->lampiran) : null;
        $fotoMasukUrl = $p->foto_masuk ? Storage::disk('public')->url($p->foto_masuk) : null;

        return [
            'id' => $p->id,
            'tanggalIso' => $p->tanggal?->format('Y-m-d'),
            'tanggal' => $tanggalLabel,
            'jamMasuk' => $p->jam_masuk ? substr($p->jam_masuk, 0, 5).' WIB' : '--:-- WIB',
            'jamPulang' => $p->jam_pulang ? substr($p->jam_pulang, 0, 5).' WIB' : '--:-- WIB',
            'jenis' => $p->jenis,
            'jenisLabel' => Presensi::JENIS_LABEL[$p->jenis] ?? $p->jenis,
            'status' => $p->statusKode(),
            'statusLabel' => $p->statusLabel(),
            'lampiran' => [
                'label' => $p->foto_masuk ? 'Swafoto Wajah' : ($p->lampiran_nama ?: ($p->keterangan ? 'Alasan' : '—')),
                'url' => $lampiranUrl ?: $fotoMasukUrl,
            ],
            'verifikasi' => ucfirst($p->verifikasi),
            'lokasi' => $p->lokasi_tugas ?: ($p->jenis === 'hadir' ? 'Balai Kalurahan Hargomulyo' : '—'),
            'validasiGps' => $p->jarak_masuk_meter !== null ? "Radius {$p->jarak_masuk_meter}m • Geofence Valid" : '—',
            'detail' => $p->alasan_pulang_awal ?: $p->keterangan,
            'foto' => $fotoMasukUrl,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function formatMonitoringRow(Presensi $p): array
    {
        $base = $this->formatHistoryRow($p);

        return array_merge($base, [
            'userId' => $p->user_id,
            'nama' => $p->user?->name ?? '—',
            'jabatan' => $p->user?->jabatan?->nama_lokal ?? ($p->user?->role ? ucfirst($p->user->role) : '—'),
            'jenisPresensi' => $base['jenisLabel'],
            'metode' => $base['lampiran']['label'],
            'alasan' => $base['detail'],
        ]);
    }
}
