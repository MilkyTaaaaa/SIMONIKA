import { useState, useEffect, useCallback } from "react";
import DashboardLayoutLurah from "../../components/DashboardLayoutLurah";
import { useClock } from "../../hooks/useClock";
import { useAuth } from "../../context/AuthContext";
import { Clock, Eye, CheckCircle2 } from "lucide-react";
import CaptureModal from "../../components/presensi/CaptureModal";
import TugasLuarModal from "../../components/presensi/TugasLuarModal";
import IzinModal from "../../components/presensi/IzinModal";
import PresensiDetailModal from "../../components/presensi/PresensiDetailModal";
import { presensiService } from "../../services/presensiService";
import { pengaturanService } from "../../services/pengaturanService";
import { LoadingState, EmptyState, ErrorState } from "../../components/ui/States";
import { AuthenticatedBuktiButton } from "../../components/ui/AuthenticatedBukti";
import "./lurah.css";

function PresensiLurah() {
    const { time, date } = useClock();
    const { user } = useAuth() || {};
    const currentUser = user || { name: "-", role: "lurah", jabatan: "Lurah" };

    const [actionModalType, setActionModalType] = useState(null);
    const [detailItem, setDetailItem] = useState(null);
    const [toastMessage, setToastMessage] = useState(null);

    const [todayStatus, setTodayStatus] = useState(null);
    const [summary, setSummary] = useState(null);
    const [riwayatSaya, setRiwayatSaya] = useState([]);
    const [pamongPresenceList, setPamongPresenceList] = useState([]);
    const [pengaturan, setPengaturan] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const loadData = useCallback(async () => {
        if (!user?.id) return;
        setLoading(true);
        setError(null);
        try {
            const [todayRes, sumRes, histRes, peerRes, pengRes] = await Promise.all([
                presensiService.getMyToday(user.id),
                presensiService.getMySummary({ userId: user.id }),
                presensiService.getMyHistory({ page: 1, perPage: 20, userId: user.id }),
                presensiService.getPeerStatus().catch(() => ({ items: [] })),
                pengaturanService.getPengaturan().catch(() => null),
            ]);
            setTodayStatus(todayRes);
            setSummary(sumRes);
            setRiwayatSaya(histRes?.items ?? []);
            setPamongPresenceList((peerRes?.items ?? []).filter((item) => item.userId !== user.id));
            if (pengRes) setPengaturan(pengRes);
        } catch (err) {
            setError(err);
        } finally {
            setLoading(false);
        }
    }, [user?.id]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const showToast = (msg) => {
        setToastMessage(msg);
        setTimeout(() => setToastMessage(null), 3500);
    };

    const getStatusBadge = (status) => {
        switch (status) {
            case "Datang":
            case "Hadir":
            case "Tepat Waktu":
                return <span className="lurah-badge lurah-badge-green">{status}</span>;
            case "Pulang":
                return <span className="lurah-badge lurah-badge-blue">Pulang</span>;
            case "Terlambat":
                return <span className="lurah-badge lurah-badge-red">Terlambat</span>;
            case "Tugas Luar":
                return <span className="lurah-badge lurah-badge-teal">Tugas Luar</span>;
            case "Izin":
            case "Sakit":
            case "Cuti":
                return <span className="lurah-badge lurah-badge-yellow">{status}</span>;
            default:
                return <span className="lurah-badge lurah-badge-gray">{status}</span>;
        }
    };

    const hasCheckedInToday = Boolean(todayStatus?.datang || todayStatus?.tugasLuar || todayStatus?.izin);
    const canCheckOutToday = Boolean(todayStatus?.datang || todayStatus?.tugasLuar) && !todayStatus?.pulang;

    const startMonThu = pengaturan?.jam_masuk_senin_kamis?.slice(0, 5)?.replace(':', '.') || '07.30';
    const endMonThu = pengaturan?.jam_pulang_senin_kamis?.slice(0, 5)?.replace(':', '.') || '15.45';
    const startFri = pengaturan?.jam_masuk_jumat?.slice(0, 5)?.replace(':', '.') || '07.30';
    const endFri = pengaturan?.jam_pulang_jumat?.slice(0, 5)?.replace(':', '.') || '15.30';

    return (
        <DashboardLayoutLurah>
            <div className="lurah-page-container">
                {/* Header Card */}
                <div className="lurah-header-card">
                    <div className="lurah-header-left">
                        <h1 className="lurah-header-title">Presensi Mandiri Aparatur Kalurahan</h1>
                        <p className="lurah-header-subtitle">
                            Kelola kehadiran dan catat aktivitas kedinasan Anda hari ini.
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

                {/* Section 1: Presensi Saya (4 Action Cards) */}
                <div className="lurah-section-card">
                    <div className="lurah-card-header">
                        <div>
                            <h2 className="lurah-card-title">Presensi Saya</h2>
                            <p className="lurah-card-subtitle">Pilih presensi sesuai dengan kegiatan yang sedang dilakukan saat ini.</p>
                        </div>
                    </div>

                    <div className="lurah-action-cards-grid">
                        <div className="lurah-action-card">
                            <div>
                                <h3 className="lurah-action-card-title">Presensi Datang</h3>
                                <p className="lurah-action-card-desc">
                                    Catat waktu kedatangan dan lokasi Anda saat mulai bekerja di kantor.
                                </p>
                            </div>
                            <button
                                className="lurah-btn-action-outline"
                                onClick={() => setActionModalType("datang")}
                                disabled={hasCheckedInToday}
                            >
                                {todayStatus?.datang ? `Tercatat (${todayStatus.datang.waktu} WIB)` : 'Ajukan Presensi Datang'}
                            </button>
                        </div>

                        <div className="lurah-action-card">
                            <div>
                                <h3 className="lurah-action-card-title">Presensi Pulang</h3>
                                <p className="lurah-action-card-desc">
                                    Catat waktu kepulangan dan lokasi Anda saat sudah selesai bekerja.
                                </p>
                            </div>
                            <button
                                className="lurah-btn-action-outline"
                                onClick={() => setActionModalType("pulang")}
                                disabled={!canCheckOutToday}
                            >
                                {todayStatus?.pulang ? `Tercatat (${todayStatus.pulang.waktu} WIB)` : 'Ajukan Presensi Pulang'}
                            </button>
                        </div>

                        <div className="lurah-action-card">
                            <div>
                                <h3 className="lurah-action-card-title">Tugas Luar</h3>
                                <p className="lurah-action-card-desc">
                                    Catat penugasan dinas luar wilayah beserta keterangan dan bukti tugas.
                                </p>
                            </div>
                            <button
                                className="lurah-btn-action-outline"
                                onClick={() => setActionModalType("tugas")}
                                disabled={hasCheckedInToday}
                            >
                                {todayStatus?.tugasLuar ? 'Tugas Luar Tercatat' : 'Ajukan Tugas Luar'}
                            </button>
                        </div>

                        <div className="lurah-action-card">
                            <div>
                                <h3 className="lurah-action-card-title">Izin/ Sakit/ Cuti</h3>
                                <p className="lurah-action-card-desc">
                                    Ajukan izin tidak masuk kerja dengan memilih jenis izin dan alasan pendukung.
                                </p>
                            </div>
                            <button
                                className="lurah-btn-action-outline"
                                onClick={() => setActionModalType("izin")}
                                disabled={hasCheckedInToday}
                            >
                                {todayStatus?.izin ? 'Izin Tercatat' : 'Ajukan Izin'}
                            </button>
                        </div>
                    </div>
                </div>

                {loading && <LoadingState label="Memuat data presensi..." />}
                {error && <ErrorState error={error} onRetry={loadData} />}

                {!loading && !error && (
                    <>
                        {/* Section 2: Rekap Kehadiran Bulanan */}
                        <div className="lurah-section-card">
                            <div className="lurah-card-header">
                                <div>
                                    <h2 className="lurah-card-title">Rekap Kehadiran Bulanan</h2>
                                    <p className="lurah-card-subtitle">
                                        Periode Bulan Berjalan: {summary?.periodeLabel || '-'} (Total Hari Kerja: {summary?.totalHariKerja ?? 0} Hari)
                                    </p>
                                </div>
                            </div>

                            <div className="lurah-stats-grid-4">
                                <div className="lurah-stat-box">
                                    <span className="lurah-stat-box-title">TOTAL HADIR</span>
                                    <span className="lurah-stat-box-value">{summary?.totalHadir ?? 0} <span style={{ fontSize: '16px', fontWeight: 600 }}>Hari</span></span>
                                </div>

                                <div className="lurah-stat-box">
                                    <span className="lurah-stat-box-title">TEPAT WAKTU</span>
                                    <span className="lurah-stat-box-value">{summary?.tepatWaktu ?? 0} <span style={{ fontSize: '16px', fontWeight: 600 }}>Hari</span></span>
                                </div>

                                <div className="lurah-stat-box">
                                    <span className="lurah-stat-box-title">TERLAMBAT</span>
                                    <span className="lurah-stat-box-value">{summary?.terlambat ?? 0} <span style={{ fontSize: '16px', fontWeight: 600 }}>Hari</span></span>
                                </div>

                                <div className="lurah-stat-box">
                                    <span className="lurah-stat-box-title">IZIN / TUGAS LUAR</span>
                                    <span className="lurah-stat-box-value">{(summary?.izin ?? 0) + (summary?.tugasLuar ?? 0)} <span style={{ fontSize: '16px', fontWeight: 600 }}>Hari</span></span>
                                </div>
                            </div>
                        </div>

                        {/* Section 3: Riwayat Presensi Saya */}
                        <div className="lurah-section-card">
                            <div className="lurah-card-header">
                                <div>
                                    <h2 className="lurah-card-title">Riwayat Presensi Saya</h2>
                                </div>
                            </div>

                            {riwayatSaya.length === 0 ? (
                                <EmptyState title="Belum ada riwayat presensi" message="Riwayat presensi Anda akan muncul di sini." />
                            ) : (
                                <div className="lurah-table-wrapper">
                                    <table className="lurah-table">
                                        <thead>
                                            <tr>
                                                <th>Tanggal &amp; Hari</th>
                                                <th>Jam Masuk</th>
                                                <th>Jam Pulang</th>
                                                <th>Status Presensi</th>
                                                <th>Lampiran Bukti</th>
                                                <th>Aksi</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {riwayatSaya.map((item) => (
                                                <tr key={item.id}>
                                                    <td style={{ fontWeight: 600 }}>{item.tanggal}</td>
                                                    <td>{item.jamMasuk}</td>
                                                    <td>{item.jamPulang}</td>
                                                    <td>{getStatusBadge(item.statusLabel)}</td>
                                                    <td>
                                                        {item.lampiran?.url ? (
                                                            <AuthenticatedBuktiButton
                                                                url={item.lampiran.url}
                                                                label={item.lampiran.label || 'Lihat Bukti'}
                                                                title={`Bukti Presensi - ${item.tanggal}`}
                                                            />
                                                        ) : (
                                                            <span style={{ color: '#64748b', fontSize: '12px' }}>{item.lampiran?.label || '—'}</span>
                                                        )}
                                                    </td>
                                                    <td>
                                                        <button
                                                            className="lurah-btn-view"
                                                            onClick={() => setDetailItem({ ...item, nama: currentUser.name, jabatan: currentUser.jabatan })}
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

                        {/* Section 4: Status Kehadiran Pamong */}
                        <div className="lurah-section-card">
                            <div className="lurah-card-header">
                                <div>
                                    <h2 className="lurah-card-title">Status Kehadiran Pamong</h2>
                                    <p className="lurah-card-subtitle">Monitoring presensi seluruh Pamong Kalurahan Hargomulyo hari ini</p>
                                </div>
                            </div>

                            {pamongPresenceList.length === 0 ? (
                                <EmptyState title="Belum ada presensi pamong hari ini" />
                            ) : (
                                <div className="lurah-table-wrapper">
                                    <table className="lurah-table">
                                        <thead>
                                            <tr>
                                                <th>Nama Pamong</th>
                                                <th>Jabatan</th>
                                                <th>Jam Datang</th>
                                                <th>Status Presensi</th>
                                                <th>Lokasi / Agenda</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {pamongPresenceList.map((p) => (
                                                <tr key={p.id}>
                                                    <td style={{ fontWeight: 600 }}>{p.nama}</td>
                                                    <td>{p.jabatan}</td>
                                                    <td>{p.jamDatang || '—'}</td>
                                                    <td>{getStatusBadge(p.statusLabel)}</td>
                                                    <td>
                                                        <span style={{ color: '#475569', fontSize: '12.5px' }}>{p.lokasi || p.agenda || '—'}</span>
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
            </div>

            {(actionModalType === 'datang' || actionModalType === 'pulang') && (
                <CaptureModal
                    mode={actionModalType}
                    user={currentUser}
                    onClose={() => setActionModalType(null)}
                    onSuccess={(res) => {
                        setActionModalType(null);
                        showToast(res?.message || `Presensi ${actionModalType === 'datang' ? 'Datang' : 'Pulang'} Berhasil Disimpan!`);
                        loadData();
                    }}
                />
            )}

            {actionModalType === 'tugas' && (
                <TugasLuarModal
                    user={currentUser}
                    onClose={() => setActionModalType(null)}
                    onSuccess={(res) => {
                        setActionModalType(null);
                        showToast(res?.message || "Pengajuan Tugas Luar Berhasil Disimpan!");
                        loadData();
                    }}
                />
            )}

            {actionModalType === 'izin' && (
                <IzinModal
                    user={currentUser}
                    onClose={() => setActionModalType(null)}
                    onSuccess={(res) => {
                        setActionModalType(null);
                        showToast(res?.message || "Pengajuan Izin Berhasil Disimpan!");
                        loadData();
                    }}
                />
            )}

            {detailItem && (
                <PresensiDetailModal
                    item={detailItem}
                    onClose={() => setDetailItem(null)}
                />
            )}

            {toastMessage && (
                <div className="lurah-toast">
                    <CheckCircle2 size={18} />
                    <span>{toastMessage}</span>
                </div>
            )}
        </DashboardLayoutLurah>
    );
}

export default PresensiLurah;
