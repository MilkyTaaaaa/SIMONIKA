import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import DashboardLayoutAdmin from '../../components/DashboardLayoutAdmin';
import { Sliders, X, CheckCircle2, Lock, Unlock, AlertTriangle } from 'lucide-react';
import { kinerjaService } from '../../services/kinerjaService';
import { pengaturanService } from '../../services/pengaturanService';
import { errorMessage } from '../../services/apiClient';
import { todayIso } from '../../utils/format';
import { LoadingState, EmptyState, ErrorState } from '../../components/ui/States';
import './admin.css';

const TIER_COLORS = ['#16a34a', '#0284c7', '#008eaa', '#d97706', '#dc2626'];
const TIER_BADGES = ['badge-status-green', 'badge-status-teal', 'badge-status-blue', 'badge-status-amber', 'badge-status-red'];

function TukinAdmin() {
    const [search, setSearch] = useState('');
    const [modalOpen, setModalOpen] = useState(false);
    const [bobotPresensi, setBobotPresensi] = useState(30);
    const [bobotKinerja, setBobotKinerja] = useState(70);
    const [minFeedbackLurah, setMinFeedbackLurah] = useState(5);
    const [tiers, setTiers] = useState([]);
    const [rows, setRows] = useState([]);
    const [periodeLabel, setPeriodeLabel] = useState('');
    const [bulan, setBulan] = useState(() => todayIso().slice(0, 7));
    const [isLocked, setIsLocked] = useState(false);
    const [lockedAt, setLockedAt] = useState(null);
    const [hasStaleSnapshot, setHasStaleSnapshot] = useState(false);
    const [lockConfirmAction, setLockConfirmAction] = useState(null); // 'lock' | 'unlock' | null
    const [lockSubmitting, setLockSubmitting] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [toast, setToast] = useState(null);

    const showToast = (msg) => {
        setToast(msg);
        setTimeout(() => setToast(null), 4000);
    };

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await kinerjaService.getTukin({ bulan });
            setRows(res?.data ?? []);
            setPeriodeLabel(res?.periodeLabel || bulan);
            setIsLocked(Boolean(res?.isLocked));
            setLockedAt(res?.lockedAt || null);
            setHasStaleSnapshot(Boolean(res?.hasStaleSnapshot));
            if (res?.konfigurasi) {
                setBobotPresensi(res.konfigurasi.bobot_presensi ?? 30);
                setBobotKinerja(res.konfigurasi.bobot_kinerja ?? 70);
                setMinFeedbackLurah(res.konfigurasi.min_feedback_lurah_per_bulan ?? 5);
                setTiers(res.konfigurasi.tukin_tiers ?? []);
            }
        } catch (err) {
            setError(err);
        } finally {
            setLoading(false);
        }
    }, [bulan]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const handleLockUnlock = async () => {
        if (!lockConfirmAction || lockSubmitting) return;
        setLockSubmitting(true);
        try {
            if (lockConfirmAction === 'lock') {
                const res = await kinerjaService.lockTukin(bulan);
                showToast(res?.message || `TUKIN periode ${periodeLabel || bulan} berhasil dikunci.`);
            } else {
                const res = await kinerjaService.unlockTukin(bulan);
                showToast(res?.message || `Penguncian TUKIN periode ${periodeLabel || bulan} berhasil dibuka.`);
            }
            await loadData();
        } catch (err) {
            showToast(errorMessage(err));
        } finally {
            setLockConfirmAction(null);
            setLockSubmitting(false);
        }
    };

    const numPresensi = Number(bobotPresensi);
    const numKinerja = Number(bobotKinerja);
    const numMinFeedback = Number(minFeedbackLurah);
    const totalBobot = numPresensi + numKinerja;
    const isBobotRangeValid = !Number.isNaN(numPresensi) && !Number.isNaN(numKinerja)
        && numPresensi >= 0 && numPresensi <= 100
        && numKinerja >= 0 && numKinerja <= 100
        && totalBobot === 100;
    const isMinFeedbackValid = Number.isInteger(numMinFeedback) && numMinFeedback >= 1 && numMinFeedback <= 100;
    const invalidTierIndices = tiers
        .map((t, idx) => (Number.isNaN(Number(t.persen)) || Number(t.persen) < 0 || Number(t.persen) > 100 ? idx : -1))
        .filter((idx) => idx !== -1);
    const isTiersValid = invalidTierIndices.length === 0;
    const isConfigValid = isBobotRangeValid && isMinFeedbackValid && isTiersValid;

    const handleSaveConfig = async (e) => {
        e.preventDefault();
        if (isLocked) {
            showToast('TUKIN periode ini sedang terkunci. Buka kunci terlebih dahulu untuk mengubah bobot.');
            setModalOpen(false);
            return;
        }
        if (!isBobotRangeValid) {
            showToast('Total bobot presensi dan kinerja harus 100% (masing-masing 0–100%).');
            return;
        }
        if (!isMinFeedbackValid) {
            showToast('Target minimal feedback Lurah harus bilangan bulat antara 1 hingga 100 catatan/bulan.');
            return;
        }
        if (!isTiersValid) {
            showToast('Persentase TUKIN pada setiap tier Section B harus berada di rentang 0–100%.');
            return;
        }
        setSubmitting(true);
        try {
            await pengaturanService.updatePengaturan({
                bobot_presensi: numPresensi,
                bobot_kinerja: numKinerja,
                min_feedback_lurah_per_bulan: numMinFeedback,
                tukin_tiers: tiers.map((t) => ({ ...t, persen: Number(t.persen) })),
            });
            showToast('Konfigurasi bobot TUKIN & target minimal feedback Lurah berhasil disimpan ke database.');
            await loadData();
        } catch (err) {
            showToast(errorMessage(err));
        } finally {
            setModalOpen(false);
            setSubmitting(false);
        }
    };

    const filtered = rows.filter(t =>
        (t.nama || '').toLowerCase().includes(search.toLowerCase()) ||
        (t.jabatan || '').toLowerCase().includes(search.toLowerCase())
    );

    const itemsPerPage = 8;
    const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
    const paginated = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

    const formatTierRange = (t) => (t.max >= 100 ? `≥ ${t.min}%` : `${t.min}–${t.max}%`);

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
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                            <h1 className="admin-header-title">Kalkulasi TUKIN &amp; Evaluasi SOTK</h1>
                            {!loading && !error && (
                                <span className={isLocked ? 'badge-status-green' : 'badge-status-amber'} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                    {isLocked ? <Lock size={12} /> : <Unlock size={12} />}
                                    <span>{isLocked ? 'Terkunci (Final)' : 'Belum Dikunci (Estimasi)'}</span>
                                </span>
                            )}
                        </div>
                        <p className="admin-header-subtitle">
                            Komponen TUKIN Pamong: Bobot {bobotPresensi}% Presensi + {bobotKinerja}% Capaian Kinerja SOTK ({periodeLabel || bulan}).
                        </p>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                        <input
                            type="month"
                            className="admin-form-input"
                            style={{ width: 'auto', minWidth: '155px' }}
                            value={bulan}
                            onChange={(e) => {
                                if (e.target.value) {
                                    setBulan(e.target.value);
                                    setCurrentPage(1);
                                }
                            }}
                            aria-label="Pilih periode bulan TUKIN"
                            disabled={loading || lockSubmitting}
                        />
                        {isLocked ? (
                            <button
                                type="button"
                                className="btn-outline-cancel"
                                onClick={() => setLockConfirmAction('unlock')}
                                disabled={loading || lockSubmitting}
                            >
                                <Unlock size={16} />
                                <span>{lockSubmitting ? 'Memproses...' : 'Buka Kunci TUKIN'}</span>
                            </button>
                        ) : (
                            <button
                                type="button"
                                className="btn-danger-red"
                                onClick={() => setLockConfirmAction('lock')}
                                disabled={loading || lockSubmitting}
                            >
                                <Lock size={16} />
                                <span>{lockSubmitting ? 'Memproses...' : 'Kunci TUKIN'}</span>
                            </button>
                        )}
                        <button
                            type="button"
                            className="btn-teal"
                            onClick={() => {
                                if (!isLocked) setModalOpen(true);
                            }}
                            disabled={isLocked || loading || lockSubmitting}
                            title={isLocked ? 'TUKIN periode ini terkunci. Buka kunci terlebih dahulu untuk mengatur bobot.' : 'Atur bobot komponen dan tier TUKIN'}
                            style={isLocked ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
                        >
                            <Sliders size={16} />
                            <span>Atur Bobot TUKIN</span>
                        </button>
                    </div>
                </div>

                {loading && <LoadingState label="Memuat kalkulasi TUKIN..." />}
                {error && <ErrorState error={error} onRetry={loadData} />}

                {!loading && !error && (
                    <>
                        {hasStaleSnapshot && (
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', padding: '12px 16px', borderRadius: '10px', background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', fontSize: '12.5px', lineHeight: 1.5 }}>
                                <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                                <div>
                                    <strong>Snapshot TUKIN Terkunci Belum Memuat Data Terbaru:</strong> Periode <strong>{periodeLabel || bulan}</strong> telah dikunci{lockedAt ? ` pada ${new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(lockedAt))} WIB` : ''}, namun setelah penguncian terdapat laporan kegiatan atau presensi baru. Tabel di bawah menampilkan pratinjau langsung (<em>live</em>), sedangkan <strong>Export PDF Rekomendasi TUKIN</strong> masih mengambil snapshot terkunci. Klik <strong>Buka Kunci</strong> (dan kunci ulang setelah periode selesai) agar data sinkron.
                                </div>
                            </div>
                        )}
                        <div className="admin-grid-2">
                            <div className="admin-section-card" style={{ gap: '14px' }}>
                                <div>
                                    <span style={{ fontSize: '11px', fontWeight: 700, color: '#008eaa', letterSpacing: '0.05em' }}>
                                        REGULASI PERATURAN KALURAHAN HARGOMULYO
                                    </span>
                                    <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a', margin: '4px 0 0 0' }}>
                                        Rumus Resmi Pamong &amp; Dukuh
                                    </h3>
                                </div>

                                <div style={{ background: '#f0f7fb', border: '1px solid #d0e7f5', borderRadius: '12px', padding: '14px 18px' }}>
                                    <p style={{ fontSize: '14px', fontWeight: 700, color: '#008eaa', margin: 0 }}>
                                        Skor TUKIN = {bobotPresensi}% Presensi + {bobotKinerja}% Kinerja
                                    </p>
                                    <p style={{ fontSize: '12px', color: '#475569', margin: '6px 0 0 0', lineHeight: 1.45 }}>
                                        Skor akhir dihitung secara objektif dalam persentase absolut 0–100%. Pagu diatur per aparatur pada Data Master.
                                    </p>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
                                    <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px', textAlign: 'center' }}>
                                        <span style={{ fontSize: '11px', color: '#64748b' }}>Bobot Presensi</span>
                                        <h4 style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a', margin: '4px 0 0 0' }}>{bobotPresensi}%</h4>
                                    </div>
                                    <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px', textAlign: 'center' }}>
                                        <span style={{ fontSize: '11px', color: '#64748b' }}>Bobot Kinerja</span>
                                        <h4 style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a', margin: '4px 0 0 0' }}>{bobotKinerja}%</h4>
                                    </div>
                                    <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px', textAlign: 'center' }}>
                                        <span style={{ fontSize: '11px', color: '#64748b' }}>Min. Feedback Lurah</span>
                                        <h4 style={{ fontSize: '18px', fontWeight: 700, color: '#008eaa', margin: '4px 0 0 0' }}>{minFeedbackLurah} / bln</h4>
                                    </div>
                                </div>

                                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 14px', fontSize: '12px', color: '#475569', lineHeight: 1.45 }}>
                                    <strong>Formula TUKIN Lurah:</strong> 30% Presensi + 65% Rata-rata Kinerja Pamong + 5% Keaktifan Feedback (target minimal <strong>{minFeedbackLurah} catatan/bulan</strong> pada Pengaturan Sistem).
                                </div>
                            </div>

                            <div className="admin-section-card" style={{ gap: '14px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a', margin: 0 }}>
                                        Aturan Rentang Skor Kinerja ke Rekomendasi TUKIN
                                    </h3>
                                    <span className="badge-status-green" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                        <CheckCircle2 size={12} />
                                        <span>Aktif</span>
                                    </span>
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
                                    {tiers.map((t, idx) => {
                                        const color = TIER_COLORS[idx] || '#475569';
                                        return (
                                            <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: idx < tiers.length - 1 ? '1px solid #f1f5f9' : 'none' }}>
                                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: color }}></span>
                                                    {formatTierRange(t)}
                                                </span>
                                                <strong style={{ color }}>{t.persen}% TUKIN</strong>
                                            </div>
                                        );
                                    })}
                                </div>

                                <span style={{ fontSize: '11px', color: '#64748b', marginTop: 'auto' }}>
                                    Tersimpan di tabel pengaturan_sistem
                                </span>
                            </div>
                        </div>

                        <div className="admin-section-card">
                            <div style={{ width: '300px', maxWidth: '100%' }}>
                                <input
                                    type="text"
                                    className="admin-form-input"
                                    placeholder="Cari nama pamong atau jabatan SOTK..."
                                    value={search}
                                    onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
                                />
                            </div>

                            {filtered.length === 0 ? (
                                <EmptyState title="Belum ada data pamong" />
                            ) : (
                                <>
                                    <div className="admin-table-container">
                                        <table className="admin-table">
                                            <thead>
                                                <tr>
                                                    <th>NAMA PAMONG</th>
                                                    <th>JABATAN</th>
                                                    <th>SKOR PRESENSI ({bobotPresensi}%)</th>
                                                    <th>SKOR KINERJA ({bobotKinerja}%)</th>
                                                    <th>SKOR AKHIR AKUMULASI</th>
                                                    <th>PAGU &amp; ESTIMASI TUKIN</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {paginated.map((item) => (
                                                    <tr key={item.userId}>
                                                        <td style={{ fontWeight: 600 }}>{item.nama}</td>
                                                        <td>{item.jabatan || '—'}</td>
                                                        <td>
                                                            <div style={{ display: 'flex', flexDirection: 'column' }}>
                                                                <strong style={{ fontSize: '13px' }}>{item.presensiPersen}%</strong>
                                                                <span style={{ fontSize: '11px', color: '#64748b' }}>Kontribusi: {item.kontribusiPresensi ?? 0}%</span>
                                                            </div>
                                                        </td>
                                                        <td>
                                                            <div style={{ display: 'flex', flexDirection: 'column' }}>
                                                                <strong style={{ fontSize: '13px' }}>{item.kinerjaPersen}%</strong>
                                                                <span style={{ fontSize: '11px', color: '#64748b' }}>Kontribusi: {item.kontribusiKinerja ?? 0}%</span>
                                                            </div>
                                                        </td>
                                                        <td>
                                                            <div style={{ display: 'flex', flexDirection: 'column' }}>
                                                                <strong style={{ fontSize: '14px', color: '#008eaa' }}>{item.skor ?? 0}%</strong>
                                                                <span style={{ fontSize: '11px', color: '#16a34a', fontWeight: 600 }}>{item.kategori || '—'}</span>
                                                            </div>
                                                        </td>
                                                        <td>
                                                            <div style={{ display: 'flex', flexDirection: 'column' }}>
                                                                <strong style={{ fontSize: '13px' }}>
                                                                    {item.tukinNominal !== null && item.tukinNominal !== undefined
                                                                        ? `Rp ${Number(item.tukinNominal).toLocaleString('id-ID')}`
                                                                        : (item.paguTukin ? `Rp ${Number(item.paguTukin).toLocaleString('id-ID')}` : '—')}
                                                                </strong>
                                                                <span style={{ fontSize: '10.5px', color: '#94a3b8' }}>
                                                                    {item.paguTukin ? `Pagu: Rp ${Number(item.paguTukin).toLocaleString('id-ID')} (${item.tukinPersen ?? 0}%)` : 'Pagu belum diatur'}
                                                                </span>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>

                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', fontSize: '12.5px', color: '#64748b', paddingTop: '10px' }}>
                                        <span>Menampilkan {paginated.length} dari {filtered.length} aparatur terdaftar</span>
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
                                                Berikutnya
                                            </button>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                    </>
                )}

                {modalOpen && !isLocked && typeof document !== 'undefined' && createPortal(
                    <div className="admin-modal-overlay" onClick={() => setModalOpen(false)}>
                        <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()}>
                            <div className="admin-modal-header">
                                <div>
                                    <h3 className="admin-modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <Sliders size={18} />
                                        <span>Atur Bobot TUKIN</span>
                                    </h3>
                                    <p className="admin-modal-subtitle">
                                        Konfigurasi bobot komponen dan aturan konversi tier skor.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    className="admin-modal-close"
                                    onClick={() => setModalOpen(false)}
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            <form onSubmit={handleSaveConfig}>
                                <div className="admin-modal-body">
                                    <div>
                                        <h4 style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', margin: '0 0 12px 0' }}>
                                            BOBOT KOMPONEN PENILAIAN
                                        </h4>

                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                                            <div className="admin-form-group">
                                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px' }}>
                                                    <span style={{ fontWeight: 600 }}>Bobot Presensi</span>
                                                    <span style={{ color: '#64748b', fontSize: '11.5px' }}>Kedisiplinan &amp; Kehadiran</span>
                                                </div>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        max={100}
                                                        className="admin-form-input"
                                                        value={bobotPresensi}
                                                        onChange={(e) => setBobotPresensi(e.target.value)}
                                                    />
                                                    <span style={{ fontWeight: 600, color: '#64748b' }}>%</span>
                                                </div>
                                            </div>

                                            <div className="admin-form-group">
                                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px' }}>
                                                    <span style={{ fontWeight: 600 }}>Bobot Kinerja</span>
                                                    <span style={{ color: '#64748b', fontSize: '11.5px' }}>Capaian Tugas &amp; Log Harian</span>
                                                </div>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        max={100}
                                                        className="admin-form-input"
                                                        value={bobotKinerja}
                                                        onChange={(e) => setBobotKinerja(e.target.value)}
                                                    />
                                                    <span style={{ fontWeight: 600, color: '#64748b' }}>%</span>
                                                </div>
                                            </div>
                                        </div>

                                        <div style={{
                                            background: totalBobot === 100 ? '#f0fdf4' : '#fef2f2',
                                            border: `1px solid ${totalBobot === 100 ? '#bbf7d0' : '#fecaca'}`,
                                            borderRadius: '8px',
                                            padding: '10px 14px',
                                            marginTop: '12px',
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            fontSize: '12.5px',
                                            fontWeight: 600,
                                            color: totalBobot === 100 ? '#16a34a' : '#dc2626'
                                        }}>
                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                                <CheckCircle2 size={16} />
                                                <span>Total Bobot Komponen:</span>
                                            </span>
                                            <span>{totalBobot}% {totalBobot === 100 ? '(Valid)' : '(Harus 100%)'}</span>
                                        </div>
                                    </div>

                                    <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '14px' }}>
                                        <h4 style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', margin: '0 0 10px 0' }}>
                                            TARGET MINIMAL FEEDBACK LURAH (PENGATURAN SISTEM)
                                        </h4>
                                        <div className="admin-form-group">
                                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px' }}>
                                                <span style={{ fontWeight: 600 }}>Target Minimal Feedback Pembinaan / Bulan</span>
                                                <span style={{ color: '#64748b', fontSize: '11.5px' }}>Komponen 5% TUKIN Lurah</span>
                                            </div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', maxWidth: '240px' }}>
                                                <input
                                                    type="number"
                                                    min={1}
                                                    max={100}
                                                    step={1}
                                                    className="admin-form-input"
                                                    style={!isMinFeedbackValid ? { borderColor: '#dc2626', backgroundColor: '#fef2f2' } : undefined}
                                                    value={minFeedbackLurah}
                                                    onChange={(e) => setMinFeedbackLurah(e.target.value)}
                                                />
                                                <span style={{ fontWeight: 600, color: '#64748b', whiteSpace: 'nowrap' }}>catatan / bulan</span>
                                            </div>
                                            <span className="admin-form-hint">
                                                {isMinFeedbackValid
                                                    ? 'Disimpan ke min_feedback_lurah_per_bulan (terpisah dari target_kegiatan pada Data Master).'
                                                    : 'Nilai harus bilangan bulat antara 1 sampai 100 catatan per bulan.'}
                                            </span>
                                        </div>
                                    </div>

                                    <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '14px' }}>
                                        <h4 style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', margin: '0 0 12px 0' }}>
                                            SECTION B: ATURAN KONVERSI SKOR TUKIN
                                        </h4>

                                        <div style={{ border: '1px solid #e2e8f0', borderRadius: '12px', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
                                            <table className="admin-table" style={{ minWidth: '480px' }}>
                                                <thead>
                                                    <tr>
                                                        <th>Rentang Skor</th>
                                                        <th>Persentase TUKIN Diterima</th>
                                                        <th>Kategori</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {tiers.map((t, idx) => {
                                                        const tierInvalid = invalidTierIndices.includes(idx);
                                                        return (
                                                        <tr key={idx}>
                                                            <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{formatTierRange(t)}</td>
                                                            <td>
                                                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                                                    <input
                                                                        type="number"
                                                                        min={0}
                                                                        max={100}
                                                                        className="admin-form-input"
                                                                        style={{
                                                                            width: '82px',
                                                                            padding: '6px 10px',
                                                                            textAlign: 'center',
                                                                            borderColor: tierInvalid ? '#dc2626' : undefined,
                                                                            backgroundColor: tierInvalid ? '#fef2f2' : undefined,
                                                                        }}
                                                                        value={t.persen}
                                                                        onChange={(e) => {
                                                                            const next = [...tiers];
                                                                            next[idx] = { ...next[idx], persen: e.target.value === '' ? '' : Number(e.target.value) };
                                                                            setTiers(next);
                                                                        }}
                                                                    />
                                                                    <span style={{ fontWeight: 600, color: '#64748b' }}>%</span>
                                                                </div>
                                                            </td>
                                                            <td><span className={TIER_BADGES[idx] || 'badge-status-blue'}>{t.kategori}</span></td>
                                                        </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>

                                        {!isTiersValid && (
                                            <div style={{
                                                background: '#fef2f2',
                                                border: '1px solid #fecaca',
                                                borderRadius: '8px',
                                                padding: '10px 14px',
                                                marginTop: '10px',
                                                fontSize: '12.5px',
                                                fontWeight: 600,
                                                color: '#dc2626',
                                            }}>
                                                Persentase TUKIN pada setiap tier Section B harus berada di rentang 0–100%.
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="admin-modal-footer">
                                    <button
                                        type="button"
                                        className="btn-outline-cancel"
                                        onClick={() => setModalOpen(false)}
                                        disabled={submitting}
                                    >
                                        Batal
                                    </button>
                                    <button
                                        type="submit"
                                        className="btn-teal"
                                        disabled={!isConfigValid || submitting}
                                    >
                                        <CheckCircle2 size={16} />
                                        <span>{submitting ? 'Menyimpan...' : 'Simpan Konfigurasi'}</span>
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>,
                    document.body
                )}

                {lockConfirmAction && createPortal(
                    <div className="admin-modal-overlay" onClick={() => !lockSubmitting && setLockConfirmAction(null)}>
                        <div className="admin-modal-dialog" style={{ maxWidth: '460px' }} onClick={(e) => e.stopPropagation()}>
                            <div className="admin-modal-header">
                                <h2 className="admin-modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <AlertTriangle size={18} color={lockConfirmAction === 'lock' ? '#dc2626' : '#d97706'} />
                                    <span>{lockConfirmAction === 'lock' ? 'Konfirmasi Kunci TUKIN' : 'Konfirmasi Buka Kunci TUKIN'}</span>
                                </h2>
                                <button
                                    type="button"
                                    className="admin-modal-close"
                                    onClick={() => !lockSubmitting && setLockConfirmAction(null)}
                                    disabled={lockSubmitting}
                                >
                                    <X size={20} />
                                </button>
                            </div>
                            <div className="admin-modal-body">
                                <p style={{ margin: 0, fontSize: '13.5px', color: '#334155', lineHeight: 1.55 }}>
                                    {lockConfirmAction === 'lock'
                                        ? `Anda akan mengunci kalkulasi TUKIN periode ${periodeLabel || bulan}. Setelah dikunci, data TUKIN untuk periode ini menjadi status final.`
                                        : `Anda akan membuka kembali penguncian TUKIN periode ${periodeLabel || bulan} agar dapat dihitung ulang.`}
                                </p>
                            </div>
                            <div className="admin-modal-footer">
                                <button
                                    type="button"
                                    className="btn-outline-cancel"
                                    onClick={() => setLockConfirmAction(null)}
                                    disabled={lockSubmitting}
                                >
                                    Batal
                                </button>
                                <button
                                    type="button"
                                    className={lockConfirmAction === 'lock' ? 'btn-danger-red' : 'btn-teal'}
                                    onClick={handleLockUnlock}
                                    disabled={lockSubmitting}
                                >
                                    {lockConfirmAction === 'lock' ? <Lock size={16} /> : <Unlock size={16} />}
                                    <span>
                                        {lockSubmitting
                                            ? 'Memproses...'
                                            : lockConfirmAction === 'lock'
                                                ? 'Ya, Kunci TUKIN'
                                                : 'Ya, Buka Kunci'}
                                    </span>
                                </button>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}
            </div>
        </DashboardLayoutAdmin>
    );
}

export default TukinAdmin;
