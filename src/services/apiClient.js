import { API_BASE_URL } from '../config/api.js';
import { normalizeBulan, normalizeDateIso } from '../utils/format.js';

const TOKEN_KEY = 'simonika_token';
let unauthorizedHandler = null;

// Token sesi disimpan pada localStorage atau sessionStorage sesuai preferensi "Ingat Sesi".
export const tokenStore = {
  get: () => {
    try {
      return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set: (t, remember = true) => {
    try {
      if (!t) {
        localStorage.removeItem(TOKEN_KEY);
        sessionStorage.removeItem(TOKEN_KEY);
        return;
      }
      if (remember) {
        localStorage.setItem(TOKEN_KEY, t);
        sessionStorage.removeItem(TOKEN_KEY);
      } else {
        sessionStorage.setItem(TOKEN_KEY, t);
        localStorage.removeItem(TOKEN_KEY);
      }
    } catch {
      /* ignore storage errors */
    }
  },
  clear: () => {
    try {
      localStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore storage errors */
    }
  },
};

export const setUnauthorizedHandler = (fn) => {
  unauthorizedHandler = fn;
};

export class ApiError extends Error {
  constructor(status, message, data) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

const DEFAULT_MESSAGES = {
  0: 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.',
  401: 'Sesi Anda berakhir. Silakan masuk kembali.',
  403: 'Anda tidak memiliki izin untuk tindakan ini.',
  404: 'Data yang diminta tidak ditemukan.',
  422: 'Data yang dikirim belum sesuai. Periksa kembali isian Anda.',
  500: 'Terjadi gangguan pada server. Coba lagi beberapa saat lagi.',
};

export const errorMessage = (err) =>
  err instanceof ApiError ? err.message : 'Terjadi kesalahan. Coba lagi.';

function buildApiUrl(pathOrUrl, params) {
  const isAbs = /^https?:\/\//i.test(pathOrUrl);
  const baseUrl = API_BASE_URL.replace(/\/$/, '');
  const full = isAbs ? pathOrUrl : baseUrl + (pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`);
  const url = new URL(full, window.location.origin);
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v === undefined || v === null || v === '') return;
    let val = v;
    if (k === 'bulan') val = normalizeBulan(v);
    else if (k === 'date' || k === 'date_from' || k === 'date_to') val = normalizeDateIso(v);
    url.searchParams.set(k, val);
  });
  return url;
}

function extractApiErrorMessage(status, data) {
  if (status < 500 && data?.errors && typeof data.errors === 'object') {
    for (const val of Object.values(data.errors)) {
      const first = Array.isArray(val) ? val[0] : val;
      if (typeof first === 'string' && first.trim()) return first.trim();
    }
  }
  return (status < 500 && data?.message) || DEFAULT_MESSAGES[status] || DEFAULT_MESSAGES[500];
}

async function parseErrorResponse(res) {
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* respons bukan JSON */
  }
  if (res.status === 401 && unauthorizedHandler) unauthorizedHandler();
  const msg = extractApiErrorMessage(res.status, data);
  return new ApiError(res.status, msg, data);
}

export async function request(path, { method = 'GET', body, params, signal } = {}) {
  const url = buildApiUrl(path, params);

  const headers = { Accept: 'application/json' };
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;

  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body && !isForm) headers['Content-Type'] = 'application/json';

  const normalizedBody = body && !isForm && typeof body === 'object' && !Array.isArray(body)
    ? {
        ...body,
        ...(body.bulan !== undefined ? { bulan: normalizeBulan(body.bulan) } : {}),
        ...(body.date !== undefined ? { date: normalizeDateIso(body.date) } : {}),
      }
    : body;

  let res;
  try {
    res = await fetch(url, {
      method,
      headers,
      body: normalizedBody ? (isForm ? normalizedBody : JSON.stringify(normalizedBody)) : undefined,
      signal,
    });
  } catch {
    throw new ApiError(0, DEFAULT_MESSAGES[0]);
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    /* respons bukan JSON */
  }

  if (!res.ok) {
    if (res.status === 401 && unauthorizedHandler) unauthorizedHandler();
    // Pesan dari backend dipakai bila ada, KECUALI 5xx (bisa memuat detail SQL/debug): pakai pesan umum.
    const msg = extractApiErrorMessage(res.status, data);
    throw new ApiError(res.status, msg, data);
  }
  return data;
}

export async function fetchBlob(pathOrUrl, { params, signal, accept = '*/*' } = {}) {
  const url = buildApiUrl(pathOrUrl, params);
  const headers = { Accept: accept };
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(url, { method: 'GET', headers, signal });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new ApiError(0, DEFAULT_MESSAGES[0]);
  }

  if (!res.ok) {
    throw await parseErrorResponse(res);
  }

  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i);
  const filename = match ? decodeURIComponent(match[1]) : null;

  return {
    blob,
    mimeType: blob.type || res.headers.get('Content-Type') || 'application/octet-stream',
    filename,
  };
}

export async function downloadBlob(path, { params, defaultFilename = 'export.csv' } = {}) {
  const { blob, filename } = await fetchBlob(path, { params });
  const objectUrl = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = filename || defaultFilename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
