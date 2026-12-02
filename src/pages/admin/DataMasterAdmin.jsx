import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import DashboardLayoutAdmin from '../../components/DashboardLayoutAdmin';
import { 
    Plus, 
    Pencil, 
    Trash2, 
    X, 
    CheckCircle2, 
    User, 
    Lock, 
    DollarSign 
} from 'lucide-react';
import './admin.css';
import { dataMasterService } from '../../services/dataMasterService';
import { errorMessage } from '../../services/apiClient';
import { LoadingState, EmptyState, ErrorState } from '../../components/ui/States';

function DataMasterAdmin() {
    const [aparaturList, setAparaturList] = useState([]);
    const [jabatanList, setJabatanList] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [search, setSearch] = useState('');
    const [currentPage, setCurrentPage] = useState(1);

    // Modal state
    const [modalFormOpen, setModalFormOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [deleteModalItem, setDeleteModalItem] = useState(null);
    const [editingJabatan, setEditingJabatan] = useState(null);
    const [jabatanForm, setJabatanForm] = useState({ nama_lokal: '', beban_kerja_minimal_bulanan: 0 });
    const [jabatanError, setJabatanError] = useState('');

    // Form inputs state
    const [formData, setFormData] = useState({
        nama: '',
        role: 'Pamong',
        jabatan: '',
        jabatanId: null,
        nip: '',
        wilayah: '',
        username: '',
        password: '',
        target: 0,
        pagu: 'Rp 2200000',
    });

    const findJabatan = useCallback((value) => {
        if (value === undefined || value === null || value === '') return null;
        const lower = String(value).trim().toLowerCase();
        return jabatanList.find((j) =>
            String(j.id) === lower ||
            String(j.kode_standar || '').toLowerCase() === lower ||
            String(j.nama_lokal || '').toLowerCase() === lower ||
            String(j.jabatan || '').toLowerCase() === lower
        ) || null;
    }, [jabatanList]);

    // Toast state
    const [toast, setToast] = useState(null);

    const showToast = (title, message) => {
        setToast({ title, message });
        setTimeout(() => setToast(null), 4000);
    };

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [res, jList] = await Promise.all([
                dataMasterService.list({ page: 1, perPage: 200 }),
                dataMasterService.getJabatan()
            ]);
            setAparaturList(res?.all ?? res?.items ?? []);
            setJabatanList(jList ?? []);
        } catch (err) {
            setError(err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const handleOpenEditJabatan = (jab) => {
        setEditingJabatan(jab);
        setJabatanForm({
            nama_lokal: jab.nama_lokal || jab.jabatan || '',
            beban_kerja_minimal_bulanan: jab.target ?? 0,
        });
        setJabatanError('');
    };

    const handleSaveJabatan = async (e) => {
        e.preventDefault();
        if (!editingJabatan) return;
        if (!jabatanForm.nama_lokal.trim()) {
            setJabatanError('Nama jabatan wajib diisi.');
            return;
        }
        setSubmitting(true);
        setJabatanError('');
        try {
            await dataMasterService.updateJabatan(editingJabatan.id, {
                nama_lokal: jabatanForm.nama_lokal.trim(),
                beban_kerja_minimal_bulanan: Number(jabatanForm.beban_kerja_minimal_bulanan),
            });
            showToast('Jabatan Diperbarui', `Pengaturan jabatan ${jabatanForm.nama_lokal.trim()} berhasil disimpan.`);
            await loadData();
        } catch (err) {
            const msg = errorMessage(err);
            setJabatanError(msg);
            showToast('Gagal Memperbarui Jabatan', msg);
        } finally {
            setEditingJabatan(null);
            setSubmitting(false);
        }
    };

    const handleOpenAdd = () => {
        const defaultJab = jabatanList[0] || null;
        setEditingItem(null);
        setFormData({
            nama: '',
            role: 'Pamong',
            jabatan: defaultJab ? (defaultJab.nama_lokal || defaultJab.jabatan) : '',
            jabatanId: defaultJab?.id ?? null,
            nip: '',
            wilayah: '',
            username: '',
            password: '',
            target: defaultJab ? Number(defaultJab.target ?? 0) : 0,
            pagu: 'Rp 2200000',
        });
        setModalFormOpen(true);
    };

    const handleOpenEdit = (item) => {
        const normalizedRole = item.role ? (item.role.charAt(0).toUpperCase() + item.role.slice(1)) : 'Pamong';
        const matchedJab = normalizedRole === 'Pamong'
            ? (findJabatan(item.jabatanId) || findJabatan(item.jabatan) || jabatanList[0] || null)
            : null;
        setEditingItem(item);
        setFormData({
            nama: item.nama,
            role: normalizedRole,
            jabatan: normalizedRole === 'Lurah'
                ? 'Lurah'
                : normalizedRole === 'Admin'
                    ? 'Admin'
                    : (matchedJab ? (matchedJab.nama_lokal || matchedJab.jabatan) : (item.jabatan || '')),
            jabatanId: normalizedRole === 'Pamong' ? (matchedJab?.id ?? item.jabatanId ?? null) : null,
            nip: item.nip || '',
            wilayah: item.wilayah || '',
            username: item.username,
            password: '',
            target: item.targetKegiatan ?? item.target ?? 0,
            pagu: item.paguTukin ? `Rp ${item.paguTukin.toLocaleString('id-ID')}` : (item.pagu || 'Rp 2200000'),
        });
        setModalFormOpen(true);
    };

    const handleRoleChange = (nextRole) => {
        setFormData((prev) => {
            if (nextRole === 'Lurah') {
                return { ...prev, role: nextRole, jabatan: 'Lurah', jabatanId: null };
            }
            if (nextRole === 'Admin') {
                return { ...prev, role: nextRole, jabatan: 'Admin', jabatanId: null };
            }
            const matchedJab = findJabatan(prev.jabatanId) || findJabatan(prev.jabatan) || jabatanList[0] || null;
            return {
                ...prev,
                role: nextRole,
                jabatan: matchedJab ? (matchedJab.nama_lokal || matchedJab.jabatan) : '',
                jabatanId: matchedJab?.id ?? null,
                target: !editingItem && matchedJab ? Number(matchedJab.target ?? 0) : prev.target,
            };
        });
    };

    const handleJabatanChange = (nextJabatanValue) => {
        const matchedJab = findJabatan(nextJabatanValue);
        setFormData((prev) => ({
            ...prev,
            jabatan: matchedJab ? (matchedJab.nama_lokal || matchedJab.jabatan) : nextJabatanValue,
            jabatanId: matchedJab?.id ?? null,
            target: !editingItem && matchedJab ? Number(matchedJab.target ?? 0) : prev.target,
        }));
    };

    const handleSaveForm = async (e) => {
        e.preventDefault();
        if (!formData.nama.trim() || !formData.username.trim()) {
            alert('Mohon isi nama lengkap dan username.');
            return;
        }

        const roleLower = formData.role.toLowerCase();
        const trimmedPassword = formData.password.trim();
        if (!editingItem && trimmedPassword.length < 6) {
            showToast('Validasi Gagal', 'Password minimal 6 karakter.');
            return;
        }
        if (editingItem && trimmedPassword && trimmedPassword.length < 6) {
            showToast('Validasi Gagal', 'Password baru minimal 6 karakter.');
            return;
        }
        setSubmitting(true);
        try {
            const resolvedJabatanId = roleLower === 'pamong'
                ? (formData.jabatanId ?? findJabatan(formData.jabatan)?.id ?? undefined)
                : null;
            if (editingItem) {
                await dataMasterService.update(editingItem.id, {
                    nama: formData.nama.trim(),
                    username: formData.username.trim(),
                    nip: formData.nip.trim(),
                    wilayah: formData.wilayah.trim(),
                    role: roleLower,
                    targetKegiatan: roleLower === 'pamong' ? (Number(formData.target) || 0) : undefined,
                    paguTukin: parseInt(String(formData.pagu).replace(/[^0-9]/g, '')) || 0,
                    jabatan: roleLower === 'pamong' ? formData.jabatan : undefined,
                    jabatanId: resolvedJabatanId,
                    password: trimmedPassword || undefined,
                }, editingItem);
                showToast('Data Aparatur Diperbarui', `Data ${formData.nama.trim()} berhasil diperbarui.`);
            } else {
                await dataMasterService.create({
                    nama: formData.nama.trim(),
                    nip: formData.nip.trim(),
                    username: formData.username.trim(),
                    password: trimmedPassword,
                    role: roleLower,
                    jabatan: roleLower === 'pamong' ? formData.jabatan : undefined,
                    jabatanId: resolvedJabatanId,
                    wilayah: formData.wilayah.trim(),
                    targetKegiatan: roleLower === 'pamong' ? (Number(formData.target) || 0) : undefined,
                    paguTukin: parseInt(String(formData.pagu).replace(/[^0-9]/g, '')) || 0,
                });
                showToast('Data Aparatur Ditambahkan', `Akun aparatur ${formData.nama.trim()} berhasil ditambahkan.`);
            }
            await loadData();
        } catch (err) {
            showToast('Gagal Menyimpan', errorMessage(err));
        } finally {
            setModalFormOpen(false);
            setSubmitting(false);
        }
    };

    const handleConfirmDelete = async () => {
        if (!deleteModalItem) return;
        setSubmitting(true);
        try {
            await dataMasterService.remove(deleteModalItem.id);
            const now = new Date();
            const timeStr = `${String(now.getHours()).padStart(2, '0')}.${String(now.getMinutes()).padStart(2, '0')}.${String(now.getSeconds()).padStart(2, '0')}`;
            showToast('Data Aparatur Dihapus', `Data aparatur berhasil dihapus pada pukul ${timeStr} WIB`);
            await loadData();
        } catch (err) {
            showToast('Gagal Menghapus', errorMessage(err));
        } finally {
            setDeleteModalItem(null);
            setSubmitting(false);
        }
    };

    const filtered = aparaturList.filter(a => 
        a.nama.toLowerCase().includes(search.toLowerCase()) || 
        (a.jabatan || '').toLowerCase().includes(search.toLowerCase()) ||
        a.username.toLowerCase().includes(search.toLowerCase())
    );

    const itemsPerPage = 8;
    const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
    const paginated = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

    return (
        <DashboardLayoutAdmin>
            <div className="admin-page-container">
                {/* Custom Toast matching PNG */}
                {toast && (
                    <div className="admin-custom-toast" role="status">
                        <CheckCircle2 size={20} color="#ffffff" />
                        <div>
                            <p style={{ margin: '0 0 2px 0', fontWeight: 700, fontSize: '13.5px' }}>{toast.title}</p>
                            <p style={{ margin: 0, fontSize: '12px', opacity: 0.9 }}>{toast.message}</p>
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

                {/* Header Card */}
                <div className="admin-header-card">
                    <div>
                        <h1 className="admin-header-title">Data Master</h1>
                        <p className="admin-header-subtitle">
                            Pengelolaan master jabatan, konfigurasi target beban minimal kegiatan per jabatan, dan akun aparatur kalurahan.
                        </p>
                    </div>
                </div>

                {/* Table Section Card */}
                <div className="admin-section-card">
                    <div className="admin-card-header">
                        <div>
                            <h3 className="admin-card-title">Daftar Nama Jabatan & Aparatur Pemerintah Kalurahan</h3>
                            <p className="admin-card-subtitle">
                                Data master pegawai, penetapan jabatan, target kegiatan, dan capaian bulanan
                            </p>
                        </div>
                    </div>

                    {/* Filter and Add Button Row */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                        <div style={{ width: '320px', maxWidth: '100%' }}>
                            <input 
                                type="text"
                                className="admin-form-input"
                                placeholder="Cari nama atau jabatan..."
                                value={search}
                                onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
                            />
                        </div>

                        <button 
                            type="button" 
                            className="btn-teal"
                            onClick={handleOpenAdd}
                        >
                            <Plus size={16} />
                            <span>Tambah Aparatur</span>
                        </button>
                    </div>

                    {loading && <LoadingState label="Memuat data aparatur..." />}
                    {error && <ErrorState error={error} onRetry={loadData} />}
                    {!loading && !error && filtered.length === 0 && (
                        <EmptyState title="Belum ada data aparatur" message="Klik + Tambah Aparatur untuk menambahkan aparatur." />
                    )}

                    {!loading && !error && filtered.length > 0 && (
                        <>
                            {/* Table */}
                            <div className="admin-table-container">
                                <table className="admin-table">
                                    <thead>
                                        <tr>
                                            <th>NAMA LENGKAP</th>
                                            <th>JABATAN</th>
                                            <th>USERNAME</th>
                                            <th>TARGET</th>
                                            <th>PAGU TUKIN</th>
                                            <th>AKSI</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {paginated.map((item) => (
                                            <tr key={item.id}>
                                                <td style={{ fontWeight: 600 }}>{item.nama}</td>
                                                <td>{item.jabatanLabel || item.jabatan || '-'}</td>
                                                <td>
                                                    <span style={{ fontFamily: 'monospace', color: '#475569', fontSize: '13px' }}>
                                                        {item.username}
                                                    </span>
                                                </td>
                                                <td
                                                    style={{ fontWeight: 600, color: item.role === 'pamong' ? '#0f172a' : '#64748b' }}
                                                    title={item.role === 'lurah' ? 'Target minimal feedback Lurah diatur di Pengaturan Sistem' : undefined}
                                                >
                                                    {item.role === 'pamong' ? (item.targetKegiatan ?? 0) : '—'}
                                                </td>
                                                <td style={{ fontWeight: 600, color: '#008eaa' }}>
                                                    {item.paguTukin ? `Rp ${Number(item.paguTukin).toLocaleString('id-ID')}` : '—'}
                                                </td>
                                                <td>
                                                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                                                        <button 
                                                            type="button"
                                                            style={{ background: 'none', border: 'none', color: '#008eaa', cursor: 'pointer', padding: '4px' }}
                                                            onClick={() => handleOpenEdit(item)}
                                                            title="Edit"
                                                        >
                                                            <Pencil size={15} />
                                                        </button>
                                                        <button 
                                                            type="button"
                                                            style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', padding: '4px' }}
                                                            onClick={() => setDeleteModalItem(item)}
                                                            title="Hapus"
                                                        >
                                                            <Trash2 size={15} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* Table Footer */}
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
                                    <button 
                                        type="button"
                                        className="btn-teal"
                                        style={{ padding: '5px 12px', fontSize: '12px' }}
                                    >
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

                {/* Master Jabatan SOTK Card */}
                <div className="admin-section-card">
                    <div className="admin-card-header">
                        <div>
                            <h3 className="admin-card-title">Pengaturan Master Jabatan &amp; Target Minimal Bulanan</h3>
                            <p className="admin-card-subtitle">
                                Konfigurasi nama jabatan lokal SOTK dan target beban kerja minimal kegiatan per bulan.
                            </p>
                        </div>
                    </div>

                    {!loading && !error && jabatanList.length === 0 ? (
                        <EmptyState title="Belum ada data jabatan" />
                    ) : (
                        <div className="admin-table-container">
                            <table className="admin-table">
                                <thead>
                                    <tr>
                                        <th>KODE STANDAR</th>
                                        <th>NAMA JABATAN</th>
                                        <th>TARGET MINIMAL BULANAN</th>
                                        <th>AKSI</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {jabatanList.map((jab) => (
                                        <tr key={jab.id}>
                                            <td>
                                                <span style={{ fontFamily: 'monospace', color: '#475569', fontSize: '13px' }}>
                                                    {jab.kode_standar}
                                                </span>
                                            </td>
                                            <td style={{ fontWeight: 600 }}>{jab.nama_lokal || jab.jabatan}</td>
                                            <td style={{ fontWeight: 600, color: '#008eaa' }}>{jab.target} Kegiatan / Bulan</td>
                                            <td>
                                                <button
                                                    type="button"
                                                    className="btn-view-pill"
                                                    onClick={() => handleOpenEditJabatan(jab)}
                                                >
                                                    <Pencil size={13} />
                                                    <span>Edit Jabatan</span>
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {/* Modal 1: Tambah / Edit Aparatur (Images 11, 14, 15) */}
                {modalFormOpen && typeof document !== 'undefined' && createPortal(
                    <div className="admin-modal-overlay" onClick={() => setModalFormOpen(false)}>
                        <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()}>
                            <div className="admin-modal-header">
                                <div>
                                    <h3 className="admin-modal-title">
                                        {editingItem ? 'Edit Data Aparatur SOTK' : 'Tambah Aparatur / User Baru SOTK'}
                                    </h3>
                                </div>
                                <button 
                                    type="button" 
                                    className="admin-modal-close"
                                    onClick={() => setModalFormOpen(false)}
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            <form onSubmit={handleSaveForm}>
                                <div className="admin-modal-body">
                                    {/* Section 1: IDENTITAS & HAK AKSES */}
                                    <div>
                                        <h4 style={{ fontSize: '13px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px', color: '#0f172a', margin: '0 0 12px 0' }}>
                                            <User size={15} color="#008eaa" />
                                            <span>IDENTITAS & HAK AKSES SOTK</span>
                                        </h4>

                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                                                <div className="admin-form-group">
                                                    <label className="admin-form-label">Nama Lengkap *</label>
                                                    <input 
                                                        type="text" 
                                                        className="admin-form-input"
                                                        placeholder="Contoh: Budi Santoso, S.Sos"
                                                        value={formData.nama}
                                                        onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                                                        required
                                                    />
                                                </div>
                                                <div className="admin-form-group">
                                                    <label className="admin-form-label">Role / Peran Akses *</label>
                                                    <select 
                                                        className="admin-form-select"
                                                        value={formData.role}
                                                        onChange={(e) => handleRoleChange(e.target.value)}
                                                    >
                                                        <option value="Pamong">Pamong</option>
                                                        <option value="Lurah">Lurah</option>
                                                        <option value="Admin">Admin</option>
                                                    </select>
                                                </div>
                                            </div>

                                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                                                <div className="admin-form-group">
                                                    <label className="admin-form-label">Jabatan Resmi SOTK *</label>
                                                    <select 
                                                        className="admin-form-select"
                                                        value={formData.jabatan}
                                                        onChange={(e) => handleJabatanChange(e.target.value)}
                                                        disabled={formData.role !== 'Pamong'}
                                                    >
                                                        {formData.role === 'Lurah' ? (
                                                            <option value="Lurah">Lurah</option>
                                                        ) : formData.role === 'Admin' ? (
                                                            <option value="Admin">Admin</option>
                                                        ) : jabatanList.length > 0 ? (
                                                            jabatanList.map((j) => {
                                                                const label = j.nama_lokal || j.jabatan;
                                                                return (
                                                                    <option key={j.id} value={label}>{label}</option>
                                                                );
                                                            })
                                                        ) : (
                                                            <option value="">Memuat daftar jabatan...</option>
                                                        )}
                                                    </select>
                                                </div>
                                                <div className="admin-form-group">
                                                    <label className="admin-form-label">NIP (Nomor Induk Pamong)</label>
                                                    <input 
                                                        type="text" 
                                                        className="admin-form-input"
                                                        placeholder="Contoh: 19800512 200801 1 003"
                                                        value={formData.nip}
                                                        onChange={(e) => setFormData({ ...formData, nip: e.target.value })}
                                                    />
                                                </div>
                                            </div>

                                            <div className="admin-form-group">
                                                <label className="admin-form-label">Wilayah Penugasan / Padukuhan</label>
                                                <input 
                                                    type="text" 
                                                    className="admin-form-input"
                                                    placeholder="Contoh: Tapen / Priyangan / Pusat Kalurahan"
                                                    value={formData.wilayah}
                                                    onChange={(e) => setFormData({ ...formData, wilayah: e.target.value })}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Section 2: KREDENSIAL MASUK */}
                                    <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '14px' }}>
                                        <h4 style={{ fontSize: '13px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px', color: '#0f172a', margin: '0 0 12px 0' }}>
                                            <Lock size={15} color="#008eaa" />
                                            <span>KREDENSIAL MASUK</span>
                                        </h4>

                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                                            <div className="admin-form-group">
                                                <label className="admin-form-label">Username *</label>
                                                <input 
                                                    type="text" 
                                                    className="admin-form-input"
                                                    placeholder="Contoh: jagabaya / dukuh_tapen"
                                                    value={formData.username}
                                                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                                                    required
                                                />
                                            </div>
                                            <div className="admin-form-group">
                                                <label className="admin-form-label">
                                                    {editingItem ? 'Password Baru (Opsional)' : 'Password *'}
                                                </label>
                                                <input 
                                                    type="password" 
                                                    className="admin-form-input"
                                                    placeholder={editingItem ? 'Kosongkan jika tidak diubah' : 'Minimal 6 karakter'}
                                                    value={formData.password}
                                                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                                    required={!editingItem}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Section 3: PARAMETER TUNJANGAN KINERJA & BEBAN KERJA */}
                                    <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '14px' }}>
                                        <h4 style={{ fontSize: '13px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px', color: '#0f172a', margin: '0 0 12px 0' }}>
                                            <DollarSign size={15} color="#008eaa" />
                                            <span>PARAMETER TUNJANGAN KINERJA (TUKIN) & BEBAN KERJA</span>
                                        </h4>

                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                                            <div className="admin-form-group">
                                                <label className="admin-form-label">Target Kegiatan Bulanan (Laporan/Bulan)</label>
                                                <input 
                                                    type="number" 
                                                    className="admin-form-input"
                                                    value={formData.role === 'Pamong' ? formData.target : ''}
                                                    placeholder={formData.role === 'Pamong' ? '0' : 'Diatur di Pengaturan Sistem'}
                                                    disabled={formData.role !== 'Pamong'}
                                                    style={formData.role !== 'Pamong' ? { backgroundColor: '#f1f5f9', color: '#64748b', cursor: 'not-allowed' } : undefined}
                                                    onChange={(e) => setFormData({ ...formData, target: parseInt(e.target.value) || 0 })}
                                                />
                                                <span className="admin-form-hint">
                                                    {formData.role === 'Lurah'
                                                        ? 'Target minimal feedback Lurah diatur melalui Pengaturan Sistem (min_feedback_lurah_per_bulan), bukan target kegiatan individu.'
                                                        : formData.role === 'Admin'
                                                            ? 'Role Admin tidak memiliki target laporan kegiatan bulanan.'
                                                            : jabatanList.length > 0
                                                                ? `Master Jabatan: ${jabatanList.map((j) => `${j.nama_lokal || j.jabatan}: ${j.target}`).join(' | ')} kegiatan/bulan`
                                                                : 'Target otomatis mengikuti Master Jabatan dan tetap dapat diedit manual.'}
                                                </span>
                                            </div>
                                            <div className="admin-form-group">
                                                <label className="admin-form-label">Base Pagu TUKIN Maksimal (Rupiah/Bulan)</label>
                                                <input 
                                                    type="text" 
                                                    className="admin-form-input"
                                                    placeholder="Rp 2200000"
                                                    value={formData.pagu}
                                                    onChange={(e) => setFormData({ ...formData, pagu: e.target.value })}
                                                />
                                                <span className="admin-form-hint">
                                                    Pagu TUKIN setiap pegawai dapat disesuaikan oleh Admin
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="admin-modal-footer">
                                    <button 
                                        type="button" 
                                        className="btn-danger-red"
                                        onClick={() => setModalFormOpen(false)}
                                        disabled={submitting}
                                    >
                                        Batal
                                    </button>
                                    <button 
                                        type="submit" 
                                        className="btn-teal"
                                        disabled={submitting}
                                    >
                                        {submitting ? 'Menyimpan...' : 'Simpan Data Aparatur'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>,
                    document.body
                )}

                {/* Modal 2: Konfirmasi Penghapusan Data (Image 5) */}
                {deleteModalItem && typeof document !== 'undefined' && createPortal(
                    <div className="admin-modal-overlay" onClick={() => setDeleteModalItem(null)}>
                        <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()}>
                            <div className="admin-modal-header">
                                <h3 className="admin-modal-title">Konfirmasi Penghapusan Data</h3>
                                <button 
                                    type="button" 
                                    className="admin-modal-close"
                                    onClick={() => setDeleteModalItem(null)}
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            <div className="admin-modal-body">
                                <p style={{ fontSize: '13.5px', color: '#1e293b', margin: 0 }}>
                                    Apakah Anda akan melanjutkan penghapusan data berikut?
                                </p>

                                <div style={{ border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', backgroundColor: '#f8fafc' }}>
                                    <p style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', letterSpacing: '0.05em', textTransform: 'uppercase', margin: '0 0 10px 0' }}>
                                        INFORMASI DATA
                                    </p>

                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
                                        <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', paddingBottom: '6px', borderBottom: '1px solid #eef2f6' }}>
                                            <span style={{ color: '#64748b' }}>Jenis Data</span>
                                            <span style={{ fontWeight: 600 }}>Aparatur / User SOTK</span>
                                        </div>
                                        <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', paddingBottom: '6px', borderBottom: '1px solid #eef2f6' }}>
                                            <span style={{ color: '#64748b' }}>Nama Lengkap</span>
                                            <span style={{ fontWeight: 600 }}>{deleteModalItem.nama}</span>
                                        </div>
                                        <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr' }}>
                                            <span style={{ color: '#64748b' }}>Role / Jabatan</span>
                                            <span style={{ fontWeight: 600 }}>{deleteModalItem.jabatan}</span>
                                        </div>
                                    </div>
                                </div>

                                <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '10px', padding: '12px 16px' }}>
                                    <p style={{ fontSize: '12px', fontWeight: 700, color: '#b91c1c', margin: '0 0 2px 0' }}>Perhatian</p>
                                    <p style={{ fontSize: '12px', color: '#991b1b', margin: 0 }}>
                                        Pastikan data yang dipilih sudah benar. Penghapusan dapat memengaruhi keterkaitan data lainnya.
                                    </p>
                                </div>

                                <p style={{ fontSize: '11.5px', color: '#64748b', margin: 0 }}>
                                    Tindakan ini hanya dilakukan setelah konfirmasi Admin.
                                </p>
                            </div>

                            <div className="admin-modal-footer">
                                <button 
                                    type="button" 
                                    className="btn-danger-red"
                                    onClick={() => setDeleteModalItem(null)}
                                    disabled={submitting}
                                >
                                    Batal
                                </button>
                                <button 
                                    type="button" 
                                    className="btn-teal"
                                    onClick={handleConfirmDelete}
                                    disabled={submitting}
                                >
                                    {submitting ? 'Menghapus...' : 'Hapus Data Aparatur'}
                                </button>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}

                {/* Modal 3: Edit Jabatan SOTK */}
                {editingJabatan && typeof document !== 'undefined' && createPortal(
                    <div className="admin-modal-overlay" onClick={() => !submitting && setEditingJabatan(null)}>
                        <div className="admin-modal-dialog" style={{ maxWidth: '520px' }} onClick={(e) => e.stopPropagation()}>
                            <div className="admin-modal-header">
                                <div>
                                    <h3 className="admin-modal-title">Edit Pengaturan Jabatan</h3>
                                    <p className="admin-modal-subtitle">Kode Standar: {editingJabatan.kode_standar}</p>
                                </div>
                                <button
                                    type="button"
                                    className="admin-modal-close"
                                    onClick={() => !submitting && setEditingJabatan(null)}
                                >
                                    <X size={20} />
                                </button>
                            </div>
                            <form onSubmit={handleSaveJabatan}>
                                <div className="admin-modal-body">
                                    {jabatanError && (
                                        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', padding: '10px 14px', fontSize: '12.5px', color: '#b91c1c' }}>
                                            {jabatanError}
                                        </div>
                                    )}
                                    <div className="admin-form-group">
                                        <label className="admin-form-label">Nama Jabatan Lokal *</label>
                                        <input
                                            type="text"
                                            className="admin-form-input"
                                            value={jabatanForm.nama_lokal}
                                            onChange={(e) => setJabatanForm({ ...jabatanForm, nama_lokal: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <div className="admin-form-group">
                                        <label className="admin-form-label">Target Minimal Kegiatan Bulanan *</label>
                                        <input
                                            type="number"
                                            min="0"
                                            className="admin-form-input"
                                            value={jabatanForm.beban_kerja_minimal_bulanan}
                                            onChange={(e) => setJabatanForm({ ...jabatanForm, beban_kerja_minimal_bulanan: e.target.value })}
                                            required
                                        />
                                    </div>
                                </div>
                                <div className="admin-modal-footer">
                                    <button
                                        type="button"
                                        className="btn-outline-cancel"
                                        onClick={() => setEditingJabatan(null)}
                                        disabled={submitting}
                                    >
                                        Batal
                                    </button>
                                    <button
                                        type="submit"
                                        className="btn-teal"
                                        disabled={submitting}
                                    >
                                        {submitting ? 'Menyimpan...' : 'Simpan Jabatan'}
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

export default DataMasterAdmin;
