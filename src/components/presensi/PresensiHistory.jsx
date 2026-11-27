import { useState } from 'react';
import { History, Eye } from 'lucide-react';
import { LoadingState, ErrorState, EmptyState } from '../ui/States.jsx';
import { AuthenticatedBuktiButton } from '../ui/AuthenticatedBukti.jsx';
import PresensiDetailModal from './PresensiDetailModal.jsx';

export default function PresensiHistory({ data, loading, error, onRetry, title = 'Riwayat Presensi Pamong' }) {
  const [selectedRow, setSelectedRow] = useState(null);
  const items = data?.items || [];

  return (
    <section className="card section section--flush">
      <h2 className="section__title section__title--pad">
        <History size={18} aria-hidden="true" /> {title}
      </h2>
      {loading && <LoadingState />}
      {error && <ErrorState error={error} onRetry={onRetry} />}
      {data && items.length === 0 && <EmptyState title="Belum ada riwayat presensi" />}
      {items.length > 0 && (
        <div className="table-wrap table-wrap--scroll">
          <table className="table">
            <caption className="sr-only">Riwayat presensi</caption>
            <thead>
              <tr>
                <th>TANGGAL &amp; HARI</th>
                <th>JAM MASUK</th>
                <th>JAM PULANG</th>
                <th>STATUS PRESENSI</th>
                <th>LAMPIRAN BUKTI</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <tr key={r.id}>
                  <td style={{ color: '#0f172a', fontWeight: 600 }}>{r.tanggal}</td>
                  <td style={{ color: '#0f172a', fontWeight: 500 }}>{r.jamMasuk || '--:-- WIB'}</td>
                  <td style={{ color: r.jamPulang && r.jamPulang !== '--:-- WIB' ? '#0f172a' : '#ef4444', fontWeight: 500 }}>
                    {r.jamPulang || '--:-- WIB'}
                  </td>
                  <td>
                    <span 
                      style={{ 
                        display: 'inline-flex', 
                        alignItems: 'center', 
                        padding: '3px 12px', 
                        borderRadius: '999px', 
                        backgroundColor: r.status === 'terlambat' ? '#fee2e2' : '#dcfce7', 
                        color: r.status === 'terlambat' ? '#b91c1c' : '#15803d', 
                        fontSize: '12px', 
                        fontWeight: 600 
                      }}
                    >
                      {r.statusLabel || r.jenisLabel || r.jenis}
                    </span>
                    {r.detail && <small className="block muted" style={{ marginTop: '2px' }}>{r.detail}</small>}
                  </td>
                  <td>
                    {r.lampiran?.url ? (
                      <AuthenticatedBuktiButton
                        url={r.lampiran.url}
                        label={r.lampiran.label || 'Lihat Bukti'}
                        title={`Bukti Presensi - ${r.tanggal}`}
                        style={{ fontSize: '12.5px' }}
                      />
                    ) : (
                      <span style={{ color: '#64748b', fontWeight: 500, fontSize: '12.5px' }}>
                        {r.lampiran?.label || '—'}
                      </span>
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => setSelectedRow(r)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '5px 14px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        backgroundColor: '#ffffff',
                        color: '#008eaa',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        transition: 'all 0.15s ease'
                      }}
                      onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#008eaa'; e.currentTarget.style.backgroundColor = '#f0fdfa'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#cbd5e1'; e.currentTarget.style.backgroundColor = '#ffffff'; }}
                    >
                      <Eye size={13} />
                      <span>Lihat</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedRow && (
        <PresensiDetailModal
          id={selectedRow.id}
          item={selectedRow}
          onClose={() => setSelectedRow(null)}
        />
      )}
    </section>
  );
}
