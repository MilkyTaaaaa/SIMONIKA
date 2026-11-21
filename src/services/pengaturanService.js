import { ENDPOINTS } from '../config/api.js';
import { request } from './apiClient.js';

export const pengaturanService = {
  getPengaturan: () => request(ENDPOINTS.pengaturan),
  updatePengaturan: (payload) => request(ENDPOINTS.pengaturan, { method: 'PUT', body: payload }),
};
