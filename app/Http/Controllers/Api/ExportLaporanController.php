<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\LaporanHarian;
use App\Models\PengaturanSistem;
use App\Models\Presensi;
use App\Models\TukinBulanan;
use App\Models\User;
use App\Services\TukinCalculatorService;
use Carbon\Carbon;
use Illuminate\Http\Request;

class ExportLaporanController extends Controller
{
    public function tukin(Request $request)
    {
        $request->validate([
            'bulan' => 'sometimes|date_format:Y-m',
            'format' => 'sometimes|in:csv,excel',
        ]);

        $bulan = $request->input('bulan', now()->format('Y-m'));
        $format = $request->input('format', 'csv');

        $headers = [
            'No',
            'Nama Pegawai',
            'Peran',
            'Jabatan',
            'Padukuhan',
            'Hari Kerja',
            'Hadir',
            'Izin Diakui',
            'Presensi (%)',
            'Target Kegiatan',
            'Realisasi Kegiatan',
            'Kinerja (%)',
            'Feedback Lurah',
            'Laporan Intervensi',
            'Skor Akhir (%)',
            'Tier TUKIN (%)',
            'Pagu TUKIN (Rp)',
            'Nominal TUKIN Cair (Rp)',
            'Status Data',
        ];

        $lockedRecords = TukinBulanan::with('user:id,name,padukuhan')
            ->where('bulan', $bulan)
            ->orderByRaw("FIELD(role_saat_hitung, 'lurah', 'pamong')")
            ->get();

        $rows = [];

        if ($lockedRecords->isNotEmpty()) {
            foreach ($lockedRecords as $idx => $t) {
                $rows[] = [
                    $idx + 1,
                    $t->user?->name ?? '-',
                    strtoupper($t->role_saat_hitung),
                    $t->jabatan_nama ?? '-',
                    $t->user?->padukuhan ?? '-',
                    (int) $t->hari_kerja,
                    (int) $t->jumlah_hadir,
                    (int) $t->jumlah_izin_diakui,
                    (float) $t->persentase_presensi,
                    $t->target_kegiatan !== null ? (int) $t->target_kegiatan : '-',
                    $t->realisasi_kegiatan !== null ? (int) $t->realisasi_kegiatan : '-',
                    (float) $t->persentase_kinerja,
                    $t->jumlah_feedback_lurah !== null ? (int) $t->jumlah_feedback_lurah : '-',
                    $t->sudah_laporan_intervensi === null ? '-' : ($t->sudah_laporan_intervensi ? 'Sudah' : 'Belum'),
                    (float) $t->skor_akhir,
                    (int) $t->persentase_tukin,
                    (int) $t->pagu_tukin,
                    (int) $t->nominal_tukin,
                    'Final Terkunci',
                ];
            }
        } else {
            $estimasi = TukinCalculatorService::hitungBulanan($bulan);
            foreach ($estimasi['data'] as $idx => $row) {
                $rows[] = [
                    $idx + 1,
                    $row['nama'],
                    strtoupper($row['role']),
                    $row['jabatan'] ?? '-',
                    $row['padukuhan'] ?? '-',
                    (int) $row['hari_kerja'],
                    (int) $row['jumlah_hadir'],
                    (int) $row['jumlah_izin_diakui'],
                    (float) $row['persentase_presensi'],
                    $row['target_kegiatan'] !== null ? (int) $row['target_kegiatan'] : '-',
                    $row['realisasi_kegiatan'] !== null ? (int) $row['realisasi_kegiatan'] : '-',
                    (float) $row['persentase_kinerja'],
                    $row['jumlah_feedback_lurah'] !== null ? (int) $row['jumlah_feedback_lurah'] : '-',
                    $row['sudah_laporan_intervensi'] === null ? '-' : ($row['sudah_laporan_intervensi'] ? 'Sudah' : 'Belum'),
                    (float) $row['skor_akhir'],
                    (int) $row['persentase_tukin'],
                    (int) $row['pagu_tukin'],
                    (int) $row['nominal_tukin'],
                    'Estimasi (Belum Dikunci)',
                ];
            }
        }

        return $this->downloadResponse("rekap_tukin_{$bulan}", $format, $headers, $rows);
    }

    public function presensi(Request $request)
    {
        $request->validate([
            'bulan' => 'sometimes|date_format:Y-m',
            'format' => 'sometimes|in:csv,excel',
        ]);

        $bulan = $request->input('bulan', now()->format('Y-m'));
        $format = $request->input('format', 'csv');

        $awal = Carbon::parse($bulan . '-01')->startOfMonth();
        $akhir = $awal->copy()->endOfMonth();

        $hariKerja = 0;
        for ($d = $awal->copy(); $d->lte($akhir); $d->addDay()) {
            if ($d->isWeekday()) {
                $hariKerja++;
            }
        }

        $pengaturan = PengaturanSistem::first();
        $batasIzin = $pengaturan ? (int) $pengaturan->batas_izin_sakit_per_bulan : 5;

        $pegawai = User::with('jabatan')
            ->whereIn('role', ['lurah', 'pamong'])
            ->orderByRaw("FIELD(role, 'lurah', 'pamong')")
            ->orderBy('name')
            ->get();

        $presensiBulan = Presensi::whereBetween('date', [$awal->toDateString(), $akhir->toDateString()])
            ->whereIn('user_id', $pegawai->pluck('id'))
            ->get()
            ->groupBy('user_id');

        $headers = [
            'No',
            'Nama Pegawai',
            'Peran',
            'Jabatan',
            'Padukuhan',
            'Hari Kerja',
            'Hadir Kantor',
            'Tugas Luar',
            'Izin',
            'Terlambat',
            'Pulang Awal',
            'Kehadiran (%)',
        ];

        $rows = [];
        foreach ($pegawai as $idx => $u) {
            $records = $presensiBulan->get($u->id, collect());
            $hadirKantor = $records->where('type', 'datang')->count();
            $tugasLuar = $records->where('type', 'tugas_luar')->count();
            $izin = $records->where('type', 'izin')->count();
            $terlambat = $records->where('is_terlambat', true)->count();
            $pulangAwal = $records->where('type', 'pulang')->where('is_auto_generated', false)->count();
            $izinDiakui = min($izin, $batasIzin);
            $hariEfektif = min($hariKerja, $hadirKantor + $tugasLuar + $izinDiakui);
            $persenHadir = $hariKerja > 0 ? round(($hariEfektif / $hariKerja) * 100, 2) : 0.0;

            $rows[] = [
                $idx + 1,
                $u->name,
                strtoupper($u->role),
                $u->role === 'lurah' ? 'Lurah' : ($u->jabatan?->nama_lokal ?? '-'),
                $u->padukuhan ?? '-',
                $hariKerja,
                $hadirKantor,
                $tugasLuar,
                $izin,
                $terlambat,
                $pulangAwal,
                $persenHadir,
            ];
        }

        return $this->downloadResponse("rekap_presensi_{$bulan}", $format, $headers, $rows);
    }

    public function laporanHarian(Request $request)
    {
        $request->validate([
            'bulan' => 'sometimes|date_format:Y-m',
            'user_id' => 'sometimes|integer|exists:users,id',
            'format' => 'sometimes|in:csv,excel',
        ]);

        $bulan = $request->input('bulan', now()->format('Y-m'));
        $format = $request->input('format', 'csv');

        $awal = Carbon::parse($bulan . '-01')->startOfMonth();
        $akhir = $awal->copy()->endOfMonth();

        $query = LaporanHarian::with('user.jabatan')
            ->whereBetween('date', [$awal->toDateString(), $akhir->toDateString()])
            ->orderBy('date')
            ->orderBy('id');

        if ($request->filled('user_id')) {
            $query->where('user_id', $request->integer('user_id'));
        }

        $headers = [
            'No',
            'Tanggal',
            'Nama Pegawai',
            'Jabatan',
            'Realisasi Kegiatan',
            'Luar Jam Kerja',
            'Lampiran Bukti',
        ];

        $rows = [];
        foreach ($query->get() as $idx => $l) {
            $rows[] = [
                $idx + 1,
                $l->date->toDateString(),
                $l->user?->name ?? '-',
                $l->user?->role === 'lurah' ? 'Lurah' : ($l->user?->jabatan?->nama_lokal ?? '-'),
                $l->realisasi_kegiatan,
                $l->is_luar_jam_kerja ? 'Ya' : 'Tidak',
                $l->bukti_path ? 'Ada' : 'Tidak Ada',
            ];
        }

        return $this->downloadResponse("laporan_harian_{$bulan}", $format, $headers, $rows);
    }

    private function downloadResponse(string $baseFilename, string $format, array $headers, array $rows)
    {
        if ($format === 'excel') {
            $filename = "{$baseFilename}.xls";

            return response()->streamDownload(function () use ($headers, $rows) {
                echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
                echo '<?mso-application progid="Excel.Sheet"?>' . "\n";
                echo '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" '
                    . 'xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">' . "\n";
                echo '<Styles><Style ss:ID="Header"><Font ss:Bold="1"/></Style></Styles>' . "\n";
                echo '<Worksheet ss:Name="Laporan"><Table>' . "\n";

                echo '<Row>';
                foreach ($headers as $h) {
                    $escaped = htmlspecialchars((string) $h, ENT_XML1 | ENT_QUOTES, 'UTF-8');
                    echo "<Cell ss:StyleID=\"Header\"><Data ss:Type=\"String\">{$escaped}</Data></Cell>";
                }
                echo "</Row>\n";

                foreach ($rows as $row) {
                    echo '<Row>';
                    foreach ($row as $cell) {
                        if (is_int($cell) || is_float($cell)) {
                            echo "<Cell><Data ss:Type=\"Number\">{$cell}</Data></Cell>";
                        } else {
                            $escaped = htmlspecialchars((string) $cell, ENT_XML1 | ENT_QUOTES, 'UTF-8');
                            echo "<Cell><Data ss:Type=\"String\">{$escaped}</Data></Cell>";
                        }
                    }
                    echo "</Row>\n";
                }

                echo "</Table></Worksheet></Workbook>";
            }, $filename, [
                'Content-Type' => 'application/vnd.ms-excel; charset=UTF-8',
            ]);
        }

        $filename = "{$baseFilename}.csv";

        return response()->streamDownload(function () use ($headers, $rows) {
            $out = fopen('php://output', 'w');
            // UTF-8 BOM agar Excel membuka karakter & kolom secara rapi
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, $headers);
            foreach ($rows as $row) {
                fputcsv($out, $row);
            }
            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }
}