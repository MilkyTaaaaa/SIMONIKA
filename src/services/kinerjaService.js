import { ENDPOINTS } from '../config/api.js';
import { request } from './apiClient.js';
import { todayIso } from '../utils/format.js';

const monthLabelId = (ym) => {
  if (!ym) return '—';
  const [y, m] = ym.split('-');
  const d = new Date(Number(y), Number(m) - 1, 1);
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(d);
};

export const kinerjaService = {
  async getSaya(params = {}) {
    const bulan = params.bulan || todayIso().slice(0, 7);
    const [me, rekapRes, laporanRes, tukinRes] = await Promise.all([
      request(ENDPOINTS.auth.me),
      request(ENDPOINTS.presensi.rekap, { params: { bulan } }),
      request(ENDPOINTS.laporanHarian.list, { params: { bulan, per_page: 100 } }),
      request(ENDPOINTS.tukin.index, { params: { bulan } }).catch(() => null),
    ]);

    const pRow = (rekapRes?.data ?? [])[0] || {};
    const target = Number(me?.jabatan?.beban_kerja_minimal_bulanan ?? 0);
    const realisasi = (laporanRes?.data ?? []).length;
    const presensiPersen = pRow.persentase_kehadiran ?? 0;
    const kinerjaPersen = target > 0 ? Math.min(100, Math.round((realisasi / target) * 100)) : 0;
    const kontribusiPresensi = Math.round(presensiPersen * 0.3 * 100) / 100;
    const kontribusiKinerja = Math.round(kinerjaPersen * 0.7 * 100) / 100;
    const skor = Math.round((kontribusiPresensi + kontribusiKinerja) * 100) / 100;

    const ringkasan = {
      userId: me?.id,
      nama: me?.name,
      jabatan: me?.jabatan?.nama_lokal || me?.role,
      periode: bulan,
      periodeLabel: monthLabelId(bulan),
      hariKerja: rekapRes?.hari_kerja ?? pRow.hari_kerja_efektif ?? 0,
      hadir: pRow.hadir_kantor ?? 0,
      izin: pRow.izin ?? 0,
      tugasLuar: pRow.tugas_luar ?? 0,
      totalHadir: pRow.jumlah_hadir ?? 0,
      presensiPersen,
      target,
      realisasi,
      kinerjaPersen,
      bobotPresensi: 30,
      bobotKinerja: 70,
      kontribusiPresensi,
      kontribusiKinerja,
      skor,
      kategori: skor >= 90 ? 'Maksimal' : skor >= 81 ? 'Baik Sekali' : skor >= 70 ? 'Standar' : skor >= 61 ? 'Cukup' : 'Evaluasi',
    };

    const tukinRows = Array.isArray(tukinRes?.data) ? tukinRes.data : [];
    const riwayat = tukinRows.length > 0
      ? tukinRows.map((t) => ({
          id: t.id || t.bulan,
          periode: monthLabelId(t.bulan),
          periodeKode: t.bulan,
          target: t.target_kegiatan ?? target,
          realisasi: t.realisasi_kegiatan ?? realisasi,
          capaian: `${t.persentase_kinerja ?? kinerjaPersen}%`,
          tukin: `${t.skor_akhir ?? skor}%`,
          detail: {
            target: t.target_kegiatan ?? target,
            realisasi: t.realisasi_kegiatan ?? realisasi,
            presensiPersen: t.persentase_presensi ?? presensiPersen,
            kinerjaPersen: t.persentase_kinerja ?? kinerjaPersen,
            bobotPresensi: 30,
            bobotKinerja: 70,
            kontribusiPresensi: Math.round((t.persentase_presensi ?? presensiPersen) * 0.3 * 100) / 100,
            kontribusiKinerja: Math.round((t.persentase_kinerja ?? kinerjaPersen) * 0.7 * 100) / 100,
          },
        }))
      : (ringkasan.totalHadir > 0 || ringkasan.realisasi > 0 ? [{
          id: bulan,
          periode: ringkasan.periodeLabel,
          periodeKode: bulan,
          target,
          realisasi,
          capaian: `${kinerjaPersen}%`,
          tukin: `${skor}%`,
          detail: ringkasan,
        }] : []);

    return { ringkasan, riwayat };
  },

  async getRekap(params = {}) {
    const bulan = params.bulan || todayIso().slice(0, 7);
    const [monRes, tukinRes] = await Promise.all([
      request(ENDPOINTS.monitoring, { params: { bulan } }),
      request(ENDPOINTS.tukin.preview, { params: { bulan } }).catch(() => null),
    ]);

    const rows = (monRes?.data ?? []).map((u) => ({
      userId: u.user_id,
      nama: u.nama,
      jabatan: u.jabatan || 'Pamong',
      padukuhan: u.padukuhan,
      target: u.target_kegiatan ?? 0,
      realisasi: u.realisasi_kegiatan ?? 0,
      kinerjaPersen: u.persentase_kinerja ?? 0,
      presensiPersen: u.persentase_kehadiran ?? 0,
      skor: u.skor_sementara ?? 0,
      kategori: (u.skor_sementara ?? 0) >= 85 ? 'Sangat Baik' : (u.skor_sementara ?? 0) >= 70 ? 'Baik' : 'Perlu Pembinaan',
      periodeLabel: monthLabelId(bulan),
    }));

    const lurahRow = (tukinRes?.data ?? []).find((r) => r.role === 'lurah');
    const evaluasiLurah = lurahRow ? {
      nama: lurahRow.nama,
      jabatan: lurahRow.jabatan || 'Lurah',
      skor: lurahRow.skor_akhir ?? 0,
      presensiLurahPersen: lurahRow.persentase_presensi ?? 0,
      rataRataKinerjaPamong: monRes?.ringkasan?.rata_rata_kinerja ?? 0,
      feedbackPersen: lurahRow.persentase_feedback_lurah ?? 0,
    } : null;

    return {
      periode: bulan,
      periodeLabel: monthLabelId(bulan),
      ringkasan: monRes?.ringkasan || null,
      data: rows,
      evaluasiLurah,
    };
  },

  async getTukin(params = {}) {
    const bulan = params.bulan || todayIso().slice(0, 7);
    const [res, pengaturan] = await Promise.all([
      request(ENDPOINTS.tukin.preview, { params: { bulan } }),
      request(ENDPOINTS.pengaturan).catch(() => null),
    ]);

    const defaultTiers = [
      { min: 90, max: 100, persen: 100, kategori: 'Maksimal' },
      { min: 81, max: 89, persen: 90, kategori: 'Baik Sekali' },
      { min: 70, max: 80, persen: 80, kategori: 'Standar' },
      { min: 61, max: 69, persen: 40, kategori: 'Cukup' },
      { min: 0, max: 60, persen: 10, kategori: 'Evaluasi' },
    ];

    const bobotPresensi = Number(res?.konfigurasi?.bobot_presensi ?? pengaturan?.bobot_presensi ?? 30);
    const bobotKinerja = Number(res?.konfigurasi?.bobot_kinerja ?? pengaturan?.bobot_kinerja ?? 70);
    const tukinTiers = Array.isArray(res?.konfigurasi?.tukin_tiers) && res.konfigurasi.tukin_tiers.length > 0
      ? res.konfigurasi.tukin_tiers
      : (Array.isArray(pengaturan?.tukin_tiers) && pengaturan.tukin_tiers.length > 0
          ? pengaturan.tukin_tiers
          : defaultTiers);

    const rows = (res?.data ?? []).map((r) => ({
      userId: r.user_id,
      nama: r.nama,
      role: r.role,
      jabatan: r.jabatan || (r.role === 'lurah' ? 'Lurah' : 'Pamong'),
      presensiPersen: r.persentase_presensi ?? 0,
      kontribusiPresensi: Math.round((r.persentase_presensi ?? 0) * (bobotPresensi / 100) * 100) / 100,
      kinerjaPersen: r.persentase_kinerja ?? 0,
      kontribusiKinerja: Math.round((r.persentase_kinerja ?? 0) * (bobotKinerja / 100) * 100) / 100,
      skor: r.skor_akhir ?? 0,
      tukinPersen: r.persentase_tukin ?? 0,
      paguTukin: r.pagu_tukin ?? 0,
      tukinNominal: r.nominal_tukin ?? 0,
      kategori: (r.skor_akhir ?? 0) >= 90 ? 'Maksimal' : (r.skor_akhir ?? 0) >= 81 ? 'Baik Sekali' : (r.skor_akhir ?? 0) >= 70 ? 'Standar' : (r.skor_akhir ?? 0) >= 61 ? 'Cukup' : 'Evaluasi',
    }));

    return {
      periode: res?.bulan || bulan,
      periodeLabel: monthLabelId(res?.bulan || bulan),
      isLocked: Boolean(res?.is_locked),
      konfigurasi: {
        bobot_presensi: bobotPresensi,
        bobot_kinerja: bobotKinerja,
        tukin_tiers: tukinTiers,
      },
      data: rows,
    };
  },

  lockTukin: (bulan) => request(ENDPOINTS.tukin.lock, { method: 'POST', body: { bulan } }),
  unlockTukin: (bulan) => request(ENDPOINTS.tukin.unlock, { method: 'DELETE', params: { bulan } }),

  async getDetail(userId, params = {}) {
    const bulan = params.bulan || todayIso().slice(0, 7);
    const [lapRes, renRes] = await Promise.all([
      request(ENDPOINTS.laporanHarian.list, { params: { user_id: userId, bulan, per_page: 100 } }),
      request(ENDPOINTS.rencanaBulanan, { params: { user_id: userId, bulan } }).catch(() => null),
    ]);

    const kegiatan = (lapRes?.data ?? []).map((k) => {
      const rawText = String(k.realisasi_kegiatan || k.nama || '').trim();
      const tagMatch = rawText.match(/^\[(Rencana Bulanan|Laporan Harian|Rencana Harian|Kegiatan Tambahan|Kegiatan Malam[^\]]*)\]\s*/i);
      const kategori = tagMatch ? tagMatch[1] : (k.kategori || (k.is_luar_jam_kerja ? 'Kegiatan Malam / Luar Jam' : 'Laporan Harian'));
      const cleanName = tagMatch ? (rawText.slice(tagMatch[0].length).trim() || rawText) : rawText;
      const verif = k.verifikasi || 'menunggu';
      const statusLabel = verif === 'disetujui' ? 'Disetujui' : verif === 'ditolak' ? 'Ditolak' : (k.status === 'draft' ? 'Draft' : 'Menunggu Verifikasi');
      return {
        id: k.id,
        tgl: k.date ? new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'long', year: 'numeric' }).format(new Date(`${k.date}T00:00:00`)) : '—',
        nama: cleanName,
        kategori,
        deskripsi: k.deskripsi || cleanName,
        bukti: k.bukti_url ? 'Bukti Terlampir' : '—',
        buktiUrl: k.bukti_url || null,
        status: statusLabel,
        verifikasi: verif,
        catatanVerifikasi: k.catatan_verifikasi || null,
      };
    });

    return {
      rencanaBulanan: renRes?.rencana_kegiatan || null,
      kegiatan,
    };
  },
};
