import { WORK_HOURS } from '../config/presensi.js';

export function jakartaParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: WORK_HOURS.timeZone,
    hour12: false,
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(date);
  const get = (t) => parts.find((p) => p.type === t)?.value;
  return {
    weekday: get('weekday'),
    hour: Number(get('hour')) % 24,
    minute: Number(get('minute')),
    second: Number(get('second')),
  };
}

export const formatClock = (date) => {
  const p = jakartaParts(date);
  const z = (n) => String(n).padStart(2, '0');
  return `${z(p.hour)}:${z(p.minute)}:${z(p.second)}`;
};

export const formatDateLong = (date) =>
  new Intl.DateTimeFormat('id-ID', {
    timeZone: WORK_HOURS.timeZone,
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(date);

export const todayIso = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: WORK_HOURS.timeZone }).format(new Date());

const MONTH_NAME_MAP = {
  januari: '01', january: '01', jan: '01',
  februari: '02', february: '02', feb: '02',
  maret: '03', march: '03', mar: '03',
  april: '04', apr: '04',
  mei: '05', may: '05',
  juni: '06', june: '06', jun: '06',
  juli: '07', july: '07', jul: '07',
  agustus: '08', august: '08', agt: '08', aug: '08',
  september: '09', sep: '09', sept: '09',
  oktober: '10', october: '10', okt: '10', oct: '10',
  november: '11', nov: '11',
  desember: '12', december: '12', des: '12', dec: '12',
};

export function normalizeBulan(value, fallback = todayIso().slice(0, 7)) {
  const s = String(value ?? '').trim();
  if (!s) return fallback;
  if (/^\d{4}-\d{2}$/.test(s)) return s;
  const isoPrefix = s.match(/^(\d{4})[-/](\d{1,2})(?:[-/]\d{1,2})?/);
  if (isoPrefix) {
    const m = Number(isoPrefix[2]);
    if (m >= 1 && m <= 12) return `${isoPrefix[1]}-${String(m).padStart(2, '0')}`;
  }
  const mmYyyy = s.match(/^(\d{1,2})[-/](\d{4})$/);
  if (mmYyyy) {
    const m = Number(mmYyyy[1]);
    if (m >= 1 && m <= 12) return `${mmYyyy[2]}-${String(m).padStart(2, '0')}`;
  }
  const named = s.toLowerCase().match(/^([a-z]+)\s+(\d{4})$/);
  if (named && MONTH_NAME_MAP[named[1]]) {
    return `${named[2]}-${MONTH_NAME_MAP[named[1]]}`;
  }
  return fallback;
}

export function normalizeDateIso(value, fallback = todayIso()) {
  const s = String(value ?? '').trim();
  if (!s) return fallback;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const isoPrefix = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoPrefix) {
    return `${isoPrefix[1]}-${isoPrefix[2].padStart(2, '0')}-${isoPrefix[3].padStart(2, '0')}`;
  }
  const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  return fallback;
}

export function workEndFor(date) {
  return jakartaParts(date).weekday === 'Friday' ? WORK_HOURS.endFri : WORK_HOURS.endMonThu;
}

// Hanya untuk petunjuk UI (memunculkan kolom alasan). Keputusan akhir ada di backend.
export function isBeforeWorkEnd(date) {
  const p = jakartaParts(date);
  return p.hour * 60 + p.minute < workEndFor(date).minutes;
}
