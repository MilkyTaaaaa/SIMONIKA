import { ENDPOINTS } from '../config/api.js';
import { ApiError, request } from './apiClient.js';
import { JABATAN_OPTIONS } from '../config/presensi.js';

const E = ENDPOINTS.master;

export const DATA_MASTER_CAPS = { nip: true, editIdentity: true, targetPerUser: false };

const kodeToLabel = (kode) => JABATAN_OPTIONS.find((j) => j.toLowerCase() === String(kode).toLowerCase()) || kode;
const FIELD_MAP = { name: 'nama', padukuhan: 'wilayah', pagu_tukin: 'paguTukin', jabatan_id: 'jabatan' };

async function fetchJabatan() {
  const res = await request(E.jabatan);
  return (res?.data ?? []).map((j) => ({
    id: j.id,
    kode_standar: j.kode_standar,
    nama_lokal: j.nama_lokal,
    jabatan: j.nama_lokal || kodeToLabel(j.kode_standar),
    target: j.beban_kerja_minimal_bulanan,
  }));
}

const toRow = (u, jabatanById) => {
  const jab = u.jabatan || jabatanById.get(u.jabatan_id);
  const jabatan = jab?.nama_lokal || jab?.jabatan || '';
  return {
    id: u.id,
    nama: u.name,
    role: u.role,
    jabatanId: u.jabatan_id ?? null,
    jabatan,
    jabatanLabel: jabatan ? (u.padukuhan ? `${jabatan} (${u.padukuhan})` : jabatan) : (u.role === 'lurah' ? 'Lurah' : '-'),
    nip: u.nip ?? '',
    wilayah: u.padukuhan ?? '',
    username: u.username,
    targetKegiatan: u.target_kegiatan ?? jab?.beban_kerja_minimal_bulanan ?? jab?.target ?? 0,
    paguTukin: u.pagu_tukin ?? 0,
    isAktif: u.is_aktif ?? true,
    status: u.is_aktif === false ? 'nonaktif' : 'aktif',
  };
};

const remapErrors = (err) => {
  if (err instanceof ApiError && err.data?.errors) {
    const errors = Object.fromEntries(Object.entries(err.data.errors).map(([k, v]) => [FIELD_MAP[k] || k, v]));
    throw new ApiError(err.status, err.message, { ...err.data, errors });
  }
  throw err;
};

const resolveJabatanId = async (namaOrId) => {
  if (!namaOrId) return null;
  const list = await fetchJabatan();
  const lower = String(namaOrId).toLowerCase().trim();
  const found = list.find((j) =>
    String(j.id) === lower ||
    String(j.kode_standar).toLowerCase() === lower ||
    String(j.nama_lokal).toLowerCase() === lower ||
    String(j.jabatan).toLowerCase() === lower ||
    lower.includes(String(j.kode_standar).toLowerCase()) ||
    lower.includes(String(j.nama_lokal).toLowerCase())
  );
  if (!found) {
    throw new ApiError(422, 'Jabatan tidak ditemukan di database.', { errors: { jabatan: 'Jabatan tidak tersedia.' } });
  }
  return found.id;
};

export const dataMasterService = {
  async getJabatan() {
    return fetchJabatan();
  },

  async updateJabatan(id, payload) {
    try {
      return await request(E.jabatanItem(id), {
        method: 'PUT',
        body: {
          nama_lokal: payload.nama_lokal,
          beban_kerja_minimal_bulanan: Number(payload.beban_kerja_minimal_bulanan),
        },
      });
    } catch (e) {
      return remapErrors(e);
    }
  },

  async list({ page = 1, perPage = 8, search = '', role } = {}) {
    const [users, jabatan] = await Promise.all([
      request(E.users, { params: role ? { role } : undefined }),
      fetchJabatan(),
    ]);
    const byId = new Map(jabatan.map((j) => [j.id, j]));
    const q = search.trim().toLowerCase();
    const all = (users?.data ?? [])
      .filter((u) => (role ? true : u.role !== 'admin'))
      .map((u) => toRow(u, byId))
      .filter((r) => !q || [r.nama, r.jabatanLabel, r.username, r.nip].some((v) => String(v).toLowerCase().includes(q)));
    const start = (page - 1) * perPage;
    return { items: all.slice(start, start + perPage), all, total: all.length, page, perPage };
  },

  async create(p) {
    try {
      const body = {
        username: p.username,
        password: p.password,
        name: p.nama,
        nip: p.nip || null,
        role: p.role,
        jabatan_id: p.role === 'pamong'
          ? (p.jabatanId ?? (p.jabatan ? await resolveJabatanId(p.jabatan) : null))
          : null,
        padukuhan: p.wilayah || null,
        target_kegiatan: p.targetKegiatan !== undefined ? Number(p.targetKegiatan) : null,
        pagu_tukin: p.paguTukin ?? 0,
      };
      return await request(E.users, { method: 'POST', body });
    } catch (e) {
      return remapErrors(e);
    }
  },

  async update(id, p, original = {}) {
    try {
      const body = {};
      if (p.nama !== undefined && p.nama !== original.nama) body.name = p.nama;
      if (p.nip !== undefined && (p.nip || '') !== (original.nip || '')) body.nip = p.nip || null;
      if (p.username !== undefined && p.username !== original.username) body.username = p.username;
      if (p.role !== undefined && p.role !== original.role) body.role = p.role;
      if (p.wilayah !== undefined && (p.wilayah || '') !== (original.wilayah || '')) body.padukuhan = p.wilayah || null;
      if (p.targetKegiatan !== undefined && Number(p.targetKegiatan) !== Number(original.targetKegiatan)) {
        body.target_kegiatan = Number(p.targetKegiatan);
      }
      if (p.paguTukin !== undefined && Number(p.paguTukin) !== Number(original.paguTukin)) body.pagu_tukin = Number(p.paguTukin) || 0;
      if (p.jabatanId !== undefined && p.jabatanId !== original.jabatanId) {
        body.jabatan_id = p.jabatanId;
      } else if (p.jabatan !== undefined && p.jabatan !== original.jabatan) {
        body.jabatan_id = await resolveJabatanId(p.jabatan);
      }
      if (p.password) body.password = p.password;
      if (!Object.keys(body).length) return { message: 'Tidak ada perubahan yang dikirim.' };
      return await request(E.user(id), { method: 'PUT', body });
    } catch (e) {
      return remapErrors(e);
    }
  },

  remove: (id) => request(E.user(id), { method: 'DELETE' }),
};
