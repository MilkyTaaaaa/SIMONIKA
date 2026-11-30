import { Link } from "react-router-dom";
import DashboardLayoutLurah from "../../components/DashboardLayoutLurah";
import { useClock } from "../../hooks/useClock";
import { useAsync } from "../../hooks/useAsync";
import { dashboardService } from "../../services/dashboardService";
import { LoadingState, ErrorState, EmptyState } from "../../components/ui/States";
import { Clock } from "lucide-react";
import "./lurah.css";

function DashboardLurah() {
    const { time, date } = useClock();
    const { data, loading, error, reload } = useAsync(() => dashboardService.getDashboard('lurah'), []);

    const pengaturan = data?.pengaturan;
    const rekap = data?.rekapHariIni || {};
    const hadirCount = rekap.hadir ?? 0;
    const terlambatCount = rekap.terlambat ?? 0;
    const izinCount = rekap.izin ?? 0;
    const tugasLuarCount = rekap.tugasLuar ?? 0;
    const totalAparatur = rekap.totalAparatur ?? 0;

    const hadirPct = totalAparatur > 0 ? (hadirCount / totalAparatur) * 100 : 0;
    const terlambatPct = totalAparatur > 0 ? (terlambatCount / totalAparatur) * 100 : 0;
    const izinPct = totalAparatur > 0 ? (izinCount / totalAparatur) * 100 : 0;
    const tugasLuarPct = totalAparatur > 0 ? (tugasLuarCount / totalAparatur) * 100 : 0;

    const pamongList = data?.pamongList || [];
    const ringkasan = data?.ringkasanKinerja || {};
    const evaluasi = data?.evaluasiLurah || {};
    const feedbackBulanIni = data?.feedbackBulanIni || {};

    const startMonThu = pengaturan?.jam_masuk_senin_kamis?.slice(0, 5)?.replace(':', '.') || '07.30';
    const endMonThu = pengaturan?.jam_pulang_senin_kamis?.slice(0, 5)?.replace(':', '.') || '15.45';
    const startFri = pengaturan?.jam_masuk_jumat?.slice(0, 5)?.replace(':', '.') || '07.30';
    const endFri = pengaturan?.jam_pulang_jumat?.slice(0, 5)?.replace(':', '.') || '15.30';

    return (
        <DashboardLayoutLurah>
            <div className="lurah-page-container">
                {/* Header Card */}
                <div className="lurah-header-card">
                    <div className="lurah-header-left">
                        <h1 className="lurah-header-title">Dashboard Lurah</h1>
                        <p className="lurah-header-subtitle">
                            Monitoring kedisiplinan harian aparatur kalurahan, agenda kerja pamong, dan realisasi kinerja Hargomulyo.
                        </p>
                        <p className="lurah-header-schedule">
                            Jam Kerja: Senin-Kamis {startMonThu} - {endMonThu} WIB | Jumat {startFri} - {endFri} WIB.
                        </p>
                    </div>

                    <div className="lurah-clock-card">
                        <div className="lurah-clock-header">
                            <span className="lurah-clock-label">WAKTU PRESENSI SIMONIKA</span>
                            <Clock size={16} color="#0f172a" />
                        </div>
                        <div className="lurah-clock-time">
                            {time} <span>WIB</span>
                        </div>
                        <p className="lurah-clock-date">{date}</p>
                    </div>
                </div>

                {loading && <LoadingState label="Memuat data dashboard Lurah..." />}
                {error && <ErrorState error={error} onRetry={reload} />}

                {!loading && !error && data && (
                    <>
                        {/* Rekap Presensi Hari Ini */}
                        <div className="lurah-section-card">
                            <div className="lurah-card-header">
                                <div>
                                    <h2 className="lurah-card-title">Rekap Presensi Hari Ini</h2>
                                    <p className="lurah-card-subtitle">Ringkasan kehadiran aparatur kalurahan</p>
                                </div>
                            </div>

                            <div className="lurah-stats-grid-4">
                                <div className="lurah-stat-box">
                                    <span className="lurah-stat-box-title">HADIR</span>
                                    <span className="lurah-stat-box-value" style={{ color: '#16a34a' }}>{hadirCount}</span>
                                    <p className="lurah-stat-box-desc">Tepat Waktu di Balai</p>
                                </div>

                                <div className="lurah-stat-box">
                                    <span className="lurah-stat-box-title">TERLAMBAT</span>
                                    <span className="lurah-stat-box-value" style={{ color: '#dc2626' }}>{terlambatCount}</span>
                                    <p className="lurah-stat-box-desc">Lewat Toleransi</p>
                                </div>

                                <div className="lurah-stat-box">
                                    <span className="lurah-stat-box-title">IZIN</span>
                                    <span className="lurah-stat-box-value" style={{ color: '#ca8a04' }}>{izinCount}</span>
                                    <p className="lurah-stat-box-desc">Keterangan Sah</p>
                                </div>

                                <div className="lurah-stat-box">
                                    <span className="lurah-stat-box-title">TUGAS LUAR</span>
                                    <span className="lurah-stat-box-value" style={{ color: '#008eaa' }}>{tugasLuarCount}</span>
                                    <p className="lurah-stat-box-desc">Surat Tugas Wilayah</p>
                                </div>
                            </div>

                            <div className="lurah-dist-container">
                                <div className="lurah-dist-label">Distribusi Kehadiran dari {totalAparatur} Aparatur:</div>
                                <div className="lurah-dist-bar">
                                    {hadirCount > 0 && <div className="lurah-dist-segment" style={{ width: `${hadirPct}%`, background: '#22c55e' }} title={`Hadir: ${hadirCount}`}></div>}
                                    {terlambatCount > 0 && <div className="lurah-dist-segment" style={{ width: `${terlambatPct}%`, background: '#ef4444' }} title={`Terlambat: ${terlambatCount}`}></div>}
                                    {izinCount > 0 && <div className="lurah-dist-segment" style={{ width: `${izinPct}%`, background: '#eab308' }} title={`Izin: ${izinCount}`}></div>}
                                    {tugasLuarCount > 0 && <div className="lurah-dist-segment" style={{ width: `${tugasLuarPct}%`, background: '#008eaa' }} title={`Tugas Luar: ${tugasLuarCount}`}></div>}
                                </div>
                                <div className="lurah-dist-legend">
                                    <div className="lurah-dist-legend-item">
                                        <span className="lurah-dist-dot" style={{ background: '#22c55e' }}></span>
                                        <span>Hadir ({hadirCount})</span>
                                    </div>
                                    <div className="lurah-dist-legend-item">
                                        <span className="lurah-dist-dot" style={{ background: '#ef4444' }}></span>
                                        <span>Terlambat ({terlambatCount})</span>
                                    </div>
                                    <div className="lurah-dist-legend-item">
                                        <span className="lurah-dist-dot" style={{ background: '#eab308' }}></span>
                                        <span>Izin ({izinCount})</span>
                                    </div>
                                    <div className="lurah-dist-legend-item">
                                        <span className="lurah-dist-dot" style={{ background: '#008eaa' }}></span>
                                        <span>Tugas Luar ({tugasLuarCount})</span>
                                    </div>
                                </div>
                            </div>

                            <div style={{ textAlign: 'center', marginTop: '10px' }}>
                                <Link to="/presensilurah" className="lurah-btn-teal" style={{ minWidth: '200px' }}>
                                    Lihat Rekap Presensi
                                </Link>
                            </div>
                        </div>

                        {/* Two Columns Section */}
                        <div className="lurah-grid-2">
                            <div className="lurah-section-card">
                                <div className="lurah-card-header">
                                    <div>
                                        <h2 className="lurah-card-title">Ringkasan Kinerja Pamong</h2>
                                        <p className="lurah-card-subtitle">Realisasi kegiatan periode berjalan</p>
                                    </div>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
                                    <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: '10px', textAlign: 'center', border: '1px solid #e2e8f0' }}>
                                        <p style={{ margin: '0 0 4px 0', fontSize: '11px', color: '#64748b', fontWeight: 600 }}>TOTAL TARGET</p>
                                        <h3 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>{ringkasan.totalTarget ?? 0}</h3>
                                    </div>
                                    <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: '10px', textAlign: 'center', border: '1px solid #e2e8f0' }}>
                                        <p style={{ margin: '0 0 4px 0', fontSize: '11px', color: '#64748b', fontWeight: 600 }}>TOTAL REALISASI</p>
                                        <h3 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: '#0f172a' }}>{ringkasan.totalRealisasi ?? 0}</h3>
                                    </div>
                                    <div style={{ background: '#f0f9fb', padding: '12px 14px', borderRadius: '10px', textAlign: 'center', border: '1px solid #b6e3eb' }}>
                                        <p style={{ margin: '0 0 4px 0', fontSize: '11px', color: '#008eaa', fontWeight: 600 }}>RATA-RATA CAPAIAN</p>
                                        <h3 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: '#008eaa' }}>{ringkasan.rataRataCapaian ?? 0}%</h3>
                                    </div>
                                </div>

                                {pamongList.length === 0 ? (
                                    <EmptyState title="Belum ada data pamong" />
                                ) : (
                                    <div className="lurah-table-wrapper">
                                        <table className="lurah-table">
                                            <thead>
                                                <tr>
                                                    <th>Nama Pamong</th>
                                                    <th>Jabatan</th>
                                                    <th>Target</th>
                                                    <th>Realisasi</th>
                                                    <th>Capaian</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {pamongList.map((p) => (
                                                    <tr key={p.userId}>
                                                        <td style={{ fontWeight: 600 }}>{p.name}</td>
                                                        <td>{p.jabatan}</td>
                                                        <td>{p.target}</td>
                                                        <td>{p.realisasi}</td>
                                                        <td style={{ fontWeight: 600, color: '#16a34a' }}>{p.capaian}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}

                                <div style={{ textAlign: 'left', marginTop: '4px' }}>
                                    <Link to="/kinerjalurah" className="lurah-link-more">
                                        Lihat seluruh capaian di menu Kinerja →
                                    </Link>
                                </div>
                            </div>

                            <div className="lurah-section-card" style={{ height: '100%', justifyContent: 'space-between' }}>
                                <div>
                                    <div className="lurah-card-header">
                                        <div>
                                            <h2 className="lurah-card-title">Evaluasi Kinerja Lurah</h2>
                                            <p className="lurah-card-subtitle">Ringkasan skor periode berjalan</p>
                                        </div>
                                    </div>

                                    <div style={{ margin: '14px 0', textAlign: 'left' }}>
                                        <p style={{ margin: '0 0 4px 0', fontSize: '12px', color: '#64748b', fontWeight: 600, letterSpacing: '0.04em' }}>
                                            SKOR EVALUASI
                                        </p>
                                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                                            <span style={{ fontSize: '42px', fontWeight: 800, color: '#008eaa', lineHeight: 1 }}>
                                                {evaluasi.skor ?? 0}
                                            </span>
                                        </div>
                                        <p style={{ margin: '6px 0 0 0', fontSize: '12px', color: '#64748b' }}>Periode ini</p>
                                    </div>

                                    <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px' }}>
                                            <span style={{ color: '#475569' }}>Presensi Lurah</span>
                                            <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                                                <span style={{ color: '#94a3b8', fontSize: '12px' }}>30%</span>
                                                <span style={{ fontWeight: 700, color: '#0f172a', minWidth: '40px', textAlign: 'right' }}>
                                                    {evaluasi.presensiLurahPersen ?? 0}%
                                                </span>
                                            </div>
                                        </div>

                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px' }}>
                                            <span style={{ color: '#475569' }}>Rata-rata kinerja Pamong</span>
                                            <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                                                <span style={{ color: '#94a3b8', fontSize: '12px' }}>65%</span>
                                                <span style={{ fontWeight: 700, color: '#0f172a', minWidth: '40px', textAlign: 'right' }}>
                                                    {evaluasi.rataRataKinerjaPamong ?? 0}%
                                                </span>
                                            </div>
                                        </div>

                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px' }}>
                                            <span style={{ color: '#475569' }}>Feedback</span>
                                            <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                                                <span style={{ color: '#94a3b8', fontSize: '12px' }}>5%</span>
                                                <span style={{ fontWeight: 700, color: '#0f172a', minWidth: '40px', textAlign: 'right' }}>
                                                    {evaluasi.feedbackPersen ?? 0}%
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div style={{ marginTop: '24px', borderTop: '1px solid #f1f5f9', paddingTop: '16px' }}>
                                    <Link to="/kinerjalurah?tab=lurah" className="lurah-link-more">
                                        Lihat Detail Evaluasi →
                                    </Link>
                                </div>
                            </div>
                        </div>

                        {/* Progres Feedback Bulanan */}
                        <div className="lurah-section-card">
                            <div className="lurah-card-header">
                                <div>
                                    <h2 className="lurah-card-title">PROGRES FEEDBACK BULANAN</h2>
                                    <p className="lurah-card-subtitle">Pemberian feedback kepada Pamong untuk evaluasi kinerja</p>
                                </div>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '24px', flexWrap: 'wrap' }}>
                                <div style={{ minWidth: '180px' }}>
                                    <span style={{ fontSize: '12px', color: '#64748b', display: 'block', marginBottom: '4px' }}>Feedback diberikan</span>
                                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', flexWrap: 'wrap' }}>
                                        <span style={{ fontSize: '28px', fontWeight: 800, color: '#0f172a', lineHeight: 1 }}>
                                            {feedbackBulanIni.jumlah ?? 0}
                                        </span>
                                        <span style={{ fontSize: '13px', fontWeight: 600, color: '#475569' }}>
                                            dari minimum {feedbackBulanIni.target ?? 0} catatan individual
                                        </span>
                                    </div>
                                    <span style={{ fontSize: '11.5px', color: '#64748b', display: 'block', marginTop: '4px' }}>
                                        {(feedbackBulanIni.sisa ?? 0) > 0
                                            ? `Kurang ${feedbackBulanIni.sisa} catatan lagi untuk memenuhi target bulanan`
                                            : (feedbackBulanIni.target ?? 0) > 0
                                                ? 'Target minimum feedback bulanan telah terpenuhi'
                                                : 'Target minimum feedback belum diatur di Data Master'}
                                    </span>
                                </div>

                                <div style={{ flex: 1, minWidth: '240px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12.5px' }}>
                                        <span style={{ color: '#475569', fontWeight: 600 }}>
                                            {feedbackBulanIni.label || `${feedbackBulanIni.jumlah ?? 0} dari minimum ${feedbackBulanIni.target ?? 0} catatan individual`}
                                        </span>
                                        <span style={{ fontSize: '14px', fontWeight: 700, color: '#008eaa' }}>{feedbackBulanIni.persen ?? 0}%</span>
                                    </div>
                                    <div style={{ width: '100%', height: '10px', background: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                                        <div style={{ width: `${Math.min(100, feedbackBulanIni.persen ?? 0)}%`, height: '100%', background: '#008eaa', borderRadius: '999px', transition: 'width 0.3s ease' }}></div>
                                    </div>
                                </div>

                                <div>
                                    <Link to="/feedbacklurah" className="lurah-link-more" style={{ whiteSpace: 'nowrap' }}>
                                        Buka Feedback →
                                    </Link>
                                </div>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </DashboardLayoutLurah>
    );
}

export default DashboardLurah;
