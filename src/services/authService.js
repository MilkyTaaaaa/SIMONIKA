import { ENDPOINTS } from '../config/api.js';
import { ApiError, request, tokenStore } from './apiClient.js';
import { ROLE_LABEL } from '../utils/rolePermissions.js';

const normalizeUser = (u) => ({
  id: u.id,
  name: u.name,
  nip: u.nip ?? '',
  username: u.username,
  role: u.role,
  jabatanId: u.jabatan_id ?? null,
  jabatan: u.jabatan?.nama_lokal || ROLE_LABEL[u.role] || u.role,
  padukuhan: u.padukuhan ?? null,
  paguTukin: u.pagu_tukin ?? null,
  isAktif: u.is_aktif ?? true,
});

export const authService = {
  async login(credentials) {
    const res = await request(ENDPOINTS.auth.login, { method: 'POST', body: credentials });
    if (!res?.token || !res?.user) throw new ApiError(500, 'Respons login dari server tidak sesuai.');
    tokenStore.set(res.token, credentials?.remember ?? true);
    return normalizeUser(res.user);
  },
  async getCurrentUser() {
    if (!tokenStore.get()) throw new ApiError(401, 'Belum masuk.');
    return normalizeUser(await request(ENDPOINTS.auth.me));
  },
  async logout() {
    try {
      await request(ENDPOINTS.auth.logout, { method: 'POST' });
    } finally {
      tokenStore.clear();
    }
  },
};
