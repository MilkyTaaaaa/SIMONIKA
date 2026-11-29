import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import DashboardLayoutLurah from "../../components/DashboardLayoutLurah";
import { useClock } from "../../hooks/useClock";
import { Clock, Eye, CheckCircle2, ArrowLeft, FileText, AlertCircle, Plus } from "lucide-react";
import { kinerjaService } from "../../services/kinerjaService";
import { kegiatanService } from "../../services/kegiatanService";
import { dashboardService } from "../../services/dashboardService";
import { feedbackService } from "../../services/feedbackService";
import { errorMessage } from "../../services/apiClient";
import { LoadingState, EmptyState, ErrorState } from "../../components/ui/States";
import { AuthenticatedBuktiButton } from "../../components/ui/AuthenticatedBukti";
import "./lurah.css";

function KinerjaLurah() {
    const { time, date } = useClock();
    const [searchParams] = useSearchParams();

    const tabParam = searchParams.get("tab");
    const [selectedTab, setSelectedTab] = useState(null);
    const activeTab = selectedTab || (tabParam === "lurah" ? "lurah" : "pamong");
    const setActiveTab = (tab) => setSelectedTab(tab);

    const [currentView, setCurrentView] = useState(null);
    const [selectedPamong, setSelectedPamong] = useState(null);
    const [pamongKegiatan, setPamongKegiatan] = useState([]);
    const [detailLoading, setDetailLoading] = useState(false);
    const [selectedIntervensi, setSelectedIntervensi] = useState(null);
    const [toastMessage, setToastMessage] = useState(null);

    const currentPeriode = new Date().toISOString().slice(0, 7);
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

    const [verifyingId, setVerifyingId] = useState(null);
    const [rejectingId, setRejectingId] = useState(null);
    const [rejectReason, setRejectReason] = useState("");

    const handleOpenDetailPamong = async (p) => {
        setSelectedPamong(p);
        setCurrentView("detail-pamong");
        setPamongKegiatan([]);
        setRejectingId(null);
        setRejectReason("");
        setDetailLoading(true);
        try {
            const res = await kinerjaService.getDetail(p.userId, { bulan: currentPeriode });
            setPamongKegiatan(res?.kegiatan ?? []);
        } catch {
            setPamongKegiatan([]);
        } finally {
            setDetailLoading(false);
        }
    };

    const handleVerifyKegiatan = async (kegId, status, catatan = "") => {
        if (status === 'ditolak' && !catatan.trim()) {
            showToast("Alasan penolakan wajib diisi.", 'error');
            return;
        }
        setVerifyingId(kegId);
        try {
            await kegiatanService.verifikasi(kegId, { status, catatan: catatan.trim() });
            showToast(status === 'disetujui' ? "Laporan kegiatan berhasil disetujui." : "Laporan kegiatan ditolak dengan catatan.", 'success');
            setRejectingId(null);
            setRejectReason("");
            if (selectedPamong) {
                const res = await kinerjaService.getDetail(selectedPamong.userId, { bulan: currentPeriode });
                setPamongKegiatan(res?.kegiatan ?? []);
            }
        } catch (err) {
            showToast(errorMessage(err), 'error');
        } finally {
            setVerifyingId(null);
        }
    };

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
                            <div className="lurah-card-header">
                                <div>
                                    <h2 className="lurah-card-title">Entri Kegiatan</h2>
                                </div>
                            </div>

                            {detailLoading ? (
                                <LoadingState label="Memuat entri kegiatan..." />
                            ) : pamongKegiatan.length === 0 ? (
                                <EmptyState title="Belum ada kegiatan yang tersedia" />
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                    {pamongKegiatan.map((keg) => (
                                        <div key={keg.id} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                                    <span style={{ fontSize: '13px', fontWeight: 600, color: '#008eaa' }}>{keg.tgl}</span>
                                                    {keg.kategori && (
                                                        <span className="lurah-badge lurah-badge-blue">{keg.kategori}</span>
                                                    )}
                                                </div>
                                                <span className={`lurah-badge ${keg.verifikasi === 'disetujui' ? 'lurah-badge-green' : keg.verifikasi === 'ditolak' ? 'lurah-badge-red' : 'lurah-badge-yellow'}`}>
                                                    {keg.status}
                                                </span>
                                            </div>
                                            <div>
                                                <h4 style={{ margin: '0 0 4px 0', fontSize: '13.5px', color: '#0f172a', fontWeight: 700 }}>{keg.nama}</h4>
                                                <p style={{ margin: 0, fontSize: '13px', color: '#475569', lineHeight: 1.5 }}>{keg.deskripsi || keg.lokasi || '—'}</p>
                                                {keg.catatanVerifikasi && (
                                                    <p style={{ margin: '6px 0 0 0', fontSize: '12px', color: '#b91c1c', fontWeight: 500 }}>
                                                        Catatan Verifikasi: {keg.catatanVerifikasi}
                                                    </p>
                                                )}
                                            </div>
                                            {keg.bukti && keg.bukti !== '—' && (
                                                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '10px 14px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                    <FileText size={16} color="#64748b" />
                                                    {keg.buktiUrl ? (
                                                        <AuthenticatedBuktiButton
                                                            url={keg.buktiUrl}
                                                            label={keg.bukti || 'Lihat Bukti'}
                                                            title={`Bukti Kegiatan - ${keg.nama}`}
                                                            style={{ fontSize: '12.5px', fontWeight: 500 }}
                                                        />
                                                    ) : (
                                                        <span style={{ fontSize: '12.5px', color: '#334155', fontWeight: 500 }}>{keg.bukti}</span>
                                                    )}
                                                </div>
                                            )}
                                            {keg.verifikasi !== 'disetujui' && (
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '6px', borderTop: '1px solid #f1f5f9' }}>
                                                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                                        <button
                                                            type="button"
                                                            className="lurah-btn-primary"
                                                            style={{ padding: '6px 14px', fontSize: '12px' }}
                                                            disabled={verifyingId === keg.id}
                                                            onClick={() => handleVerifyKegiatan(keg.id, 'disetujui')}
                                                        >
                                                            <CheckCircle2 size={14} />
                                                            <span>{verifyingId === keg.id ? 'Memproses...' : 'Setujui Laporan'}</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="lurah-btn-outline"
                                                            style={{ padding: '6px 14px', fontSize: '12px', color: '#dc2626', borderColor: '#fca5a5' }}
                                                            disabled={verifyingId === keg.id}
                                                            onClick={() => {
                                                                setRejectingId(rejectingId === keg.id ? null : keg.id);
                                                                setRejectReason('');
                                                            }}
                                                        >
                                                            <span>Tolak Laporan</span>
                                                        </button>
                                                    </div>
                                                    {rejectingId === keg.id && (
                                                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                                                            <input
                                                                type="text"
                                                                className="lurah-form-input"
                                                                style={{ flex: 1, minWidth: '220px' }}
                                                                placeholder="Tuliskan alasan penolakan laporan..."
                                                                value={rejectReason}
                                                                onChange={(e) => setRejectReason(e.target.value)}
                                                            />
                                                            <button
                                                                type="button"
                                                                className="lurah-btn-primary"
                                                                style={{ background: '#dc2626', padding: '8px 14px', fontSize: '12px' }}
                                                                disabled={verifyingId === keg.id}
                                                                onClick={() => handleVerifyKegiatan(keg.id, 'ditolak', rejectReason)}
                                                            >
                                                                Kirim Penolakan
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}

                            <div style={{ marginTop: '8px' }}>
                                <button className="lurah-btn-outline" onClick={() => setCurrentView(null)}>
                                    <ArrowLeft size={14} />
                                    <span>Kembali ke Kinerja</span>
                                </button>
                            </div>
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

                        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            <div>
                                <p style={{ margin: '0 0 4px 0', fontSize: '11.5px', fontWeight: 700, color: '#64748b' }}>RINGKASAN INTERVENSI</p>
                                <p style={{ margin: 0, fontSize: '13.5px', color: '#0f172a', lineHeight: 1.5 }}>{selectedIntervensi.ringkasan}</p>
                            </div>

                            <div>
                                <p style={{ margin: '0 0 4px 0', fontSize: '11.5px', fontWeight: 700, color: '#64748b' }}>KENDALA DAN HAMBATAN UTAMA</p>
                                <p style={{ margin: 0, fontSize: '13.5px', color: '#0f172a', lineHeight: 1.5 }}>{selectedIntervensi.kendala}</p>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', borderTop: '1px solid #e2e8f0', paddingTop: '16px' }}>
                                <div>
                                    <p style={{ margin: '0 0 4px 0', fontSize: '11.5px', fontWeight: 700, color: '#64748b' }}>OUTPUT INTERVENSI</p>
                                    <p style={{ margin: 0, fontSize: '13px', color: '#334155' }}>{selectedIntervensi.output}</p>
                                </div>
                                <div>
                                    <p style={{ margin: '0 0 4px 0', fontSize: '11.5px', fontWeight: 700, color: '#64748b' }}>OUTCOME / DAMPAK</p>
                                    <p style={{ margin: 0, fontSize: '13px', color: '#334155' }}>{selectedIntervensi.outcome}</p>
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
                                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                                            <span style={{ fontSize: '13px', color: '#475569', fontWeight: 600 }}>
                                                {feedbackBulanIni.jumlah ?? 0} feedback dikirim bulan ini
                                            </span>
                                            <span style={{ fontSize: '13px', fontWeight: 700, color: '#008eaa' }}>{feedbackBulanIni.persen ?? 0}%</span>
                                        </div>
                                        <div style={{ width: '100%', height: '10px', background: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                                            <div style={{ width: `${Math.min(100, feedbackBulanIni.persen ?? 0)}%`, height: '100%', background: '#008eaa', borderRadius: '999px' }}></div>
                                        </div>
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
                                                                <td style={{ maxWidth: '280px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                                    {item.ringkasan}
                                                                </td>
                                                                <td style={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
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
