import { ENDPOINTS } from '../config/api.js';
import { request } from './apiClient.js';

const formatTanggalId = (iso) => {
  if (!iso) return '—';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(d);
};

const toForm = (p) => {
  if (p?.bukti instanceof Blob) {
    const fd = new FormData();
    Object.entries(p).forEach(([k, v]) => {
      if (v === undefined || v === null || v === '') return;
      if (k === 'is_luar_jam_kerja') {
        fd.append(k, (v === true || v === 1 || v === '1' || v === 'true') ? '1' : '0');
      } else if (v instanceof Blob) {
        const fallbackExt = v.type === 'application/pdf' ? 'pdf' : v.type === 'image/png' ? 'png' : 'jpg';
        const filename = (v instanceof File && v.name) ? v.name : `bukti-${Date.now()}.${fallbackExt}`;
        fd.append(k, v, filename);
      } else {
        fd.append(k, String(v));
      }
    });
    return fd;
  }
  const clean = { ...p };
  if (!(clean.bukti instanceof Blob)) delete clean.bukti;
  return clean;
};

export const parseKegiatanPayload = (rawText, fallbackKategori = 'Laporan Harian', explicitJudul = null, explicitDeskripsi = null) => {
  const text = String(rawText || '').trim();
  const match = text.match(/^\[(Rencana Bulanan|Laporan Harian|Rencana Harian|Kegiatan Tambahan|Kegiatan Malam[^\]]*)\]\s*/i);
  const kategori = match ? match[1] : fallbackKategori;
  const body = match ? text.slice(match[0].length).trim() : text;

  const lines = body.split(/\r?\n/);
  const firstLine = (lines[0] || '').trim();
  const restLines = lines.slice(1).join('\n').trim();

  const judul = (explicitJudul && String(explicitJudul).trim())
    || firstLine
    || body;
  const deskripsi = (explicitDeskripsi && String(explicitDeskripsi).trim())
    || restLines
    || firstLine
    || body;

  return { kategori, judul, deskripsi, cleanText: body };
};

export const encodeKegiatanPayload = ({ kategori, nama, deskripsi, realisasi_kegiatan }) => {
  const title = String(nama || '').trim();
  const desc = String(deskripsi || realisasi_kegiatan || '').trim();
  let combined = '';
  if (title && desc && title.toLowerCase() !== desc.toLowerCase()) {
    combined = `${title}\n${desc}`;
  } else {
    combined = title || desc;
  }
  if (!kategori || /^\[(Rencana Bulanan|Laporan Harian|Rencana Harian|Kegiatan Tambahan|Kegiatan Malam)/i.test(combined)) {
    return combined;
  }
  return `[${kategori}] ${combined}`;
};

const mapLaporan = (r) => {
  const defaultKat = r.kategori || (r.is_luar_jam_kerja ? 'Kegiatan Malam / Luar Jam' : 'Laporan Harian');
  const parsed = parseKegiatanPayload(
    r.realisasi_kegiatan || r.nama,
    defaultKat,
    r.judul_kegiatan || r.judul || null,
    r.deskripsi || null
  );
  return {
    id: r.id,
    userId: r.user_id,
    namaPegawai: r.nama || r.namaPegawai || '—',
    jabatan: r.jabatan || 'Pamong',
    tanggalIso: r.date || r.tanggalIso || r.tanggal,
    tanggal: formatTanggalId(r.date || r.tanggalIso || r.tanggal),
    nama: parsed.judul,
    judul: parsed.judul,
    lokasi: r.lokasi || (r.is_luar_jam_kerja ? 'Kegiatan Luar Jam Kerja' : ''),
    kategori: parsed.kategori,
    deskripsi: parsed.deskripsi,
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
    return request(ENDPOINTS.laporanHarian.list, {
      method: 'POST',
      body: toForm({
        date: p.tanggal || p.date,
        realisasi_kegiatan: encodeKegiatanPayload({
          kategori,
          nama: p.nama,
          deskripsi: p.deskripsi,
          realisasi_kegiatan: p.realisasi_kegiatan,
        }),
        kategori,
        status: p.status || 'terkirim',
        is_luar_jam_kerja: (p.is_malam || p.is_luar_jam_kerja) ? '1' : '0',
        bukti: p.bukti,
      }),
    });
  },

  update: (id, p) => {
    const kategori = p.kategori;
    const body = toForm({
      date: p.tanggal || p.date,
      realisasi_kegiatan: encodeKegiatanPayload({
        kategori,
        nama: p.nama,
        deskripsi: p.deskripsi,
        realisasi_kegiatan: p.realisasi_kegiatan,
      }),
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
