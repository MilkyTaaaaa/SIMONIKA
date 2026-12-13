import { ENDPOINTS } from '../config/api.js';
import { request } from './apiClient.js';
import { presensiService } from './presensiService.js';
import { feedbackService } from './feedbackService.js';
import { kinerjaService } from './kinerjaService.js';
import { parseKegiatanPayload } from './kegiatanService.js';
import { todayIso } from '../utils/format.js';

export const dashboardService = {
  async getDashboard(role) {
    const today = todayIso();
    const bulan = today.slice(0, 7);

    if (role === 'admin') {
      const [usersRes, todayRes, monRes, pengRes] = await Promise.all([
        request(ENDPOINTS.master.users),
        request(ENDPOINTS.presensi.list, { params: { date_from: today, date_to: today, per_page: 100 } }),
        request(ENDPOINTS.monitoring, { params: { bulan } }).catch(() => null),
        request(ENDPOINTS.pengaturan).catch((err) => ({ __error: err })),
      ]);

      const pengaturanFailed = Boolean(pengRes?.__error || !pengRes);
      const bobotPresensi = !pengaturanFailed && pengRes.bobot_presensi !== undefined && pengRes.bobot_presensi !== null
        ? Number(pengRes.bobot_presensi)
        : null;
      const bobotKinerja = !pengaturanFailed && pengRes.bobot_kinerja !== undefined && pengRes.bobot_kinerja !== null
        ? Number(pengRes.bobot_kinerja)
        : null;

      const aparatur = (usersRes?.data ?? []).filter((u) => u.role === 'pamong' || u.role === 'lurah');
      const todayRows = todayRes?.data ?? [];
      const tepatWaktu = todayRows.filter((r) => r.type === 'datang' && !r.is_terlambat).length;
      const terlambat = todayRows.filter((r) => r.type === 'datang' && r.is_terlambat).length;
      const izin = todayRows.filter((r) => r.type === 'izin').length;
      const tugasLuar = todayRows.filter((r) => r.type === 'tugas_luar').length;

      const monRows = monRes?.data ?? [];
      const totalTarget = monRows.reduce((s, r) => s + (r.target_kegiatan ?? 0), 0);
      const totalRealisasi = monRows.reduce((s, r) => s + (r.realisasi_kegiatan ?? 0), 0);
      const capaianPersen = totalTarget > 0 ? Math.min(100, Math.round((totalRealisasi / totalTarget) * 1000) / 10) : 0;

      return {
        role: 'admin',
        pengaturan: pengaturanFailed ? null : pengRes,
        pengaturanError: pengaturanFailed ? (pengRes?.__error || new Error('Gagal memuat konfigurasi bobot TUKIN')) : null,
        statistik: {
          totalAparatur: aparatur.length,
          hadirHariIni: tepatWaktu + terlambat + tugasLuar,
          tepatWaktu,
          terlambat,
          izin,
          tugasLuar,
          totalTarget,
          totalRealisasi,
          capaianPersen,
          periodeLabel: new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(new Date()),
          bobotPresensi,
          bobotKinerja,
        },
      };
    }

    if (role === 'lurah') {
      const [hariIniRes, todayPresensiRes, monRes, tukinRes, fbRes, pengRes] = await Promise.all([
        request(ENDPOINTS.presensi.hariIni),
        request(ENDPOINTS.presensi.list, { params: { date_from: today, date_to: today, per_page: 100 } }).catch(() => ({ data: [] })),
        request(ENDPOINTS.monitoring, { params: { bulan } }),
        request(ENDPOINTS.tukin.preview, { params: { bulan } }).catch(() => null),
        request(ENDPOINTS.feedback, { params: { bulan } }).catch(() => ({ jumlah_bulan_ini: 0, data: [] })),
        request(ENDPOINTS.pengaturan).catch(() => null),
      ]);

      const hariIniRows = hariIniRes?.data ?? [];
      const todayRows = todayPresensiRes?.data ?? [];
      const terlambat = todayRows.filter((r) => r.type === 'datang' && Boolean(r.is_terlambat)).length;
      const hadirTotal = hariIniRows.filter((r) => r.status === 'Hadir di Kantor').length;
      const hadir = todayRows.length > 0
        ? todayRows.filter((r) => r.type === 'datang' && !r.is_terlambat).length
        : Math.max(0, hadirTotal - terlambat);
      const tugasLuar = hariIniRows.filter((r) => r.status === 'Tugas Luar').length;
      const izin = hariIniRows.filter((r) => r.status === 'Izin').length;

      const monRows = monRes?.data ?? [];
      const totalTarget = monRows.reduce((s, r) => s + (r.target_kegiatan ?? 0), 0);
      const totalRealisasi = monRows.reduce((s, r) => s + (r.realisasi_kegiatan ?? 0), 0);
      const rataRataCapaian = monRes?.ringkasan?.rata_rata_kinerja ?? 0;

      const lurahRow = (tukinRes?.data ?? []).find((r) => r.role === 'lurah');
      const feedbackProgress = await feedbackService.getLurahFeedbackProgress({
        bulan,
        pengRes,
        tukinRes,
        fbRes,
      });

      return {
        role: 'lurah',
        pengaturan: pengRes,
        rekapHariIni: {
          totalAparatur: hariIniRows.length || (monRes?.ringkasan?.total_pamong ?? 0),
          hadir,
          terlambat,
          izin,
          tugasLuar,
        },
        ringkasanKinerja: {
          totalTarget,
          totalRealisasi,
          rataRataCapaian,
        },
        pamongList: monRows.map((p) => ({
          userId: p.user_id,
          name: p.nama,
          jabatan: p.jabatan || 'Pamong',
          target: p.target_kegiatan ?? 0,
          realisasi: p.realisasi_kegiatan ?? 0,
          capaian: `${p.persentase_kinerja ?? 0}%`,
        })),
        evaluasiLurah: {
          skor: lurahRow?.skor_akhir ?? 0,
          presensiLurahPersen: lurahRow?.persentase_presensi ?? 0,
          rataRataKinerjaPamong: rataRataCapaian,
          feedbackPersen: feedbackProgress.persen,
        },
        feedbackBulanIni: feedbackProgress,
      };
    }

    // Pamong
    const [todayState, summary, peerRes, lapRes, fbRes, pengRes, kinerjaSaya] = await Promise.all([
      presensiService.getMyToday(),
      presensiService.getMySummary({ bulan }),
      presensiService.getPeerStatus().catch(() => ({ items: [] })),
      request(ENDPOINTS.laporanHarian.list, { params: { bulan, per_page: 5 } }).catch(() => ({ data: [] })),
      request(ENDPOINTS.feedback, { params: { bulan } }).catch(() => ({ data: [] })),
      request(ENDPOINTS.pengaturan).catch(() => null),
      kinerjaService.getSaya({ bulan }).catch(() => null),
    ]);

    const agendaList = (lapRes?.data ?? []).map((k) => {
      const d = k.date ? new Date(`${k.date}T00:00:00`) : new Date();
      const defaultKat = k.kategori || (k.is_luar_jam_kerja ? 'Kegiatan Luar Jam Kerja' : 'Laporan Harian');
      const parsed = parseKegiatanPayload(
        k.realisasi_kegiatan || k.nama,
        defaultKat,
        k.judul_kegiatan || k.judul || null,
        k.deskripsi || null
      );
      const hasSeparateDesc = parsed.deskripsi && parsed.deskripsi.trim() !== parsed.judul.trim();
      return {
        id: k.id,
        day: String(d.getDate()).padStart(2, '0'),
        month: new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(d),
        tanggalLengkap: new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'long', year: 'numeric' }).format(d),
        title: parsed.judul || 'Tanpa Judul',
        kategori: parsed.kategori,
        deskripsi: parsed.deskripsi || parsed.judul || '—',
        desc: hasSeparateDesc ? parsed.deskripsi : parsed.kategori,
        status: k.status || 'terkirim',
      };
    });

    const rekanList = (peerRes?.items ?? []).slice(0, 6).map((p) => {
      const parts = String(p.nama || '').trim().split(/\s+/);
      const initials = `${parts[0]?.[0] || ''}${parts[1]?.[0] || ''}`.toUpperCase() || 'AP';
      return {
        id: p.id,
        initials,
        name: p.nama,
        role: p.jabatan,
        timeStatus: `${p.jamDatang || '—'} • ${p.statusLabel}`,
        agenda: p.agenda || p.lokasi || '—',
      };
    });

    const feedbackTerbaru = (fbRes?.data ?? []).slice(0, 3).map((f) => ({
      id: f.id,
      catatan: f.catatan,
      tanggal: f.created_at ? new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(f.created_at)) : '—',
      author: f.nama_lurah || 'Lurah',
    }));

    return {
      role: 'pamong',
      pengaturan: pengRes,
      presensiHariIni: todayState.datang || todayState.tugasLuar || todayState.izin
        ? {
            jenis: todayState.datang ? 'hadir' : todayState.tugasLuar ? 'tugas_luar' : 'izin',
            statusLabel: todayState.statusLabel,
            jamMasuk: todayState.datang?.waktu || null,
            jamPulang: todayState.pulang?.waktu || null,
          }
        : null,
      kinerja: {
        totalHadir: summary.totalHadir,
        hariKerja: summary.totalHariKerja,
        izin: summary.izin,
        target: kinerjaSaya?.ringkasan?.target ?? 0,
        realisasi: kinerjaSaya?.ringkasan?.realisasiLive ?? kinerjaSaya?.ringkasan?.realisasi ?? 0,
        realisasiTukin: kinerjaSaya?.ringkasan?.realisasiTukin ?? kinerjaSaya?.ringkasan?.realisasi ?? 0,
        capaianPersen: kinerjaSaya?.ringkasan?.kinerjaPersenLive ?? kinerjaSaya?.ringkasan?.kinerjaPersen ?? 0,
        isLocked: Boolean(kinerjaSaya?.ringkasan?.isLocked),
        isSnapshotOutdated: Boolean(kinerjaSaya?.ringkasan?.isSnapshotOutdated),
        lockedAt: kinerjaSaya?.ringkasan?.lockedAt || null,
        periodeLabel: kinerjaSaya?.ringkasan?.periodeLabel || summary.periodeLabel,
      },
      agendaList,
      rekanList,
      feedbackTerbaru,
    };
  },
};
