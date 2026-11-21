// Konfigurasi API SIMONIKA. Seluruh data bisnis berasal dari database melalui backend Laravel.
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';

export const USE_MOCK_PRESENSI = false;
export const MOCK_MODULES = [];

export const ENDPOINTS = {
  auth: {
    login: '/auth/login',
    me: '/me',
    logout: '/auth/logout',
  },
  dashboard: '/dashboard',
  pengaturan: '/pengaturan-sistem',
  master: {
    users: '/users',
    user: (id) => `/users/${id}`,
    jabatan: '/jabatan',
  },
  presensi: {
    today: '/presensi/saya/hari-ini',
    peerStatus: '/presensi/rekan/status-hari-ini',
    summary: '/presensi/saya/rekap',
    history: '/presensi/saya/riwayat',
    izinQuota: '/presensi/saya/kuota-izin',
    masuk: '/presensi/masuk',
    pulang: '/presensi/pulang',
    tugasLuar: '/presensi/tugas-luar',
    izin: '/presensi/izin',
    monitoringSummary: '/presensi/pemantauan/rekap',
    monitoringList: '/presensi/pemantauan',
    detail: (id) => `/presensi/${id}`,
  },
  kegiatan: {
    list: '/kegiatan',
    item: (id) => `/kegiatan/${id}`,
    kirim: (id) => `/kegiatan/${id}/kirim`,
    verifikasi: (id) => `/kegiatan/${id}/verifikasi`,
  },
  kinerja: {
    saya: '/kinerja/saya',
    rekap: '/kinerja/rekap',
    tukin: '/kinerja/tukin',
    detail: (userId) => `/kinerja/${userId}`,
  },
  feedback: {
    list: '/feedback',
    baca: (id) => `/feedback/${id}/baca`,
  },
  laporanIntervensi: {
    list: '/laporan-intervensi',
  },
};
