import { ENDPOINTS } from '../config/api.js';
import { request } from './apiClient.js';
import { todayIso } from '../utils/format.js';

const monthLabelId = (ym) => {
  if (!ym) return '—';
  const [y, m] = ym.split('-');
  const d = new Date(Number(y), Number(m) - 1, 1);
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(d);
};

const formatIsoDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(d);
};

export const feedbackService = {
  async listFeedback(params = {}) {
    const bulan = params.bulan || todayIso().slice(0, 7);
    const res = await request(ENDPOINTS.feedback, { params: { bulan } });
    const data = (res?.data ?? []).map((f) => ({
      id: f.id,
      pamongId: f.pamong_id,
      nama: f.nama_pamong || '—',
      jabatan: 'Pamong Kalurahan',
      tanggal: formatIsoDate(f.created_at),
      periode: f.bulan,
      periodeLabel: monthLabelId(f.bulan),
      jenis: 'Individu',
      catatan: f.catatan,
      author: `${f.nama_lurah || 'Lurah'} — Lurah Hargomulyo`,
    }));
    return { bulan: res?.bulan || bulan, jumlahBulanIni: res?.jumlah_bulan_ini ?? data.length, data };
  },

  createFeedback: (body) =>
    request(ENDPOINTS.feedback, {
      method: 'POST',
      body: {
        pamong_ids: body.penerima_ids || body.pamong_ids,
        bulan: body.periode || body.bulan || todayIso().slice(0, 7),
        catatan: body.catatan,
        laporan_harian_id: body.laporan_harian_id,
      },
    }),

  async listLaporanIntervensi(params = {}) {
    const bulan = params.bulan || todayIso().slice(0, 7);
    const res = await request(ENDPOINTS.laporanIntervensi, { params: { bulan } });
    const item = res?.data;
    if (!item) return { data: [] };
    return {
      data: [
        {
          id: item.id,
          periode: monthLabelId(item.bulan),
          periodeKode: item.bulan,
          tanggal: formatIsoDate(item.updated_at),
          ringkasan: item.narasi,
          narasi: item.narasi,
          kendala: '—',
          output: '—',
          outcome: '—',
          penulis: item.nama_lurah || 'Lurah',
          status: 'Terkirim',
        },
      ],
    };
  },

  createLaporanIntervensi: (body) =>
    request(ENDPOINTS.laporanIntervensi, {
      method: 'POST',
      body: {
        bulan: body.periode || body.bulan || todayIso().slice(0, 7),
        narasi: body.narasi || [body.ringkasan, body.kendala && `Kendala: ${body.kendala}`, body.output && `Output: ${body.output}`, body.outcome && `Outcome: ${body.outcome}`].filter(Boolean).join('\n'),
      },
    }),
};
