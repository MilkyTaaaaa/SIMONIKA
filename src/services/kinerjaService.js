import { ENDPOINTS } from '../config/api.js';
import { request } from './apiClient.js';
import { todayIso } from '../utils/format.js';
import { parseKegiatanPayload } from './kegiatanService.js';

const monthLabelId = (ym) => {
  if (!ym) return '—';
  const [y, m] = ym.split('-');
  const d = new Date(Number(y), Number(m) - 1, 1);
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(d);
};

export const kinerjaService = {
  async getSaya(params = {}) {
    const nowIso = todayIso();
    const currentYear = nowIso.slice(0, 4);
    const currentMonthNum = nowIso.slice(5, 7);
    const tahun = String(params.tahun || (params.bulan ? params.bulan.slice(0, 4) : currentYear));
    const bulan = params.bulan || (tahun === currentYear ? `${tahun}-${currentMonthNum}` : `${tahun}-12`);

    const [me, rekapRes, laporanRes, tukinRes, pengRes] = await Promise.all([
      request(ENDPOINTS.auth.me),
      request(ENDPOINTS.presensi.rekap, { params: { bulan } }),
      request(ENDPOINTS.laporanHarian.list, { params: { bulan, per_page: 100 } }),
      request(ENDPOINTS.tukin.index, { params: { bulan } }).catch(() => null),
      request(ENDPOINTS.pengaturan).catch(() => null),
    ]);

    const tukinRows = Array.isArray(tukinRes?.data) ? tukinRes.data : [];
    const myTukin = tukinRows.find((t) => Number(t.user_id) === Number(me?.id)) || tukinRows[0] || null;
    const pRow = (rekapRes?.data ?? []).find((r) => Number(r.user_id) === Number(me?.id)) || (rekapRes?.data ?? [])[0] || {};

    const validLaporan = (laporanRes?.data ?? []).filter(
      (l) => l.status !== 'draft' && l.verifikasi !== 'ditolak'
    );
    const target = Number(
      myTukin?.target_kegiatan
      ?? me?.target_kegiatan
      ?? me?.jabatan?.beban_kerja_minimal_bulanan
      ?? 0
    );
    const realisasiLive = validLaporan.length;
    const realisasiTukin = myTukin?.realisasi_kegiatan !== undefined && myTukin?.realisasi_kegiatan !== null
      ? Number(myTukin.realisasi_kegiatan)
      : realisasiLive;
    const realisasi = realisasiTukin;
    const presensiPersen = Number(myTukin?.persentase_presensi ?? pRow.persentase_kehadiran ?? 0);
    const kinerjaPersenLive = target > 0 ? Math.min(100, Math.round((realisasiLive / target) * 100)) : 0;
    const kinerjaPersen = myTukin?.persentase_kinerja !== undefined && myTukin?.persentase_kinerja !== null
      ? Number(myTukin.persentase_kinerja)
      : kinerjaPersenLive;

    // Resolve dynamic bobot: prefer pengaturan / tukinRes.konfigurasi; if unavailable (403), infer from backend skor_akhir when possible
    let bobotPresensi = tukinRes?.konfigurasi?.bobot_presensi ?? pengRes?.bobot_presensi ?? null;
    let bobotKinerja = tukinRes?.konfigurasi?.bobot_kinerja ?? pengRes?.bobot_kinerja ?? null;
    if ((bobotPresensi === null || bobotKinerja === null) && myTukin?.skor_akhir !== undefined && myTukin?.skor_akhir !== null) {
      const skorBe = Number(myTukin.skor_akhir);
      if (presensiPersen === 0 && kinerjaPersen > 0) {
        const inferredK = Math.round((skorBe / kinerjaPersen) * 100);
        if (inferredK >= 0 && inferredK <= 100) {
          bobotKinerja = inferredK;
          bobotPresensi = 100 - inferredK;
        }
      } else if (kinerjaPersen === 0 && presensiPersen > 0) {
        const inferredP = Math.round((skorBe / presensiPersen) * 100);
        if (inferredP >= 0 && inferredP <= 100) {
          bobotPresensi = inferredP;
          bobotKinerja = 100 - inferredP;
        }
      } else if (presensiPersen !== kinerjaPersen) {
        const inferredP = Math.round(((skorBe - kinerjaPersen) / (presensiPersen - kinerjaPersen)) * 100);
        if (inferredP >= 0 && inferredP <= 100) {
          bobotPresensi = inferredP;
          bobotKinerja = 100 - inferredP;
        }
      }
    }
    const effectiveBobotPresensi = bobotPresensi !== null ? Number(bobotPresensi) : null;
    const effectiveBobotKinerja = bobotKinerja !== null ? Number(bobotKinerja) : null;

    const kontribusiPresensi = effectiveBobotPresensi !== null
      ? Math.round(presensiPersen * (effectiveBobotPresensi / 100) * 100) / 100
      : null;
    const kontribusiKinerja = effectiveBobotKinerja !== null
      ? Math.round(kinerjaPersen * (effectiveBobotKinerja / 100) * 100) / 100
      : null;
    const skor = myTukin?.skor_akhir !== undefined && myTukin?.skor_akhir !== null
      ? Number(myTukin.skor_akhir)
      : (kontribusiPresensi !== null && kontribusiKinerja !== null
        ? Math.round((kontribusiPresensi + kontribusiKinerja) * 100) / 100
        : null);

    const isLocked = tukinRes?.status === 'final_terkunci' || Boolean(tukinRes?.is_locked);
    const lockedAt = myTukin?.locked_at || null;
    const isSnapshotOutdated = Boolean(isLocked && myTukin && realisasiTukin !== realisasiLive);

    const ringkasan = {
      userId: me?.id,
      nama: me?.name,
      jabatan: me?.jabatan?.nama_lokal || me?.role,
      periode: bulan,
      periodeLabel: monthLabelId(bulan),
      hariKerja: myTukin?.hari_kerja ?? rekapRes?.hari_kerja ?? pRow.hari_kerja_efektif ?? 0,
      hadir: pRow.hadir_kantor ?? 0,
      izin: pRow.izin ?? 0,
      tugasLuar: pRow.tugas_luar ?? 0,
      totalHadir: myTukin?.jumlah_hadir ?? pRow.jumlah_hadir ?? 0,
      presensiPersen,
      target,
      realisasi,
      realisasiLive,
      realisasiTukin,
      kinerjaPersen,
      kinerjaPersenLive,
      bobotPresensi: effectiveBobotPresensi,
      bobotKinerja: effectiveBobotKinerja,
      kontribusiPresensi,
      kontribusiKinerja,
      skor,
      tukinPersen: myTukin?.persentase_tukin ?? null,
      paguTukin: myTukin?.pagu_tukin ?? me?.pagu_tukin ?? null,
      nominalTukin: myTukin?.nominal_tukin ?? null,
      isLocked,
      lockedAt,
      isSnapshotOutdated,
      statusPenguncian: isLocked ? 'Terkunci (Final)' : 'Estimasi (Belum Dikunci)',
      kategori: skor !== null
        ? (skor >= 90 ? 'Maksimal' : skor >= 81 ? 'Baik Sekali' : skor >= 70 ? 'Standar' : skor >= 61 ? 'Cukup' : 'Evaluasi')
        : '—',
    };

    const filteredTukinRows = tukinRows.filter((t) => {
      const rowBulan = t.bulan || tukinRes?.bulan || bulan;
      return String(rowBulan).startsWith(tahun);
    });

    const riwayat = filteredTukinRows.length > 0
      ? filteredTukinRows.map((t) => {
          const rowBulan = t.bulan || tukinRes?.bulan || bulan;
          const rowPresensi = Number(t.persentase_presensi ?? presensiPersen);
          const rowKinerja = Number(t.persentase_kinerja ?? kinerjaPersen);
          const rowSkor = t.skor_akhir !== undefined && t.skor_akhir !== null ? Number(t.skor_akhir) : skor;
          return {
            id: t.id || rowBulan,
            periode: monthLabelId(rowBulan),
            periodeKode: rowBulan,
            target: t.target_kegiatan ?? target,
            realisasi: t.realisasi_kegiatan ?? realisasi,
            capaian: `${rowKinerja}%`,
            tukin: rowSkor !== null ? `${rowSkor}%` : '—',
            nominalTukin: t.nominal_tukin ?? null,
            detail: {
              target: t.target_kegiatan ?? target,
              realisasi: t.realisasi_kegiatan ?? realisasi,
              presensiPersen: rowPresensi,
              kinerjaPersen: rowKinerja,
              bobotPresensi: effectiveBobotPresensi,
              bobotKinerja: effectiveBobotKinerja,
              kontribusiPresensi: effectiveBobotPresensi !== null ? Math.round(rowPresensi * (effectiveBobotPresensi / 100) * 100) / 100 : null,
              kontribusiKinerja: effectiveBobotKinerja !== null ? Math.round(rowKinerja * (effectiveBobotKinerja / 100) * 100) / 100 : null,
              paguTukin: t.pagu_tukin ?? ringkasan.paguTukin,
              nominalTukin: t.nominal_tukin ?? ringkasan.nominalTukin,
              tukinPersen: t.persentase_tukin ?? ringkasan.tukinPersen,
              kategori: rowSkor !== null
                ? (rowSkor >= 90 ? 'Maksimal' : rowSkor >= 81 ? 'Baik Sekali' : rowSkor >= 70 ? 'Standar' : rowSkor >= 61 ? 'Cukup' : 'Evaluasi')
                : null,
            },
          };
        })
      : (ringkasan.totalHadir > 0 || ringkasan.realisasi > 0 ? [{
          id: bulan,
          periode: ringkasan.periodeLabel,
          periodeKode: bulan,
          target,
          realisasi,
          capaian: `${kinerjaPersen}%`,
          tukin: skor !== null ? `${skor}%` : '—',
          nominalTukin: ringkasan.nominalTukin,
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
    const [res, pengaturan, lockedRes] = await Promise.all([
      request(ENDPOINTS.tukin.preview, { params: { bulan } }),
      request(ENDPOINTS.pengaturan).catch(() => null),
      request(ENDPOINTS.tukin.index, { params: { bulan } }).catch(() => null),
    ]);

    const lockedRows = Array.isArray(lockedRes?.data) ? lockedRes.data : [];
    const lockedMap = new Map(lockedRows.map((r) => [Number(r.user_id), r]));
    const lockedAt = lockedRows.find((r) => r.locked_at)?.locked_at || null;
    const isLocked = Boolean(res?.is_locked || lockedRes?.status === 'final_terkunci');
    const hasLockedSnapshotData = lockedRows.length > 0;
    const hasStaleSnapshot = Boolean(
      isLocked && hasLockedSnapshotData && (res?.data ?? []).some((liveRow) => {
        const snap = lockedMap.get(Number(liveRow.user_id));
        if (!snap) return true;
        if (Number(snap.realisasi_kegiatan ?? 0) !== Number(liveRow.realisasi_kegiatan ?? 0)) return true;
        if (Number(snap.jumlah_hadir ?? 0) !== Number(liveRow.jumlah_hadir ?? 0)) return true;
        const hasFeedbackField = snap.jumlah_feedback_lurah !== undefined || liveRow.jumlah_feedback_lurah !== undefined;
        if (hasFeedbackField && Number(snap.jumlah_feedback_lurah ?? 0) !== Number(liveRow.jumlah_feedback_lurah ?? 0)) {
          return true;
        }
        return false;
      })
    );

    const defaultTiers = [
      { min: 90, max: 100, persen: 100, kategori: 'Maksimal' },
      { min: 81, max: 89, persen: 90, kategori: 'Baik Sekali' },
      { min: 70, max: 80, persen: 80, kategori: 'Standar' },
      { min: 61, max: 69, persen: 40, kategori: 'Cukup' },
      { min: 0, max: 60, persen: 10, kategori: 'Evaluasi' },
    ];

    const bobotPresensi = Number(res?.konfigurasi?.bobot_presensi ?? pengaturan?.bobot_presensi ?? 30);
    const bobotKinerja = Number(res?.konfigurasi?.bobot_kinerja ?? pengaturan?.bobot_kinerja ?? 70);
    const minFeedbackLurah = Number(
      pengaturan?.min_feedback_lurah_per_bulan
      ?? res?.target_minimal_feedback_lurah
      ?? res?.konfigurasi?.min_feedback_lurah_per_bulan
      ?? 5
    );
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
      isLocked,
      lockedAt,
      hasStaleSnapshot,
      konfigurasi: {
        bobot_presensi: bobotPresensi,
        bobot_kinerja: bobotKinerja,
        min_feedback_lurah_per_bulan: minFeedbackLurah,
        tukin_tiers: tukinTiers,
      },
      data: rows,
    };
  },

  lockTukin: (bulan) => request(ENDPOINTS.tukin.lock, { method: 'POST', body: { bulan } }),
  unlockTukin: (bulan) => request(ENDPOINTS.tukin.unlock, { method: 'DELETE', params: { bulan } }),

  async getDetail(userId, params = {}) {
    const bulan = params.bulan || todayIso().slice(0, 7);
    const lapRes = await request(ENDPOINTS.laporanHarian.list, {
      params: { user_id: userId, bulan, per_page: 100 },
    });

    const kegiatan = (lapRes?.data ?? []).map((k) => {
      const defaultKat = k.kategori || (k.is_luar_jam_kerja ? 'Kegiatan Malam / Luar Jam' : 'Laporan Harian');
      const parsed = parseKegiatanPayload(
        k.realisasi_kegiatan || k.nama,
        defaultKat,
        k.judul_kegiatan || k.judul || null,
        k.deskripsi || null
      );
      const verif = k.verifikasi || 'menunggu';
      const statusRaw = k.status || 'terkirim';
      const statusLabel = statusRaw === 'draft'
        ? 'Draft'
        : verif === 'ditolak'
          ? 'Ditolak'
          : 'Tercatat';
      const buktiNama = k.bukti_nama
        || (k.bukti_path ? String(k.bukti_path).split('/').pop() : null)
        || (k.bukti_url ? `Lampiran Bukti Kegiatan #${k.id}` : null);
      const buktiUkuran = k.bukti_ukuran || k.bukti_size || null;
      return {
        id: k.id,
        tgl: k.date ? new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'long', year: 'numeric' }).format(new Date(`${k.date}T00:00:00`)) : '—',
        nama: parsed.judul,
        judul: parsed.judul,
        kategori: parsed.kategori,
        rencana: parsed.judul,
        deskripsi: parsed.deskripsi,
        bukti: k.bukti_url ? (buktiNama || 'Bukti Terlampir') : '—',
        buktiNama,
        buktiUkuran,
        buktiUrl: k.bukti_url || null,
        status: statusLabel,
        statusRaw,
        verifikasi: verif,
        catatanVerifikasi: k.catatan_verifikasi || null,
      };
    });

    return {
      rencanaBulanan: null,
      kegiatan,
    };
  },
};
