import { ENDPOINTS } from '../config/api.js';
import { request } from './apiClient.js';
import { todayIso } from '../utils/format.js';

const E = ENDPOINTS.presensi;

const toForm = (payload) => {
  const fd = new FormData();
  Object.entries(payload).forEach(([k, v]) => {
    if (v === undefined || v === null || v === '') return;
    if (v instanceof File) {
      fd.append(k, v, v.name);
    } else if (v instanceof Blob) {
      const ext = v.type === 'application/pdf' ? 'pdf' : v.type === 'image/png' ? 'png' : 'jpg';
      fd.append(k, v, `${k}.${ext}`);
    } else {
      fd.append(k, String(v));
    }
  });
  return fd;
};

const formatTanggalId = (iso) => {
  if (!iso) return '—';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long', day: '2-digit', month: 'short', year: 'numeric',
  }).format(d);
};

const monthLabelId = (ym) => {
  if (!ym) return '—';
  const [y, m] = ym.split('-');
  const d = new Date(Number(y), Number(m) - 1, 1);
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(d);
};

const resolveIzinSubType = (r) => {
  const t = String(r?.type || '').toLowerCase();
  const ket = String(r?.keterangan || '').trim();
  if (t === 'sakit' || /^\[SAKIT\]/i.test(ket)) return { jenis: 'sakit', label: 'Sakit' };
  if (t === 'cuti' || /^\[CUTI\]/i.test(ket)) return { jenis: 'cuti', label: 'Cuti' };
  return { jenis: 'izin', label: 'Izin' };
};

const groupPresensiRows = (rawRows = []) => {
  const map = new Map();
  for (const r of rawRows) {
    const key = `${r.user_id}_${r.date}`;
    const isIzinType = ['izin', 'sakit', 'cuti'].includes(r.type);
    const izinMeta = isIzinType ? resolveIzinSubType(r) : null;
    if (!map.has(key)) {
      map.set(key, {
        id: r.id,
        userId: r.user_id,
        nama: r.nama || '—',
        jabatan: r.jabatan || 'Aparatur',
        tanggalIso: r.date,
        tanggal: formatTanggalId(r.date),
        jamMasuk: '--:-- WIB',
        jamPulang: '--:-- WIB',
        jenis: isIzinType ? izinMeta.jenis : r.type,
        jenisLabel: r.type === 'datang' ? 'Hadir' : r.type === 'tugas_luar' ? 'Tugas Luar' : isIzinType ? izinMeta.label : r.type,
        status: r.is_terlambat ? 'terlambat' : (r.type === 'datang' ? 'tepat_waktu' : (isIzinType ? izinMeta.jenis : r.type)),
        statusLabel: r.type === 'datang' ? (r.is_terlambat ? 'Terlambat' : 'Tepat Waktu') : (r.type === 'tugas_luar' ? 'Tugas Luar' : (isIzinType ? izinMeta.label : r.type)),
        lampiran: {
          label: r.bukti_type === 'surat_tugas' ? 'Surat Tugas' : (r.bukti_type === 'selfie' ? 'Swafoto Wajah' : (r.keterangan ? 'Alasan' : '—')),
          url: r.bukti_url || null,
        },
        lokasi: r.type === 'datang' ? 'Balai Kalurahan Hargomulyo' : (r.keterangan || '—'),
        validasiGps: r.jarak_meter !== null && r.jarak_meter !== undefined
          ? `Radius ${r.jarak_meter}m • ${r.is_in_radius ? 'Geofence Valid' : 'Luar Radius'}`
          : '—',
        detail: r.keterangan || null,
        foto: r.bukti_url || null,
        _raw: r,
      });
    }
    const entry = map.get(key);
    if (r.type === 'pulang') {
      entry.jamPulang = r.time ? `${r.time.slice(0, 5)} WIB` : '--:-- WIB';
      if (r.keterangan && !entry.detail) entry.detail = r.keterangan;
    } else {
      entry.id = r.id;
      entry.jenis = isIzinType ? izinMeta.jenis : r.type;
      entry.jenisLabel = r.type === 'datang' ? 'Hadir' : r.type === 'tugas_luar' ? 'Tugas Luar' : isIzinType ? izinMeta.label : r.type;
      entry.status = r.is_terlambat ? 'terlambat' : (r.type === 'datang' ? 'tepat_waktu' : (isIzinType ? izinMeta.jenis : r.type));
      entry.statusLabel = r.type === 'datang' ? (r.is_terlambat ? 'Terlambat' : 'Tepat Waktu') : (r.type === 'tugas_luar' ? 'Tugas Luar' : (isIzinType ? izinMeta.label : r.type));
      entry.jamMasuk = r.time && !isIzinType ? `${r.time.slice(0, 5)} WIB` : '--:-- WIB';
      if (r.bukti_url) {
        entry.foto = r.bukti_url;
        entry.lampiran = {
          label: r.bukti_type === 'surat_tugas' ? 'Surat Tugas' : 'Swafoto Wajah',
          url: r.bukti_url,
        };
      }
      if (r.keterangan) entry.detail = r.keterangan;
    }
  }
  return Array.from(map.values());
};

const ensureUserId = async (userId) => {
  if (userId) return Number(userId);
  const me = await request(ENDPOINTS.auth.me);
  return me?.id ? Number(me.id) : null;
};

export const presensiService = {
  async getMyToday(userId) {
    const uid = await ensureUserId(userId);
    const today = todayIso();
    const res = await request(E.list, {
      params: { date_from: today, date_to: today, per_page: 20, ...(uid ? { user_id: uid } : {}) },
    });
    const rows = (res?.data ?? []).filter((r) => !uid || Number(r.user_id) === uid);
    const masuk = rows.find((r) => r.type === 'datang');
    const tugas = rows.find((r) => r.type === 'tugas_luar');
    const izin = rows.find((r) => ['izin', 'sakit', 'cuti'].includes(r.type));
    const pulang = rows.find((r) => r.type === 'pulang');

    const izinMeta = izin ? resolveIzinSubType(izin) : null;
    let statusLabel = null;
    if (masuk) statusLabel = masuk.is_terlambat ? 'Terlambat' : 'Tepat Waktu';
    else if (tugas) statusLabel = 'Tugas Luar';
    else if (izin) statusLabel = izinMeta.label;

    return {
      datang: masuk ? { waktu: masuk.time?.slice(0, 5), status: masuk.is_terlambat ? 'terlambat' : 'tepat_waktu' } : null,
      pulang: pulang ? { waktu: pulang.time?.slice(0, 5) } : null,
      tugasLuar: tugas ? { lokasi: tugas.keterangan, status: 'tercatat' } : null,
      izin: izin ? { jenis: izinMeta.jenis, label: izinMeta.label, status: 'tercatat' } : null,
      statusLabel,
    };
  },

  async getPeerStatus() {
    const res = await request(E.hariIni);
    const items = (res?.data ?? []).map((u) => ({
      id: u.user_id,
      userId: u.user_id,
      nama: u.nama,
      jabatan: u.jabatan || 'Pamong',
      status: u.status === 'Hadir di Kantor' ? 'hadir' : u.status === 'Tugas Luar' ? 'tugas_luar' : u.status === 'Izin' ? 'izin' : 'belum',
      statusLabel: u.status,
      jamDatang: u.jam_presensi ? `${u.jam_presensi.slice(0, 5)} WIB` : null,
      lokasi: u.lokasi_kegiatan || (u.status === 'Hadir di Kantor' ? 'Balai Kalurahan Hargomulyo' : null),
      agenda: u.agenda || null,
    }));
    return { items };
  },

  async getMySummary(params = {}) {
    const uid = await ensureUserId(params.userId);
    const bulan = params.bulan || todayIso().slice(0, 7);
    const res = await request(E.rekap, { params: { bulan, ...(uid ? { user_id: uid } : {}) } });
    const rows = res?.data ?? [];
    const row = (uid ? rows.find((r) => Number(r.user_id) === uid) : rows[0]) || {};
    const hariKerja = res?.hari_kerja ?? row.hari_kerja_efektif ?? 0;
    const totalHadir = row.jumlah_hadir ?? 0;
    const terlambat = row.terlambat ?? 0;
    const hadirKantor = row.hadir_kantor ?? 0;
    return {
      periode: res?.bulan || bulan,
      periodeLabel: monthLabelId(res?.bulan || bulan),
      totalHariKerja: hariKerja,
      totalHadir,
      tepatWaktu: Math.max(0, hadirKantor - terlambat),
      terlambat,
      izin: row.izin ?? 0,
      tugasLuar: row.tugas_luar ?? 0,
    };
  },

  async getMyHistory(params = {}) {
    const uid = await ensureUserId(params.userId);
    const res = await request(E.list, {
      params: { per_page: params.perPage || 31, page: params.page || 1, ...(uid ? { user_id: uid } : {}) },
    });
    const rawRows = (res?.data ?? []).filter((r) => !uid || Number(r.user_id) === uid);
    const items = groupPresensiRows(rawRows);
    return { items, total: res?.total ?? items.length, page: res?.current_page ?? 1 };
  },

  async getIzinQuota(userId) {
    const uid = await ensureUserId(userId);
    const [res, peng] = await Promise.all([
      request(E.rekap, { params: { bulan: todayIso().slice(0, 7), ...(uid ? { user_id: uid } : {}) } }),
      request(ENDPOINTS.pengaturan).catch(() => null),
    ]);
    const rows = res?.data ?? [];
    const row = (uid ? rows.find((r) => Number(r.user_id) === uid) : rows[0]) || {};
    const terpakai = row.izin ?? 0;
    const max = Number(peng?.batas_izin_sakit_per_bulan ?? 5);
    return { maksimalPerBulan: max, terpakai, sisa: Math.max(0, max - terpakai) };
  },

  createPresensiMasuk: (p) =>
    request(E.datang, {
      method: 'POST',
      body: toForm({
        type: 'datang',
        latitude: p.latitude,
        longitude: p.longitude,
        bukti: p.foto,
      }),
    }),

  createPresensiPulang: (p) =>
    request(E.pulangAwal, {
      method: 'POST',
      body: { keterangan: p.alasanPulangAwal || 'Pulang' },
    }),

  createTugasLuar: (p) =>
    request(E.datang, {
      method: 'POST',
      body: toForm({
        type: 'tugas_luar',
        ...(p.latitude !== undefined && p.latitude !== null ? { latitude: p.latitude } : {}),
        ...(p.longitude !== undefined && p.longitude !== null ? { longitude: p.longitude } : {}),
        bukti_type: p.metodeVerifikasi === 'live_selfie' ? 'selfie' : 'surat_tugas',
        bukti: p.dokumen || p.foto || p.lampiran,
        keterangan: `${p.instansi || p.lokasi || ''}${p.nomorSpt ? ` (SPT: ${p.nomorSpt})` : ''} — ${p.keterangan || ''}`.trim().slice(0, 255),
      }),
    }),

  async createIzin(p) {
    const startIso = p.tanggalMulai || p.tanggal || todayIso();
    const endIso = p.tanggalSelesai || startIso;
    const keterangan = `[${(p.jenis || 'izin').toUpperCase()}] ${p.alasan || p.keterangan || ''}`.trim();

    const start = new Date(`${startIso}T00:00:00`);
    const end = new Date(`${endIso}T00:00:00`);
    const dates = [];
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && end >= start) {
      for (const d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        const day = d.getDay();
        if (day !== 0 && day !== 6) {
          const y = d.getFullYear();
          const m = String(d.getMonth() + 1).padStart(2, '0');
          const dd = String(d.getDate()).padStart(2, '0');
          dates.push(`${y}-${m}-${dd}`);
        }
      }
    }
    if (dates.length === 0) dates.push(startIso);

    let lastRes = null;
    for (const date of dates) {
      lastRes = await request(E.izin, {
        method: 'POST',
        body: { date, keterangan },
      });
    }
    return {
      ...(lastRes || {}),
      daysSaved: dates.length,
      message: dates.length > 1
        ? `Pengajuan ${p.jenis || 'izin'} untuk ${dates.length} hari kerja berhasil disimpan.`
        : (lastRes?.message || 'Pengajuan izin berhasil disimpan.'),
    };
  },

  async getMonitoringSummary(params = {}) {
    const tanggal = params.tanggal || todayIso();
    const [listRes, rekapRes] = await Promise.all([
      request(E.list, { params: { date_from: tanggal, date_to: tanggal, per_page: 100 } }),
      request(E.rekap, { params: { bulan: tanggal.slice(0, 7) } }).catch(() => ({ data: [] })),
    ]);
    const rows = listRes?.data ?? [];
    return {
      tanggal,
      totalAparatur: (rekapRes?.data ?? []).length,
      tepatWaktu: rows.filter((r) => r.type === 'datang' && !r.is_terlambat).length,
      terlambat: rows.filter((r) => r.type === 'datang' && r.is_terlambat).length,
      tugasLuar: rows.filter((r) => r.type === 'tugas_luar').length,
      izinSakitCuti: rows.filter((r) => r.type === 'izin').length,
    };
  },

  async getMonitoringList(params = {}) {
    const tanggal = params.tanggal || todayIso();
    const res = await request(E.list, {
      params: {
        date_from: tanggal,
        date_to: tanggal,
        per_page: params.perPage || 100,
        page: params.page || 1,
      },
    });
    const items = groupPresensiRows(res?.data ?? []);
    return {
      items,
      total: res?.total ?? items.length,
      page: res?.current_page ?? 1,
      perPage: res?.per_page ?? 100,
      tanggal,
    };
  },

  async getPresensiDetail() {
    return null;
  },
};
