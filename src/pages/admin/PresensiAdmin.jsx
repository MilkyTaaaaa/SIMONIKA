import { useState, useEffect, useCallback } from 'react';
import DashboardLayoutAdmin from '../../components/DashboardLayoutAdmin';
import { Eye } from 'lucide-react';
import PresensiDetailModal from '../../components/presensi/PresensiDetailModal';
import { presensiService } from '../../services/presensiService';
import { dataMasterService } from '../../services/dataMasterService';
import { todayIso } from '../../utils/format';
import { LoadingState, EmptyState, ErrorState } from '../../components/ui/States';
import './admin.css';

function PresensiAdmin() {
    const [search, setSearch] = useState('');
    const [selectedJabatan, setSelectedJabatan] = useState('Pilih Semua Jabatan');
    const [selectedTanggal, setSelectedTanggal] = useState(() => todayIso());
    const [jabatanOptions, setJabatanOptions] = useState([]);
    const [selectedDetail, setSelectedDetail] = useState(null);
    const [currentPage, setCurrentPage] = useState(1);

    const [summary, setSummary] = useState(null);
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [sumRes, listRes, jabRes] = await Promise.all([
                presensiService.getMonitoringSummary({ tanggal: selectedTanggal }),
                presensiService.getMonitoringList({ tanggal: selectedTanggal, page: 1, perPage: 100 }),
                dataMasterService.getJabatan().catch(() => []),
            ]);
            setSummary(sumRes);
            setItems(listRes?.items ?? []);
            setJabatanOptions(jabRes ?? []);
        } catch (err) {
            setError(err);
        } finally {
            setLoading(false);
        }
    }, [selectedTanggal]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const filtered = items.filter(item => {
        const matchSearch = (item.nama || '').toLowerCase().includes(search.toLowerCase()) ||
            (item.jabatan || '').toLowerCase().includes(search.toLowerCase());
        const matchJabatan = selectedJabatan === 'Pilih Semua Jabatan' ||
            (item.jabatan || '').toLowerCase().includes(selectedJabatan.toLowerCase());
        return matchSearch && matchJabatan;
    });

    const itemsPerPage = 6;
    const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
    const paginated = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

    return (
        <DashboardLayoutAdmin>
            <div className="admin-page-container">
                <div className="admin-header-card">
                    <div>
                        <h1 className="admin-header-title">Rekap Presensi Harian</h1>
                        <p className="admin-header-subtitle">
                            Rekapitulasi kehadiran harian dan bulanan pamong kalurahan dengan penguncian geofence dan toleransi kehadiran.
                        </p>
                    </div>
                </div>

                {loading && <LoadingState label="Memuat data presensi..." />}
                {error && <ErrorState error={error} onRetry={loadData} />}

                {!loading && !error && (
                    <>
                        <div className="admin-grid-4">
                            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px 22px' }}>
                                <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 6px 0', fontWeight: 600 }}>Hadir Tepat Waktu</p>
                                <h2 style={{ fontSize: '24px', fontWeight: 700, color: '#0f172a', margin: 0 }}>{summary?.tepatWaktu ?? 0} Pamong</h2>
                            </div>

                            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px 22px' }}>
                                <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 6px 0', fontWeight: 600 }}>Tugas Luar Kedinasan</p>
                                <h2 style={{ fontSize: '24px', fontWeight: 700, color: '#0f172a', margin: 0 }}>{summary?.tugasLuar ?? 0} Pamong</h2>
                            </div>

                            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px 22px' }}>
                                <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 6px 0', fontWeight: 600 }}>Izin / Sakit / Cuti</p>
                                <h2 style={{ fontSize: '24px', fontWeight: 700, color: '#0f172a', margin: 0 }}>{summary?.izinSakitCuti ?? 0} Pamong</h2>
                            </div>

                            <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '18px 22px' }}>
                                <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 6px 0', fontWeight: 600 }}>Terlambat</p>
                                <h2 style={{ fontSize: '24px', fontWeight: 700, color: '#0f172a', margin: 0 }}>{summary?.terlambat ?? 0} Pamong</h2>
                            </div>
                        </div>

                        <div className="admin-section-card">
                            <div className="admin-card-header">
                                <div>
                                    <h3 className="admin-card-title">Catatan Presensi Harian Pamong Hari Ini</h3>
                                    <p className="admin-card-subtitle">
                                        Pemantauan presensi aparatur langsung dari database
                                    </p>
                                </div>
                            </div>

                            <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
                                <div style={{ width: '260px', maxWidth: '100%' }}>
                                    <input
                                        type="text"
                                        className="admin-form-input"
                                        placeholder="Cari nama ..."
                                        value={search}
                                        onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
                                    />
                                </div>

                                <div style={{ width: '220px', maxWidth: '100%' }}>
                                    <select
                                        className="admin-form-select"
                                        value={selectedJabatan}
                                        onChange={(e) => { setSelectedJabatan(e.target.value); setCurrentPage(1); }}
                                    >
                                        <option value="Pilih Semua Jabatan">Pilih Semua Jabatan</option>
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
                                        type="date"
                                        className="admin-form-input"
                                        value={selectedTanggal}
                                        onChange={(e) => {
                                            if (e.target.value) {
                                                setSelectedTanggal(e.target.value);
                                                setCurrentPage(1);
                                            }
                                        }}
                                    />
                                </div>
                            </div>

                            {filtered.length === 0 ? (
                                <EmptyState title="Belum ada riwayat presensi hari ini" />
                            ) : (
                                <>
                                    <div className="admin-table-container">
                                        <table className="admin-table">
                                            <thead>
                                                <tr>
                                                    <th>NAMA PAMONG</th>
                                                    <th>JABATAN</th>
                                                    <th>JAM PRESENSI</th>
                                                    <th>JENIS PRESENSI</th>
                                                    <th>LAMPIRAN BUKTI</th>
                                                    <th>AKSI</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {paginated.map((row) => (
                                                    <tr key={row.id}>
                                                        <td style={{ fontWeight: 600 }}>{row.nama}</td>
                                                        <td>{row.jabatan}</td>
                                                        <td>{row.jamMasuk}</td>
                                                        <td>
                                                            <span className={
                                                                row.jenis === 'hadir' ? 'badge-status-green' :
                                                                row.jenis === 'tugas_luar' ? 'badge-status-teal' :
                                                                'badge-status-amber'
                                                            }>
                                                                {row.jenisLabel}
                                                            </span>
                                                        </td>
                                                        <td>
                                                            <span style={{ color: '#008eaa', fontWeight: 500 }}>
                                                                {row.lampiran?.label || '—'}
                                                            </span>
                                                        </td>
                                                        <td>
                                                            <button
                                                                type="button"
                                                                className="btn-view-pill"
                                                                onClick={() => setSelectedDetail(row)}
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
                                        <span>Menampilkan {paginated.length} dari {filtered.length} catatan presensi</span>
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
                    </>
                )}

                {selectedDetail && (
                    <PresensiDetailModal
                        item={selectedDetail}
                        onClose={() => setSelectedDetail(null)}
                    />
                )}
            </div>
        </DashboardLayoutAdmin>
    );
}

export default PresensiAdmin;
