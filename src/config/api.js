// Konfigurasi API SIMONIKA — terhubung ke backend produksi Railway.
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://simonika-production.up.railway.app/api';

export const USE_MOCK_PRESENSI = false;
export const MOCK_MODULES = [];

export const ENDPOINTS = {
  auth: {
    login: '/auth/login',
    me: '/me',
    logout: '/auth/logout',
  },
  pengaturan: '/pengaturan-sistem',
  master: {
    users: '/users',
    user: (id) => `/users/${id}`,
    jabatan: '/jabatan',
    jabatanItem: (id) => `/jabatan/${id}`,
  },
  presensi: {
    list: '/presensi',
    rekap: '/presensi/rekap',
    hariIni: '/presensi/hari-ini',
    datang: '/presensi/datang',
    izin: '/presensi/izin',
    pulangAwal: '/presensi/pulang-awal',
    bukti: (id) => `/presensi/${id}/bukti`,
  },
  rencanaBulanan: '/rencana-bulanan',
  laporanHarian: {
    list: '/laporan-harian',
    item: (id) => `/laporan-harian/${id}`,
    bukti: (id) => `/laporan-harian/${id}/bukti`,
  },
  monitoring: '/monitoring/bulanan',
  feedback: '/feedback',
  laporanIntervensi: '/laporan-intervensi',
  tukin: {
    index: '/tukin',
    preview: '/tukin/preview',
    lock: '/tukin/lock',
    unlock: '/tukin/unlock',
  },
  export: {
    tukin: '/export/tukin',
    presensi: '/export/presensi',
    laporanHarian: '/export/laporan-harian',
  },
};
