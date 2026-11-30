import { Link, useNavigate } from 'react-router-dom';
import DashboardLayoutAdmin from '../../components/DashboardLayoutAdmin';
import { ArrowRight, TrendingUp } from 'lucide-react';
import './admin.css';
import { useAsync } from '../../hooks/useAsync';
import { dashboardService } from '../../services/dashboardService';
import { LoadingState, ErrorState } from '../../components/ui/States';

function DashboardAdmin() {
    const navigate = useNavigate();
    const { data, loading, error, reload } = useAsync(() => dashboardService.getDashboard('admin'), []);

    const stat = data?.statistik || {};
    const totalAparatur = stat.totalAparatur ?? 0;
    const hadirHariIni = stat.hadirHariIni ?? 0;
    const tepatWaktu = stat.tepatWaktu ?? 0;
    const terlambat = stat.terlambat ?? 0;
    const izin = stat.izin ?? 0;
    const tugasLuar = stat.tugasLuar ?? 0;
    const bobotPresensi = stat.bobotPresensi ?? null;
    const bobotKinerja = stat.bobotKinerja ?? null;
    const pengaturanError = data?.pengaturanError || null;
    const totalTarget = stat.totalTarget ?? 0;
    const totalRealisasi = stat.totalRealisasi ?? 0;
    const capaianPersen = stat.capaianPersen ?? 0;

    const pct = (val) => (totalAparatur > 0 ? (val / totalAparatur) * 100 : 0);

    return (
        <DashboardLayoutAdmin>
            <div className="admin-page-container">
                {loading && <LoadingState label="Memuat dashboard Admin..." />}
                {error && <ErrorState error={error} onRetry={reload} />}

                {!loading && !error && data && (
                    <>
                        {/* Top 3 Quick Stats Cards */}
                        <div className="admin-grid-3">
                            <div className="admin-mini-stat-card">
                                <div>
                                    <p className="admin-mini-stat-label">Aparatur Terdaftar</p>
                                    <h2 className="admin-mini-stat-value">{totalAparatur} Aparatur</h2>
                                </div>
                                <Link to="/datamasteradmin" className="admin-mini-stat-link">
                                    <span>Kelola Data Master</span>
                                    <ArrowRight size={14} />
                                </Link>
                            </div>

                            <div className="admin-mini-stat-card">
                                <div>
                                    <p className="admin-mini-stat-label">Formula Bobot Tukin</p>
                                    {bobotPresensi !== null && bobotKinerja !== null ? (
                                        <>
                                            <h2 className="admin-mini-stat-value">{bobotPresensi}% + {bobotKinerja}%</h2>
                                            <p style={{ fontSize: '11px', color: '#64748b', margin: '4px 0 0 0' }}>
                                                {bobotPresensi}% Presensi + {bobotKinerja}% Realisasi Kinerja
                                            </p>
                                        </>
                                    ) : (
                                        <>
                                            <h2 className="admin-mini-stat-value" style={{ color: '#dc2626', fontSize: '18px' }}>Gagal memuat</h2>
                                            <p style={{ fontSize: '11px', color: '#b91c1c', margin: '4px 0 0 0' }}>
                                                {pengaturanError ? 'Konfigurasi bobot TUKIN tidak dapat diambil dari server.' : 'Konfigurasi belum tersedia.'}
                                            </p>
                                        </>
                                    )}
                                </div>
                                <Link to="/tukinadmin" className="admin-mini-stat-link">
                                    <span>Atur Bobot</span>
                                    <ArrowRight size={14} />
                                </Link>
                            </div>

                            <div className="admin-mini-stat-card">
                                <div>
                                    <p className="admin-mini-stat-label">Presensi Hari Ini</p>
                                    <h2 className="admin-mini-stat-value">{hadirHariIni} / {totalAparatur} Hadir</h2>
                                </div>
                                <Link to="/presensiadmin" className="admin-mini-stat-link">
                                    <span>Lihat Rekap Presensi</span>
                                    <ArrowRight size={14} />
                                </Link>
                            </div>
                        </div>

                        {/* Section: REKAP PRESENSI HARI INI */}
                        <div className="admin-section-card">
                            <div className="admin-card-header">
                                <div>
                                    <h3 className="admin-card-title">REKAP PRESENSI HARI INI</h3>
                                    <p className="admin-card-subtitle">
                                        Monitoring kehadiran real-time aparatur pamong dan dukuh wilayah Hargomulyo
                                    </p>
                                </div>
                            </div>

                            <div className="admin-grid-4">
                                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', textAlign: 'center' }}>
                                    <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 6px 0', fontWeight: 600 }}>HADIR</p>
                                    <h3 style={{ fontSize: '28px', fontWeight: 700, color: '#16a34a', margin: '0 0 4px 0' }}>{tepatWaktu}</h3>
                                    <span style={{ fontSize: '11.5px', color: '#64748b' }}>Tepat Waktu</span>
                                </div>

                                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', textAlign: 'center' }}>
                                    <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 6px 0', fontWeight: 600 }}>TERLAMBAT</p>
                                    <h3 style={{ fontSize: '28px', fontWeight: 700, color: '#dc2626', margin: '0 0 4px 0' }}>{terlambat}</h3>
                                    <span style={{ fontSize: '11.5px', color: '#64748b' }}>Lewat Toleransi</span>
                                </div>

                                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', textAlign: 'center' }}>
                                    <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 6px 0', fontWeight: 600 }}>IZIN</p>
                                    <h3 style={{ fontSize: '28px', fontWeight: 700, color: '#475569', margin: '0 0 4px 0' }}>{izin}</h3>
                                    <span style={{ fontSize: '11.5px', color: '#64748b' }}>Keterangan Sah</span>
                                </div>

                                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', textAlign: 'center' }}>
                                    <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 6px 0', fontWeight: 600 }}>TUGAS LUAR</p>
                                    <h3 style={{ fontSize: '28px', fontWeight: 700, color: '#008eaa', margin: '0 0 4px 0' }}>{tugasLuar}</h3>
                                    <span style={{ fontSize: '11.5px', color: '#64748b' }}>Surat Tugas Wilayah</span>
                                </div>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '6px' }}>
                                <span style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>
                                    Distribusi Kehadiran dari {totalAparatur} Aparatur:
                                </span>

                                <div className="segmented-progress-bar">
                                    {tepatWaktu > 0 && <div className="segmented-progress-part part-green" style={{ width: `${pct(tepatWaktu)}%` }}></div>}
                                    {terlambat > 0 && <div className="segmented-progress-part part-red" style={{ width: `${pct(terlambat)}%` }}></div>}
                                    {tugasLuar > 0 && <div className="segmented-progress-part part-teal" style={{ width: `${pct(tugasLuar)}%` }}></div>}
                                </div>

                                <div style={{ display: 'flex', gap: '18px', flexWrap: 'wrap', fontSize: '12px', color: '#475569', marginTop: '4px' }}>
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                        <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: '#16a34a' }}></span>
                                        Hadir ({tepatWaktu})
                                    </span>
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                        <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: '#dc2626' }}></span>
                                        Terlambat ({terlambat})
                                    </span>
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                        <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: '#94a3b8' }}></span>
                                        Izin ({izin})
                                    </span>
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                        <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: '#008eaa' }}></span>
                                        Tugas Luar ({tugasLuar})
                                    </span>
                                </div>
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'center', marginTop: '10px' }}>
                                <button
                                    type="button"
                                    className="btn-teal"
                                    style={{ minWidth: '220px', justifyContent: 'center' }}
                                    onClick={() => navigate('/presensiadmin')}
                                >
                                    Lihat Rekap Presensi
                                </button>
                            </div>
                        </div>

                        {/* Section: REKAP KINERJA BULANAN */}
                        <div className="admin-section-card">
                            <div className="admin-card-header">
                                <div>
                                    <h3 className="admin-card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <TrendingUp size={18} color="#008eaa" />
                                        <span>REKAP KINERJA BULANAN</span>
                                    </h3>
                                    <p className="admin-card-subtitle">
                                        Realisasi output kegiatan pamong kalurahan dan kepala padukuhan periode {stat.periodeLabel || 'berjalan'}
                                    </p>
                                </div>
                            </div>

                            <div className="admin-grid-3">
                                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', textAlign: 'center' }}>
                                    <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 6px 0', fontWeight: 600 }}>TARGET KEGIATAN</p>
                                    <h3 style={{ fontSize: '28px', fontWeight: 700, color: '#0f172a', margin: '0 0 4px 0' }}>{totalTarget}</h3>
                                    <span style={{ fontSize: '11.5px', color: '#64748b' }}>Total Sasaran Kegiatan</span>
                                </div>

                                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', textAlign: 'center' }}>
                                    <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 6px 0', fontWeight: 600 }}>REALISASI</p>
                                    <h3 style={{ fontSize: '28px', fontWeight: 700, color: '#008eaa', margin: '0 0 4px 0' }}>{totalRealisasi}</h3>
                                    <span style={{ fontSize: '11.5px', color: '#64748b' }}>Laporan Terkirim</span>
                                </div>

                                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', textAlign: 'center' }}>
                                    <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 6px 0', fontWeight: 600 }}>CAPAIAN</p>
                                    <h3 style={{ fontSize: '28px', fontWeight: 700, color: '#16a34a', margin: '0 0 4px 0' }}>{capaianPersen}%</h3>
                                    <span style={{ fontSize: '11.5px', color: '#16a34a', fontWeight: 600 }}>
                                        {totalTarget === 0 ? 'Belum ada target' : (capaianPersen >= 75 ? 'Progres Berjalan Baik' : 'Dalam Proses')}
                                    </span>
                                </div>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '6px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                                    <span style={{ color: '#475569', fontWeight: 500 }}>Progres Keseluruhan Kalurahan Hargomulyo</span>
                                    <span style={{ fontWeight: 700, color: '#0f172a' }}>{totalRealisasi} dari {totalTarget} Selesai ({capaianPersen}%)</span>
                                </div>

                                <div style={{ width: '100%', height: '10px', backgroundColor: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                                    <div style={{ height: '100%', width: `${Math.min(100, capaianPersen)}%`, backgroundColor: '#008eaa', borderRadius: '999px' }}></div>
                                </div>
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'center', marginTop: '10px' }}>
                                <button
                                    type="button"
                                    className="btn-teal"
                                    style={{ minWidth: '220px', justifyContent: 'center' }}
                                    onClick={() => navigate('/kinerjaadmin')}
                                >
                                    Lihat Rekap Kinerja
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </DashboardLayoutAdmin>
    );
}

export default DashboardAdmin;
