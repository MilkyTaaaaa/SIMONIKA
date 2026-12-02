import { useState, useEffect, useCallback } from "react";
import DashboardLayoutLurah from "../../components/DashboardLayoutLurah";
import { useClock } from "../../hooks/useClock";
import { Clock, Eye, CheckCircle2, ArrowLeft, History, AlertCircle, X } from "lucide-react";
import { kinerjaService } from "../../services/kinerjaService";
import { feedbackService } from "../../services/feedbackService";
import { errorMessage } from "../../services/apiClient";
import { todayIso } from "../../utils/format";
import { LoadingState, EmptyState, ErrorState } from "../../components/ui/States";
import "./lurah.css";

function FeedbackLurah() {
    const { time, date } = useClock();

    const [viewMode, setViewMode] = useState("list");
    const [selectedFeedback, setSelectedFeedback] = useState(null);
    const [toastMessage, setToastMessage] = useState(null);

    const [pamongMaster, setPamongMaster] = useState([]);
    const [feedbackList, setFeedbackList] = useState([]);
    const [feedbackProgress, setFeedbackProgress] = useState({
        jumlah: 0,
        realisasi: 0,
        target: 0,
        persen: 0,
        sisa: 0,
        label: '0 dari minimum 0 catatan individual',
        ratioLabel: '0 / 0',
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [submitting, setSubmitting] = useState(false);

    const currentPeriode = todayIso().slice(0, 7);
    const [selectedPeriode, setSelectedPeriode] = useState(currentPeriode);
    const selectedPeriodeLabel = (() => {
        const [y, m] = String(selectedPeriode || currentPeriode).split('-');
        const d = new Date(Number(y), Number(m) - 1, 1);
        return Number.isNaN(d.getTime())
            ? selectedPeriode
            : new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(d);
    })();

    const [indivPeriode, setIndivPeriode] = useState(currentPeriode);
    const [indivPenerimaId, setIndivPenerimaId] = useState("");
    const [indivCatatan, setIndivCatatan] = useState("");

    const [kolekPeriode, setKolekPeriode] = useState(currentPeriode);
    const [kolekSelectedPamong, setKolekSelectedPamong] = useState([]);
    const [kolekCatatan, setKolekCatatan] = useState("");

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [usersRes, fbRes, progressRes] = await Promise.all([
                kinerjaService.getRekap({ bulan: selectedPeriode }),
                feedbackService.listFeedback({ bulan: selectedPeriode }),
                feedbackService.getLurahFeedbackProgress({ bulan: selectedPeriode }),
            ]);
            const pamongs = (usersRes?.data ?? []).map((u) => ({
                id: u.userId,
                name: u.nama,
                jabatan: u.jabatan || 'Pamong',
            }));
            setPamongMaster(pamongs);
            if (pamongs.length > 0 && !indivPenerimaId) {
                setIndivPenerimaId(String(pamongs[0].id));
            }
            setFeedbackList(fbRes?.data ?? []);
            setFeedbackProgress(progressRes);
        } catch (err) {
            setError(err);
        } finally {
            setLoading(false);
        }
    }, [selectedPeriode, indivPenerimaId]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const showToast = (msg) => {
        setToastMessage(msg);
        setTimeout(() => setToastMessage(null), 3500);
    };

    const handleSaveIndividual = async (e) => {
        e.preventDefault();
        if (!indivCatatan.trim() || !indivPenerimaId) {
            showToast("Harap pilih penerima dan tuliskan catatan feedback!");
            return;
        }
        setSubmitting(true);
        try {
            await feedbackService.createFeedback({
                periode: indivPeriode,
                jenis: 'individu',
                catatan: indivCatatan.trim(),
                penerima_ids: [Number(indivPenerimaId)],
            });
            setIndivCatatan("");
            setViewMode("list");
            showToast("Feedback Individual Berhasil Disimpan!");
            await loadData();
        } catch (err) {
            showToast(errorMessage(err));
        } finally {
            setSubmitting(false);
        }
    };

    const handleSaveKolektif = async (e) => {
        e.preventDefault();
        if (!kolekCatatan.trim() || kolekSelectedPamong.length === 0) {
            showToast("Harap pilih minimal satu penerima dan tuliskan catatan!");
            return;
        }
        setSubmitting(true);
        try {
            await feedbackService.createFeedback({
                periode: kolekPeriode,
                jenis: 'kolektif',
                catatan: kolekCatatan.trim(),
                penerima_ids: kolekSelectedPamong.map((p) => p.id),
            });
            setKolekCatatan("");
            setKolekSelectedPamong([]);
            setViewMode("list");
            showToast("Feedback Kolektif Berhasil Disimpan!");
            await loadData();
        } catch (err) {
            showToast(errorMessage(err));
        } finally {
            setSubmitting(false);
        }
    };

    const handleAddKolekRecipient = (e) => {
        const id = Number(e.target.value);
        if (!id) return;
        const pam = pamongMaster.find((p) => p.id === id);
        if (pam && !kolekSelectedPamong.some((p) => p.id === id)) {
            setKolekSelectedPamong([...kolekSelectedPamong, pam]);
        }
        e.target.value = "";
    };

    const handleRemoveKolekRecipient = (id) => {
        setKolekSelectedPamong(kolekSelectedPamong.filter((p) => p.id !== id));
    };

    const handleSelectAllKolek = () => {
        setKolekSelectedPamong([...pamongMaster]);
    };

    const totalBulanIni = feedbackProgress.realisasi;
    const targetFeedback = feedbackProgress.target;
    const progresPct = feedbackProgress.persen;

    return (
        <DashboardLayoutLurah>
            <div className="lurah-page-container">
                <div className="lurah-header-card">
                    <div className="lurah-header-left">
                        <h1 className="lurah-header-title">
                            {viewMode === "detail" ? "Detail Feedback" : "Feedback"}
                        </h1>
                        <p className="lurah-header-subtitle">
                            {viewMode === "detail"
                                ? `Catatan pendampingan Lurah untuk ${selectedFeedback?.nama} (${selectedFeedback?.jabatan})`
                                : "Catatan pendampingan Lurah untuk perbaikan kinerja Pamong."}
                        </p>
                    </div>

                    <div className="lurah-clock-card">
                        <div className="lurah-clock-header">
                            <span className="lurah-clock-label">WAKTU SIMONIKA</span>
                            <Clock size={16} color="#0f172a" />
                        </div>
                        <div className="lurah-clock-time">
                            {time} <span>WIB</span>
                        </div>
                        <p className="lurah-clock-date">{date}</p>
                    </div>
                </div>

                {loading && <LoadingState label="Memuat data feedback..." />}
                {error && <ErrorState error={error} onRetry={loadData} />}

                {!loading && !error && viewMode === "list" && (
                    <>
                        <div className="lurah-section-card">
                            <div className="lurah-card-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
                                <div>
                                    <h2 className="lurah-card-title">Ringkasan feedback bulanan</h2>
                                    <p className="lurah-card-subtitle">
                                        Periode {selectedPeriodeLabel} berdasarkan target minimum feedback Lurah (Pengaturan Sistem)
                                    </p>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <label htmlFor="feedback-periode-filter" style={{ fontSize: '12px', fontWeight: 600, color: '#475569' }}>
                                        Periode:
                                    </label>
                                    <input
                                        id="feedback-periode-filter"
                                        type="month"
                                        className="lurah-form-input"
                                        style={{ width: 'auto', padding: '6px 10px', fontSize: '12.5px' }}
                                        value={selectedPeriode}
                                        onChange={(e) => {
                                            if (e.target.value) {
                                                setSelectedPeriode(e.target.value);
                                            }
                                        }}
                                    />
                                </div>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '16px' }}>
                                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '18px 22px' }}>
                                    <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', letterSpacing: '0.04em' }}>
                                        FEEDBACK BULAN INI
                                    </span>
                                    <div style={{ fontSize: '28px', fontWeight: 800, color: '#0f172a', margin: '6px 0' }}>
                                        {totalBulanIni} / {targetFeedback}
                                    </div>
                                    <span style={{ fontSize: '12px', color: '#64748b' }}>
                                        {feedbackProgress.label}
                                    </span>
                                </div>

                                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '18px 22px' }}>
                                    <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', letterSpacing: '0.04em' }}>
                                        PROGRES BULAN INI
                                    </span>
                                    <div style={{ fontSize: '28px', fontWeight: 800, color: '#0f172a', margin: '6px 0' }}>
                                        {progresPct}%
                                    </div>
                                    <span style={{ fontSize: '12px', color: '#64748b' }}>
                                        {feedbackProgress.sisa > 0
                                            ? `kurang ${feedbackProgress.sisa} catatan untuk memenuhi target`
                                            : targetFeedback > 0
                                                ? 'target minimum bulan ini terpenuhi'
                                                : 'target minimum belum diatur di Pengaturan Sistem'}
                                    </span>
                                </div>
                            </div>

                            <div style={{ marginTop: '14px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '6px' }}>
                                    <span style={{ color: '#475569' }}>Pemenuhan periode {selectedPeriodeLabel}</span>
                                    <span style={{ fontWeight: 700, color: '#008eaa' }}>{progresPct}%</span>
                                </div>
                                <div style={{ width: '100%', height: '8px', background: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                                    <div style={{ width: `${progresPct}%`, height: '100%', background: '#008eaa', borderRadius: '999px' }}></div>
                                </div>
                            </div>
                        </div>

                        <div className="lurah-section-card">
                            <div className="lurah-card-header">
                                <div>
                                    <h2 className="lurah-card-title">Berikan feedback</h2>
                                    <p className="lurah-card-subtitle">
                                        Pilih catatan individual atau kolektif sesuai kebutuhan pendampingan
                                    </p>
                                </div>
                            </div>

                            <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
                                <button
                                    type="button"
                                    className="lurah-btn-outline"
                                    style={{ padding: '11px 24px', fontSize: '13.5px', fontWeight: 600, color: '#0f172a', borderColor: '#cbd5e1', backgroundColor: '#ffffff' }}
                                    onClick={() => setViewMode("individual")}
                                >
                                    Feedback Individual
                                </button>
                                <button
                                    type="button"
                                    className="lurah-btn-outline"
                                    style={{ padding: '11px 24px', fontSize: '13.5px', fontWeight: 600, color: '#0f172a', borderColor: '#cbd5e1', backgroundColor: '#ffffff' }}
                                    onClick={() => setViewMode("kolektif")}
                                >
                                    Feedback Kolektif
                                </button>
                            </div>
                        </div>

                        <div style={{ background: '#f0f9fb', border: '1px solid #b6e3eb', borderRadius: '12px', padding: '14px 20px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <div style={{ width: '20px', height: '20px', minWidth: '20px', borderRadius: '50%', border: '1.5px solid #008eaa', color: '#008eaa', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 700 }}>
                                i
                            </div>
                            <span style={{ fontSize: '13px', color: '#006073' }}>
                                Privat. Lurah merupakan pengguna berwenang untuk mengakses catatan ini. Catatan hanya dikirim ke penerima terkait.
                            </span>
                        </div>

                        <div className="lurah-section-card">
                            <div className="lurah-card-header">
                                <h2 className="lurah-card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <History size={18} color="#008eaa" />
                                    <span>Riwayat Feedback</span>
                                </h2>
                            </div>

                            {feedbackList.length === 0 ? (
                                <EmptyState title="Belum ada riwayat feedback" message="Kirim feedback pertama untuk pamong melalui tombol di atas." />
                            ) : (
                                <div className="lurah-table-wrapper">
                                    <table className="lurah-table">
                                        <thead>
                                            <tr>
                                                <th>NAMA PAMONG</th>
                                                <th>JABATAN</th>
                                                <th>TANGGAL</th>
                                                <th>JENIS FEEDBACK</th>
                                                <th>Aksi</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {feedbackList.map((fb) => (
                                                <tr key={fb.id}>
                                                    <td style={{ fontWeight: 600 }}>{fb.nama}</td>
                                                    <td>{fb.jabatan}</td>
                                                    <td>{fb.tanggal}</td>
                                                    <td>{fb.jenis}</td>
                                                    <td>
                                                        <button
                                                            type="button"
                                                            className="lurah-btn-view"
                                                            onClick={() => {
                                                                setSelectedFeedback(fb);
                                                                setViewMode("detail");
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
                    </>
                )}

                {viewMode === "individual" && (
                    <div className="lurah-section-card">
                        <div className="lurah-card-header">
                            <div>
                                <button
                                    type="button"
                                    className="lurah-link-more"
                                    onClick={() => setViewMode("list")}
                                    style={{ marginBottom: '8px', background: 'none', border: 'none', padding: 0 }}
                                >
                                    <ArrowLeft size={14} /> Kembali ke Feedback
                                </button>
                                <h2 className="lurah-card-title">Form Feedback Individual</h2>
                                <p className="lurah-card-subtitle">Input catatan feedback dan arahan langsung kepada pamong terkait.</p>
                            </div>
                        </div>

                        <form onSubmit={handleSaveIndividual} style={{ display: 'flex', flexDirection: 'column', gap: '18px', maxWidth: '720px' }}>
                            <div className="lurah-form-group">
                                <label className="lurah-form-label">Periode (Bulan)</label>
                                <input
                                    type="month"
                                    className="lurah-form-input"
                                    value={indivPeriode}
                                    onChange={(e) => e.target.value && setIndivPeriode(e.target.value)}
                                    required
                                />
                            </div>

                            <div className="lurah-form-group">
                                <label className="lurah-form-label">Penerima Feedback</label>
                                <select
                                    className="lurah-form-select"
                                    value={indivPenerimaId}
                                    onChange={(e) => setIndivPenerimaId(e.target.value)}
                                    required
                                >
                                    {pamongMaster.length === 0 ? (
                                        <option value="">Belum ada data pamong</option>
                                    ) : (
                                        pamongMaster.map((p) => (
                                            <option key={p.id} value={p.id}>
                                                {p.name} — {p.jabatan}
                                            </option>
                                        ))
                                    )}
                                </select>
                            </div>

                            <div className="lurah-form-group">
                                <label className="lurah-form-label">Catatan Feedback</label>
                                <textarea
                                    className="lurah-form-textarea"
                                    placeholder="Tuliskan catatan, arahan, evaluasi, atau apresiasi untuk pamong yang bersangkutan..."
                                    value={indivCatatan}
                                    onChange={(e) => setIndivCatatan(e.target.value)}
                                    rows={4}
                                    required
                                ></textarea>
                            </div>

                            <div className="lurah-notice-box">
                                <AlertCircle size={18} color="#008eaa" style={{ flexShrink: 0, marginTop: '2px' }} />
                                <div>
                                    <strong>Catatan privat:</strong> Catatan ini bersifat privat antara Lurah dan Pamong yang bersangkutan.
                                </div>
                            </div>

                            <div style={{ display: 'flex', gap: '12px', marginTop: '6px' }}>
                                <button type="button" className="lurah-btn-outline" onClick={() => setViewMode("list")} disabled={submitting}>
                                    Batal
                                </button>
                                <button type="submit" className="lurah-btn-teal" disabled={submitting || pamongMaster.length === 0}>
                                    {submitting ? 'Menyimpan...' : 'Simpan Feedback'}
                                </button>
                            </div>
                        </form>
                    </div>
                )}

                {viewMode === "kolektif" && (
                    <div className="lurah-section-card">
                        <div className="lurah-card-header">
                            <div>
                                <button
                                    type="button"
                                    className="lurah-link-more"
                                    onClick={() => setViewMode("list")}
                                    style={{ marginBottom: '8px', background: 'none', border: 'none', padding: 0 }}
                                >
                                    <ArrowLeft size={14} /> Kembali ke Feedback
                                </button>
                                <h2 className="lurah-card-title">Form Feedback Kolektif</h2>
                                <p className="lurah-card-subtitle">Input catatan feedback dan arahan bersama kepada sekelompok pamong atau seluruh pamong.</p>
                            </div>
                        </div>

                        <form onSubmit={handleSaveKolektif} style={{ display: 'flex', flexDirection: 'column', gap: '18px', maxWidth: '720px' }}>
                            <div className="lurah-form-group">
                                <label className="lurah-form-label">Periode (Bulan)</label>
                                <input
                                    type="month"
                                    className="lurah-form-input"
                                    value={kolekPeriode}
                                    onChange={(e) => e.target.value && setKolekPeriode(e.target.value)}
                                    required
                                />
                            </div>

                            <div className="lurah-form-group">
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <label className="lurah-form-label">Penerima Feedback Kolektif</label>
                                    <button
                                        type="button"
                                        onClick={handleSelectAllKolek}
                                        style={{ background: 'none', border: 'none', color: '#008eaa', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                                    >
                                        Pilih Semua Pamong
                                    </button>
                                </div>

                                <div className="lurah-chips-container">
                                    {kolekSelectedPamong.map((p) => (
                                        <div key={p.id} className="lurah-recipient-chip">
                                            <span>{p.name} ({p.jabatan})</span>
                                            <button
                                                type="button"
                                                className="lurah-chip-remove"
                                                onClick={() => handleRemoveKolekRecipient(p.id)}
                                            >
                                                <X size={14} />
                                            </button>
                                        </div>
                                    ))}
                                </div>

                                <select
                                    className="lurah-form-select"
                                    defaultValue=""
                                    onChange={handleAddKolekRecipient}
                                >
                                    <option value="" disabled>+ Tambah penerima pamong...</option>
                                    {pamongMaster
                                        .filter((p) => !kolekSelectedPamong.some((selected) => selected.id === p.id))
                                        .map((p) => (
                                            <option key={p.id} value={p.id}>
                                                {p.name} — {p.jabatan}
                                            </option>
                                        ))}
                                </select>
                            </div>

                            <div className="lurah-form-group">
                                <label className="lurah-form-label">Catatan Feedback Kolektif</label>
                                <textarea
                                    className="lurah-form-textarea"
                                    placeholder="Tuliskan arahan umum, koordinasi bersama, atau evaluasi berkala..."
                                    value={kolekCatatan}
                                    onChange={(e) => setKolekCatatan(e.target.value)}
                                    rows={4}
                                    required
                                ></textarea>
                            </div>

                            <div className="lurah-notice-box">
                                <AlertCircle size={18} color="#008eaa" style={{ flexShrink: 0, marginTop: '2px' }} />
                                <div>
                                    <strong>Arahan bersama:</strong> Feedback kolektif akan dikirimkan secara serentak ke semua pamong yang dipilih.
                                </div>
                            </div>

                            <div style={{ display: 'flex', gap: '12px', marginTop: '6px' }}>
                                <button type="button" className="lurah-btn-outline" onClick={() => setViewMode("list")} disabled={submitting}>
                                    Batal
                                </button>
                                <button type="submit" className="lurah-btn-teal" disabled={submitting}>
                                    {submitting ? 'Menyimpan...' : 'Simpan Feedback'}
                                </button>
                            </div>
                        </form>
                    </div>
                )}

                {viewMode === "detail" && selectedFeedback && (
                    <div className="lurah-section-card">
                        <div className="lurah-card-header">
                            <div>
                                <h2 className="lurah-card-title">
                                    Catatan feedback {selectedFeedback.jenis.toLowerCase()}
                                </h2>
                                <p className="lurah-card-subtitle">
                                    Dicatat {selectedFeedback.tanggal} • Periode {selectedFeedback.periodeLabel || selectedFeedback.periode}
                                </p>
                            </div>
                        </div>

                        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                                    <div style={{ width: '46px', height: '46px', borderRadius: '50%', background: '#e0f2fe', color: '#0369a1', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '18px' }}>
                                        {selectedFeedback.nama.charAt(0)}
                                    </div>
                                    <div>
                                        <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>{selectedFeedback.nama}</h3>
                                        <p style={{ margin: '2px 0 0 0', fontSize: '13px', color: '#64748b' }}>{selectedFeedback.jabatan}</p>
                                    </div>
                                </div>

                                <span className="lurah-badge lurah-badge-blue">{selectedFeedback.periodeLabel || selectedFeedback.periode}</span>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                <span className={`lurah-badge ${selectedFeedback.jenis === 'Individu' ? 'lurah-badge-blue' : 'lurah-badge-purple'}`}>
                                    {selectedFeedback.jenis}
                                </span>
                                <span style={{ fontSize: '12.5px', color: '#64748b' }}>
                                    Oleh {selectedFeedback.author}
                                </span>
                            </div>

                            <div>
                                <h4 style={{ margin: '0 0 8px 0', fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>
                                    Catatan feedback
                                </h4>
                                <p style={{ margin: 0, fontSize: '13.5px', color: '#334155', lineHeight: 1.6, background: '#f8fafc', padding: '14px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                    {selectedFeedback.catatan}
                                </p>
                            </div>
                        </div>

                        <div style={{ marginTop: '10px' }}>
                            <button type="button" className="lurah-btn-outline" onClick={() => setViewMode("list")}>
                                <ArrowLeft size={14} />
                                <span>Kembali ke Feedback</span>
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {toastMessage && (
                <div className="lurah-toast">
                    <CheckCircle2 size={18} />
                    <span>{toastMessage}</span>
                </div>
            )}
        </DashboardLayoutLurah>
    );
}

export default FeedbackLurah;
