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
import { feedbackService } from '../../services/feedbackService';
import { useAuth } from '../../context/AuthContext';
import { todayIso } from '../../utils/format';
import { LoadingState, EmptyState, ErrorState } from '../../components/ui/States';

function KinerjaPamong() {
    const { user } = useAuth() || {};
    const nowIso = todayIso().slice(0, 7);
    const currentYear = nowIso.slice(0, 4);
    const [bulan, setBulan] = useState(nowIso);
    const [tahun, setTahun] = useState(currentYear);
    const [data, setData] = useState(null);
    const [feedbackList, setFeedbackList] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const [selectedModalItem, setSelectedModalItem] = useState(null);
    const [modalKegiatan, setModalKegiatan] = useState([]);
    const [modalLoading, setModalLoading] = useState(false);

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [res, fbRes] = await Promise.all([
                kinerjaService.getSaya({ bulan, tahun }),
                feedbackService.listFeedback({ bulan }).catch(() => ({ data: [] })),
            ]);
            setData(res);
            setFeedbackList(fbRes?.data ?? []);
        } catch (err) {
            setError(err);
        } finally {
            setLoading(false);
        }
    }, [bulan, tahun]);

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
    const bobotPresensi = r?.bobotPresensi ?? null;
    const bobotKinerja = r?.bobotKinerja ?? null;
    const kontribusiPresensi = r?.kontribusiPresensi ?? null;
    const kontribusiKinerja = r?.kontribusiKinerja ?? null;
    const skorAkhir = r?.skor ?? null;
    const paguTukin = r?.paguTukin ?? null;
    const nominalTukin = r?.nominalTukin ?? null;
    const formatRp = (val) => (val !== null && val !== undefined ? `Rp ${Number(val).toLocaleString('id-ID')}` : '—');

    return (
        <DashboardLayout>
            <div className="kinerja-container">
                {/* Header */}
                <div className="kinerja-header-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                    <div>
                        <h1 className="kinerja-title">Rekapitulasi Kinerja &amp; TUKIN Pamong</h1>
                        <p className="kinerja-subtitle">Rekapitulasi kinerja dan TUKIN Anda berdasarkan integrasi presensi dan capaian target SOTK.</p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <label htmlFor="kinerja-bulan-filter" style={{ fontSize: '12px', fontWeight: 600, color: '#475569' }}>Periode:</label>
                        <input
                            id="kinerja-bulan-filter"
                            type="month"
                            className="year-select-dropdown"
                            value={bulan}
                            onChange={(e) => {
                                if (e.target.value) {
                                    setBulan(e.target.value);
                                    setTahun(e.target.value.slice(0, 4));
                                }
                            }}
                        />
                    </div>
                </div>

                {loading && <LoadingState label="Memuat data kinerja..." />}
                {error && <ErrorState error={error} onRetry={loadData} />}

                {!loading && !error && data && (
                    <>
                        {r?.isSnapshotOutdated && (
                            <div style={{ padding: '12px 16px', borderRadius: '10px', background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', fontSize: '12.5px', lineHeight: 1.5 }}>
                                <strong>Perhatian — Snapshot TUKIN Terkunci Sebelum Laporan Terbaru:</strong> TUKIN periode <strong>{r.periodeLabel}</strong> sudah dikunci lebih awal dengan realisasi <strong>{r.realisasiTukin} kegiatan</strong>, sedangkan laporan terkirim aktual Anda saat ini berjumlah <strong>{r.realisasiLive} kegiatan</strong>. Minta Admin membuka kunci (<em>Unlock</em>) pada menu TUKIN agar realisasi terbaru masuk ke perhitungan dan PDF Rekomendasi TUKIN.
                            </div>
                        )}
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
                                    <span>{r?.statusPenguncian || 'Estimasi (Belum Dikunci)'}</span>
                                </span>
                            </div>

                            <div className="formula-banner">
                                <div className="sigma-circle">Σ</div>
                                <p className="formula-text">
                                    {bobotPresensi !== null && bobotKinerja !== null
                                        ? `Skor Akhir TUKIN = (Skor Presensi × ${bobotPresensi}%) + (Skor Kinerja × ${bobotKinerja}%)`
                                        : 'Skor Akhir TUKIN dihitung otomatis oleh sistem sesuai konfigurasi bobot Admin'}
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
                                            <span style={{ fontWeight: 600 }}>{bobotPresensi !== null ? `${bobotPresensi}%` : 'Sesuai Admin'}</span>
                                        </div>
                                        <div className="tukin-calc-meta-row" style={{ borderTop: 'none', paddingTop: '4px' }}>
                                            <span>Kontribusi nilai:</span>
                                            <span style={{ fontWeight: 600 }}>{kontribusiPresensi !== null ? `${kontribusiPresensi}%` : '—'}</span>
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
                                            <span style={{ fontWeight: 600 }}>{bobotKinerja !== null ? `${bobotKinerja}%` : 'Sesuai Admin'}</span>
                                        </div>
                                        <div className="tukin-calc-meta-row" style={{ borderTop: 'none', paddingTop: '4px' }}>
                                            <span>Kontribusi nilai:</span>
                                            <span style={{ fontWeight: 600 }}>{kontribusiKinerja !== null ? `${kontribusiKinerja}%` : '—'}</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="tukin-calc-box result-box">
                                    <div>
                                        <p className="tukin-calc-title">HASIL AKUMULASI</p>
                                        <p className="tukin-calc-desc" style={{ marginTop: '4px' }}>Skor Akhir TUKIN:</p>
                                        <h4 className="tukin-calc-value large-result">{skorAkhir !== null ? `${skorAkhir}%` : '—'}</h4>
                                    </div>
                                    <div>
                                        <p className="tukin-calc-formula-note">
                                            Pagu: {formatRp(paguTukin)} • Estimasi Cair: <strong>{formatRp(nominalTukin)}</strong>
                                            {r?.tukinPersen !== null && r?.tukinPersen !== undefined ? ` (${r.tukinPersen}%)` : ''}
                                        </p>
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
                                    onChange={(e) => {
                                        const nextYear = e.target.value;
                                        setTahun(nextYear);
                                        setBulan(`${nextYear}-${bulan.slice(5, 7)}`);
                                    }}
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

                        {/* Feedback & Arahan Pembinaan Lurah */}
                        <div className="riwayat-table-card">
                            <div className="riwayat-header-row">
                                <div>
                                    <h3 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 4px 0' }}>Feedback &amp; Arahan Lurah</h3>
                                    <p style={{ fontSize: '13px', color: '#64748b', margin: 0 }}>Catatan pembinaan dari Lurah untuk periode {r?.periodeLabel || bulan}.</p>
                                </div>
                            </div>

                            {feedbackList.length === 0 ? (
                                <EmptyState title="Belum ada feedback pada periode ini" message="Catatan pembinaan dari Lurah akan tampil di sini." />
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                    {feedbackList.map((fb) => (
                                        <div
                                            key={fb.id}
                                            style={{
                                                border: '1px solid #e2e8f0',
                                                borderRadius: '12px',
                                                padding: '14px 16px',
                                                backgroundColor: '#f8fafc',
                                                display: 'flex',
                                                flexDirection: 'column',
                                                gap: '6px',
                                            }}
                                        >
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', fontSize: '12px', color: '#64748b' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                                    <strong style={{ color: '#0f172a' }}>{fb.author}</strong>
                                                    <span style={{ padding: '2px 8px', borderRadius: '999px', backgroundColor: '#e0f2fe', color: '#0369a1', fontWeight: 600, fontSize: '11px' }}>
                                                        {fb.jenis}
                                                    </span>
                                                </div>
                                                <span>{fb.tanggal}</span>
                                            </div>
                                            <p style={{ margin: 0, fontSize: '13.5px', color: '#1e293b', lineHeight: 1.6, whiteSpace: 'pre-line', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                                                {fb.catatan}
                                            </p>
                                        </div>
                                    ))}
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
                                            <span>Presensi : <strong>{selectedModalItem.detail?.presensiPersen ?? 0}%</strong> (Bobot {selectedModalItem.detail?.bobotPresensi !== null && selectedModalItem.detail?.bobotPresensi !== undefined ? `${selectedModalItem.detail.bobotPresensi}%` : 'Admin'})</span>
                                            <span>Kontribusi : <strong>{selectedModalItem.detail?.kontribusiPresensi !== null && selectedModalItem.detail?.kontribusiPresensi !== undefined ? `${selectedModalItem.detail.kontribusiPresensi}%` : '—'}</strong></span>
                                        </div>
                                        <div className="modal-tukin-row">
                                            <span>Kinerja : <strong>{selectedModalItem.detail?.kinerjaPersen ?? 0}%</strong> (Bobot {selectedModalItem.detail?.bobotKinerja !== null && selectedModalItem.detail?.bobotKinerja !== undefined ? `${selectedModalItem.detail.bobotKinerja}%` : 'Admin'})</span>
                                            <span>Kontribusi : <strong>{selectedModalItem.detail?.kontribusiKinerja !== null && selectedModalItem.detail?.kontribusiKinerja !== undefined ? `${selectedModalItem.detail.kontribusiKinerja}%` : '—'}</strong></span>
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
