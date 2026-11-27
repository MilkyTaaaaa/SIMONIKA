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
import { feedbackService } from '../../services/feedbackService';
import { ENDPOINTS } from '../../config/api';
import { downloadBlob, fetchBlob, errorMessage } from '../../services/apiClient';
import { LoadingState, EmptyState, ErrorState } from '../../components/ui/States';
import './admin.css';

function parseCsvText(csvText) {
    const clean = String(csvText || '').replace(/^\uFEFF/, '');
    const rows = [];
    let row = [];
    let cell = '';
    let inQuotes = false;

    for (let i = 0; i < clean.length; i += 1) {
        const ch = clean[i];
        const next = clean[i + 1];
        if (inQuotes) {
            if (ch === '"' && next === '"') {
                cell += '"';
                i += 1;
            } else if (ch === '"') {
                inQuotes = false;
            } else {
                cell += ch;
            }
        } else if (ch === '"') {
            inQuotes = true;
        } else if (ch === ',') {
            row.push(cell);
            cell = '';
        } else if (ch === '\r' && next === '\n') {
            row.push(cell);
            rows.push(row);
            row = [];
            cell = '';
            i += 1;
        } else if (ch === '\n' || ch === '\r') {
            row.push(cell);
            rows.push(row);
            row = [];
            cell = '';
        } else {
            cell += ch;
        }
    }
    if (cell.length > 0 || row.length > 0) {
        row.push(cell);
        rows.push(row);
    }
    return rows.filter((r) => r.some((v) => String(v).trim() !== ''));
}

function escapeHtml(val) {
    return String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function openPdfPrintWindow(title, periode, csvText) {
    const parsed = parseCsvText(csvText);
    const headers = parsed[0] || [];
    const bodyRows = parsed.slice(1);
    const win = window.open('', '_blank', 'width=1100,height=750');
    if (!win) {
        throw new Error('Popup diblokir browser. Izinkan popup untuk mencetak/simpan PDF.');
    }

    const headHtml = headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('');
    const bodyHtml = bodyRows.length > 0
        ? bodyRows.map((r) => `<tr>${headers.map((_, idx) => `<td>${escapeHtml(r[idx] ?? '')}</td>`).join('')}</tr>`).join('')
        : `<tr><td colspan="${Math.max(1, headers.length)}" style="text-align:center;color:#64748b;padding:18px;">Tidak ada data untuk periode ini.</td></tr>`;

    win.document.open();
    win.document.write(`<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)} - ${escapeHtml(periode)}</title>
<style>
  @page { size: A4 landscape; margin: 12mm; }
  body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 0; padding: 16px; }
  .header { border-bottom: 2px solid #008eaa; padding-bottom: 10px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: flex-end; }
  .header h1 { font-size: 16px; margin: 0 0 4px 0; color: #0f172a; }
  .header p { font-size: 11.5px; margin: 0; color: #475569; }
  table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
  th { background: #f1f5f9; font-weight: 700; color: #1e293b; }
  tr:nth-child(even) td { background: #f8fafc; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <h1>SIMONIKA — ${escapeHtml(title)}</h1>
      <p>Pemerintah Kalurahan Hargomulyo, Kapanewon Kokap, Kulon Progo</p>
    </div>
    <p><strong>Periode:</strong> ${escapeHtml(periode)}</p>
  </div>
  <table>
    <thead><tr>${headHtml}</tr></thead>
    <tbody>${bodyHtml}</tbody>
  </table>
  <script>window.onload = function() { setTimeout(function() { window.print(); }, 250); };</script>
</body>
</html>`);
    win.document.close();
}

function LaporanAdmin() {
    const [laporanList, setLaporanList] = useState([]);
    const [intervensiList, setIntervensiList] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [editingItem, setEditingItem] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [exporting, setExporting] = useState(null);
    const [selectedBulan, setSelectedBulan] = useState(() => new Date().toISOString().slice(0, 7));
    const [exportFormat, setExportFormat] = useState('pdf');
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
            const [res, intRes] = await Promise.all([
                kegiatanService.list({ status: 'terkirim' }),
                feedbackService.listLaporanIntervensi().catch(() => ({ data: [] })),
            ]);
            setLaporanList(res?.data ?? []);
            setIntervensiList(intRes?.data ?? []);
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
            showToast('Perubahan laporan berhasil disimpan ke database.');
            await loadData();
        } catch (err) {
            showToast(errorMessage(err));
        } finally {
            setEditingItem(null);
            setSubmitting(false);
        }
    };

    const handleDownloadExcel = async (type) => {
        if (exporting) return;
        setExporting(type);
        try {
            const ext = exportFormat === 'excel' ? 'xls' : exportFormat === 'pdf' ? 'pdf' : 'csv';
            let endpoint = ENDPOINTS.export.laporanHarian;
            let defaultFilename = `laporan-harian-${selectedBulan}.${ext}`;

            if (type === 'Rekap Presensi') {
                endpoint = ENDPOINTS.export.presensi;
                defaultFilename = `rekap-presensi-${selectedBulan}.${ext}`;
            } else if (type === 'Rekomendasi TUKIN') {
                endpoint = ENDPOINTS.export.tukin;
                defaultFilename = `rekomendasi-tukin-${selectedBulan}.${ext}`;
            } else if (type === 'Rekap Kinerja') {
                endpoint = ENDPOINTS.export.laporanHarian;
                defaultFilename = `rekap-kinerja-${selectedBulan}.${ext}`;
            }

            if (exportFormat === 'pdf') {
                const { blob } = await fetchBlob(endpoint, {
                    params: { bulan: selectedBulan, format: 'csv' },
                    accept: 'text/csv,*/*',
                });
                const csvText = await blob.text();
                openPdfPrintWindow(type, selectedBulan, csvText);
                showToast(`Dokumen PDF ${type} periode ${selectedBulan} siap dicetak/disimpan.`);
            } else {
                await downloadBlob(endpoint, {
                    params: { bulan: selectedBulan, format: exportFormat },
                    defaultFilename,
                });
                showToast(`Berkas ${type} (${exportFormat.toUpperCase()}) periode ${selectedBulan} berhasil diunduh.`);
            }
        } catch (err) {
            showToast(err?.message && !err?.status ? err.message : errorMessage(err));
        } finally {
            setExporting(null);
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

                <div className="admin-header-card" style={{ flexWrap: 'wrap', gap: '16px' }}>
                    <div>
                        <h1 className="admin-header-title">Laporan (Rekap Laporan, Edit Laporan, Download Spreadsheet)</h1>
                        <p className="admin-header-subtitle">
                            Pusat audit rekapitulasi laporan kegiatan, koreksi administratif laporan pamong, dan pengunduhan berkas resmi dari server.
                        </p>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                        <input
                            type="month"
                            className="admin-form-input"
                            style={{ width: 'auto', minWidth: '150px' }}
                            value={selectedBulan}
                            onChange={(e) => e.target.value && setSelectedBulan(e.target.value)}
                            aria-label="Pilih periode export"
                            disabled={exporting !== null}
                        />
                        <select
                            className="admin-form-select"
                            style={{ width: 'auto', minWidth: '115px' }}
                            value={exportFormat}
                            onChange={(e) => setExportFormat(e.target.value)}
                            aria-label="Pilih format export"
                            disabled={exporting !== null}
                        >
                            <option value="pdf">PDF (.pdf)</option>
                            <option value="excel">Excel (.xls)</option>
                            <option value="csv">CSV (.csv)</option>
                        </select>
                        <button
                            type="button"
                            className="btn-teal"
                            onClick={() => handleDownloadExcel('Semua Laporan')}
                            disabled={exporting !== null}
                        >
                            <FileSpreadsheet size={16} />
                            <span>{exporting === 'Semua Laporan' ? 'Mengunduh...' : `Unduh Semua (${exportFormat.toUpperCase()})`}</span>
                        </button>
                    </div>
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
                            disabled={exporting !== null}
                        >
                            <Download size={14} />
                            <span>{exporting === 'Rekap Presensi' ? 'Mengunduh...' : 'Unduh'}</span>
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
                            disabled={exporting !== null}
                        >
                            <Download size={14} />
                            <span>{exporting === 'Rekap Kinerja' ? 'Mengunduh...' : 'Unduh'}</span>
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
                            disabled={exporting !== null}
                        >
                            <Download size={14} />
                            <span>{exporting === 'Rekomendasi TUKIN' ? 'Mengunduh...' : 'Unduh'}</span>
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

                <div className="admin-section-card">
                    <div className="admin-card-header">
                        <div>
                            <h3 className="admin-card-title">Laporan Intervensi Bulanan Lurah</h3>
                            <p className="admin-card-subtitle">
                                Catatan pertanggungjawaban dan intervensi kepemimpinan yang diinput oleh Lurah.
                            </p>
                        </div>
                    </div>

                    {intervensiList.length === 0 ? (
                        <EmptyState title="Belum ada laporan intervensi dari Lurah" />
                    ) : (
                        <div className="admin-table-container">
                            <table className="admin-table">
                                <thead>
                                    <tr>
                                        <th>Periode</th>
                                        <th>Tanggal</th>
                                        <th>Penulis</th>
                                        <th>Ringkasan Intervensi</th>
                                        <th>Kendala Utama</th>
                                        <th>Output</th>
                                        <th>Outcome</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {intervensiList.map((item) => (
                                        <tr key={item.id}>
                                            <td style={{ fontWeight: 600 }}>{item.periode}</td>
                                            <td style={{ whiteSpace: 'nowrap' }}>{item.tanggal}</td>
                                            <td style={{ fontWeight: 600 }}>{item.penulis}</td>
                                            <td style={{ maxWidth: '220px' }}>{item.ringkasan}</td>
                                            <td style={{ maxWidth: '180px' }}>{item.kendala}</td>
                                            <td style={{ maxWidth: '180px' }}>{item.output}</td>
                                            <td style={{ maxWidth: '180px' }}>{item.outcome}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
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
