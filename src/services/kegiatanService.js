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
      if (k === 'is_luar_jam_kerja') fd.append(k, (v === true || v === 1 || v === '1' || v === 'true') ? '1' : '0');
      else fd.append(k, v);
    });
    return fd;
  }
  const clean = { ...p };
  if (!(clean.bukti instanceof File)) delete clean.bukti;
  return clean;
};

const parseKategoriTag = (rawText, fallbackKategori) => {
  const text = String(rawText || '').trim();
  const match = text.match(/^\[(Rencana Bulanan|Laporan Harian|Rencana Harian|Kegiatan Tambahan|Kegiatan Malam[^\]]*)\]\s*/i);
  if (match) {
    return {
      kategori: match[1],
      cleanText: text.slice(match[0].length).trim() || text,
    };
  }
  return { kategori: fallbackKategori, cleanText: text };
};

const encodeWithKategori = (kategori, text) => {
  const clean = String(text || '').trim();
  if (!kategori || /^\[(Rencana Bulanan|Laporan Harian|Rencana Harian|Kegiatan Tambahan|Kegiatan Malam)/i.test(clean)) {
    return clean;
  }
  return `[${kategori}] ${clean}`;
};

const mapLaporan = (r) => {
  const defaultKat = r.kategori || (r.is_luar_jam_kerja ? 'Kegiatan Malam / Luar Jam' : 'Laporan Harian');
  const parsed = parseKategoriTag(r.realisasi_kegiatan || r.nama, defaultKat);
  return {
    id: r.id,
    userId: r.user_id,
    namaPegawai: r.nama || r.namaPegawai || '—',
    jabatan: r.jabatan || 'Pamong',
    tanggalIso: r.date || r.tanggalIso || r.tanggal,
    tanggal: formatTanggalId(r.date || r.tanggalIso || r.tanggal),
    nama: parsed.cleanText,
    lokasi: r.lokasi || (r.is_luar_jam_kerja ? 'Kegiatan Luar Jam Kerja' : 'Kalurahan Hargomulyo'),
    kategori: parsed.kategori,
    deskripsi: r.deskripsi || parsed.cleanText,
    output: r.output || (r.bukti_url ? 'Bukti Terlampir' : '—'),
    kendala: r.kendala || '—',
    bukti: r.bukti_url ? 'Lihat Bukti' : '—',
    buktiUrl: r.bukti_url || null,
    buktiNama: r.bukti_nama || (r.bukti_url ? 'Dokumen Bukti' : null),
    isMalam: Boolean(r.is_luar_jam_kerja || r.isMalam),
    status: r.status || 'terkirim',
    verifikasi: r.verifikasi || 'menunggu',
    catatanVerifikasi: r.catatan_verifikasi || r.catatanVerifikasi || null,
    disetujui: r.verifikasi === 'disetujui',
  };
};

export const kegiatanService = {
  async list(params = {}) {
    const res = await request(ENDPOINTS.laporanHarian.list, {
      params: {
        bulan: params.bulan,
        user_id: params.user_id,
        status: params.status,
        per_page: params.per_page || 100,
      },
    });
    const rows = (res?.data ?? []).map(mapLaporan);
    return { data: rows };
  },

  create: (p) => {
    const kategori = p.kategori || 'Laporan Harian';
    const rawDesc = p.deskripsi || p.nama || p.realisasi_kegiatan;
    return request(ENDPOINTS.laporanHarian.list, {
      method: 'POST',
      body: toForm({
        date: p.tanggal || p.date,
        realisasi_kegiatan: encodeWithKategori(kategori, rawDesc),
        kategori,
        status: p.status || 'terkirim',
        is_luar_jam_kerja: (p.is_malam || p.is_luar_jam_kerja) ? '1' : '0',
        bukti: p.bukti,
      }),
    });
  },

  update: (id, p) => {
    const kategori = p.kategori;
    const rawDesc = p.deskripsi || p.nama || p.realisasi_kegiatan;
    const body = toForm({
      realisasi_kegiatan: kategori ? encodeWithKategori(kategori, rawDesc) : rawDesc,
      kategori,
      status: p.status,
      is_luar_jam_kerja: (p.is_malam || p.is_luar_jam_kerja) ? '1' : '0',
      bukti: p.bukti,
    });
    if (body instanceof FormData) {
      body.append('_method', 'PUT');
      return request(ENDPOINTS.laporanHarian.item(id), { method: 'POST', body });
    }
    return request(ENDPOINTS.laporanHarian.item(id), { method: 'PUT', body });
  },

  kirim: (id) => request(`${ENDPOINTS.laporanHarian.item(id)}/kirim`, { method: 'POST' }),

  verifikasi: (id, { status, catatan }) =>
    request(`${ENDPOINTS.laporanHarian.item(id)}/verifikasi`, {
      method: 'PATCH',
      body: { verifikasi: status, catatan_verifikasi: catatan || null },
    }),

  remove: (id) => request(ENDPOINTS.laporanHarian.item(id), { method: 'DELETE' }),

  getRencanaBulanan: (params) => request(ENDPOINTS.rencanaBulanan, { params }),
  saveRencanaBulanan: (body, isUpdate = false) =>
    request(ENDPOINTS.rencanaBulanan, { method: isUpdate ? 'PUT' : 'POST', body }),
};
