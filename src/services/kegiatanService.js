import { ENDPOINTS } from '../config/api.js';
import { request } from './apiClient.js';

const formatTanggalId = (iso) => {
  if (!iso) return '—';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(d);
};

const toForm = (p) => {
  if (p?.bukti instanceof File) {
    const fd = new FormData();
    Object.entries(p).forEach(([k, v]) => {
      if (v === undefined || v === null || v === '') return;
      if (k === 'is_luar_jam_kerja') fd.append(k, v ? '1' : '0');
      else fd.append(k, v);
    });
    return fd;
  }
  const clean = { ...p };
  if (!(clean.bukti instanceof File)) delete clean.bukti;
  return clean;
};

const mapLaporan = (r) => ({
  id: r.id,
  userId: r.user_id,
  namaPegawai: r.nama || '—',
  jabatan: r.jabatan || 'Pamong',
  tanggalIso: r.date,
  tanggal: formatTanggalId(r.date),
  nama: r.realisasi_kegiatan,
  lokasi: r.is_luar_jam_kerja ? 'Kegiatan Luar Jam Kerja' : 'Kalurahan Hargomulyo',
  kategori: r.is_luar_jam_kerja ? 'Kegiatan Malam / Luar Jam' : 'Laporan Harian',
  deskripsi: r.realisasi_kegiatan,
  output: r.bukti_url ? 'Bukti Terlampir' : '—',
  kendala: '—',
  bukti: r.bukti_url ? 'Lihat Bukti' : '—',
  buktiUrl: r.bukti_url || null,
  buktiNama: r.bukti_url ? 'Dokumen Bukti' : null,
  isMalam: Boolean(r.is_luar_jam_kerja),
  status: 'terkirim',
  disetujui: true,
});

export const kegiatanService = {
  async list(params = {}) {
    const res = await request(ENDPOINTS.laporanHarian.list, {
      params: {
        bulan: params.bulan,
        user_id: params.user_id,
        per_page: params.per_page || 100,
      },
    });
    const rows = (res?.data ?? []).map(mapLaporan);
    return { data: rows };
  },

  create: (p) =>
    request(ENDPOINTS.laporanHarian.list, {
      method: 'POST',
      body: toForm({
        date: p.tanggal || p.date,
        realisasi_kegiatan: p.deskripsi || p.nama || p.realisasi_kegiatan,
        is_luar_jam_kerja: Boolean(p.is_malam || p.is_luar_jam_kerja),
        bukti: p.bukti,
      }),
    }),

  update: (id, p) => {
    const body = toForm({
      realisasi_kegiatan: p.deskripsi || p.nama || p.realisasi_kegiatan,
      is_luar_jam_kerja: Boolean(p.is_malam || p.is_luar_jam_kerja),
      bukti: p.bukti,
    });
    if (body instanceof FormData) {
      body.append('_method', 'PUT');
      return request(ENDPOINTS.laporanHarian.item(id), { method: 'POST', body });
    }
    return request(ENDPOINTS.laporanHarian.item(id), { method: 'PUT', body });
  },

  remove: (id) => request(ENDPOINTS.laporanHarian.item(id), { method: 'DELETE' }),

  getRencanaBulanan: (params) => request(ENDPOINTS.rencanaBulanan, { params }),
  saveRencanaBulanan: (body, isUpdate = false) =>
    request(ENDPOINTS.rencanaBulanan, { method: isUpdate ? 'PUT' : 'POST', body }),
};
