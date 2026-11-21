import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import DashboardLayoutAdmin from '../../components/DashboardLayoutAdmin';
import {
    FileSpreadsheet,
    Calendar,
    TrendingUp,
    DollarSign,
    Download,
    X,
    CheckCircle2,
    ArrowLeft
} from 'lucide-react';
import { kegiatanService } from '../../services/kegiatanService';
import { presensiService } from '../../services/presensiService';
import { kinerjaService } from '../../services/kinerjaService';
import { errorMessage } from '../../services/apiClient';
import { LoadingState, EmptyState, ErrorState } from '../../components/ui/States';
import './admin.css';

function downloadCsv(filename, headers, rows) {
    const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}

function LaporanAdmin() {
    const [laporanList, setLaporanList] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [editingItem, setEditingItem] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [toast, setToast] = useState(null);
    const [currentPage, setCurrentPage] = useState(1);

    const [formEdit, setFormEdit] = useState({
        nama: '',
        deskripsi: '',
        output: '',
        kendala: '',
    });

    const showToast = (msg) => {
        setToast(msg);
        setTimeout(() => setToast(null), 4000);
    };

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await kegiatanService.list({ status: 'terkirim' });
            setLaporanList(res?.data ?? []);
        } catch (err) {
            setError(err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const handleOpenEdit = (item) => {
        setEditingItem(item);
        setFormEdit({
            nama: item.nama || '',
            deskripsi: item.deskripsi || '',
            output: item.output || '',
            kendala: item.kendala || '',
        });
    };

    const handleSaveEdit = async (e) => {
        e.preventDefault();
        if (!editingItem) return;
        setSubmitting(true);
        try {
            await kegiatanService.update(editingItem.id, {
                nama: formEdit.nama,
                deskripsi: formEdit.deskripsi,
                output: formEdit.output,
                kendala: formEdit.kendala,
            });
            setEditingItem(null);
            showToast('Perubahan laporan berhasil disimpan ke database.');
            await loadData();
        } catch (err) {
            showToast(errorMessage(err));
        } finally {
            setSubmitting(false);
        }
    };

    const handleDownloadExcel = async (type) => {
        try {
            if (type === 'Rekap Presensi') {
                const res = await presensiService.getMonitoringList({ page: 1, perPage: 200 });
                const rows = (res?.items ?? []).map((p) => [p.tanggal, p.nama, p.jabatan, p.jamMasuk, p.jamPulang, p.jenisLabel, p.statusLabel, p.lokasi]);
                downloadCsv('rekap-presensi.csv', ['Tanggal', 'Nama', 'Jabatan', 'Jam Masuk', 'Jam Pulang', 'Jenis', 'Status', 'Lokasi'], rows);
            } else if (type === 'Rekap Kinerja') {
                const res = await kinerjaService.getRekap();
                const rows = (res?.data ?? []).map((k) => [k.nama, k.jabatan, k.target, k.realisasi, `${k.kinerjaPersen}%`, k.kategori]);
                downloadCsv('rekap-kinerja.csv', ['Nama', 'Jabatan', 'Target', 'Realisasi', 'Capaian', 'Kategori'], rows);
            } else if (type === 'Rekomendasi TUKIN') {
                const res = await kinerjaService.getTukin();
                const rows = (res?.data ?? []).map((t) => [t.nama, t.jabatan, `${t.presensiPersen}%`, `${t.kinerjaPersen}%`, `${t.skor ?? 0}%`, t.tukinPersen ? `${t.tukinPersen}%` : '-', t.tukinNominal ?? 0]);
                downloadCsv('rekomendasi-tukin.csv', ['Nama', 'Jabatan', 'Skor Presensi', 'Skor Kinerja', 'Skor Akhir', 'Persen TUKIN', 'Nominal TUKIN'], rows);
            } else {
                const rows = laporanList.map((l) => [l.tanggal, l.namaPegawai, l.jabatan, l.nama, l.deskripsi, l.output, l.kendala, l.verifikasi]);
                downloadCsv('semua-laporan-kinerja.csv', ['Tanggal', 'Nama Aparatur', 'Jabatan', 'Agenda/Kegiatan', 'Realisasi', 'Output', 'Kendala', 'Status'], rows);
            }
            showToast(`Berkas ${type} berhasil diunduh dari data aktual.`);
        } catch (err) {
            showToast(errorMessage(err));
        }
    };

    const itemsPerPage = 8;
    const totalPages = Math.max(1, Math.ceil(laporanList.length / itemsPerPage));
    const paginated = laporanList.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

    return (
        <DashboardLayoutAdmin>
            <div className="admin-page-container">
                {toast && (
                    <div className="admin-custom-toast" role="status">
                        <CheckCircle2 size={20} color="#ffffff" />
                        <div>
                            <p style={{ margin: '0 0 2px 0', fontWeight: 700, fontSize: '13.5px' }}>Informasi</p>
                            <p style={{ margin: 0, fontSize: '12px', opacity: 0.9 }}>{toast}</p>
                        </div>
                        <button
                            type="button"
                            style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', marginLeft: 'auto' }}
                            onClick={() => setToast(null)}
                        >
                            <X size={16} />
                        </button>
                    </div>
                )}

                <div className="admin-header-card">
                    <div>
                        <h1 className="admin-header-title">Laporan (Rekap Laporan, Edit Laporan, Download Spreadsheet)</h1>
                        <p className="admin-header-subtitle">
                            Pusat audit rekapitulasi laporan kegiatan, koreksi administratif laporan pamong, dan pengunduhan berkas CSV resmi.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="btn-teal"
                        onClick={() => handleDownloadExcel('Semua Laporan')}
                    >
                        <FileSpreadsheet size={16} />
                        <span>Unduh Semua (CSV)</span>
                    </button>
                </div>

                <div className="admin-grid-3">
                    <div className="admin-mini-stat-card">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <div style={{ background: '#f0f9fb', borderRadius: '8px', padding: '8px' }}>
                                <Calendar size={20} color="#008eaa" />
                            </div>
                            <div>
                                <h4 style={{ margin: '0 0 2px 0', fontSize: '14.5px', fontWeight: 700, color: '#0f172a' }}>
                                    Rekap Presensi
                                </h4>
                                <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>
                                    Rekap kehadiran aparatur
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            className="btn-outline-cancel"
                            style={{ alignSelf: 'flex-start', marginTop: '14px', fontSize: '12px', padding: '6px 14px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                            onClick={() => handleDownloadExcel('Rekap Presensi')}
                        >
                            <Download size={14} />
                            <span>Unduh</span>
                        </button>
                    </div>

                    <div className="admin-mini-stat-card">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <div style={{ background: '#f0fdf4', borderRadius: '8px', padding: '8px' }}>
                                <TrendingUp size={20} color="#16a34a" />
                            </div>
                            <div>
                                <h4 style={{ margin: '0 0 2px 0', fontSize: '14.5px', fontWeight: 700, color: '#0f172a' }}>
                                    Rekap Kinerja
                                </h4>
                                <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>
                                    Realisasi dan capaian kegiatan
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            className="btn-outline-cancel"
                            style={{ alignSelf: 'flex-start', marginTop: '14px', fontSize: '12px', padding: '6px 14px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                            onClick={() => handleDownloadExcel('Rekap Kinerja')}
                        >
                            <Download size={14} />
                            <span>Unduh</span>
                        </button>
                    </div>

                    <div className="admin-mini-stat-card">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <div style={{ background: '#f0f9fb', borderRadius: '8px', padding: '8px' }}>
                                <DollarSign size={20} color="#008eaa" />
                            </div>
                            <div>
                                <h4 style={{ margin: '0 0 2px 0', fontSize: '14.5px', fontWeight: 700, color: '#0f172a' }}>
                                    Rekomendasi TUKIN
                                </h4>
                                <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>
                                    Rekomendasi nilai TUKIN
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            className="btn-outline-cancel"
                            style={{ alignSelf: 'flex-start', marginTop: '14px', fontSize: '12px', padding: '6px 14px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                            onClick={() => handleDownloadExcel('Rekomendasi TUKIN')}
                        >
                            <Download size={14} />
                            <span>Unduh</span>
                        </button>
                    </div>
                </div>

                <div className="admin-section-card">
                    <div className="admin-card-header">
                        <div>
                            <h3 className="admin-card-title">Rekap Laporan Kinerja</h3>
                            <p className="admin-card-subtitle">
                                Rekapitulasi laporan kinerja aparatur yang dapat dikoreksi sebelum finalisasi.
                            </p>
                        </div>
                    </div>

                    {loading && <LoadingState label="Memuat data laporan..." />}
                    {error && <ErrorState error={error} onRetry={loadData} />}
                    {!loading && !error && laporanList.length === 0 && (
                        <EmptyState title="Belum ada laporan kegiatan terkirim" />
                    )}

                    {!loading && !error && laporanList.length > 0 && (
                        <>
                            <div className="admin-table-container">
                                <table className="admin-table">
                                    <thead>
                                        <tr>
                                            <th>Tanggal</th>
                                            <th>Nama Aparatur</th>
                                            <th>Jabatan</th>
                                            <th>Rencana Kegiatan</th>
                                            <th>Uraian Realisasi</th>
                                            <th>Status</th>
                                            <th>Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {paginated.map((item) => (
                                            <tr key={item.id}>
                                                <td style={{ whiteSpace: 'nowrap', fontWeight: 500 }}>{item.tanggal}</td>
                                                <td style={{ fontWeight: 600 }}>{item.namaPegawai}</td>
                                                <td>{item.jabatan}</td>
                                                <td style={{ maxWidth: '220px' }}>{item.nama}</td>
                                                <td style={{ maxWidth: '240px', fontSize: '12.5px', color: '#475569' }}>
                                                    {(item.deskripsi || '').length > 80 ? `${item.deskripsi.slice(0, 80)}...` : (item.deskripsi || '—')}
                                                </td>
                                                <td>
                                                    <span className="badge-status-green" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#16a34a' }}></span>
                                                        <span>{item.disetujui ? 'Disetujui' : 'Terkirim'}</span>
                                                    </span>
                                                </td>
                                                <td>
                                                    <button
                                                        type="button"
                                                        className="btn-outline-cancel"
                                                        style={{ padding: '5px 12px', fontSize: '12px', whiteSpace: 'nowrap' }}
                                                        onClick={() => handleOpenEdit(item)}
                                                        disabled={item.disetujui}
                                                    >
                                                        {item.disetujui ? 'Terkunci' : 'Edit Laporan'}
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', fontSize: '12.5px', color: '#64748b', paddingTop: '10px' }}>
                                <span>Menampilkan {paginated.length} dari {laporanList.length} laporan terdaftar</span>
                                <div style={{ display: 'flex', gap: '6px' }}>
                                    <button
                                        className="btn-outline-cancel"
                                        style={{ padding: '5px 12px', fontSize: '12px' }}
                                        disabled={currentPage === 1}
                                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                    >
                                        Sebelumnya
                                    </button>
                                    <button className="btn-teal" style={{ padding: '5px 12px', fontSize: '12px' }}>
                                        Hal {currentPage} dari {totalPages}
                                    </button>
                                    <button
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

                {editingItem && typeof document !== 'undefined' && createPortal(
                    <div className="admin-modal-overlay" onClick={() => setEditingItem(null)}>
                        <div className="admin-modal-dialog" style={{ maxWidth: '780px' }} onClick={(e) => e.stopPropagation()}>
                            <div className="admin-modal-header" style={{ backgroundColor: '#ffffff', color: '#0f172a', borderBottom: '1px solid #e2e8f0' }}>
                                <div>
                                    <h3 style={{ fontSize: '18px', fontWeight: 700, margin: '0 0 4px 0' }}>Edit &amp; Koreksi Laporan Kinerja</h3>
                                    <p style={{ fontSize: '12.5px', color: '#64748b', margin: 0 }}>
                                        Koreksi administratif laporan aparatur Kalurahan Hargomulyo
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    className="btn-outline-cancel"
                                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 14px', fontSize: '12px' }}
                                    onClick={() => setEditingItem(null)}
                                >
                                    <ArrowLeft size={14} />
                                    <span>Kembali ke Rekap Laporan</span>
                                </button>
                            </div>

                            <form onSubmit={handleSaveEdit}>
                                <div className="admin-modal-body">
                                    <div style={{ border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', backgroundColor: '#f8fafc' }}>
                                        <p style={{ fontSize: '11px', fontWeight: 700, color: '#008eaa', letterSpacing: '0.05em', textTransform: 'uppercase', margin: '0 0 10px 0' }}>
                                            IDENTITAS LAPORAN
                                        </p>
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px', fontSize: '13px' }}>
                                            <div>
                                                <span style={{ color: '#64748b', fontSize: '11.5px', display: 'block' }}>Nama Aparatur</span>
                                                <strong style={{ fontSize: '14px' }}>{editingItem.namaPegawai}</strong>
                                            </div>
                                            <div>
                                                <span style={{ color: '#64748b', fontSize: '11.5px', display: 'block' }}>Jabatan</span>
                                                <strong>{editingItem.jabatan}</strong>
                                            </div>
                                            <div>
                                                <span style={{ color: '#64748b', fontSize: '11.5px', display: 'block' }}>Tanggal Laporan</span>
                                                <strong>{editingItem.tanggal}</strong>
                                            </div>
                                            <div>
                                                <span style={{ color: '#64748b', fontSize: '11.5px', display: 'block' }}>Status</span>
                                                <span className="badge-status-green">{editingItem.status}</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="admin-form-group">
                                        <label className="admin-form-label">RENCANA / AGENDA KEGIATAN</label>
                                        <input
                                            type="text"
                                            className="admin-form-input"
                                            value={formEdit.nama}
                                            onChange={(e) => setFormEdit({ ...formEdit, nama: e.target.value })}
                                            required
                                        />
                                    </div>

                                    <div className="admin-form-group">
                                        <label className="admin-form-label">URAIAN REALISASI KINERJA</label>
                                        <textarea
                                            className="admin-form-textarea"
                                            rows={4}
                                            value={formEdit.deskripsi}
                                            onChange={(e) => setFormEdit({ ...formEdit, deskripsi: e.target.value })}
                                            required
                                        />
                                    </div>

                                    <div className="admin-form-group">
                                        <label className="admin-form-label">OUTPUT / DOKUMEN BUKTI</label>
                                        <input
                                            type="text"
                                            className="admin-form-input"
                                            value={formEdit.output}
                                            onChange={(e) => setFormEdit({ ...formEdit, output: e.target.value })}
                                        />
                                    </div>

                                    <div className="admin-form-group">
                                        <label className="admin-form-label">KENDALA YANG DIHADAPI (BILA ADA)</label>
                                        <input
                                            type="text"
                                            className="admin-form-input"
                                            placeholder="Penjelasan kendala bila ada"
                                            value={formEdit.kendala}
                                            onChange={(e) => setFormEdit({ ...formEdit, kendala: e.target.value })}
                                        />
                                    </div>
                                </div>

                                <div className="admin-modal-footer">
                                    <button
                                        type="button"
                                        className="btn-outline-cancel"
                                        onClick={() => setEditingItem(null)}
                                        disabled={submitting}
                                    >
                                        Batal
                                    </button>
                                    <button
                                        type="submit"
                                        className="btn-teal"
                                        disabled={submitting}
                                    >
                                        {submitting ? 'Menyimpan...' : 'Simpan Perubahan Laporan'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>,
                    document.body
                )}
            </div>
        </DashboardLayoutAdmin>
    );
}

export default LaporanAdmin;
