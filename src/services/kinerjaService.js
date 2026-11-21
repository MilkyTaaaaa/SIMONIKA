import { ENDPOINTS } from '../config/api.js';
import { request } from './apiClient.js';

export const kinerjaService = {
  getSaya: (params) => request(ENDPOINTS.kinerja.saya, { params }),
  getRekap: (params) => request(ENDPOINTS.kinerja.rekap, { params }),
  getTukin: (params) => request(ENDPOINTS.kinerja.tukin, { params }),
  getDetail: (userId, params) => request(ENDPOINTS.kinerja.detail(userId), { params }),
};
