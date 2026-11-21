import { ENDPOINTS } from '../config/api.js';
import { request } from './apiClient.js';

const toPayload = (p) => {
  if (p?.bukti instanceof File) {
    const fd = new FormData();
    Object.entries(p).forEach(([k, v]) => {
      if (v === undefined || v === null || v === '') return;
      if (k === 'is_malam') {
        fd.append(k, v ? '1' : '0');
      } else {
        fd.append(k, v);
      }
    });
    return fd;
  }
  const clean = { ...p };
  if (!(clean.bukti instanceof File)) delete clean.bukti;
  return clean;
};

export const kegiatanService = {
  list: (params) => request(ENDPOINTS.kegiatan.list, { params }),
  create: (p) => request(ENDPOINTS.kegiatan.list, { method: 'POST', body: toPayload(p) }),
  update: (id, p) => {
    const body = toPayload(p);
    if (body instanceof FormData) {
      body.append('_method', 'PUT');
      return request(ENDPOINTS.kegiatan.item(id), { method: 'POST', body });
    }
    return request(ENDPOINTS.kegiatan.item(id), { method: 'PUT', body });
  },
  remove: (id) => request(ENDPOINTS.kegiatan.item(id), { method: 'DELETE' }),
  kirim: (id) => request(ENDPOINTS.kegiatan.kirim(id), { method: 'POST' }),
  verifikasi: (id, body) => request(ENDPOINTS.kegiatan.verifikasi(id), { method: 'PATCH', body }),
};
