import { useState, useRef, useEffect, useCallback } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import { AuthenticatedBuktiButton } from '../../components/ui/AuthenticatedBukti';
import {
    Plus,
    ArrowLeft,
    UploadCloud,
    FileText,
    CheckCircle2,
    Lock,
    Pencil,
    Trash2,
    Send,
    X,
    Camera,
    AlertCircle
} from 'lucide-react';
import './kegiatanpamong.css';
import { kegiatanService } from '../../services/kegiatanService';
import { kinerjaService } from '../../services/kinerjaService';
import { errorMessage } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import { todayIso } from '../../utils/format';
import { LoadingState, EmptyState, ErrorState } from '../../components/ui/States';

const truncateTwoWords = (text) => {
    const normalized = String(text || '').trim().replace(/\s+/g, ' ');
    if (!normalized) return '—';
    const words = normalized.split(' ');
    if (words.length <= 2) return normalized;
    return `${words.slice(0, 2).join(' ')}...`;
};

function KegiatanPamong() {
    const { user } = useAuth() || {};
    const [viewMode, setViewMode] = useState('rekap'); // 'rekap' | 'form'
    const [activities, setActivities] = useState([]);
    const [ringkasan, setRingkasan] = useState(null);
    const [rencanaBulanan, setRencanaBulanan] = useState('');
    const [hasRencanaBulanan, setHasRencanaBulanan] = useState(false);
    const [savingRencana, setSavingRencana] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const currentBulan = todayIso().slice(0, 7);

    // Form fields state
    const [tipeEntri, setTipeEntri] = useState('Rencana Harian');
    const [tanggal, setTanggal] = useState(() => todayIso());
    const [nama, setNama] = useState('');
    const [lokasi, setLokasi] = useState('');
    const [deskripsi, setDeskripsi] = useState('');
    const [uploadedFile, setUploadedFile] = useState(null); // File object
    const [uploadedFileName, setUploadedFileName] = useState('');
    const [editingId, setEditingId] = useState(null);

    const [toast, setToast] = useState(null);
    const fileInputRef = useRef(null);

    const showToast = (title, message, type = 'success') => {
        setToast({ title, message, type });
        setTimeout(() => setToast(null), 4500);
    };

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [kegRes, kinRes, renRes] = await Promise.all([
                kegiatanService.list({ scope: 'saya', bulan: currentBulan }),
                kinerjaService.getSaya({ bulan: currentBulan }).catch(() => null),
                kegiatanService.getRencanaBulanan({ bulan: currentBulan }).catch(() => null),
            ]);
            setActivities(kegRes?.data ?? []);
            if (kinRes?.ringkasan) {
                setRingkasan(kinRes.ringkasan);
            }
            const renText = renRes?.rencana_kegiatan || renRes?.data?.rencana_kegiatan || '';
            setRencanaBulanan(renText);
            setHasRencanaBulanan(Boolean(renText));
        } catch (err) {
            setError(err);
        } finally {
            setLoading(false);
        }
    }, [currentBulan]);

    const handleSaveRencanaBulanan = async (e) => {
        e.preventDefault();
        if (!rencanaBulanan.trim()) {
            showToast('Validasi Gagal', 'Isi rencana kegiatan bulanan terlebih dahulu.', 'error');
            return;
        }
        setSavingRencana(true);
        try {
            await kegiatanService.saveRencanaBulanan(
                { bulan: currentBulan, rencana_kegiatan: rencanaBulanan.trim() },
                hasRencanaBulanan
            );
            setHasRencanaBulanan(true);
            showToast('Rencana Bulanan Tersimpan', 'Rencana kegiatan bulanan berhasil disimpan ke database.', 'success');
        } catch (err) {
            showToast('Gagal Menyimpan Rencana', errorMessage(err), 'error');
        } finally {
            setSavingRencana(false);
        }
    };

    useEffect(() => {
        loadData();
    }, [loadData]);

    const ALLOWED_EXTS = ['jpg', 'jpeg', 'png', 'pdf', 'docx'];
    const CONVERTIBLE_IMAGE_EXTS = ['webp', 'jfif'];
    const ALLOWED_MIME_TYPES = [
        'image/jpeg',
        'image/jpg',
        'image/png',
        'image/webp',
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];
    const MAX_FILE_BYTES = 5 * 1024 * 1024;
    const IMAGE_COMPRESS_THRESHOLD = 1.8 * 1024 * 1024;

    const convertImageToJpeg = (file) => new Promise((resolve, reject) => {
        const objectUrl = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            try {
                const maxDim = 1920;
                let { width, height } = img;
                if (width > maxDim || height > maxDim) {
                    const ratio = Math.min(maxDim / width, maxDim / height);
                    width = Math.max(1, Math.round(width * ratio));
                    height = Math.max(1, Math.round(height * ratio));
                }
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, width, height);
                ctx.drawImage(img, 0, 0, width, height);
                canvas.toBlob((blob) => {
                    URL.revokeObjectURL(objectUrl);
                    if (!blob) {
                        reject(new Error('Gagal memproses gambar dari galeri.'));
                        return;
                    }
                    const baseName = String(file.name || 'bukti')
                        .replace(/\.[^/.]+$/, '')
                        .replace(/[^a-zA-Z0-9_-]+/g, '_')
                        .slice(0, 50) || 'bukti';
                    const normalizedFile = new File([blob], `${baseName}.jpg`, {
                        type: 'image/jpeg',
                        lastModified: Date.now(),
                    });
                    resolve(normalizedFile);
                }, 'image/jpeg', 0.85);
            } catch (err) {
                URL.revokeObjectURL(objectUrl);
                reject(err);
            }
        };
        img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            reject(new Error('Format gambar tidak dapat dibaca oleh peramban. Simpan ulang sebagai JPG atau PNG.'));
        };
        img.src = objectUrl;
    });

    const handleFileUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const mime = String(file.type || '').toLowerCase();
        if (mime.startsWith('video/')) {
            showToast('Format Video Tidak Didukung', 'Unggah bukti berformat JPG, PNG, PDF, atau DOCX (tanpa video).', 'error');
            e.target.value = '';
            return;
        }

        const hasDot = file.name.includes('.');
        const ext = hasDot ? (file.name.split('.').pop() || '').toLowerCase() : '';
        const isImage = mime.startsWith('image/') || ['jpg', 'jpeg', 'png', ...CONVERTIBLE_IMAGE_EXTS].includes(ext);
        const isAllowedDoc = ['pdf', 'docx'].includes(ext)
            || mime === 'application/pdf'
            || mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

        if (!isImage && !isAllowedDoc && !ALLOWED_EXTS.includes(ext) && !ALLOWED_MIME_TYPES.includes(mime)) {
            showToast('Format File Tidak Didukung', 'Gunakan berkas berformat JPG, PNG, PDF, atau DOCX.', 'error');
            e.target.value = '';
            return;
        }

        let finalFile = file;
        const needsImageNormalization = isImage && (
            !['jpg', 'jpeg', 'png'].includes(ext)
            || !['image/jpeg', 'image/png'].includes(mime)
            || file.size > IMAGE_COMPRESS_THRESHOLD
        );

        if (needsImageNormalization) {
            try {
                finalFile = await convertImageToJpeg(file);
            } catch (err) {
                showToast('Gagal Memproses Gambar', err?.message || 'Gunakan gambar berformat JPG atau PNG maksimal 5 MB.', 'error');
                e.target.value = '';
                return;
            }
        }

        if (finalFile.size > MAX_FILE_BYTES) {
            showToast('Ukuran File Terlalu Besar', 'Ukuran bukti dokumentasi maksimal 5 MB.', 'error');
            e.target.value = '';
            return;
        }

        setUploadedFile(finalFile);
        setUploadedFileName(finalFile.name);
    };

    const resetForm = () => {
        setEditingId(null);
        setTipeEntri('Rencana Harian');
        setTanggal(todayIso());
        setNama('');
        setLokasi('');
        setDeskripsi('');
        setUploadedFile(null);
        setUploadedFileName('');
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const submitForm = async (status) => {
        const descText = deskripsi.trim();
        const titleText = nama.trim() || (descText.length > 60 ? `${descText.slice(0, 60)}...` : descText);

        if (!tanggal) {
            showToast('Validasi Gagal', 'Tanggal kegiatan wajib diisi.', 'error');
            return;
        }
        if (!titleText) {
            showToast('Validasi Gagal', 'Mohon isi nama atau deskripsi kegiatan.', 'error');
            return;
        }
        if (status === 'terkirim' && !uploadedFile && !uploadedFileName) {
            showToast(
                'Bukti Fisik Wajib Dilampirkan',
                'Lampirkan bukti dokumentasi (JPG/PNG/PDF/DOCX maks 5 MB) untuk mengirim laporan (+1 Poin), atau gunakan tombol Simpan Draft.',
                'error'
            );
            return;
        }

        setSubmitting(true);
        try {
            const normalizedKategori = tipeEntri === 'Pilih Tipe Rencana' ? 'Laporan Harian' : tipeEntri;
            const payload = {
                tanggal,
                nama: titleText,
                lokasi: lokasi.trim() || 'Balai Kalurahan Hargomulyo',
                kategori: normalizedKategori,
                deskripsi: descText || titleText,
                status,
                bukti: uploadedFile || undefined,
            };

            if (editingId) {
                await kegiatanService.update(editingId, payload);
                showToast(
                    status === 'terkirim' ? 'Laporan Berhasil Terkirim' : 'Draft Berhasil Diperbarui',
                    status === 'terkirim' ? 'Laporan Kegiatan berhasil terkirim dan tercatat.' : 'Draft laporan kegiatan berhasil diperbarui.',
                    'success'
                );
            } else {
                await kegiatanService.create(payload);
                showToast(
                    status === 'terkirim' ? 'Laporan Berhasil Terkirim' : 'Draft Berhasil Disimpan',
                    status === 'terkirim' ? 'Laporan Kegiatan berhasil terkirim dan tercatat.' : 'Laporan Kegiatan berhasil disimpan dalam draft.',
                    'success'
                );
            }
            resetForm();
            await loadData();
        } catch (err) {
            showToast('Gagal Menyimpan', errorMessage(err), 'error');
        } finally {
            setSubmitting(false);
        }
    };

    const handleEditDraft = (item) => {
        setEditingId(item.id);
        setTanggal(item.tanggalIso || todayIso());
        setNama(item.judul || item.nama || '');
        setLokasi(item.lokasi || '');
        setTipeEntri(item.kategori || 'Rencana Harian');
        setDeskripsi(item.deskripsi || '');
        setUploadedFile(null);
        setUploadedFileName(item.buktiNama || '');
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleDeleteDraft = async (id) => {
        if (!window.confirm('Apakah Anda yakin ingin menghapus laporan ini?')) return;
        try {
            await kegiatanService.remove(id);
            showToast('Laporan Dihapus', 'Draft laporan kegiatan berhasil dihapus.');
            await loadData();
        } catch (err) {
            showToast('Gagal Menghapus', errorMessage(err), 'error');
        }
    };

    const handleSendDraft = async (id) => {
        try {
            await kegiatanService.kirim(id);
            showToast('Laporan Berhasil Terkirim', 'Laporan Kegiatan berhasil terkirim dan tercatat.', 'success');
            await loadData();
        } catch (err) {
            showToast('Gagal Mengirim', errorMessage(err), 'error');
        }
    };

    const totalTercatat = activities.length;
    const realisasiSelesai = activities.filter(a => a.status === 'terkirim' && a.verifikasi !== 'ditolak').length;
    const sedangBerjalan = activities.filter(a => a.status === 'draft').length;
    const targetBulanan = ringkasan?.target ?? 0;
    const progressPercent = targetBulanan > 0 ? Math.min(100, Math.round((realisasiSelesai / targetBulanan) * 100)) : 0;
    const sisaTarget = Math.max(0, targetBulanan - realisasiSelesai);

    const itemsPerPage = 6;
    const totalPages = Math.max(1, Math.ceil(activities.length / itemsPerPage));
    const displayedActivities = activities.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

    return (
        <DashboardLayout>
            <div className="kegiatan-container">
                {toast && (
                    <div
                        className="custom-png-toast"
                        role="alert"
                        aria-live="polite"
                        style={toast.type === 'error' ? { backgroundColor: '#dc2626', borderColor: '#b91c1c' } : undefined}
                    >
                        <div
                            className="custom-toast-icon"
                            style={toast.type === 'error' ? { backgroundColor: 'rgba(255,255,255,0.2)' } : undefined}
                        >
                            {toast.type === 'error'
                                ? <AlertCircle size={18} color="#ffffff" />
                                : <CheckCircle2 size={18} color="#ffffff" />}
                        </div>
                        <div className="custom-toast-content">
                            <p className="custom-toast-title">{toast.title}</p>
                            <p className="custom-toast-desc">{toast.message}</p>
                        </div>
                        <button
                            type="button"
                            className="custom-toast-close"
                            onClick={() => setToast(null)}
                            aria-label="Tutup notifikasi"
                        >
                            <X size={16} />
                        </button>
                    </div>
                )}

                {viewMode === 'rekap' ? (
                    <>
                        <div className="kegiatan-header-card">
                            <div>
                                <h1 className="kegiatan-title">Rencana &amp; Laporan Kegiatan</h1>
                                <p className="kegiatan-subtitle">Input dan kelola rencana kerja bulanan serta laporan realisasi harian.</p>
                            </div>
                            <button
                                className="btn-primary-teal"
                                onClick={() => {
                                    resetForm();
                                    setViewMode('form');
                                }}
                            >
                                <Plus size={18} />
                                <span>Tambah/Edit Kegiatan</span>
                            </button>
                        </div>

                        {loading && <LoadingState label="Memuat data kegiatan..." />}
                        {error && <ErrorState error={error} onRetry={loadData} />}

                        {!loading && !error && (
                            <>
                                <div className="kegiatan-stats-grid">
                                    <div className="kegiatan-stat-card">
                                        <p className="kegiatan-stat-label">TOTAL KEGIATAN TERCATAT</p>
                                        <h2 className="kegiatan-stat-value">{totalTercatat} Kegiatan</h2>
                                    </div>
                                    <div className="kegiatan-stat-card">
                                        <p className="kegiatan-stat-label">REALISASI SELESAI &amp; SAH</p>
                                        <h2 className="kegiatan-stat-value">{realisasiSelesai} Kegiatan</h2>
                                    </div>
                                    <div className="kegiatan-stat-card">
                                        <p className="kegiatan-stat-label">DRAFT / BERJALAN</p>
                                        <h2 className="kegiatan-stat-value">{sedangBerjalan} Kegiatan</h2>
                                    </div>
                                    <div className="kegiatan-stat-card">
                                        <p className="kegiatan-stat-label">SISA TARGET BULANAN</p>
                                        <h2 className="kegiatan-stat-value">{sisaTarget} Kegiatan</h2>
                                        <span className="kegiatan-stat-sub">Periode: {ringkasan?.periodeLabel || 'Bulan Berjalan'}</span>
                                    </div>
                                </div>

                                <div className="kegiatan-progress-card">
                                    <div className="kegiatan-progress-top">
                                        <h3 className="kegiatan-progress-title">
                                            Progres Pemenuhan Beban Kerja SOTK {user?.jabatan || ''}
                                        </h3>
                                        <div className="kegiatan-progress-counts">
                                            <span>{realisasiSelesai} / {targetBulanan} Kegiatan</span>
                                            <span className="kegiatan-badge-teal">{progressPercent}%</span>
                                        </div>
                                    </div>
                                    <div className="kegiatan-progress-bar-bg">
                                        <div
                                            className="kegiatan-progress-bar-fill"
                                            style={{ width: `${progressPercent}%` }}
                                        />
                                    </div>
                                    <div className="kegiatan-note-box">
                                        <strong>Ketentuan SIMONIKA:</strong> Setiap laporan kegiatan yang dikirim langsung tercatat pada rekap beban kerja bulanan sesuai regulasi Kalurahan Hargomulyo.
                                    </div>
                                </div>

                                <div className="kegiatan-progress-card">
                                    <div className="kegiatan-progress-top" style={{ marginBottom: '10px' }}>
                                        <div>
                                            <h3 className="kegiatan-progress-title" style={{ margin: '0 0 2px 0' }}>
                                                Rencana Kegiatan Bulanan ({ringkasan?.periodeLabel || currentBulan})
                                            </h3>
                                            <p style={{ margin: 0, fontSize: '12.5px', color: '#64748b' }}>
                                                Catat rencana kegiatanmu untuk membantu mengatur aktivitas selama bulan ini.
                                            </p>
                                        </div>
                                        {hasRencanaBulanan && (
                                            <span className="badge-status-selesai">Tersimpan</span>
                                        )}
                                    </div>
                                    <form onSubmit={handleSaveRencanaBulanan} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                        <textarea
                                            className="form-textarea-custom"
                                            rows={3}
                                            placeholder="Tuliskan pokok rencana kerja bulanan Anda untuk periode berjalan..."
                                            value={rencanaBulanan}
                                            onChange={(e) => setRencanaBulanan(e.target.value)}
                                        />
                                        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                                            <button
                                                type="submit"
                                                className="btn-primary-teal"
                                                disabled={savingRencana}
                                            >
                                                <CheckCircle2 size={15} />
                                                <span>{savingRencana ? 'Menyimpan...' : (hasRencanaBulanan ? 'Perbarui Rencana Bulanan' : 'Simpan Rencana Bulanan')}</span>
                                            </button>
                                        </div>
                                    </form>
                                </div>

                                <div className="kegiatan-table-card">
                                    <div className="kegiatan-table-head">
                                        <h3 className="kegiatan-table-title">Rekapitulasi Kegiatan Pamong</h3>
                                        <p className="kegiatan-table-sub">Daftar rekam jejak pelaksanaan tugas kedinasan</p>
                                    </div>

                                    {activities.length === 0 ? (
                                        <EmptyState title="Belum ada kegiatan yang tersedia" message="Klik tombol + Tambah/Edit Kegiatan untuk mencatat kegiatan pertama Anda." />
                                    ) : (
                                        <>
                                            <div className="table-responsive">
                                                <table className="rekap-table">
                                                    <thead>
                                                        <tr>
                                                            <th>TANGGAL</th>
                                                            <th>NAMA KEGIATAN</th>
                                                            <th>LOKASI KEDINASAN</th>
                                                            <th>BUKTI DOKUMEN</th>
                                                            <th>STATUS REALISASI</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {displayedActivities.map((act) => (
                                                            <tr key={act.id}>
                                                                <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{act.tanggal}</td>
                                                                <td>{act.nama}</td>
                                                                <td>{act.lokasi || '—'}</td>
                                                                <td>
                                                                    {act.buktiUrl ? (
                                                                        <AuthenticatedBuktiButton
                                                                            url={act.buktiUrl}
                                                                            label={act.buktiNama || 'Lihat Bukti'}
                                                                            title={`Bukti Kegiatan - ${act.nama}`}
                                                                            style={{ fontWeight: 500 }}
                                                                        />
                                                                    ) : (
                                                                        <span style={{ color: '#64748b' }}>{act.bukti || '—'}</span>
                                                                    )}
                                                                </td>
                                                                <td>
                                                                    <span className={act.status === 'draft' ? 'badge-pill-amber' : 'badge-status-selesai'}>
                                                                        {act.status === 'draft' ? 'Draft' : 'Terkirim'}
                                                                    </span>
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>

                                            <div className="table-pagination-row">
                                                <span>Menampilkan {displayedActivities.length} dari {activities.length} kegiatan</span>
                                                <div className="pagination-controls">
                                                    <button
                                                        className="page-btn"
                                                        disabled={currentPage === 1}
                                                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                                    >
                                                        Sebelumnya
                                                    </button>
                                                    <button className="page-btn active">
                                                        Hal {currentPage} / {totalPages}
                                                    </button>
                                                    <button
                                                        className="page-btn"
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
                    </>
                ) : (
                    <>
                        <div className="kegiatan-header-card">
                            <div>
                                <span className="kegiatan-tag">KEGIATAN</span>
                                <h1 className="kegiatan-title">Form Rencana &amp; Laporan Kegiatan</h1>
                                <p className="kegiatan-subtitle">Input dan kelola rencana kerja bulanan serta laporan realisasi harian.</p>
                            </div>
                            <button
                                className="btn-primary-teal"
                                onClick={() => setViewMode('rekap')}
                            >
                                <ArrowLeft size={16} />
                                <span>Kembali ke Rekap Kegiatan</span>
                            </button>
                        </div>

                        <div className="form-two-column-layout">
                            <div className="form-panel-card">
                                <div className="panel-header-row">
                                    <h3 className="panel-header-title">
                                        {editingId ? 'Edit Draf Kegiatan' : 'Tambah Laporan Kegiatan'}
                                    </h3>
                                    <span className="badge-point-green">+1 Poin Langsung</span>
                                </div>

                                <div className="input-two-cols">
                                    <div className="form-field-group">
                                        <label className="form-field-label">Tipe Entri</label>
                                        <select
                                            className="form-select-custom"
                                            value={tipeEntri}
                                            onChange={(e) => setTipeEntri(e.target.value)}
                                        >
                                            <option value="Rencana Harian">Rencana Harian</option>
                                            <option value="Rencana Bulanan">Rencana Bulanan</option>
                                            <option value="Kegiatan Tambahan">Kegiatan Tambahan</option>
                                        </select>
                                    </div>
                                    <div className="form-field-group">
                                        <label className="form-field-label">Tanggal Kegiatan</label>
                                        <input
                                            type="date"
                                            className="form-input-custom"
                                            value={tanggal}
                                            onChange={(e) => setTanggal(e.target.value)}
                                        />
                                    </div>
                                </div>

                                <div className="input-two-cols">
                                    <div className="form-field-group">
                                        <label className="form-field-label">Nama / Judul Kegiatan</label>
                                        <input
                                            type="text"
                                            className="form-input-custom"
                                            placeholder="Masukkan judul kegiatan..."
                                            value={nama}
                                            onChange={(e) => setNama(e.target.value)}
                                        />
                                    </div>
                                    <div className="form-field-group">
                                        <label className="form-field-label">Lokasi Kedinasan</label>
                                        <input
                                            type="text"
                                            className="form-input-custom"
                                            placeholder="Masukkan lokasi kegiatan..."
                                            value={lokasi}
                                            onChange={(e) => setLokasi(e.target.value)}
                                        />
                                    </div>
                                </div>

                                <div className="form-field-group">
                                    <label className="form-field-label">Deskripsi Laporan</label>
                                    <textarea
                                        className="form-textarea-custom"
                                        rows={4}
                                        placeholder="Tuliskan deskripsi atau hasil kegiatan..."
                                        value={deskripsi}
                                        onChange={(e) => setDeskripsi(e.target.value)}
                                    />
                                </div>

                                <div className="form-field-group">
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <label className="form-field-label">Bukti Fisik (JPG / PNG / PDF / DOCX maks 5 MB)</label>
                                        <span style={{ fontSize: '11px', color: '#dc2626', fontWeight: 600 }}>Tanpa Format Video</span>
                                    </div>

                                    <input
                                        type="file"
                                        ref={fileInputRef}
                                        style={{ display: 'none' }}
                                        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.pdf,.docx"
                                        onChange={handleFileUpload}
                                    />

                                    <div
                                        className="upload-dropzone"
                                        onClick={() => fileInputRef.current?.click()}
                                    >
                                        {uploadedFileName ? (
                                            <>
                                                <FileText size={32} color="#008eaa" />
                                                <p className="upload-dropzone-main" style={{ color: '#008eaa' }}>
                                                    File : {uploadedFileName}
                                                </p>
                                                <p className="upload-dropzone-sub">
                                                    Klik lagi untuk mengganti berkas
                                                </p>
                                            </>
                                        ) : (
                                            <>
                                                <UploadCloud size={32} className="upload-dropzone-icon" />
                                                <p className="upload-dropzone-main">
                                                    Klik untuk mengunggah foto atau dokumen.
                                                </p>
                                                <p className="upload-dropzone-sub">
                                                    Format JPG, PNG, PDF, atau DOCX (Maksimal 5 MB)
                                                </p>
                                            </>
                                        )}
                                    </div>
                                </div>

                                <div className="form-buttons-row" style={{ flexWrap: 'wrap' }}>
                                    {editingId && (
                                        <button
                                            type="button"
                                            className="btn-outline-teal"
                                            style={{ borderColor: '#cbd5e1', color: '#475569' }}
                                            disabled={submitting}
                                            onClick={resetForm}
                                        >
                                            Batal Edit
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        className="btn-outline-teal"
                                        disabled={submitting}
                                        onClick={() => submitForm('draft')}
                                    >
                                        {submitting ? 'Menyimpan...' : 'Simpan Draft'}
                                    </button>
                                    <button
                                        type="button"
                                        className="btn-primary-teal"
                                        disabled={submitting}
                                        onClick={() => submitForm('terkirim')}
                                    >
                                        <CheckCircle2 size={16} />
                                        <span>{submitting ? 'Mengirim...' : 'Simpan (+1 Poin)'}</span>
                                    </button>
                                </div>
                            </div>

                            <div className="form-panel-card">
                                <div className="panel-header-row">
                                    <h3 className="panel-header-title">Daftar Laporan Kegiatan Anda</h3>
                                    <span className="badge-count-blue">{activities.length} Kegiatan Tercatat</span>
                                </div>
                                <p className="form-subtext">
                                    Laporan berstatus Draft masih dapat diedit/dihapus, status Sudah Terkirim terkunci.
                                </p>

                                {activities.length === 0 ? (
                                    <EmptyState title="Belum ada kegiatan tercatat" />
                                ) : (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                                        {activities.map((item) => {
                                            const isBeingEdited = editingId === item.id;
                                            return (
                                            <div
                                                key={item.id}
                                                className="activity-card-item"
                                                style={isBeingEdited ? { borderColor: '#008eaa', boxShadow: '0 0 0 2px rgba(0, 142, 170, 0.14)' } : undefined}
                                            >
                                                <div className="activity-card-header">
                                                    {item.status === 'draft' ? (
                                                        <span className="badge-pill-amber">Draft</span>
                                                    ) : (
                                                        <span className="badge-pill-success">Sudah Terkirim</span>
                                                    )}
                                                    {isBeingEdited && (
                                                        <span
                                                            style={{
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                padding: '2px 10px',
                                                                borderRadius: '999px',
                                                                backgroundColor: '#e0f2fe',
                                                                color: '#0369a1',
                                                                fontSize: '11px',
                                                                fontWeight: 700,
                                                            }}
                                                        >
                                                            Sedang Diedit
                                                        </span>
                                                    )}
                                                    {item.isMalam && (
                                                        <span className="badge-pill-orange">Kegiatan Malam</span>
                                                    )}
                                                    <span>{item.tanggal}{item.kategori ? ` • ${item.kategori}` : ''}</span>
                                                </div>

                                                <h4 className="activity-card-title">{item.judul || item.nama}</h4>
                                                <p className="activity-card-body">{truncateTwoWords(item.deskripsi)}</p>

                                                <div className="activity-card-file">
                                                    {item.isMalam ? (
                                                        <Camera size={14} color="#008eaa" />
                                                    ) : (
                                                        <CheckCircle2 size={14} color={item.buktiUrl ? '#15803d' : '#94a3b8'} />
                                                    )}
                                                    {item.buktiUrl ? (
                                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                                            <span>Bukti terlampir:</span>
                                                            <AuthenticatedBuktiButton
                                                                url={item.buktiUrl}
                                                                label={item.buktiNama || 'Lihat Bukti'}
                                                                title={`Bukti Kegiatan - ${item.judul || item.nama}`}
                                                                style={{ fontWeight: 600 }}
                                                            />
                                                        </span>
                                                    ) : (
                                                        <span style={{ color: '#64748b' }}>Belum ada bukti terlampir</span>
                                                    )}
                                                </div>

                                                <div className="activity-card-footer">
                                                    {item.status === 'draft' ? (
                                                        <>
                                                            <span>Draft belum dikirim</span>
                                                            <div className="draft-actions-group">
                                                                <button
                                                                    type="button"
                                                                    className="btn-draft-edit"
                                                                    onClick={() => handleEditDraft(item)}
                                                                >
                                                                    <Pencil size={13} />
                                                                    <span>Edit</span>
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    className="btn-draft-delete"
                                                                    onClick={() => handleDeleteDraft(item.id)}
                                                                >
                                                                    <Trash2 size={13} />
                                                                    <span>Hapus</span>
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    className="btn-draft-submit"
                                                                    onClick={() => handleSendDraft(item.id)}
                                                                >
                                                                    <Send size={13} />
                                                                    <span>Kirim</span>
                                                                </button>
                                                            </div>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <span>Laporan telah dikirim dan terkunci</span>
                                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                                                <Lock size={13} /> Terkunci (Sistem)
                                                            </span>
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>
                    </>
                )}
            </div>
        </DashboardLayout>
    );
}

export default KegiatanPamong;
