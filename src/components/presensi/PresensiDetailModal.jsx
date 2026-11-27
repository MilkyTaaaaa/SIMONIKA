import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { LoadingState, ErrorState } from '../ui/States.jsx';
import { AuthenticatedBuktiPreview } from '../ui/AuthenticatedBukti.jsx';
import { useAsync } from '../../hooks/useAsync.js';
import { presensiService } from '../../services/presensiService.js';

export default function PresensiDetailModal({ id, item: initialItem, onClose }) {
  const { data: fetchedData, loading, error, reload } = useAsync(
    () => (id ? presensiService.getPresensiDetail(id) : Promise.resolve(null)),
    [id]
  );

  const data = fetchedData || initialItem;

  const nama = data?.nama || data?.name || '—';
  const jabatan = data?.jabatan || '—';
  const jenisPresensi = data?.jenisPresensi || data?.jenisLabel || data?.jenis || '—';
  const tanggal = data?.tanggal || '—';
  const statusLabel = data?.statusLabel || data?.status || '—';
  const jamMasuk = data?.jamMasuk || data?.jam || '—';
  const jamPulang = data?.jamPulang || '—';
  const lokasi = data?.lokasi || '—';
  const validasiGps = data?.validasiGps || '—';
  const alasan = data?.alasan || data?.detail || data?.keterangan || null;
  const fotoUrl = typeof data?.foto === 'string' ? data.foto : data?.lampiran?.url || null;
  const hasBukti = Boolean(fotoUrl);

  const isGreenStatus = ['Tepat Waktu', 'Pulang Awal', 'hadir', 'Hadir'].includes(statusLabel);
  const isRedStatus = ['Terlambat', 'terlambat', 'Tidak Hadir'].includes(statusLabel);

  const modalContent = (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div 
        className="modal" 
        style={{ 
          maxWidth: '780px', 
          width: '100%', 
          borderRadius: '20px', 
          overflow: 'hidden', 
          backgroundColor: '#ffffff',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)' 
        }} 
        role="dialog" 
        aria-modal="true"
      >
        {/* Header */}
        <header 
          style={{ 
            backgroundColor: '#008eaa', 
            color: '#ffffff', 
            padding: '22px 32px', 
            position: 'relative' 
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <h2 style={{ fontSize: '22px', fontWeight: 700, margin: '0 0 6px 0', color: '#ffffff' }}>
                Detail Presensi Pamong
              </h2>
              <div style={{ display: 'flex', gap: '24px', fontSize: '13.5px', color: '#e0f2fe' }}>
                <span>Nama Aparatur : <strong style={{ color: '#ffffff' }}>{nama}</strong></span>
                <span>Jabatan : <strong style={{ color: '#ffffff' }}>{jabatan}</strong></span>
              </div>
            </div>
            <button 
              type="button" 
              onClick={onClose} 
              aria-label="Tutup modal"
              style={{ 
                background: 'none', 
                border: 'none', 
                color: '#ffffff', 
                cursor: 'pointer', 
                padding: '4px',
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: 0.9
              }}
            >
              <X size={22} />
            </button>
          </div>
        </header>

        {/* Body */}
        <div style={{ padding: '24px 32px', maxHeight: 'calc(80vh - 120px)', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {loading && <LoadingState />}
          {error && <ErrorState error={error} onRetry={reload} />}

          {(!loading || data) && (
            <>
              {/* SECTION 1: RINGKASAN PRESENSI */}
              <div>
                <h3 style={{ fontSize: '12px', fontWeight: 700, color: '#334155', letterSpacing: '0.04em', margin: '0 0 12px 0' }}>
                  RINGKASAN PRESENSI
                </h3>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '14px' }}>
                  <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px 18px' }}>
                    <p style={{ margin: '0 0 6px 0', fontSize: '12px', color: '#64748b', fontWeight: 500 }}>Jenis Presensi</p>
                    <p style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>{jenisPresensi}</p>
                  </div>

                  <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px 18px' }}>
                    <p style={{ margin: '0 0 6px 0', fontSize: '12px', color: '#64748b', fontWeight: 500 }}>Tanggal</p>
                    <p style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>{tanggal}</p>
                  </div>

                  <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px 18px' }}>
                    <p style={{ margin: '0 0 6px 0', fontSize: '12px', color: '#64748b', fontWeight: 500 }}>Status</p>
                    <p style={{ 
                      margin: 0, 
                      fontSize: '16px', 
                      fontWeight: 700, 
                      color: isGreenStatus ? '#16a34a' : isRedStatus ? '#dc2626' : '#0f172a' 
                    }}>
                      {statusLabel}
                    </p>
                  </div>
                </div>
              </div>

              {/* SECTION 2: DETAIL PRESENSI */}
              <div>
                <h3 style={{ fontSize: '12px', fontWeight: 700, color: '#334155', letterSpacing: '0.04em', margin: '0 0 12px 0' }}>
                  DETAIL PRESENSI
                </h3>

                <div style={{ border: '1px solid #e2e8f0', borderRadius: '14px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px', backgroundColor: '#ffffff' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                    <div>
                      <p style={{ margin: '0 0 4px 0', fontSize: '12px', color: '#64748b' }}>Waktu Masuk</p>
                      <p style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>{jamMasuk}</p>
                    </div>
                    <div>
                      <p style={{ margin: '0 0 4px 0', fontSize: '12px', color: '#64748b' }}>Waktu Pulang</p>
                      <p style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>{jamPulang}</p>
                    </div>
                  </div>

                  <hr style={{ border: 'none', borderTop: '1px solid #f1f5f9', margin: 0 }} />

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                    <div>
                      <p style={{ margin: '0 0 4px 0', fontSize: '12px', color: '#64748b' }}>Lokasi Presensi</p>
                      <p style={{ margin: 0, fontSize: '13.5px', fontWeight: 600, color: '#0f172a' }}>{lokasi}</p>
                    </div>
                    <div>
                      <p style={{ margin: '0 0 4px 0', fontSize: '12px', color: '#64748b' }}>Validasi GPS</p>
                      <p style={{ 
                        margin: 0, 
                        fontSize: '13.5px', 
                        fontWeight: 600, 
                        color: validasiGps.includes('Valid') ? '#16a34a' : '#64748b' 
                      }}>
                        {validasiGps}
                      </p>
                    </div>
                  </div>

                  {alasan && (
                    <>
                      <hr style={{ border: 'none', borderTop: '1px solid #f1f5f9', margin: 0 }} />
                      <div>
                        <p style={{ margin: '0 0 6px 0', fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Alasan</p>
                        <p style={{ margin: 0, fontSize: '12.5px', color: '#334155', lineHeight: 1.6 }}>
                          "{alasan}"
                        </p>
                      </div>
                    </>
                  )}

                  {hasBukti && (
                    <>
                      <hr style={{ border: 'none', borderTop: '1px solid #f1f5f9', margin: 0 }} />
                      <div>
                        <p style={{ margin: '0 0 8px 0', fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Bukti Presensi</p>
                        <AuthenticatedBuktiPreview
                          url={fotoUrl}
                          alt={`Bukti Presensi ${nama}`}
                          imageStyle={{ maxWidth: '280px', maxHeight: '200px' }}
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Bottom notice & Back button */}
              <div style={{ 
                background: '#f8fafc', 
                border: '1px solid #e2e8f0', 
                borderRadius: '12px', 
                padding: '14px 20px', 
                display: 'flex', 
                justifyContent: 'space-between', 
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '12px',
                marginTop: '4px'
              }}>
                <span style={{ fontSize: '12.5px', color: '#64748b' }}>
                  Periksa waktu, lokasi, dan bukti pada catatan presensi ini.
                </span>
                <button 
                  type="button" 
                  onClick={onClose}
                  style={{ 
                    background: '#008eaa', 
                    color: '#ffffff', 
                    border: 'none', 
                    borderRadius: '8px', 
                    padding: '9px 20px', 
                    fontSize: '13px', 
                    fontWeight: 600, 
                    cursor: 'pointer' 
                  }}
                >
                  Kembali ke Presensi
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}
