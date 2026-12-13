import { useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import DashboardLayout from "../../components/DashboardLayout";
import { useAuth } from "../../context/AuthContext";
import { useClock } from "../../hooks/useClock";
import { useAsync } from "../../hooks/useAsync";
import { dashboardService } from "../../services/dashboardService";
import { LoadingState, ErrorState, EmptyState } from "../../components/ui/States";
import { Clock, Bell, Plus, Check, X } from "lucide-react";
import "./dashboardpamong.css";

function DashboardPamong() {
    const { user } = useAuth() || {};
    const { time, date } = useClock();
    const navigate = useNavigate();
    const { data, loading, error, reload } = useAsync(() => dashboardService.getDashboard(user?.role || 'pamong'), [user?.role]);
    const [selectedAgenda, setSelectedAgenda] = useState(null);

    const pamongName = user?.name || "-";
    const presensi = data?.presensiHariIni;
    const kinerja = data?.kinerja;
    const pengaturan = data?.pengaturan;
    const agendaList = data?.agendaList || [];
    const rekanList = data?.rekanList || [];
    const feedbackTerbaru = data?.feedbackTerbaru || [];

    const isJumat = new Date().getDay() === 5;
    const jamPulang = pengaturan
        ? (isJumat ? pengaturan.jam_pulang_jumat : pengaturan.jam_pulang_senin_kamis)?.slice(0, 5)
        : null;
    const jamMasuk = pengaturan
        ? (isJumat ? pengaturan.jam_masuk_jumat : pengaturan.jam_masuk_senin_kamis)?.slice(0, 5)
        : null;

    const belumDatang = !presensi;
    const belumPulang = presensi && !presensi.jamPulang && ['hadir', 'tugas_luar'].includes(presensi.jenis);

    return (
        <DashboardLayout>
            <div className="pamong-dashboard-container">
                {/* Header Card */}
                <div className="pamong-header-card">
                    <div className="pamong-header-left">
                        <h1 className="pamong-header-title">Selamat Datang, {pamongName}</h1>
                        <p className="pamong-header-subtitle">
                            Monitoring kehadiran aparatur, agenda tugas harian, dan capaian realisasi Kalurahan Hargomulyo Kapanewon Kokap.
                        </p>
                    </div>

                    <div className="pamong-clock-card">
                        <div className="pamong-clock-header">
                            <span className="pamong-clock-label">WAKTU</span>
                            <div className="pamong-clock-icon-wrapper">
                                <Clock size={16} color="#008eaa" />
                            </div>
                        </div>
                        <div className="pamong-clock-time">
                            {time} <span className="pamong-clock-tz">WIB</span>
                        </div>
                        <p className="pamong-clock-date">{date}</p>
                    </div>
                </div>

                {loading && <LoadingState label="Memuat ringkasan dashboard..." />}
                {error && <ErrorState error={error} onRetry={reload} />}

                {data && (
                    <>
                        {/* Banner Pengingat Presensi */}
                        {(belumDatang || belumPulang) && (
                            <div className="pamong-reminder-banner">
                                <div className="pamong-reminder-content">
                                    <div className="pamong-reminder-icon-circle">
                                        <Bell size={20} color="#475569" />
                                    </div>
                                    <div className="pamong-reminder-text">
                                        <h2 className="pamong-reminder-title">
                                            {belumDatang ? "PENGINGAT PRESENSI DATANG" : "PENGINGAT ABSEN PULANG"}
                                        </h2>
                                        <p className="pamong-reminder-desc">
                                            {belumDatang
                                                ? `Anda belum melakukan presensi datang hari ini.${jamMasuk ? ` Jam masuk resmi pukul ${jamMasuk} WIB.` : ''}`
                                                : `Anda belum melakukan presensi pulang hari ini.${jamPulang ? ` Jam pulang resmi pukul ${jamPulang} WIB di radius kantor.` : ''}`}
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    className="pamong-btn-teal"
                                    onClick={() => navigate('/presensipamong')}
                                >
                                    {belumDatang ? "Lakukan Presensi" : "Siapkan Presensi Pulang"}
                                </button>
                            </div>
                        )}

                        {/* 3 Stat Cards Grid */}
                        <div className="pamong-stats-grid-3">
                            {/* Stat Card 1: Presensi Datang */}
                            <div className="pamong-stat-box">
                                <div className="pamong-stat-header">
                                    <span className="pamong-stat-label">PRESENSI DATANG</span>
                                    <Clock size={16} color="#94a3b8" />
                                </div>
                                <div className="pamong-stat-value">
                                    {presensi?.jamMasuk ? `${presensi.jamMasuk} WIB` : "-- : -- WIB"}
                                </div>
                                <p className="pamong-stat-sub">
                                    {presensi
                                        ? presensi.statusLabel
                                        : `Belum Presensi${jamMasuk ? ` (Masuk ${jamMasuk} WIB)` : ''}`}
                                </p>
                            </div>

                            {/* Stat Card 2: Presensi Pulang */}
                            <div className="pamong-stat-box">
                                <div className="pamong-stat-header">
                                    <span className="pamong-stat-label">PRESENSI PULANG</span>
                                    <Clock size={16} color="#94a3b8" />
                                </div>
                                <div className="pamong-stat-value">
                                    {presensi?.jamPulang ? `${presensi.jamPulang} WIB` : "-- : -- WIB"}
                                </div>
                                <p className="pamong-stat-sub">
                                    {presensi?.jamPulang
                                        ? "Sudah Presensi Pulang"
                                        : `Belum Presensi${jamPulang ? ` (Pulang ${jamPulang} WIB)` : ''}`}
                                </p>
                            </div>

                            {/* Stat Card 3: Rekap Kehadiran */}
                            <div className="pamong-stat-box" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                                <div>
                                    <div className="pamong-stat-header">
                                        <span className="pamong-stat-label">REKAP KEHADIRAN</span>
                                    </div>
                                    <div className="pamong-stat-value">
                                        {kinerja?.totalHadir ?? 0}{" "}
                                        <span style={{ fontSize: '16px', fontWeight: 500, color: '#64748b' }}>
                                            / {kinerja?.hariKerja ?? 0} Hari Kerja
                                        </span>
                                    </div>
                                    <p className="pamong-stat-sub">Penggunaan Izin/Sakit : {kinerja?.izin ?? 0}</p>
                                </div>
                                <button
                                    type="button"
                                    className="pamong-btn-teal pamong-btn-full"
                                    style={{ marginTop: '12px' }}
                                    onClick={() => navigate('/presensipamong')}
                                >
                                    Detail &amp; Riwayat Presensi
                                </button>
                            </div>
                        </div>

                        {/* Ringkasan Capaian Kinerja Bulanan */}
                        <div className="pamong-card-section">
                            <div className="pamong-card-section-header">
                                <div>
                                    <h2 className="pamong-card-section-title">Ringkasan Kinerja Bulanan</h2>
                                    <p className="pamong-card-section-subtitle">
                                        Progres target dan realisasi kegiatan periode {kinerja?.periodeLabel || 'berjalan'}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    className="pamong-link-action"
                                    onClick={() => navigate('/kinerjapamong')}
                                >
                                    <span>Lihat Detail Kinerja</span>
                                </button>
                            </div>
                            <div className="pamong-stats-grid-3" style={{ marginBottom: '12px' }}>
                                <div className="pamong-stat-box">
                                    <span className="pamong-stat-label">TARGET BULANAN</span>
                                    <div className="pamong-stat-value">{kinerja?.target ?? 0}</div>
                                    <p className="pamong-stat-sub">Kegiatan / Bulan</p>
                                </div>
                                <div className="pamong-stat-box">
                                    <span className="pamong-stat-label">REALISASI</span>
                                    <div className="pamong-stat-value" style={{ color: '#008eaa' }}>{kinerja?.realisasi ?? 0}</div>
                                    <p className="pamong-stat-sub">Laporan Terkirim</p>
                                </div>
                                <div className="pamong-stat-box">
                                    <span className="pamong-stat-label">CAPAIAN KINERJA</span>
                                    <div className="pamong-stat-value" style={{ color: '#16a34a' }}>{kinerja?.capaianPersen ?? 0}%</div>
                                    <p className="pamong-stat-sub">Pemenuhan Target SOTK</p>
                                </div>
                            </div>
                            <div style={{ width: '100%', height: '8px', background: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                                <div style={{ width: `${Math.min(100, kinerja?.capaianPersen ?? 0)}%`, height: '100%', background: '#008eaa', borderRadius: '999px', transition: 'width 0.3s ease' }} />
                            </div>
                            {kinerja?.isSnapshotOutdated && (
                                <div style={{ marginTop: '10px', padding: '10px 12px', borderRadius: '8px', background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', fontSize: '12px', lineHeight: 1.5 }}>
                                    <strong>Info Penguncian TUKIN:</strong> Snapshot TUKIN periode ini telah dikunci lebih awal (realisasi tercatat di snapshot: <strong>{kinerja.realisasiTukin}</strong> kegiatan), sedangkan laporan terkirim aktual Anda saat ini <strong>{kinerja.realisasi}</strong> kegiatan. Hubungi Admin untuk membuka kunci &amp; mengunci ulang TUKIN.
                                </div>
                            )}
                        </div>

                        {/* Bottom 2 Columns Grid */}
                        <div className="pamong-grid-2">
                            {/* Left Column: Daftar Agenda Bulan Ini */}
                            <div className="pamong-card-section">
                                <div className="pamong-card-section-header">
                                    <div>
                                        <h2 className="pamong-card-section-title">Daftar Agenda Bulan Ini</h2>
                                        <p className="pamong-card-section-subtitle">Rencana kegiatan bulanan yang telah diisi pamong</p>
                                    </div>
                                    <button
                                        type="button"
                                        className="pamong-link-action"
                                        onClick={() => navigate('/kegiatanpamong')}
                                    >
                                        <Plus size={14} />
                                        <span>Tambah Kegiatan</span>
                                    </button>
                                </div>

                                <div className="pamong-items-list">
                                    {agendaList.length === 0 ? (
                                        <EmptyState title="Belum ada kegiatan yang tersedia" message="Tambahkan catatan kegiatan harian Anda." />
                                    ) : (
                                        agendaList.map((item) => (
                                            <div key={item.id} className="pamong-agenda-item">
                                                <div className="pamong-date-badge">
                                                    <span className="pamong-date-day">{item.day}</span>
                                                    <span className="pamong-date-month">{item.month}</span>
                                                </div>
                                                <div className="pamong-agenda-info">
                                                    <h3 className="pamong-agenda-name" title={item.title}>{item.title}</h3>
                                                    {item.desc && item.desc !== item.kategori && (
                                                        <p className="pamong-agenda-desc">{item.desc}</p>
                                                    )}
                                                    <div className="pamong-agenda-footer">
                                                        {item.kategori && (
                                                            <span className="pamong-agenda-category">{item.kategori}</span>
                                                        )}
                                                        <button
                                                            type="button"
                                                            className="pamong-agenda-more-btn"
                                                            onClick={() => setSelectedAgenda(item)}
                                                        >
                                                            Lihat Selengkapnya
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>

                            {/* Right Column: Status Kehadiran Rekan Pamong */}
                            <div className="pamong-card-section">
                                <div className="pamong-card-section-header">
                                    <div>
                                        <h2 className="pamong-card-section-title">Status Kehadiran Rekan Pamong</h2>
                                        <p className="pamong-card-section-subtitle">Status ringkas kehadiran &amp; penugasan hari ini</p>
                                    </div>
                                </div>

                                <div className="pamong-items-list">
                                    {rekanList.length === 0 ? (
                                        <EmptyState title="Belum ada presensi rekan hari ini" />
                                    ) : (
                                        rekanList.map((rekan) => (
                                            <div key={rekan.id} className="pamong-rekan-item">
                                                <div className="pamong-avatar-initials">
                                                    {rekan.initials}
                                                </div>
                                                <div className="pamong-rekan-info">
                                                    <div className="pamong-rekan-top">
                                                        <h3 className="pamong-rekan-name">{rekan.name}</h3>
                                                        <span className="pamong-status-badge">
                                                            {rekan.timeStatus}
                                                        </span>
                                                    </div>
                                                    <p className="pamong-rekan-role">{rekan.role}</p>
                                                    <div className="pamong-rekan-agenda">
                                                        <Check size={13} color="#008eaa" />
                                                        <span>Agenda: {rekan.agenda}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Feedback & Arahan Lurah */}
                        {feedbackTerbaru.length > 0 && (
                            <div className="pamong-card-section">
                                <div className="pamong-card-section-header">
                                    <div>
                                        <h2 className="pamong-card-section-title">Feedback &amp; Arahan Lurah</h2>
                                        <p className="pamong-card-section-subtitle">Catatan pendampingan terbaru dari Lurah</p>
                                    </div>
                                </div>
                                <div className="pamong-items-list">
                                    {feedbackTerbaru.map((fb) => (
                                        <div key={fb.id} className="pamong-agenda-item" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '4px' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', fontSize: '12px', color: '#64748b' }}>
                                                <strong>{fb.author}</strong>
                                                <span>{fb.tanggal}</span>
                                            </div>
                                            <p className="pamong-agenda-desc" style={{ margin: 0, color: '#0f172a' }}>{fb.catatan}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>

            {selectedAgenda && typeof document !== 'undefined' && createPortal(
                <div
                    className="pamong-modal-overlay"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Detail Agenda Kegiatan"
                    onClick={() => setSelectedAgenda(null)}
                >
                    <div className="pamong-modal-dialog" onClick={(e) => e.stopPropagation()}>
                        <div className="pamong-modal-header">
                            <div style={{ minWidth: 0 }}>
                                <p style={{ margin: '0 0 6px 0', fontSize: '11px', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', color: '#008eaa' }}>
                                    Detail Agenda Kegiatan
                                </p>
                                <h3 className="pamong-modal-title">{selectedAgenda.title}</h3>
                            </div>
                            <button
                                type="button"
                                className="pamong-modal-close"
                                onClick={() => setSelectedAgenda(null)}
                                aria-label="Tutup detail agenda"
                            >
                                <X size={18} />
                            </button>
                        </div>
                        <div className="pamong-modal-body">
                            <div className="pamong-modal-meta">
                                <span className="pamong-agenda-category">
                                    {selectedAgenda.tanggalLengkap || `${selectedAgenda.day} ${selectedAgenda.month}`}
                                </span>
                                {selectedAgenda.kategori && (
                                    <span className="pamong-agenda-category">{selectedAgenda.kategori}</span>
                                )}
                            </div>
                            <div>
                                <p style={{ margin: '0 0 6px 0', fontSize: '12px', fontWeight: 700, color: '#0f172a' }}>
                                    Deskripsi / Realisasi Kegiatan
                                </p>
                                <p className="pamong-modal-desc">
                                    {selectedAgenda.deskripsi || selectedAgenda.title || '—'}
                                </p>
                            </div>
                        </div>
                        <div className="pamong-modal-footer">
                            <button
                                type="button"
                                className="pamong-btn-teal"
                                onClick={() => setSelectedAgenda(null)}
                            >
                                Tutup
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </DashboardLayout>
    );
}

export default DashboardPamong;
