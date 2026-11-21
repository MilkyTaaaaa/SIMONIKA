import { useState, useEffect, useCallback } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import {
    Calendar,
    CheckCircle2,
    Lock,
    Eye,
    X
} from 'lucide-react';
import './kinerjapamong.css';
import { kinerjaService } from '../../services/kinerjaService';
import { useAuth } from '../../context/AuthContext';
import { LoadingState, EmptyState, ErrorState } from '../../components/ui/States';

function KinerjaPamong() {
    const { user } = useAuth() || {};
    const currentYear = String(new Date().getFullYear());
    const [tahun, setTahun] = useState(currentYear);
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const [selectedModalItem, setSelectedModalItem] = useState(null);
    const [modalKegiatan, setModalKegiatan] = useState([]);
    const [modalLoading, setModalLoading] = useState(false);

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await kinerjaService.getSaya({ tahun });
            setData(res);
        } catch (err) {
            setError(err);
        } finally {
            setLoading(false);
        }
    }, [tahun]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const handleOpenDetail = async (row) => {
        setSelectedModalItem(row);
        setModalKegiatan([]);
        if (user?.id && row.periodeKode) {
            setModalLoading(true);
            try {
                const detailRes = await kinerjaService.getDetail(user.id, { bulan: row.periodeKode });
                setModalKegiatan(detailRes?.kegiatan ?? []);
            } catch {
                setModalKegiatan([]);
            } finally {
                setModalLoading(false);
            }
        }
    };

    const r = data?.ringkasan;
    const riwayat = data?.riwayat ?? [];
    const totalHadir = r?.totalHadir ?? 0;
    const hariKerja = r?.hariKerja ?? 0;
    const presensiPct = r?.presensiPersen ?? 0;
    const realisasi = r?.realisasi ?? 0;
    const target = r?.target ?? 0;
    const sisaTarget = Math.max(0, target - realisasi);
    const kinerjaPct = r?.kinerjaPersen ?? 0;
    const bobotPresensi = r?.bobotPresensi ?? 30;
    const bobotKinerja = r?.bobotKinerja ?? 70;
    const kontribusiPresensi = r?.kontribusiPresensi ?? 0;
    const kontribusiKinerja = r?.kontribusiKinerja ?? 0;
    const skorAkhir = r?.skor ?? 0;

    return (
        <DashboardLayout>
            <div className="kinerja-container">
                {/* Header */}
                <div className="kinerja-header-card">
                    <h1 className="kinerja-title">Rekapitulasi Kinerja &amp; TUKIN Pamong</h1>
                    <p className="kinerja-subtitle">Rekapitulasi kinerja dan TUKIN Anda berdasarkan integrasi presensi dan capaian target SOTK.</p>
                </div>

                {loading && <LoadingState label="Memuat data kinerja..." />}
                {error && <ErrorState error={error} onRetry={loadData} />}

                {!loading && !error && data && (
                    <>
                        {/* 3 Summary Cards */}
                        <div className="kinerja-top-grid">
                            <div className="kinerja-summary-card">
                                <p className="kinerja-summary-label">REKAP PRESENSI</p>
                                <h2 className="kinerja-summary-value">{totalHadir} / {hariKerja} Hari Hadir</h2>
                                <div className="progress-bar-small-bg">
                                    <div className="progress-bar-small-fill" style={{ width: `${Math.min(100, presensiPct)}%` }}></div>
                                </div>
                            </div>

                            <div className="kinerja-summary-card">
                                <p className="kinerja-summary-label">REKAP KEGIATAN</p>
                                <h2 className="kinerja-summary-value">{realisasi} / {target} Kegiatan</h2>
                                <div className="progress-bar-small-bg">
                                    <div className="progress-bar-small-fill" style={{ width: `${Math.min(100, kinerjaPct)}%` }}></div>
                                </div>
                            </div>

                            <div className="kinerja-summary-card">
                                <p className="kinerja-summary-label">ESTIMASI SKOR TUKIN AKHIR</p>
                                <h2 className="kinerja-summary-value">{r?.skor !== null && r?.skor !== undefined ? `${skorAkhir}%` : '—'}</h2>
                                <div className="progress-bar-small-bg">
                                    <div className="progress-bar-small-fill" style={{ width: `${Math.min(100, skorAkhir)}%`, backgroundColor: '#008eaa' }}></div>
                                </div>
                            </div>
                        </div>

                        {/* Middle 2 Cards */}
                        <div className="kinerja-middle-grid">
                            <div className="kinerja-panel-card">
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                    <h3 className="panel-title-with-icon">
                                        <Calendar size={18} color="#008eaa" />
                                        <span>REKAP PRESENSI</span>
                                    </h3>
                                    <p className="panel-title-sub">
                                        Ringkasan kepatuhan absensi mandiri dan dinas Pamong pada periode {r?.periodeLabel || 'aktif'}.
                                    </p>
                                </div>

                                <div className="presensi-three-boxes">
                                    <div className="presensi-sub-box">
                                        <p className="presensi-sub-label">Hadir</p>
                                        <p className="presensi-sub-value teal-highlight">{r?.hadir ?? 0} hari</p>
                                    </div>
                                    <div className="presensi-sub-box">
                                        <p className="presensi-sub-label">Izin / Sakit</p>
                                        <p className="presensi-sub-value">{r?.izin ?? 0} hari</p>
                                    </div>
                                    <div className="presensi-sub-box">
                                        <p className="presensi-sub-label">Tugas Luar</p>
                                        <p className="presensi-sub-value">{r?.tugasLuar ?? 0} hari</p>
                                    </div>
                                </div>
                            </div>

                            <div className="kinerja-panel-card">
                                <h3 className="panel-title-with-icon">
                                    <CheckCircle2 size={18} color="#008eaa" />
                                    <span>REKAP KEGIATAN</span>
                                </h3>

                                <div className="kegiatan-three-stats">
                                    <div className="kegiatan-sub-stat">
                                        <p className="kegiatan-sub-stat-title">Target SOTK</p>
                                        <p className="kegiatan-sub-stat-sub">(per kegiatan)</p>
                                        <p className="kegiatan-sub-stat-num">{target}</p>
                                    </div>
                                    <div className="kegiatan-sub-stat">
                                        <p className="kegiatan-sub-stat-title">Realisasi</p>
                                        <p className="kegiatan-sub-stat-sub">(per kegiatan)</p>
                                        <p className="kegiatan-sub-stat-num">{realisasi}</p>
                                    </div>
                                    <div className="kegiatan-sub-stat">
                                        <p className="kegiatan-sub-stat-title">Sisa Target</p>
                                        <p className="kegiatan-sub-stat-sub">(per kegiatan)</p>
                                        <p className="kegiatan-sub-stat-num">{sisaTarget}</p>
                                    </div>
                                </div>

                                <div style={{ marginTop: 'auto' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#64748b', marginBottom: '6px' }}>
                                        <span>Pemenuhan Beban Tugas</span>
                                        <span style={{ fontWeight: 700, color: '#0f172a' }}>{kinerjaPct}%</span>
                                    </div>
                                    <div className="progress-bar-small-bg">
                                        <div className="progress-bar-small-fill" style={{ width: `${Math.min(100, kinerjaPct)}%` }}></div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Tukin Pamong Card */}
                        <div className="tukin-card">
                            <div className="tukin-header-row">
                                <div className="tukin-header-left">
                                    <h3>Tukin Pamong</h3>
                                    <p>Kalkulasi berdasarkan presensi dan kinerja</p>
                                </div>
                                <span className="badge-locked-system">
                                    <Lock size={13} />
                                    <span>Perhitungan Terkunci Sistem (Read-only)</span>
                                </span>
                            </div>

                            <div className="formula-banner">
                                <div className="sigma-circle">Σ</div>
                                <p className="formula-text">
                                    Skor Akhir TUKIN = (Skor Presensi × {bobotPresensi}%) + (Skor Kinerja × {bobotKinerja}%)
                                </p>
                            </div>

                            <div className="tukin-three-columns">
                                <div className="tukin-calc-box">
                                    <div>
                                        <p className="tukin-calc-title">KOMPONEN PRESENSI</p>
                                        <h4 className="tukin-calc-value">{presensiPct}%</h4>
                                        <p className="tukin-calc-desc">Tingkat kehadiran Pamong</p>
                                    </div>
                                    <div>
                                        <div className="tukin-calc-meta-row">
                                            <span>Bobot:</span>
                                            <span style={{ fontWeight: 600 }}>{bobotPresensi}%</span>
                                        </div>
                                        <div className="tukin-calc-meta-row" style={{ borderTop: 'none', paddingTop: '4px' }}>
                                            <span>Kontribusi nilai:</span>
                                            <span style={{ fontWeight: 600 }}>{kontribusiPresensi}%</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="tukin-calc-box">
                                    <div>
                                        <p className="tukin-calc-title">KOMPONEN KINERJA</p>
                                        <h4 className="tukin-calc-value">{kinerjaPct}%</h4>
                                        <p className="tukin-calc-desc">Capaian realisasi kegiatan</p>
                                    </div>
                                    <div>
                                        <div className="tukin-calc-meta-row">
                                            <span>Bobot:</span>
                                            <span style={{ fontWeight: 600 }}>{bobotKinerja}%</span>
                                        </div>
                                        <div className="tukin-calc-meta-row" style={{ borderTop: 'none', paddingTop: '4px' }}>
                                            <span>Kontribusi nilai:</span>
                                            <span style={{ fontWeight: 600 }}>{kontribusiKinerja}%</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="tukin-calc-box result-box">
                                    <div>
                                        <p className="tukin-calc-title">HASIL AKUMULASI</p>
                                        <p className="tukin-calc-desc" style={{ marginTop: '4px' }}>Skor Akhir TUKIN:</p>
                                        <h4 className="tukin-calc-value large-result">{skorAkhir}%</h4>
                                    </div>
                                    <div>
                                        <p className="tukin-calc-formula-note">Formula resmi: {kontribusiPresensi}% + {kontribusiKinerja}%</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Riwayat Kinerja Table */}
                        <div className="riwayat-table-card">
                            <div className="riwayat-header-row">
                                <div>
                                    <h3 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 4px 0' }}>Riwayat Kinerja</h3>
                                    <p style={{ fontSize: '13px', color: '#64748b', margin: 0 }}>Riwayat capaian kinerja dan TUKIN bulanan Anda.</p>
                                </div>
                                <select
                                    className="year-select-dropdown"
                                    value={tahun}
                                    onChange={(e) => setTahun(e.target.value)}
                                >
                                    <option value={currentYear}>Tahun {currentYear}</option>
                                    <option value={String(Number(currentYear) - 1)}>Tahun {Number(currentYear) - 1}</option>
                                    <option value={String(Number(currentYear) - 2)}>Tahun {Number(currentYear) - 2}</option>
                                </select>
                            </div>

                            {riwayat.length === 0 ? (
                                <EmptyState title="Belum ada riwayat kinerja pada tahun ini" message="Riwayat akan muncul otomatis setelah ada catatan presensi atau kegiatan." />
                            ) : (
                                <div className="table-responsive">
                                    <table className="rekap-table">
                                        <thead>
                                            <tr>
                                                <th>PERIODE</th>
                                                <th>TARGET</th>
                                                <th>REALISASI</th>
                                                <th>CAPAIAN</th>
                                                <th>SKOR TUKIN</th>
                                                <th>AKSI</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {riwayat.map((row) => (
                                                <tr key={row.id}>
                                                    <td style={{ fontWeight: 500 }}>{row.periode}</td>
                                                    <td>{row.target}</td>
                                                    <td>{row.realisasi}</td>
                                                    <td>{row.capaian}</td>
                                                    <td style={{ fontWeight: 600 }}>{row.tukin}</td>
                                                    <td>
                                                        <button
                                                            type="button"
                                                            className="btn-view-pill"
                                                            onClick={() => handleOpenDetail(row)}
                                                        >
                                                            <Eye size={14} />
                                                            <span>Lihat</span>
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </>
                )}

                {selectedModalItem && (
                    <div className="modal-detail-overlay" onClick={() => setSelectedModalItem(null)}>
                        <div className="modal-detail-dialog" onClick={(e) => e.stopPropagation()}>
                            <div className="modal-detail-header">
                                <div>
                                    <h3 className="modal-detail-title">Detail Kinerja Bulan {selectedModalItem.periode}</h3>
                                    <p className="modal-detail-subtitle">Rincian pemenuhan capaian dan kalkulasi TUKIN</p>
                                </div>
                                <button
                                    type="button"
                                    className="modal-detail-close-btn"
                                    onClick={() => setSelectedModalItem(null)}
                                    aria-label="Tutup"
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            <div className="modal-detail-body">
                                <div>
                                    <h4 className="modal-section-title">Rangkuman Performa</h4>
                                    <div className="modal-performa-card">
                                        <div className="performa-item">
                                            <p className="performa-label">Target</p>
                                            <p className="performa-value">{selectedModalItem.detail?.target ?? selectedModalItem.target} Kegiatan</p>
                                        </div>
                                        <div className="performa-item">
                                            <p className="performa-label">Realisasi</p>
                                            <p className="performa-value">{selectedModalItem.detail?.realisasi ?? selectedModalItem.realisasi} Kegiatan</p>
                                        </div>
                                        <div className="performa-item">
                                            <p className="performa-label">Capaian</p>
                                            <p className="performa-value">
                                                <span>{selectedModalItem.capaian}</span>
                                                {selectedModalItem.detail?.kategori && (
                                                    <span className="badge-sangat-baik">{selectedModalItem.detail.kategori}</span>
                                                )}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <h4 className="modal-section-title">DETAIL TUKIN</h4>
                                    <div className="modal-tukin-box">
                                        <div className="modal-tukin-row">
                                            <span>Presensi : <strong>{selectedModalItem.detail?.presensiPersen ?? 0}%</strong> (Bobot {selectedModalItem.detail?.bobotPresensi ?? 30}%)</span>
                                            <span>Kontribusi : <strong>{selectedModalItem.detail?.kontribusiPresensi ?? 0}%</strong></span>
                                        </div>
                                        <div className="modal-tukin-row">
                                            <span>Kinerja : <strong>{selectedModalItem.detail?.kinerjaPersen ?? 0}%</strong> (Bobot {selectedModalItem.detail?.bobotKinerja ?? 70}%)</span>
                                            <span>Kontribusi : <strong>{selectedModalItem.detail?.kontribusiKinerja ?? 0}%</strong></span>
                                        </div>
                                        <hr className="modal-tukin-divider" />
                                        <div className="modal-tukin-total-row">
                                            <span>Skor Akhir TUKIN</span>
                                            <span style={{ fontSize: '18px', color: '#008eaa' }}>{selectedModalItem.tukin}</span>
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <h4 className="modal-section-title">REALISASI KEGIATAN</h4>
                                    {modalLoading ? (
                                        <LoadingState label="Memuat daftar kegiatan..." />
                                    ) : modalKegiatan.length === 0 ? (
                                        <EmptyState title="Belum ada kegiatan terealisasi pada periode ini" />
                                    ) : (
                                        <div className="modal-realisasi-list">
                                            {modalKegiatan.map((act) => (
                                                <div key={act.id} className="modal-realisasi-row">
                                                    <div style={{ display: 'flex', gap: '20px' }}>
                                                        <span style={{ fontWeight: 600, minWidth: '100px' }}>{act.tgl}</span>
                                                        <span>{act.nama}</span>
                                                    </div>
                                                    <span className="badge-status-selesai" style={{ padding: '2px 12px', fontSize: '11px' }}>
                                                        {act.status}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </DashboardLayout>
    );
}

export default KinerjaPamong;
