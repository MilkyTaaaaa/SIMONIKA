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

export const computeLurahFeedbackProgress = (realisasiRaw, targetRaw) => {
  const realisasi = Math.max(0, Number(realisasiRaw) || 0);
  const target = Math.max(0, Number(targetRaw) || 0);
  const persen = target > 0 ? Math.min(100, Math.round((realisasi / target) * 100)) : 0;
  const sisa = Math.max(target - realisasi, 0);
  return {
    jumlah: realisasi,
    realisasi,
    target,
    persen,
    sisa,
    label: `${realisasi} dari minimum ${target} catatan individual`,
    ratioLabel: `${realisasi} / ${target}`,
  };
};

export const feedbackService = {
  async getLurahFeedbackProgress(params = {}) {
    const bulan = params.bulan || todayIso().slice(0, 7);
    const [me, tukin, fb] = await Promise.all([
      params.meRes !== undefined ? Promise.resolve(params.meRes) : request(ENDPOINTS.auth.me).catch(() => null),
      params.tukinRes !== undefined ? Promise.resolve(params.tukinRes) : request(ENDPOINTS.tukin.preview, { params: { bulan } }).catch(() => null),
      params.fbRes !== undefined ? Promise.resolve(params.fbRes) : request(ENDPOINTS.feedback, { params: { bulan } }).catch(() => ({ jumlah_bulan_ini: 0, data: [] })),
    ]);

    const lurahRow = (tukin?.data ?? []).find((r) => r.role === 'lurah');
    const meTarget = me?.role === 'lurah' && me?.target_kegiatan !== null && me?.target_kegiatan !== undefined
      ? Number(me.target_kegiatan)
      : null;
    const lurahRowTarget = lurahRow?.target_kegiatan !== null && lurahRow?.target_kegiatan !== undefined
      ? Number(lurahRow.target_kegiatan)
      : null;
    const fallbackSystemTarget = Number(tukin?.target_minimal_feedback_lurah ?? lurahRow?.target_feedback_lurah ?? 0);

    const target = (meTarget !== null && meTarget > 0)
      ? meTarget
      : (lurahRowTarget !== null && lurahRowTarget > 0)
        ? lurahRowTarget
        : fallbackSystemTarget;

    const rowsBulanIni = (fb?.data ?? []).filter((f) => !f.bulan || f.bulan === bulan);
    const realisasi = rowsBulanIni.length;

    return {
      bulan,
      ...computeLurahFeedbackProgress(realisasi, target),
    };
  },
  async listFeedback(params = {}) {
    const bulan = params.bulan || todayIso().slice(0, 7);
    const res = await request(ENDPOINTS.feedback, { params: { bulan } });
    const raw = res?.data ?? [];
    const batchCounts = new Map();
    raw.forEach((f) => {
      const key = `${f.bulan || ''}|${f.created_at || ''}|${String(f.catatan || '').trim()}`;
      batchCounts.set(key, (batchCounts.get(key) || 0) + 1);
    });
    const data = raw.map((f) => {
      const key = `${f.bulan || ''}|${f.created_at || ''}|${String(f.catatan || '').trim()}`;
      const isKolektif = f.jenis === 'kolektif' || (batchCounts.get(key) || 0) > 1;
      return {
        id: f.id,
        pamongId: f.pamong_id,
        nama: f.nama_pamong || '—',
        jabatan: f.jabatan_pamong || f.jabatan || 'Pamong',
        tanggal: formatIsoDate(f.created_at),
        periode: f.bulan,
        periodeLabel: monthLabelId(f.bulan),
        jenis: isKolektif ? 'Kolektif' : 'Individu',
        catatan: f.catatan,
        author: `${f.nama_lurah || 'Lurah'} — Lurah Hargomulyo`,
      };
    });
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

    const lines = String(item.narasi || '').split('\n');
    const ringkasanParts = [];
    let kendala = item.kendala || '';
    let output = item.output || '';
    let outcome = item.outcome || '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (/^Kendala:\s*/i.test(trimmed)) kendala = trimmed.replace(/^Kendala:\s*/i, '').trim();
      else if (/^Output:\s*/i.test(trimmed)) output = trimmed.replace(/^Output:\s*/i, '').trim();
      else if (/^Outcome:\s*/i.test(trimmed)) outcome = trimmed.replace(/^Outcome:\s*/i, '').trim();
      else if (trimmed) ringkasanParts.push(trimmed);
    }

    return {
      data: [
        {
          id: item.id,
          periode: monthLabelId(item.bulan),
          periodeKode: item.bulan,
          tanggal: formatIsoDate(item.updated_at),
          ringkasan: ringkasanParts.join('\n') || item.narasi || '—',
          narasi: item.narasi,
          kendala: kendala || 'Tidak dicantumkan',
          output: output || 'Tidak dicantumkan',
          outcome: outcome || 'Tidak dicantumkan',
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
