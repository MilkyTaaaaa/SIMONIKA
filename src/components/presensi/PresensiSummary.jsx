import { BarChart3 } from 'lucide-react';
import StatCard from '../ui/StatCard.jsx';
import { LoadingState, ErrorState } from '../ui/States.jsx';

export default function PresensiSummary({ data, loading, error, onRetry, compact = false }) {
  return (
    <section className="card section">
      <h2 className="section__title"><BarChart3 size={18} aria-hidden="true" /> Rekap Kehadiran Bulanan</h2>
      {loading && <LoadingState />}
      {error && <ErrorState error={error} onRetry={onRetry} />}
      {data && (
        <>
          <p className="muted section__sub">Periode Bulan Berjalan: <b>{data.periodeLabel || '-'}</b> (Total Hari Kerja: {data.totalHariKerja ?? 0} Hari)</p>
          <div className="summary-grid">
            <StatCard tone="plain" label="TOTAL HADIR" value={data.totalHadir ?? 0} unit="Hari" />
            <StatCard tone="plain" label="TEPAT WAKTU" value={data.tepatWaktu ?? 0} unit="Hari" />
            <StatCard tone="plain" label="TERLAMBAT" value={data.terlambat ?? 0} unit="Hari" />
            <StatCard tone="plain" label="IZIN / TUGAS LUAR" value={(data.izin ?? 0) + (data.tugasLuar ?? 0)} unit="Hari" />
          </div>
        </>
      )}
    </section>
  );
}
