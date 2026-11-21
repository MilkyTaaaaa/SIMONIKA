import { ENDPOINTS } from '../config/api.js';
import { request } from './apiClient.js';

export const feedbackService = {
  listFeedback: () => request(ENDPOINTS.feedback.list),
  createFeedback: (body) => request(ENDPOINTS.feedback.list, { method: 'POST', body }),
  markRead: (id) => request(ENDPOINTS.feedback.baca(id), { method: 'PATCH' }),
  listLaporanIntervensi: () => request(ENDPOINTS.laporanIntervensi.list),
  createLaporanIntervensi: (body) => request(ENDPOINTS.laporanIntervensi.list, { method: 'POST', body }),
};
