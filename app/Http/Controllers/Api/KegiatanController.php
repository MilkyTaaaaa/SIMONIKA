<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Kegiatan;
use App\Models\PengaturanSistem;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;

class KegiatanController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = Kegiatan::with('user.jabatan');

        if (! $user->isRole('admin', 'lurah') || $request->string('scope')->toString() === 'saya') {
            $query->where('user_id', $user->id);
        } elseif ($request->filled('user_id')) {
            $query->where('user_id', $request->integer('user_id'));
        }

        if ($request->filled('bulan')) {
            $bulan = Carbon::createFromFormat('Y-m', $request->string('bulan'));
            $query->whereBetween('tanggal', [$bulan->copy()->startOfMonth()->toDateString(), $bulan->copy()->endOfMonth()->toDateString()]);
        }

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }

        if ($request->filled('verifikasi')) {
            $query->where('verifikasi', $request->string('verifikasi'));
        }

        if ($request->filled('jabatan')) {
            $jabatan = strtolower($request->string('jabatan'));
            $query->whereHas('user.jabatan', fn ($j) => $j->whereRaw('LOWER(kode_standar) = ? OR LOWER(nama_lokal) LIKE ?', [$jabatan, "%{$jabatan}%"]));
        }

        if ($request->filled('search')) {
            $q = '%'.strtolower($request->string('search')).'%';
            $query->where(function ($sub) use ($q) {
                $sub->whereRaw('LOWER(nama) LIKE ?', [$q])
                    ->orWhereRaw('LOWER(kategori) LIKE ?', [$q])
                    ->orWhereHas('user', fn ($u) => $u->whereRaw('LOWER(name) LIKE ?', [$q]));
            });
        }

        $items = $query->orderByDesc('tanggal')->orderByDesc('id')->get()
            ->map(fn (Kegiatan $k) => $this->formatRow($k))
            ->values();

        return response()->json(['data' => $items]);
    }

    public function store(Request $request): JsonResponse
    {
        $maxMb = (int) (PengaturanSistem::aktif()?->max_ukuran_file_mb ?? 5);
        $maxKb = $maxMb * 1024;

        $validated = $request->validate([
            'tanggal' => 'required|date',
            'nama' => 'required|string|max:255',
            'lokasi' => 'nullable|string|max:255',
            'kategori' => 'nullable|string|max:100',
            'deskripsi' => 'nullable|string',
            'output' => 'nullable|string|max:255',
            'kendala' => 'nullable|string',
            'is_malam' => 'sometimes|boolean',
            'status' => 'sometimes|in:draft,terkirim',
            'bukti' => "nullable|file|mimes:pdf,jpg,jpeg,png,doc,docx|max:{$maxKb}",
        ]);

        $file = $request->file('bukti');
        $path = $file ? $file->store('kegiatan/bukti', 'public') : null;
        $status = $validated['status'] ?? 'draft';

        $kegiatan = Kegiatan::create([
            'user_id' => $request->user()->id,
            'tanggal' => $validated['tanggal'],
            'nama' => $validated['nama'],
            'lokasi' => $validated['lokasi'] ?? null,
            'kategori' => $validated['kategori'] ?? null,
            'deskripsi' => $validated['deskripsi'] ?? null,
            'output' => $validated['output'] ?? null,
            'kendala' => $validated['kendala'] ?? null,
            'bukti' => $path,
            'bukti_nama' => $file?->getClientOriginalName(),
            'bukti_ukuran' => $file?->getSize(),
            'is_malam' => (bool) ($validated['is_malam'] ?? false),
            'status' => $status,
            'dikirim_at' => $status === 'terkirim' ? now() : null,
            'verifikasi' => 'menunggu',
        ]);

        return response()->json([
            'message' => $status === 'terkirim' ? 'Kegiatan berhasil dikirim.' : 'Draft kegiatan berhasil disimpan.',
            'data' => $this->formatRow($kegiatan->load('user.jabatan')),
        ], 201);
    }

    public function update(Request $request, Kegiatan $kegiatan): JsonResponse
    {
        if ($kegiatan->user_id !== $request->user()->id && ! $request->user()->isRole('admin')) {
            return response()->json(['message' => 'Anda tidak memiliki izin mengubah kegiatan ini.'], 403);
        }

        if ($kegiatan->verifikasi === 'disetujui') {
            return response()->json(['message' => 'Kegiatan yang sudah disetujui Lurah tidak dapat diubah.'], 422);
        }

        $maxMb = (int) (PengaturanSistem::aktif()?->max_ukuran_file_mb ?? 5);
        $maxKb = $maxMb * 1024;

        $validated = $request->validate([
            'tanggal' => 'sometimes|date',
            'nama' => 'sometimes|string|max:255',
            'lokasi' => 'nullable|string|max:255',
            'kategori' => 'nullable|string|max:100',
            'deskripsi' => 'nullable|string',
            'output' => 'nullable|string|max:255',
            'kendala' => 'nullable|string',
            'is_malam' => 'sometimes|boolean',
            'status' => 'sometimes|in:draft,terkirim',
            'bukti' => "nullable|file|mimes:pdf,jpg,jpeg,png,doc,docx|max:{$maxKb}",
        ]);

        $file = $request->file('bukti');
        if ($file) {
            $validated['bukti'] = $file->store('kegiatan/bukti', 'public');
            $validated['bukti_nama'] = $file->getClientOriginalName();
            $validated['bukti_ukuran'] = $file->getSize();
        }

        if (($validated['status'] ?? null) === 'terkirim' && ! $kegiatan->dikirim_at) {
            $validated['dikirim_at'] = now();
        }

        $kegiatan->update($validated);

        return response()->json([
            'message' => 'Kegiatan berhasil diperbarui.',
            'data' => $this->formatRow($kegiatan->fresh()->load('user.jabatan')),
        ]);
    }

    public function destroy(Request $request, Kegiatan $kegiatan): JsonResponse
    {
        if ($kegiatan->user_id !== $request->user()->id && ! $request->user()->isRole('admin')) {
            return response()->json(['message' => 'Anda tidak memiliki izin menghapus kegiatan ini.'], 403);
        }

        if ($kegiatan->verifikasi === 'disetujui') {
            return response()->json(['message' => 'Kegiatan yang sudah disetujui Lurah tidak dapat dihapus.'], 422);
        }

        $kegiatan->delete();

        return response()->json(['message' => 'Kegiatan berhasil dihapus.']);
    }

    public function kirim(Request $request, Kegiatan $kegiatan): JsonResponse
    {
        if ($kegiatan->user_id !== $request->user()->id) {
            return response()->json(['message' => 'Anda tidak memiliki izin mengirim kegiatan ini.'], 403);
        }

        $kegiatan->update([
            'status' => 'terkirim',
            'dikirim_at' => $kegiatan->dikirim_at ?? now(),
        ]);

        return response()->json([
            'message' => 'Kegiatan berhasil dikirim.',
            'data' => $this->formatRow($kegiatan->fresh()->load('user.jabatan')),
        ]);
    }

    public function verifikasi(Request $request, Kegiatan $kegiatan): JsonResponse
    {
        $validated = $request->validate([
            'verifikasi' => 'required|in:disetujui,ditolak',
            'catatan_verifikasi' => 'nullable|string|max:1000',
        ]);

        $kegiatan->update([
            'verifikasi' => $validated['verifikasi'],
            'catatan_verifikasi' => $validated['catatan_verifikasi'] ?? null,
            'diverifikasi_oleh' => $request->user()->id,
        ]);

        return response()->json([
            'message' => 'Status verifikasi kegiatan diperbarui.',
            'data' => $this->formatRow($kegiatan->fresh()->load('user.jabatan')),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function formatRow(Kegiatan $k): array
    {
        $sizeLabel = null;
        if ($k->bukti_ukuran) {
            $sizeLabel = $k->bukti_ukuran >= 1048576
                ? number_format($k->bukti_ukuran / 1048576, 1).' MB'
                : max(1, (int) round($k->bukti_ukuran / 1024)).' KB';
        }

        return [
            'id' => $k->id,
            'userId' => $k->user_id,
            'namaPegawai' => $k->user?->name ?? '—',
            'jabatan' => $k->user?->jabatan?->nama_lokal ?? ($k->user?->role ? ucfirst($k->user->role) : '—'),
            'tanggalIso' => $k->tanggal?->format('Y-m-d'),
            'tanggal' => $k->tanggal ? Carbon::parse($k->tanggal)->locale('id')->translatedFormat('d M Y') : '—',
            'nama' => $k->nama,
            'lokasi' => $k->lokasi ?? '',
            'kategori' => $k->kategori ?? '',
            'deskripsi' => $k->deskripsi ?? '',
            'output' => $k->output ?? '',
            'kendala' => $k->kendala ?? '',
            'bukti' => $k->bukti_nama ? ($sizeLabel ? "{$k->bukti_nama} ({$sizeLabel})" : $k->bukti_nama) : '—',
            'buktiUrl' => $k->bukti ? Storage::disk('public')->url($k->bukti) : null,
            'buktiNama' => $k->bukti_nama,
            'isMalam' => (bool) $k->is_malam,
            'status' => $k->status,
            'disetujui' => $k->verifikasi === 'disetujui',
            'verifikasi' => $k->verifikasi,
            'catatanVerifikasi' => $k->catatan_verifikasi,
        ];
    }
}
