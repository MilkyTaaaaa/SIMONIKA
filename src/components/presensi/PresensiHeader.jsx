import { useEffect, useState } from 'react';
import { CircleCheck, Clock } from 'lucide-react';
import { useClock } from '../../hooks/useClock.js';
import { formatClock, formatDateLong } from '../../utils/format.js';
import { WORK_HOURS } from '../../config/presensi.js';
import { pengaturanService } from '../../services/pengaturanService.js';
import { useAuth } from '../../context/AuthContext.jsx';

export default function PresensiHeader({ badge }) {
  const now = useClock();
  const { user } = useAuth() || {};
  const [pengaturan, setPengaturan] = useState(null);

  useEffect(() => {
    if (user?.role === 'admin') {
      pengaturanService.getPengaturan().then(setPengaturan).catch(() => {});
    }
  }, [user?.role]);

  const startMonThu = pengaturan?.jam_masuk_senin_kamis?.slice(0, 5)?.replace(':', '.') || WORK_HOURS.start;
  const endMonThu = pengaturan?.jam_pulang_senin_kamis?.slice(0, 5)?.replace(':', '.') || WORK_HOURS.endMonThu.label;
  const startFri = pengaturan?.jam_masuk_jumat?.slice(0, 5)?.replace(':', '.') || WORK_HOURS.start;
  const endFri = pengaturan?.jam_pulang_jumat?.slice(0, 5)?.replace(':', '.') || WORK_HOURS.endFri.label;

  return (
    <section className="card header-card">
      <div>
        {badge && <p className="chip chip--green"><CircleCheck size={13} aria-hidden="true" /> {badge}</p>}
        <h1>Presensi Mandiri Aparatur Kalurahan</h1>
        <p className="muted">Kelola kehadiran dan catat aktivitas kedinasan Anda hari ini.</p>
        <p className="muted header-card__hours">
          Jam Kerja: Senin-Kamis {startMonThu} - {endMonThu} WIB | Jumat {startFri} - {endFri} WIB.
        </p>
      </div>
      <div className="clock" aria-label="Waktu presensi">
        <div className="clock__top"><span>WAKTU PRESENSI SIMONIKA</span><span className="clock__icon"><Clock size={18} aria-hidden="true" /></span></div>
        <p className="clock__time">{formatClock(now)} <small>WIB</small></p>
        <p className="muted">{formatDateLong(now)}</p>
      </div>
    </section>
  );
}
