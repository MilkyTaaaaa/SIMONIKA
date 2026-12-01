import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import DashboardLayoutAdmin from '../../components/DashboardLayoutAdmin';
import { AuthenticatedBuktiButton } from '../../components/ui/AuthenticatedBukti';
import {
    Users,
    CheckCircle2,
    TrendingUp,
    RotateCcw,
    Eye,
    X,
    ArrowLeft
} from 'lucide-react';
import { kinerjaService } from '../../services/kinerjaService';
import { presensiService } from '../../services/presensiService';
import { feedbackService } from '../../services/feedbackService';
import { dataMasterService } from '../../services/dataMasterService';
import { todayIso } from '../../utils/format';
import { LoadingState, EmptyState, ErrorState } from '../../components/ui/States';
import './admin.css';

function KinerjaAdmin() {
    const currentMonth = todayIso().slice(0, 7);
    const [search, setSearch] = useState('');
    const [selectedJabatan, setSelectedJabatan] = useState('Semua Jabatan');
    const [selectedPeriode, setSelectedPeriode] = useState(currentMonth);
    const [jabatanOptions, setJabatanOptions] = useState([]);
    const [selectedModalItem, setSelectedModalItem] = useState(null);
    const [selectedIntervensi, setSelectedIntervensi] = useState(null);
    const [modalKegiatan, setModalKegiatan] = useState([]);
    const [modalLoading, setModalLoading] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);

    const [rows, setRows] = useState([]);
    const [evaluasiLurah, setEvaluasiLurah] = useState(null);
    const [intervensiList, setIntervensiList] = useState([]);
    const [periodeLabel, setPeriodeLabel] = useState('');
    const [presensiSummary, setPresensiSummary] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [rekapRes, sumRes, intRes, jabRes] = await Promise.all([
                kinerjaService.getRekap({ bulan: selectedPeriode }),
                presensiService.getMonitoringSummary(),
                feedbackService.listLaporanIntervensi({ bulan: selectedPeriode }).catch(() => ({ data: [] })),
                dataMasterService.getJabatan().catch(() => []),
            ]);
            setRows(rekapRes?.data ?? []);
            setEvaluasiLurah(rekapRes?.evaluasiLurah || null);
            setIntervensiList(intRes?.data ?? []);
            setPeriodeLabel(rekapRes?.periodeLabel || selectedPeriode);
            setPresensiSummary(sumRes);
            setJabatanOptions(jabRes ?? []);
        } catch (err) {
            setError(err);
        } finally {
            setLoading(false);
        }
    }, [selectedPeriode]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const handleOpenDetail = async (item) => {
        setSelectedModalItem(item);
        setModalKegiatan([]);
        setModalLoading(true);
        try {
            const res = await kinerjaService.getDetail(item.userId, { bulan: selectedPeriode });
            setModalKegiatan(res?.kegiatan ?? []);
        } catch {
            setModalKegiatan([]);
        } finally {
            setModalLoading(false);
        }
    };

    const handleReset = () => {
        setSearch('');
        setSelectedJabatan('Semua Jabatan');
        setSelectedPeriode(currentMonth);
        setCurrentPage(1);
    };

    const filtered = rows.filter(item => {
        const matchSearch = (item.nama || '').toLowerCase().includes(search.toLowerCase()) ||
            (item.jabatan || '').toLowerCase().includes(search.toLowerCase());
        const matchJabatan = selectedJabatan === 'Semua Jabatan' ||
            (item.jabatan || '').toLowerCase().includes(selectedJabatan.toLowerCase());
        return matchSearch && matchJabatan;
    });

    const itemsPerPage = 8;
    const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
    const paginated = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

    const totalRealisasi = rows.reduce((acc, r) => acc + (r.realisasi ?? 0), 0);
    const avgCapaian = rows.length > 0
        ? (rows.reduce((acc, r) => acc + (r.kinerjaPersen ?? 0), 0) / rows.length).toFixed(1)
        : '0';

    return (
        <DashboardLayoutAdmin>
            <div className="admin-page-container">
                <div className="admin-header-card">
                    <div>
                        <h1 className="admin-header-title">Rekapitulasi Kinerja</h1>
                        <p className="admin-header-subtitle">
                            Pantau target, realisasi, dan capaian kinerja aparatur.
                        </p>
                    </div>
                </div>

                {loading && <LoadingState label="Memuat data kinerja aparatur..." />}
                {error && <ErrorState error={error} onRetry={loadData} />}

                {!loading && !error && (
                    <>
                        <div className="admin-grid-4">
                            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px 22px' }}>
                                <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 6px 0', fontWeight: 600 }}>Hadir Tepat Waktu</p>
                                <h2 style={{ fontSize: '24px', fontWeight: 700, color: '#0f172a', margin: 0 }}>{presensiSummary?.tepatWaktu ?? 0} Pamong</h2>
                            </div>

                            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px 22px' }}>
                                <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 6px 0', fontWeight: 600 }}>Tugas Luar Kedinasan</p>
                                <h2 style={{ fontSize: '24px', fontWeight: 700, color: '#0f172a', margin: 0 }}>{presensiSummary?.tugasLuar ?? 0} Pamong</h2>
                            </div>

                            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px 22px' }}>
                                <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 6px 0', fontWeight: 600 }}>Izin / Sakit / Cuti</p>
                                <h2 style={{ fontSize: '24px', fontWeight: 700, color: '#0f172a', margin: 0 }}>{presensiSummary?.izinSakitCuti ?? 0} Pamong</h2>
                            </div>

                            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px 22px' }}>
                                <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 6px 0', fontWeight: 600 }}>Terlambat</p>
                                <h2 style={{ fontSize: '24px', fontWeight: 700, color: '#0f172a', margin: 0 }}>{presensiSummary?.terlambat ?? 0} Pamong</h2>
                            </div>
                        </div>

                        <div className="admin-grid-3">
                            <div className="admin-mini-stat-card">
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                    <div>
                                        <p className="admin-mini-stat-label">TOTAL APARATUR</p>
                                        <h2 className="admin-mini-stat-value">{rows.length} <span style={{ fontSize: '14px', fontWeight: 500, color: '#64748b' }}>Aparatur</span></h2>
                                        <p style={{ fontSize: '11.5px', color: '#64748b', margin: '4px 0 0 0' }}>Pamong &amp; Lurah Kalurahan</p>
                                    </div>
                                    <div style={{ background: '#f0f9fb', borderRadius: '8px', padding: '8px' }}>
                                        <Users size={20} color="#008eaa" />
                                    </div>
                                </div>
                            </div>

                            <div className="admin-mini-stat-card">
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                    <div>
                                        <p className="admin-mini-stat-label">TOTAL REALISASI</p>
                                        <h2 className="admin-mini-stat-value">{totalRealisasi} <span style={{ fontSize: '14px', fontWeight: 500, color: '#64748b' }}>kegiatan</span></h2>
                                        <p style={{ fontSize: '11.5px', color: '#64748b', margin: '4px 0 0 0' }}>Realisasi periode {periodeLabel}</p>
                                    </div>
                                    <div style={{ background: '#f0fdf4', borderRadius: '8px', padding: '8px' }}>
                                        <CheckCircle2 size={20} color="#16a34a" />
                                    </div>
                                </div>
                            </div>

                            <div className="admin-mini-stat-card">
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                    <div>
                                        <p className="admin-mini-stat-label">RATA-RATA CAPAIAN</p>
                                        <h2 className="admin-mini-stat-value">{avgCapaian}%</h2>
                                        <p style={{ fontSize: '11.5px', color: '#64748b', margin: '4px 0 0 0' }}>Capaian seluruh aparatur</p>
                                    </div>
                                    <div style={{ background: '#f0f9fb', borderRadius: '8px', padding: '8px' }}>
                                        <TrendingUp size={20} color="#008eaa" />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="admin-section-card">
                            <div className="admin-card-header">
                                <div>
                                    <h3 className="admin-card-title">Daftar Capaian Kinerja Aparatur</h3>
                                    <p className="admin-card-subtitle">
                                        Rekap target dan realisasi kegiatan pada periode {periodeLabel}.
                                    </p>
                                </div>
                            </div>

                            <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
                                <div style={{ width: '280px', maxWidth: '100%' }}>
                                    <input
                                        type="text"
                                        className="admin-form-input"
                                        placeholder="Cari nama aparatur..."
                                        value={search}
                                        onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
                                    />
                                </div>

                                <div style={{ width: '180px', maxWidth: '100%' }}>
                                    <select
                                        className="admin-form-select"
                                        value={selectedJabatan}
                                        onChange={(e) => { setSelectedJabatan(e.target.value); setCurrentPage(1); }}
                                    >
                                        <option value="Semua Jabatan">Semua Jabatan</option>
                                        {jabatanOptions.map((j) => {
                                            const label = j.nama_lokal || j.jabatan;
                                            return (
                                                <option key={j.id} value={label}>{label}</option>
                                            );
                                        })}
                                    </select>
                                </div>

                                <div style={{ width: '180px', maxWidth: '100%' }}>
                                    <input
                                        type="month"
                                        className="admin-form-input"
                                        value={selectedPeriode}
                                        onChange={(e) => {
                                            if (e.target.value) setSelectedPeriode(e.target.value);
                                        }}
                                    />
                                </div>

                                <button
                                    type="button"
                                    className="btn-outline-cancel"
                                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                                    onClick={handleReset}
                                >
                                    <RotateCcw size={14} />
                                    <span>Reset</span>
                                </button>
                            </div>

                            {filtered.length === 0 ? (
                                <EmptyState title="Belum ada data kinerja" />
                            ) : (
                                <>
                                    <div className="admin-table-container">
                                        <table className="admin-table">
                                            <thead>
                                                <tr>
                                                    <th>NAMA PAMONG</th>
                                                    <th>JABATAN</th>
                                                    <th>TARGET</th>
                                                    <th>REALISASI</th>
                                                    <th>CAPAIAN</th>
                                                    <th>STATUS</th>
                                                    <th>AKSI</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {paginated.map((item) => (
                                                    <tr key={item.userId}>
                                                        <td style={{ fontWeight: 600 }}>{item.nama}</td>
                                                        <td>{item.jabatan || '—'}</td>
                                                        <td>{item.target}</td>
                                                        <td style={{ fontWeight: 600 }}>{item.realisasi}</td>
                                                        <td style={{ fontWeight: 600, color: '#008eaa' }}>{item.kinerjaPersen}%</td>
                                                        <td>
                                                            <span className="badge-status-green">{item.kategori || 'Terhitung'}</span>
                                                        </td>
                                                        <td>
                                                            <button
                                                                type="button"
                                                                className="btn-view-pill"
                                                                onClick={() => handleOpenDetail(item)}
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

                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', fontSize: '12.5px', color: '#64748b', paddingTop: '10px' }}>
                                        <span>Menampilkan {paginated.length} dari {filtered.length} Aparatur SOTK Kalurahan Hargomulyo</span>
                                        <div style={{ display: 'flex', gap: '6px' }}>
                                            <button
                                                type="button"
                                                className="btn-outline-cancel"
                                                style={{ padding: '5px 12px', fontSize: '12px' }}
                                                disabled={currentPage === 1}
                                                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                            >
                                                Sebelumnya
                                            </button>
                                            <button type="button" className="btn-teal" style={{ padding: '5px 12px', fontSize: '12px' }}>
                                                Hal {currentPage} dari {totalPages}
                                            </button>
                                            <button
                                                type="button"
                                                className="btn-outline-cancel"
                                                style={{ padding: '5px 12px', fontSize: '12px' }}
                                                disabled={currentPage >= totalPages}
                                                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                            >
                                                Selanjutnya
                                            </button>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>

                        {/* Section: Evaluasi Kinerja Lurah & Laporan Intervensi Lurah */}
                        <div className="admin-section-card">
                            <div className="admin-card-header">
                                <div>
                                    <h3 className="admin-card-title">Evaluasi Kinerja &amp; Laporan Intervensi Lurah</h3>
                                    <p className="admin-card-subtitle">
                                        Hasil evaluasi Lurah ({evaluasiLurah?.nama || 'Lurah'}) dan laporan intervensi bulanan yang diinput oleh Lurah.
                                    </p>
                                </div>
                                {evaluasiLurah && (
                                    <span className="badge-status-green" style={{ fontSize: '13px', padding: '6px 14px' }}>
                                        Skor Evaluasi Lurah: {evaluasiLurah.skor}%
                                    </span>
                                )}
                            </div>

                            {evaluasiLurah && (
                                <div className="admin-grid-3">
                                    <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '14px 16px' }}>
                                        <p style={{ margin: '0 0 4px 0', fontSize: '11px', fontWeight: 700, color: '#64748b' }}>PRESENSI LURAH (30%)</p>
                                        <h4 style={{ margin: 0, fontSize: '22px', fontWeight: 700, color: '#0f172a' }}>{evaluasiLurah.presensiLurahPersen}%</h4>
                                    </div>
                                    <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '14px 16px' }}>
                                        <p style={{ margin: '0 0 4px 0', fontSize: '11px', fontWeight: 700, color: '#64748b' }}>RATA-RATA KINERJA PAMONG (65%)</p>
                                        <h4 style={{ margin: 0, fontSize: '22px', fontWeight: 700, color: '#008eaa' }}>{evaluasiLurah.rataRataKinerjaPamong}%</h4>
                                    </div>
                                    <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '14px 16px' }}>
                                        <p style={{ margin: '0 0 4px 0', fontSize: '11px', fontWeight: 700, color: '#64748b' }}>CAKUPAN FEEDBACK LURAH (5%)</p>
                                        <h4 style={{ margin: 0, fontSize: '22px', fontWeight: 700, color: '#16a34a' }}>{evaluasiLurah.feedbackPersen}%</h4>
                                    </div>
                                </div>
                            )}

                            {intervensiList.length === 0 ? (
                                <EmptyState title="Belum ada laporan intervensi dari Lurah" message="Laporan intervensi yang diinput Lurah akan tampil di sini." />
                            ) : (
                                <div className="admin-table-container">
                                    <table className="admin-table">
                                        <thead>
                                            <tr>
                                                <th>PERIODE</th>
                                                <th>TANGGAL DIBUAT</th>
                                                <th>PENULIS</th>
                                                <th>RINGKASAN INTERVENSI</th>
                                                <th>KENDALA UTAMA</th>
                                                <th>STATUS</th>
                                                <th>AKSI</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {intervensiList.map((item) => (
                                                <tr key={item.id}>
                                                    <td style={{ fontWeight: 600 }}>{item.periode}</td>
                                                    <td style={{ whiteSpace: 'nowrap' }}>{item.tanggal}</td>
                                                    <td>{item.penulis}</td>
                                                    <td style={{ maxWidth: '260px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.ringkasan}</td>
                                                    <td style={{ maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.kendala}</td>
                                                    <td><span className="badge-status-green">{item.status}</span></td>
                                                    <td>
                                                        <button
                                                            type="button"
                                                            className="btn-view-pill"
                                                            onClick={() => setSelectedIntervensi(item)}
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

                {selectedModalItem && typeof document !== 'undefined' && createPortal(
                    <div className="admin-modal-overlay" onClick={() => setSelectedModalItem(null)}>
                        <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()}>
                            <div className="admin-modal-header">
                                <div>
                                    <h3 className="admin-modal-title">Detail Kinerja Aparatur</h3>
                                    <p className="admin-modal-subtitle">Detail pemeriksaan kegiatan bulanan</p>
                                </div>
                                <button
                                    type="button"
                                    className="admin-modal-close"
                                    onClick={() => setSelectedModalItem(null)}
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            <div className="admin-modal-body">
                                <div style={{ border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', backgroundColor: '#f8fafc' }}>
                                    <p style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', letterSpacing: '0.05em', textTransform: 'uppercase', margin: '0 0 10px 0' }}>
                                        IDENTITAS APARATUR
                                    </p>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', fontSize: '13px' }}>
                                        <div>
                                            <span style={{ color: '#64748b', fontSize: '11.5px', display: 'block' }}>Nama Aparatur</span>
                                            <strong style={{ fontSize: '14px' }}>{selectedModalItem.nama}</strong>
                                        </div>
                                        <div>
                                            <span style={{ color: '#64748b', fontSize: '11.5px', display: 'block' }}>Jabatan</span>
                                            <strong>{selectedModalItem.jabatan || '—'}</strong>
                                        </div>
                                        <div>
                                            <span style={{ color: '#64748b', fontSize: '11.5px', display: 'block' }}>Periode Bulan</span>
                                            <strong>{selectedModalItem.periodeLabel || periodeLabel}</strong>
                                        </div>
                                    </div>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '14px' }}>
                                    <div style={{ border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', textAlign: 'center', backgroundColor: '#ffffff' }}>
                                        <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>TARGET</span>
                                        <h3 style={{ fontSize: '24px', fontWeight: 700, margin: '6px 0 0 0', color: '#0f172a' }}>
                                            {selectedModalItem.target} Kegiatan
                                        </h3>
                                    </div>
                                    <div style={{ border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', textAlign: 'center', backgroundColor: '#ffffff' }}>
                                        <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Realisasi</span>
                                        <h3 style={{ fontSize: '24px', fontWeight: 700, margin: '6px 0 0 0', color: '#008eaa' }}>
                                            {selectedModalItem.realisasi} Kegiatan
                                        </h3>
                                    </div>
                                    <div style={{ border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', textAlign: 'center', backgroundColor: '#ffffff' }}>
                                        <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Capaian</span>
                                        <h3 style={{ fontSize: '24px', fontWeight: 700, margin: '6px 0 0 0', color: '#16a34a' }}>
                                            {selectedModalItem.kinerjaPersen}%
                                        </h3>
                                    </div>
                                </div>

                                <div>
                                    <h4 style={{ fontSize: '14px', fontWeight: 700, margin: '0 0 10px 0', color: '#0f172a' }}>
                                        Realisasi Kegiatan
                                    </h4>

                                    {modalLoading ? (
                                        <LoadingState label="Memuat daftar kegiatan..." />
                                    ) : modalKegiatan.length === 0 ? (
                                        <EmptyState title="Belum ada kegiatan yang tersedia" />
                                    ) : (
                                        <div style={{ border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'hidden' }}>
                                            <table className="admin-table">
                                                <thead>
                                                    <tr>
                                                        <th>Tanggal</th>
                                                        <th>Nama Kegiatan</th>
                                                        <th>Bukti</th>
                                                        <th>Status</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {modalKegiatan.map((row) => (
                                                        <tr key={row.id}>
                                                            <td>{row.tgl}</td>
                                                            <td>{row.nama}</td>
                                                            <td>
                                                                {row.buktiUrl ? (
                                                                    <AuthenticatedBuktiButton
                                                                        url={row.buktiUrl}
                                                                        label={row.bukti || 'Lihat Bukti'}
                                                                        title={`Bukti Kegiatan - ${row.nama}`}
                                                                    />
                                                                ) : (
                                                                    <span>{row.bukti}</span>
                                                                )}
                                                            </td>
                                                            <td>
                                                                <span className="badge-status-green">{row.status}</span>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="admin-modal-footer">
                                <button
                                    type="button"
                                    className="btn-outline-cancel"
                                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                                    onClick={() => setSelectedModalItem(null)}
                                >
                                    <ArrowLeft size={14} />
                                    <span>Kembali ke Rekap Kinerja</span>
                                </button>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}

                {selectedIntervensi && typeof document !== 'undefined' && createPortal(
                    <div className="admin-modal-overlay" onClick={() => setSelectedIntervensi(null)}>
                        <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()}>
                            <div className="admin-modal-header">
                                <div>
                                    <h3 className="admin-modal-title">Detail Laporan Intervensi Lurah</h3>
                                    <p className="admin-modal-subtitle">Periode {selectedIntervensi.periode} • {selectedIntervensi.tanggal}</p>
                                </div>
                                <button type="button" className="admin-modal-close" onClick={() => setSelectedIntervensi(null)}>
                                    <X size={20} />
                                </button>
                            </div>
                            <div className="admin-modal-body">
                                <div style={{ border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', backgroundColor: '#f8fafc', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                    <div>
                                        <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b' }}>RINGKASAN INTERVENSI</span>
                                        <p style={{ margin: '4px 0 0 0', fontSize: '13.5px', color: '#0f172a', lineHeight: 1.5 }}>{selectedIntervensi.ringkasan}</p>
                                    </div>
                                    <div>
                                        <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b' }}>KENDALA UTAMA</span>
                                        <p style={{ margin: '4px 0 0 0', fontSize: '13.5px', color: '#0f172a', lineHeight: 1.5 }}>{selectedIntervensi.kendala}</p>
                                    </div>
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', borderTop: '1px solid #e2e8f0', paddingTop: '12px' }}>
                                        <div>
                                            <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b' }}>OUTPUT</span>
                                            <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#334155' }}>{selectedIntervensi.output}</p>
                                        </div>
                                        <div>
                                            <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b' }}>OUTCOME</span>
                                            <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#334155' }}>{selectedIntervensi.outcome}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div className="admin-modal-footer">
                                <button type="button" className="btn-outline-cancel" onClick={() => setSelectedIntervensi(null)}>Tutup</button>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}
            </div>
        </DashboardLayoutAdmin>
    );
}

export default KinerjaAdmin;
