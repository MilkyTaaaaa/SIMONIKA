import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";
import DashboardLayoutLurah from "../../components/DashboardLayoutLurah";
import { useClock } from "../../hooks/useClock";
import { Clock, Eye, CheckCircle2, ArrowLeft, FileText, AlertCircle, Plus, X } from "lucide-react";
import { kinerjaService } from "../../services/kinerjaService";
import { dashboardService } from "../../services/dashboardService";
import { feedbackService } from "../../services/feedbackService";
import { errorMessage } from "../../services/apiClient";
import { todayIso } from "../../utils/format";
import { LoadingState, EmptyState, ErrorState } from "../../components/ui/States";
import { AuthenticatedBuktiButton } from "../../components/ui/AuthenticatedBukti";
import "./lurah.css";

function KinerjaLurah() {
    const { time, date } = useClock();
    const [searchParams, setSearchParams] = useSearchParams();

    const tabParam = searchParams.get("tab");
    const pamongIdParam = searchParams.get("pamongId");
    const [selectedTab, setSelectedTab] = useState(null);
    const activeTab = selectedTab || (tabParam === "lurah" ? "lurah" : "pamong");
    const setActiveTab = (tab) => setSelectedTab(tab);

    const [currentView, setCurrentView] = useState(null);
    const [selectedPamong, setSelectedPamong] = useState(null);
    const [pamongKegiatan, setPamongKegiatan] = useState([]);
    const [expandedDescIds, setExpandedDescIds] = useState({});
    const [selectedKegiatanDetail, setSelectedKegiatanDetail] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [detailError, setDetailError] = useState(null);
    const [selectedIntervensi, setSelectedIntervensi] = useState(null);
    const [toastMessage, setToastMessage] = useState(null);

    const currentPeriode = todayIso().slice(0, 7);
    const currentPeriodeLabel = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(new Date());

    const [formPeriode, setFormPeriode] = useState(currentPeriode);
    const [formRingkasan, setFormRingkasan] = useState("");
    const [formKendala, setFormKendala] = useState("");
    const [formOutput, setFormOutput] = useState("");
    const [formOutcome, setFormOutcome] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const [pamongKinerjaList, setPamongKinerjaList] = useState([]);
    const [intervensiList, setIntervensiList] = useState([]);
    const [dashData, setDashData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [rekapRes, dashRes, intRes] = await Promise.all([
                kinerjaService.getRekap({ bulan: currentPeriode }),
                dashboardService.getDashboard('lurah'),
                feedbackService.listLaporanIntervensi(),
            ]);
            setPamongKinerjaList(rekapRes?.data ?? []);
            setDashData(dashRes);
            setIntervensiList(intRes?.data ?? []);
        } catch (err) {
            setError(err);
        } finally {
            setLoading(false);
        }
    }, [currentPeriode]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const showToast = (msg, type = 'success') => {
        setToastMessage({ text: msg, type });
        setTimeout(() => setToastMessage(null), 4000);
    };

    const fetchDetailPamong = useCallback(async (p) => {
        setSelectedPamong(p);
        setCurrentView("detail-pamong");
        setPamongKegiatan([]);
        setExpandedDescIds({});
        setDetailError(null);
        setDetailLoading(true);
        try {
            const res = await kinerjaService.getDetail(p.userId, { bulan: currentPeriode });
            setPamongKegiatan(res?.kegiatan ?? []);
        } catch (err) {
            setDetailError(err);
            setPamongKegiatan([]);
        } finally {
            setDetailLoading(false);
        }
    }, [currentPeriode]);

    const handleOpenDetailPamong = (p) => {
        setSearchParams({ pamongId: String(p.userId) });
    };

    const handleBackToKinerja = () => {
        setCurrentView(null);
        setSelectedPamong(null);
        setPamongKegiatan([]);
        setExpandedDescIds({});
        setDetailError(null);
        setSearchParams({});
    };

    const toggleExpandDesc = (kegId) => {
        setExpandedDescIds((prev) => ({ ...prev, [kegId]: !prev[kegId] }));
    };

    useEffect(() => {
        if (!pamongIdParam) {
            setCurrentView((prev) => (prev === "detail-pamong" ? null : prev));
            return;
        }
        if (!loading && pamongKinerjaList.length > 0) {
            const matched = pamongKinerjaList.find((p) => String(p.userId) === String(pamongIdParam));
            if (matched) {
                fetchDetailPamong(matched);
            }
        }
    }, [loading, pamongIdParam, pamongKinerjaList, fetchDetailPamong]);

    const handleCreateIntervensi = async (e) => {
        e.preventDefault();
        if (!formRingkasan.trim()) {
            showToast("Harap isi ringkasan intervensi!");
            return;
        }
        setSubmitting(true);
        try {
            await feedbackService.createLaporanIntervensi({
                periode: formPeriode,
                ringkasan: formRingkasan.trim(),
                kendala: formKendala.trim() || null,
                output: formOutput.trim() || null,
                outcome: formOutcome.trim() || null,
            });
            setFormRingkasan("");
            setFormKendala("");
            setFormOutput("");
            setFormOutcome("");
            setCurrentView(null);
            showToast("Laporan Intervensi Berhasil Disimpan");
            await loadData();
        } catch (err) {
            showToast(errorMessage(err));
        } finally {
            setSubmitting(false);
        }
    };

    const totalTarget = pamongKinerjaList.reduce((acc, p) => acc + (p.target ?? 0), 0);
    const totalRealisasi = pamongKinerjaList.reduce((acc, p) => acc + (p.realisasi ?? 0), 0);
    const agregatCapaian = totalTarget > 0 ? Math.min(100, Math.round((totalRealisasi / totalTarget) * 1000) / 10) : 0;

    const evaluasi = dashData?.evaluasiLurah || {};
    const feedbackBulanIni = dashData?.feedbackBulanIni || {};
    const sudahIsiIntervensiBulanIni = intervensiList.some((i) => i.periodeKode === currentPeriode);

    const pengaturan = dashData?.pengaturan;
    const startMonThu = pengaturan?.jam_masuk_senin_kamis?.slice(0, 5)?.replace(':', '.') || '07.30';
    const endMonThu = pengaturan?.jam_pulang_senin_kamis?.slice(0, 5)?.replace(':', '.') || '15.45';
    const startFri = pengaturan?.jam_masuk_jumat?.slice(0, 5)?.replace(':', '.') || '07.30';
    const endFri = pengaturan?.jam_pulang_jumat?.slice(0, 5)?.replace(':', '.') || '15.30';

    return (
        <DashboardLayoutLurah>
            <div className="lurah-page-container">
                <div className="lurah-header-card">
                    <div className="lurah-header-left">
                        <h1 className="lurah-header-title">Kinerja</h1>
                        <p className="lurah-header-subtitle">
                            Pantau rencana dan realisasi kegiatan aparatur Kalurahan Hargomulyo.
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

                {loading && <LoadingState label="Memuat data kinerja..." />}
                {error && <ErrorState error={error} onRetry={loadData} />}

                {!loading && !error && currentView === "detail-pamong" && selectedPamong && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                        <div className="lurah-section-card">
                            <div className="lurah-card-header">
                                <div>
                                    <h2 className="lurah-card-title">Identitas dan capaian bulanan</h2>
                                </div>
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                                    <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: '#e0f2fe', color: '#0369a1', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '18px' }}>
                                        {selectedPamong.nama.charAt(0)}
                                    </div>
                                    <div>
                                        <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>{selectedPamong.nama}</h3>
                                        <p style={{ margin: '2px 0 0 0', fontSize: '13px', color: '#64748b' }}>{selectedPamong.jabatan || 'Pamong'}</p>
                                    </div>
                                </div>
                                <span className="lurah-badge lurah-badge-blue">{selectedPamong.periodeLabel || currentPeriodeLabel}</span>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '14px', marginTop: '10px' }}>
                                <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '12px', border: '1px solid #e2e8f0', textAlign: 'left' }}>
                                    <p style={{ margin: '0 0 6px 0', fontSize: '11px', fontWeight: 700, color: '#64748b' }}>TARGET BULANAN</p>
                                    <h2 style={{ margin: '0 0 2px 0', fontSize: '28px', fontWeight: 800, color: '#0f172a' }}>{selectedPamong.target}</h2>
                                    <p style={{ margin: 0, fontSize: '11.5px', color: '#64748b' }}>kegiatan</p>
                                </div>

                                <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '12px', border: '1px solid #e2e8f0', textAlign: 'left' }}>
                                    <p style={{ margin: '0 0 6px 0', fontSize: '11px', fontWeight: 700, color: '#64748b' }}>REALISASI</p>
                                    <h2 style={{ margin: '0 0 2px 0', fontSize: '28px', fontWeight: 800, color: '#0f172a' }}>{selectedPamong.realisasi}</h2>
                                    <p style={{ margin: 0, fontSize: '11.5px', color: '#64748b' }}>kegiatan</p>
                                </div>

                                <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '12px', border: '1px solid #e2e8f0', textAlign: 'left' }}>
                                    <p style={{ margin: '0 0 6px 0', fontSize: '11px', fontWeight: 700, color: '#64748b' }}>CAPAIAN</p>
                                    <h2 style={{ margin: '0 0 2px 0', fontSize: '28px', fontWeight: 800, color: '#0f172a' }}>{selectedPamong.kinerjaPersen}%</h2>
                                    <p style={{ margin: 0, fontSize: '11.5px', color: '#64748b' }}>
                                        {selectedPamong.kinerjaPersen >= 100 ? 'Target tercapai' : 'Belum mencapai 100% target'}
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="lurah-section-card">
                            <div className="lurah-card-header" style={{ marginBottom: '4px' }}>
                                <div>
                                    <h2 className="lurah-card-title" style={{ textTransform: 'none', letterSpacing: 0, fontSize: '16.5px' }}>
                                        Entri Kegiatan
                                    </h2>
                                </div>
                            </div>

                            {detailLoading ? (
                                <LoadingState label="Memuat entri kegiatan..." />
                            ) : detailError ? (
                                <ErrorState error={detailError} onRetry={() => fetchDetailPamong(selectedPamong)} />
                            ) : pamongKegiatan.length === 0 ? (
                                <EmptyState title="Belum ada kegiatan yang tersedia" />
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                                    {pamongKegiatan.map((keg, idx) => {
                                        const fullTitle = String(keg.judul || keg.nama || '—').trim() || '—';
                                        const fullDesc = String(keg.deskripsi || '—').trim() || '—';
                                        const isLongTitle = fullTitle.length > 140;
                                        const isLongDesc = fullDesc.length > 200;
                                        const isExpanded = Boolean(expandedDescIds[keg.id]);
                                        const visibleTitle = isLongTitle && !isExpanded
                                            ? `${fullTitle.slice(0, 140).trimEnd()}...`
                                            : fullTitle;
                                        const visibleDesc = isLongDesc && !isExpanded
                                            ? `${fullDesc.slice(0, 200).trimEnd()}...`
                                            : fullDesc;
                                        return (
                                        <div
                                            key={keg.id}
                                            style={{
                                                paddingTop: idx > 0 ? '20px' : '0',
                                                borderTop: idx > 0 ? '1px solid #e2e8f0' : 'none',
                                                display: 'flex',
                                                flexDirection: 'column',
                                                gap: '18px',
                                                minWidth: 0,
                                                maxWidth: '100%',
                                                overflow: 'hidden',
                                            }}
                                        >
                                            {/* Metadata row: Tanggal pill + Tipe laporan kiri, Badge status kanan */}
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                                    <span
                                                        style={{
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            padding: '4px 12px',
                                                            borderRadius: '999px',
                                                            backgroundColor: '#f0f9fb',
                                                            color: '#008eaa',
                                                            fontSize: '12px',
                                                            fontWeight: 700,
                                                        }}
                                                    >
                                                        {keg.tgl}
                                                    </span>
                                                    {keg.kategori && (
                                                        <span
                                                            style={{
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                padding: '4px 10px',
                                                                borderRadius: '999px',
                                                                backgroundColor: '#f8fafc',
                                                                border: '1px solid #e2e8f0',
                                                                color: '#475569',
                                                                fontSize: '11.5px',
                                                                fontWeight: 600,
                                                            }}
                                                        >
                                                            {keg.kategori}
                                                        </span>
                                                    )}
                                                </div>
                                                <span
                                                    className={`lurah-badge ${
                                                        keg.statusRaw === 'draft'
                                                            ? 'lurah-badge-yellow'
                                                            : keg.verifikasi === 'ditolak'
                                                                ? 'lurah-badge-red'
                                                                : 'lurah-badge-green'
                                                    }`}
                                                >
                                                    {keg.status}
                                                </span>
                                            </div>

                                            {/* Bagian 1: Rencana kegiatan (Tipe laporan + Judul kegiatan) */}
                                            <div style={{ minWidth: 0 }}>
                                                <h4 style={{ margin: '0 0 6px 0', fontSize: '13.5px', fontWeight: 700, color: '#0f172a' }}>
                                                    Rencana kegiatan
                                                </h4>
                                                <p style={{ margin: 0, fontSize: '13.5px', color: '#1e293b', fontWeight: 600, lineHeight: 1.6, overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                                                    {visibleTitle}
                                                </p>
                                            </div>

                                            {/* Bagian 2: Realisasi dan hasil kegiatan (Deskripsi dengan batas 200 karakter + Lihat Deskripsi Lengkap) */}
                                            <div style={{ minWidth: 0 }}>
                                                <h4 style={{ margin: '0 0 6px 0', fontSize: '13.5px', fontWeight: 700, color: '#0f172a' }}>
                                                    Realisasi dan hasil kegiatan
                                                </h4>
                                                <p style={{ margin: 0, fontSize: '13.5px', color: '#334155', lineHeight: 1.65, whiteSpace: 'pre-line', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                                                    {visibleDesc}
                                                </p>
                                                {(isLongDesc || isLongTitle) && (
                                                    <div style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                                                        <button
                                                            type="button"
                                                            onClick={() => setSelectedKegiatanDetail({ ...keg, fullTitle, fullDesc })}
                                                            style={{
                                                                background: 'none',
                                                                border: 'none',
                                                                padding: 0,
                                                                color: '#008eaa',
                                                                fontSize: '12.5px',
                                                                fontWeight: 600,
                                                                cursor: 'pointer',
                                                            }}
                                                        >
                                                            Lihat Deskripsi Lengkap
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => toggleExpandDesc(keg.id)}
                                                            style={{
                                                                background: 'none',
                                                                border: 'none',
                                                                padding: 0,
                                                                color: '#475569',
                                                                fontSize: '12px',
                                                                fontWeight: 600,
                                                                cursor: 'pointer',
                                                            }}
                                                        >
                                                            {isExpanded ? 'Tampilkan Lebih Sedikit' : 'Perluas di Halaman'}
                                                        </button>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Bagian 3: Bukti pendukung tercatat (dipertahankan sesuai BUG-10) */}
                                            <div>
                                                <h4 style={{ margin: '0 0 10px 0', fontSize: '13.5px', fontWeight: 700, color: '#0f172a' }}>
                                                    Bukti pendukung tercatat
                                                </h4>
                                                {keg.buktiUrl ? (
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                        <div
                                                            style={{
                                                                background: '#f8fafc',
                                                                border: '1px solid #f1f5f9',
                                                                borderRadius: '10px',
                                                                padding: '13px 16px',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'space-between',
                                                                gap: '12px',
                                                                flexWrap: 'wrap',
                                                            }}
                                                        >
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                                                                <FileText size={18} color="#008eaa" style={{ flexShrink: 0 }} />
                                                                <span style={{ fontSize: '13px', color: '#1e293b', fontWeight: 500, wordBreak: 'break-word' }}>
                                                                    {keg.buktiNama || keg.bukti}
                                                                    {keg.buktiUkuran ? ` • ${keg.buktiUkuran}` : ''}
                                                                </span>
                                                            </div>
                                                            <AuthenticatedBuktiButton
                                                                url={keg.buktiUrl}
                                                                label="Lihat Bukti"
                                                                title={`Bukti Pendukung - ${keg.judul || keg.nama}`}
                                                                style={{ fontSize: '12.5px', fontWeight: 600 }}
                                                            />
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div
                                                        style={{
                                                            background: '#f8fafc',
                                                            border: '1px solid #f1f5f9',
                                                            borderRadius: '10px',
                                                            padding: '12px 16px',
                                                            fontSize: '13px',
                                                            color: '#64748b',
                                                        }}
                                                    >
                                                        Belum ada bukti pendukung tercatat.
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        <div>
                            <button type="button" className="lurah-btn-outline" onClick={handleBackToKinerja}>
                                <ArrowLeft size={14} />
                                <span>Kembali ke Kinerja</span>
                            </button>
                        </div>
                    </div>
                )}

                {!loading && !error && currentView === "form-intervensi" && (
                    <div className="lurah-section-card">
                        <div className="lurah-card-header">
                            <div>
                                <button
                                    className="lurah-link-more"
                                    onClick={() => setCurrentView(null)}
                                    style={{ marginBottom: '8px', background: 'none', border: 'none', padding: 0 }}
                                >
                                    <ArrowLeft size={14} /> Kembali ke Kinerja
                                </button>
                                <h2 className="lurah-card-title">Form Rencana &amp; Laporan Intervensi Kepemimpinan</h2>
                                <p className="lurah-card-subtitle">Input catatan intervensi kepemimpinan bulanan untuk mengawal kinerja pamong.</p>
                            </div>
                        </div>

                        <form onSubmit={handleCreateIntervensi} style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '750px' }}>
                            <div className="lurah-form-group">
                                <label className="lurah-form-label">Periode (Bulan)</label>
                                <input
                                    type="month"
                                    className="lurah-form-input"
                                    value={formPeriode}
                                    onChange={(e) => e.target.value && setFormPeriode(e.target.value)}
                                    required
                                />
                            </div>

                            <div className="lurah-form-group">
                                <label className="lurah-form-label">Ringkasan Intervensi</label>
                                <textarea
                                    className="lurah-form-textarea"
                                    placeholder="Tuliskan arahan, instruksi perbaikan, atau intervensi kepemimpinan yang telah/sedang dijalankan..."
                                    value={formRingkasan}
                                    onChange={(e) => setFormRingkasan(e.target.value)}
                                    rows={3}
                                    required
                                ></textarea>
                            </div>

                            <div className="lurah-form-group">
                                <label className="lurah-form-label">Kendala dan Hambatan Utama</label>
                                <textarea
                                    className="lurah-form-textarea"
                                    placeholder="Faktor penghambat dalam pencapaian target kinerja di tingkat Pamong atau Padukuhan..."
                                    value={formKendala}
                                    onChange={(e) => setFormKendala(e.target.value)}
                                    rows={2}
                                ></textarea>
                            </div>

                            <div className="lurah-form-group">
                                <label className="lurah-form-label">Output Intervensi</label>
                                <input
                                    type="text"
                                    className="lurah-form-input"
                                    placeholder="Hasil langsung dari langkah intervensi..."
                                    value={formOutput}
                                    onChange={(e) => setFormOutput(e.target.value)}
                                />
                            </div>

                            <div className="lurah-form-group">
                                <label className="lurah-form-label">Outcome / Dampak Terhadap Kinerja Kalurahan</label>
                                <input
                                    type="text"
                                    className="lurah-form-input"
                                    placeholder="Dampak jangka panjang bagi pelayanan masyarakat Kalurahan Hargomulyo..."
                                    value={formOutcome}
                                    onChange={(e) => setFormOutcome(e.target.value)}
                                />
                            </div>

                            <div style={{ display: 'flex', gap: '12px', marginTop: '10px' }}>
                                <button type="button" className="lurah-btn-outline" onClick={() => setCurrentView(null)} disabled={submitting}>
                                    Batal
                                </button>
                                <button type="submit" className="lurah-btn-teal" disabled={submitting}>
                                    {submitting ? 'Menyimpan...' : 'Simpan Laporan Intervensi'}
                                </button>
                            </div>
                        </form>
                    </div>
                )}

                {!loading && !error && currentView === "detail-intervensi" && selectedIntervensi && (
                    <div className="lurah-section-card">
                        <div className="lurah-card-header">
                            <div>
                                <button
                                    className="lurah-link-more"
                                    onClick={() => setCurrentView(null)}
                                    style={{ marginBottom: '8px', background: 'none', border: 'none', padding: 0 }}
                                >
                                    <ArrowLeft size={14} /> Kembali ke Kinerja
                                </button>
                                <h2 className="lurah-card-title">Detail Laporan Intervensi Kepemimpinan</h2>
                                <p className="lurah-card-subtitle">Periode: {selectedIntervensi.periode} • Tanggal: {selectedIntervensi.tanggal}</p>
                            </div>
                            <span className="lurah-badge lurah-badge-green">{selectedIntervensi.status}</span>
                        </div>

                        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px', minWidth: 0 }}>
                            <div style={{ minWidth: 0 }}>
                                <p style={{ margin: '0 0 4px 0', fontSize: '11.5px', fontWeight: 700, color: '#64748b' }}>RINGKASAN INTERVENSI</p>
                                <p style={{ margin: 0, fontSize: '13.5px', color: '#0f172a', lineHeight: 1.6, whiteSpace: 'pre-line', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{selectedIntervensi.ringkasan}</p>
                            </div>

                            <div style={{ minWidth: 0 }}>
                                <p style={{ margin: '0 0 4px 0', fontSize: '11.5px', fontWeight: 700, color: '#64748b' }}>KENDALA DAN HAMBATAN UTAMA</p>
                                <p style={{ margin: 0, fontSize: '13.5px', color: '#0f172a', lineHeight: 1.6, whiteSpace: 'pre-line', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{selectedIntervensi.kendala}</p>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '16px', borderTop: '1px solid #e2e8f0', paddingTop: '16px' }}>
                                <div style={{ minWidth: 0 }}>
                                    <p style={{ margin: '0 0 4px 0', fontSize: '11.5px', fontWeight: 700, color: '#64748b' }}>OUTPUT INTERVENSI</p>
                                    <p style={{ margin: 0, fontSize: '13px', color: '#334155', lineHeight: 1.6, whiteSpace: 'pre-line', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{selectedIntervensi.output}</p>
                                </div>
                                <div style={{ minWidth: 0 }}>
                                    <p style={{ margin: '0 0 4px 0', fontSize: '11.5px', fontWeight: 700, color: '#64748b' }}>OUTCOME / DAMPAK</p>
                                    <p style={{ margin: 0, fontSize: '13px', color: '#334155', lineHeight: 1.6, whiteSpace: 'pre-line', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>{selectedIntervensi.outcome}</p>
                                </div>
                            </div>
                        </div>

                        <div style={{ marginTop: '10px' }}>
                            <button className="lurah-btn-outline" onClick={() => setCurrentView(null)}>
                                <ArrowLeft size={14} />
                                <span>Kembali ke Kinerja</span>
                            </button>
                        </div>
                    </div>
                )}

                {!loading && !error && !currentView && (
                    <>
                        <div className="lurah-tabs-bar">
                            <button
                                className={`lurah-tab-btn ${activeTab === 'pamong' ? 'active' : ''}`}
                                onClick={() => setActiveTab('pamong')}
                            >
                                Kinerja Pamong
                            </button>
                            <button
                                className={`lurah-tab-btn ${activeTab === 'lurah' ? 'active' : ''}`}
                                onClick={() => setActiveTab('lurah')}
                            >
                                Kinerja Lurah
                            </button>
                        </div>

                        {activeTab === 'pamong' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                                <div className="lurah-section-card">
                                    <div className="lurah-card-header">
                                        <div>
                                            <h2 className="lurah-card-title">Ringkasan Kinerja Pamong</h2>
                                            <p className="lurah-card-subtitle">Agregat kinerja seluruh pamong Kalurahan Hargomulyo ({currentPeriodeLabel})</p>
                                        </div>
                                    </div>

                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '14px' }}>
                                        <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '12px', border: '1px solid #e2e8f0', textAlign: 'left' }}>
                                            <p style={{ margin: '0 0 4px 0', fontSize: '11px', fontWeight: 700, color: '#64748b' }}>TARGET BULANAN</p>
                                            <h2 style={{ margin: 0, fontSize: '28px', fontWeight: 800, color: '#0f172a' }}>{totalTarget}</h2>
                                        </div>

                                        <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '12px', border: '1px solid #e2e8f0', textAlign: 'left' }}>
                                            <p style={{ margin: '0 0 4px 0', fontSize: '11px', fontWeight: 700, color: '#64748b' }}>REALISASI</p>
                                            <h2 style={{ margin: 0, fontSize: '28px', fontWeight: 800, color: '#0f172a' }}>{totalRealisasi}</h2>
                                        </div>

                                        <div style={{ background: '#f0f9fb', padding: '16px', borderRadius: '12px', border: '1px solid #b6e3eb', textAlign: 'left' }}>
                                            <p style={{ margin: '0 0 4px 0', fontSize: '11px', fontWeight: 700, color: '#008eaa' }}>CAPAIAN AGREGAT</p>
                                            <h2 style={{ margin: 0, fontSize: '28px', fontWeight: 800, color: '#008eaa' }}>{agregatCapaian}%</h2>
                                        </div>
                                    </div>

                                    <div className="lurah-notice-box">
                                        <AlertCircle size={20} color="#008eaa" style={{ flexShrink: 0, marginTop: '2px' }} />
                                        <div>
                                            <strong>Ketentuan SIMONIKA:</strong> Setiap laporan kegiatan dengan bukti terunggah otomatis sah terhitung ke beban kerja sesuai regulasi Kalurahan Hargomulyo.
                                        </div>
                                    </div>
                                </div>

                                <div className="lurah-section-card">
                                    <div className="lurah-card-header">
                                        <div>
                                            <h2 className="lurah-card-title">Rekapitulasi Kinerja Pamong</h2>
                                            <p className="lurah-card-subtitle">Daftar capaian kinerja individu aparatur pamong</p>
                                        </div>
                                    </div>

                                    {pamongKinerjaList.length === 0 ? (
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
                                                        <th>Aksi</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {pamongKinerjaList.map((p) => (
                                                        <tr key={p.userId}>
                                                            <td style={{ fontWeight: 600 }}>{p.nama}</td>
                                                            <td>{p.jabatan || 'Pamong'}</td>
                                                            <td>{p.target}</td>
                                                            <td>{p.realisasi}</td>
                                                            <td style={{ fontWeight: 600, color: '#16a34a' }}>{p.kinerjaPersen}%</td>
                                                            <td>
                                                                <button
                                                                    className="lurah-btn-view"
                                                                    onClick={() => handleOpenDetailPamong(p)}
                                                                >
                                                                    <Eye size={13} />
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
                            </div>
                        )}

                        {activeTab === 'lurah' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                                <div className="lurah-section-card">
                                    <div className="lurah-card-header">
                                        <div>
                                            <h2 className="lurah-card-title">Evaluasi Kinerja Lurah</h2>
                                            <p className="lurah-card-subtitle">Perhitungan TUKIN berbasis regulasi akuntabilitas kinerja</p>
                                        </div>
                                        <div style={{ background: '#f0f9fb', padding: '6px 14px', borderRadius: '8px', border: '1px solid #b6e3eb' }}>
                                            <span style={{ fontSize: '13px', fontWeight: 700, color: '#008eaa' }}>
                                                Skor Akhir TUKIN Lurah: {evaluasi.skor ?? 0}%
                                            </span>
                                        </div>
                                    </div>

                                    <div style={{ background: '#f8fafc', padding: '12px 16px', borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '12.5px', color: '#475569' }}>
                                        <strong>Formula resmi:</strong> Skor Akhir = (Presensi Lurah × 30%) + (Rata-rata Kinerja Pamong × 65%) + (Feedback × 5%)
                                    </div>

                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '14px' }}>
                                        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px' }}>
                                            <p style={{ margin: '0 0 6px 0', fontSize: '11px', fontWeight: 700, color: '#64748b' }}>KOMPONEN PRESENSI LURAH</p>
                                            <h2 style={{ margin: '0 0 6px 0', fontSize: '26px', fontWeight: 800, color: '#0f172a' }}>{evaluasi.presensiLurahPersen ?? 0}%</h2>
                                            <div style={{ fontSize: '12px', color: '#64748b' }}>
                                                Bobot: 30% • Kontribusi nilai: <strong>{((evaluasi.presensiLurahPersen ?? 0) * 0.3).toFixed(2)}%</strong>
                                            </div>
                                        </div>

                                        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px' }}>
                                            <p style={{ margin: '0 0 6px 0', fontSize: '11px', fontWeight: 700, color: '#64748b' }}>KOMPONEN RATA-RATA PAMONG</p>
                                            <h2 style={{ margin: '0 0 6px 0', fontSize: '26px', fontWeight: 800, color: '#0f172a' }}>{evaluasi.rataRataKinerjaPamong ?? 0}%</h2>
                                            <div style={{ fontSize: '12px', color: '#64748b' }}>
                                                Bobot: 65% • Kontribusi nilai: <strong>{((evaluasi.rataRataKinerjaPamong ?? 0) * 0.65).toFixed(2)}%</strong>
                                            </div>
                                        </div>

                                        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px' }}>
                                            <p style={{ margin: '0 0 6px 0', fontSize: '11px', fontWeight: 700, color: '#64748b' }}>KOMPONEN FEEDBACK</p>
                                            <h2 style={{ margin: '0 0 6px 0', fontSize: '26px', fontWeight: 800, color: '#0f172a' }}>{evaluasi.feedbackPersen ?? 0}%</h2>
                                            <div style={{ fontSize: '12px', color: '#64748b' }}>
                                                Bobot: 5% • Kontribusi nilai: <strong>{((evaluasi.feedbackPersen ?? 0) * 0.05).toFixed(2)}%</strong>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="lurah-section-card">
                                    <div className="lurah-card-header">
                                        <div>
                                            <h2 className="lurah-card-title">Pemenuhan Feedback Bulanan</h2>
                                            <p className="lurah-card-subtitle">Cakupan feedback kepada Pamong pada periode berjalan</p>
                                        </div>
                                    </div>

                                    <div>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', gap: '12px', flexWrap: 'wrap' }}>
                                            <span style={{ fontSize: '13px', color: '#475569', fontWeight: 600 }}>
                                                {feedbackBulanIni.label || `${feedbackBulanIni.jumlah ?? 0} dari minimum ${feedbackBulanIni.target ?? 0} catatan individual`}
                                            </span>
                                            <span style={{ fontSize: '13px', fontWeight: 700, color: '#008eaa' }}>{feedbackBulanIni.persen ?? 0}%</span>
                                        </div>
                                        <div style={{ width: '100%', height: '10px', background: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                                            <div style={{ width: `${Math.min(100, feedbackBulanIni.persen ?? 0)}%`, height: '100%', background: '#008eaa', borderRadius: '999px', transition: 'width 0.3s ease' }}></div>
                                        </div>
                                        <p style={{ margin: '8px 0 0 0', fontSize: '12px', color: '#64748b' }}>
                                            {(feedbackBulanIni.sisa ?? 0) > 0
                                                ? `Kurang ${feedbackBulanIni.sisa} catatan individual lagi untuk memenuhi target minimum bulan ini.`
                                                : (feedbackBulanIni.target ?? 0) > 0
                                                    ? 'Target minimum feedback individual bulan ini telah terpenuhi.'
                                                    : 'Target minimum feedback belum diatur pada Pengaturan Sistem.'}
                                        </p>
                                    </div>
                                </div>

                                <div className="lurah-section-card">
                                    <div className="lurah-card-header">
                                        <div>
                                            <h2 className="lurah-card-title">Laporan Intervensi Bulanan</h2>
                                            <p className="lurah-card-subtitle">Pertanggungjawaban kepemimpinan dalam mengawal kinerja pamong</p>
                                        </div>
                                        <button
                                            className="lurah-btn-teal"
                                            onClick={() => setCurrentView("form-intervensi")}
                                            style={{ whiteSpace: 'nowrap' }}
                                        >
                                            <Plus size={15} />
                                            <span>Buat Laporan Intervensi</span>
                                        </button>
                                    </div>

                                    {!sudahIsiIntervensiBulanIni && (
                                        <div className="lurah-warning-box">
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                <AlertCircle size={20} color="#ca8a04" />
                                                <span>
                                                    Laporan Intervensi {currentPeriodeLabel} belum diisi.
                                                </span>
                                            </div>
                                        </div>
                                    )}

                                    <div style={{ marginTop: '10px' }}>
                                        <h4 style={{ margin: '0 0 10px 0', fontSize: '13.5px', fontWeight: 700, color: '#0f172a' }}>
                                            Riwayat Laporan Intervensi
                                        </h4>
                                        {intervensiList.length === 0 ? (
                                            <EmptyState title="Belum ada laporan intervensi" />
                                        ) : (
                                            <div className="lurah-table-wrapper">
                                                <table className="lurah-table">
                                                    <thead>
                                                        <tr>
                                                            <th>Periode</th>
                                                            <th>Tanggal Dibuat</th>
                                                            <th>Ringkasan Intervensi</th>
                                                            <th>Kendala Utama</th>
                                                            <th>Status</th>
                                                            <th>Aksi</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {intervensiList.map((item) => (
                                                            <tr key={item.id}>
                                                                <td style={{ fontWeight: 600 }}>{item.periode}</td>
                                                                <td>{item.tanggal}</td>
                                                                <td title={item.ringkasan} style={{ maxWidth: '280px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                                    {item.ringkasan}
                                                                </td>
                                                                <td title={item.kendala} style={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                                    {item.kendala}
                                                                </td>
                                                                <td>
                                                                    <span className="lurah-badge lurah-badge-green">{item.status}</span>
                                                                </td>
                                                                <td>
                                                                    <button
                                                                        className="lurah-btn-view"
                                                                        onClick={() => {
                                                                            setSelectedIntervensi(item);
                                                                            setCurrentView("detail-intervensi");
                                                                        }}
                                                                    >
                                                                        <Eye size={13} />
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
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>

            {selectedKegiatanDetail && typeof document !== 'undefined' && createPortal(
                <div
                    className="lurah-detail-modal-overlay"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Detail Deskripsi Kegiatan Pamong"
                    onClick={() => setSelectedKegiatanDetail(null)}
                >
                    <div className="lurah-detail-modal-dialog" onClick={(e) => e.stopPropagation()}>
                        <div className="lurah-detail-modal-header">
                            <div style={{ minWidth: 0 }}>
                                <p style={{ margin: '0 0 4px 0', fontSize: '11px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: '#008eaa' }}>
                                    Detail Laporan Kegiatan
                                </p>
                                <h3 className="lurah-detail-modal-title">
                                    {selectedKegiatanDetail.fullTitle}
                                </h3>
                            </div>
                            <button
                                type="button"
                                className="lurah-detail-modal-close"
                                onClick={() => setSelectedKegiatanDetail(null)}
                                aria-label="Tutup detail deskripsi"
                            >
                                <X size={18} />
                            </button>
                        </div>
                        <div className="lurah-detail-modal-body">
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                <span
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        padding: '4px 10px',
                                        borderRadius: '999px',
                                        backgroundColor: '#f0f9fb',
                                        color: '#008eaa',
                                        fontSize: '12px',
                                        fontWeight: 700,
                                    }}
                                >
                                    {selectedKegiatanDetail.tgl}
                                </span>
                                {selectedKegiatanDetail.kategori && (
                                    <span
                                        style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            padding: '4px 10px',
                                            borderRadius: '999px',
                                            backgroundColor: '#f8fafc',
                                            border: '1px solid #e2e8f0',
                                            color: '#475569',
                                            fontSize: '11.5px',
                                            fontWeight: 600,
                                        }}
                                    >
                                        {selectedKegiatanDetail.kategori}
                                    </span>
                                )}
                            </div>
                            <div>
                                <p style={{ margin: '0 0 6px 0', fontSize: '12px', fontWeight: 700, color: '#0f172a' }}>
                                    Realisasi dan hasil kegiatan
                                </p>
                                <p style={{ margin: 0, fontSize: '13.5px', color: '#334155', lineHeight: 1.65, whiteSpace: 'pre-line', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
                                    {selectedKegiatanDetail.fullDesc}
                                </p>
                            </div>
                        </div>
                        <div className="lurah-detail-modal-footer">
                            <button
                                type="button"
                                className="lurah-btn-teal"
                                onClick={() => setSelectedKegiatanDetail(null)}
                            >
                                Tutup
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {toastMessage && (
                <div
                    className="lurah-toast"
                    role="alert"
                    style={toastMessage.type === 'error' ? { backgroundColor: '#dc2626', borderColor: '#b91c1c' } : undefined}
                >
                    {toastMessage.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
                    <span>{typeof toastMessage === 'string' ? toastMessage : toastMessage.text}</span>
                </div>
            )}
        </DashboardLayoutLurah>
    );
}

export default KinerjaLurah;
