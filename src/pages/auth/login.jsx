import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
    ShieldCheck, 
    Briefcase, 
    MapPin, 
    Banknote, 
    ArrowRight, 
    Eye, 
    EyeOff, 
    Bell, 
    UserCheck, 
    MessageSquare 
} from 'lucide-react';
import './login.css';
import logo from '../../assets/login/LOGO UTAMA.PNG';
import { useAuth } from '../../context/AuthContext';

function Login() {
    const [showPassword, setShowPassword] = useState(false);
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [remember, setRemember] = useState(true);
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    const navigate = useNavigate();
    const { login, user, status } = useAuth() || {};

    useEffect(() => {
        if (status === 'authenticated' && user) {
            if (user.role === 'admin') navigate('/dashboardadmin');
            else if (user.role === 'lurah') navigate('/dashboardlurah');
            else navigate('/dashboardpamong');
        }
    }, [status, user, navigate]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        const loginUser = username.trim();
        const loginPass = password;
        if (!loginUser || !loginPass) {
            setErrorMsg('Mohon masukkan username dan password Anda.');
            return;
        }

        setLoading(true);
        setErrorMsg('');
        try {
            const loggedIn = await login({ username: loginUser, password: loginPass, remember });
            if (loggedIn?.role === 'admin') {
                navigate('/dashboardadmin');
            } else if (loggedIn?.role === 'lurah') {
                navigate('/dashboardlurah');
            } else {
                navigate('/dashboardpamong');
            }
        } catch (err) {
            setErrorMsg(err?.message || 'Gagal masuk. Periksa kembali akun Anda.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-wrapper">
            <div className="login-container-card">
                {/* Left Teal Hero Section */}
                <div className="login-hero-panel">
                    <div className="login-hero-top">
                        <div className="login-badge-pill">
                            <ShieldCheck size={14} className="login-badge-icon" />
                            <span>Portal Resmi Aparatur Kalurahan Hargomulyo</span>
                        </div>

                        <h1 className="login-hero-title">Masuk ke Portal SIMONIKA</h1>

                        <p className="login-hero-desc">
                            Sistem Informasi Monitoring Kinerja dan Akuntabilitas Pamong Terpadu. Masuk untuk melakukan presensi pintar berbasis geofencing balai, mengisi agenda kerja, dan laporan harian kinerja.
                        </p>

                        <div className="login-features-list">
                            <div className="login-feature-item">
                                <div className="login-feature-icon-box">
                                    <Briefcase size={18} />
                                </div>
                                <div className="login-feature-text">
                                    <h3>Pilih Peran & Jabatan SOTK</h3>
                                    <p>Kredensial otomatis terpetakan untuk Pamong, Dukuh, Carik, Lurah, atau Operator.</p>
                                </div>
                            </div>

                            <div className="login-feature-item">
                                <div className="login-feature-icon-box">
                                    <MapPin size={18} />
                                </div>
                                <div className="login-feature-text">
                                    <h3>Validasi Geofencing Otomatis</h3>
                                    <p>Presensi lokasi GPS presisi Balai Kalurahan Hargomulyo & Wilayah Padukuhan Kokap.</p>
                                </div>
                            </div>

                            <div className="login-feature-item">
                                <div className="login-feature-icon-box">
                                    <Banknote size={18} />
                                </div>
                                <div className="login-feature-text">
                                    <h3>Terkoneksi TUKIN & Realisasi</h3>
                                    <p>Rekapitulasi tunjangan kinerja objektif, tepat waktu, dan transparan sesuai regulasi.</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="login-hero-footer">
                        <div className="login-gov-info">
                            <div className="login-gov-logo-box">
                                <img src={logo} alt="Logo Kalurahan Hargomulyo" />
                            </div>
                            <span>Pemerintah Kalurahan Hargomulyo, Kapanewon Kokap</span>
                        </div>
                    </div>
                </div>

                {/* Right Form Section */}
                <div className="login-form-panel">
                    <form onSubmit={handleSubmit} className="login-form">
                        {errorMsg && (
                            <div className="login-alert-error">
                                {errorMsg}
                            </div>
                        )}

                        <div className="login-input-group">
                            <label htmlFor="username">Username</label>
                            <input
                                type="text"
                                id="username"
                                name="username"
                                placeholder="Pamong123"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                autoComplete="username"
                            />
                            <span className="login-input-hint">
                                Sesuai nama pada SK Pengangkatan Pamong atau Surat Tugas Resmi.
                            </span>
                        </div>

                        <div className="login-input-group">
                            <label htmlFor="password">Password</label>
                            <div className="login-password-box">
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    id="password"
                                    name="password"
                                    placeholder="pwPamong123"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    autoComplete="current-password"
                                />
                                <button
                                    type="button"
                                    className="login-password-eye-btn"
                                    onClick={() => setShowPassword(!showPassword)}
                                    aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                                >
                                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                </button>
                            </div>
                        </div>

                        <div className="login-forgot-row">
                            <a 
                                href="#lupa" 
                                className="login-forgot-link"
                                onClick={(e) => { 
                                    e.preventDefault(); 
                                    alert('Silakan hubungi Administrator Kalurahan / Carik untuk reset akses masuk.'); 
                                }}
                            >
                                Lupa Kata Sandi ?
                            </a>
                        </div>

                        <div className="login-action-row">
                            <label className="login-remember-label">
                                <input
                                    type="checkbox"
                                    id="remember"
                                    checked={remember}
                                    onChange={(e) => setRemember(e.target.checked)}
                                />
                                <span>Ingat sesi saya di perangkat ini.</span>
                            </label>

                            <button 
                                type="submit" 
                                className="login-submit-button"
                                disabled={loading}
                            >
                                <span>{loading ? 'Memeriksa...' : 'Masuk ke SIMONIKA'}</span>
                                <ArrowRight size={17} />
                            </button>
                        </div>

                        {/* Notice & Support Cards */}
                        <div className="login-bottom-cards">
                            <div className="login-notice-card">
                                <div className="login-notice-icon">
                                    <Bell size={18} />
                                </div>
                                <div className="login-notice-text">
                                    <h4>PEMBERITAHUAN AKUN KEDINASAN</h4>
                                    <p>
                                        Akun pamong diterbitkan langsung oleh Administrator Sistem Kalurahan Hargomulyo sesuai SK Jabatan. Belum memiliki akun atau butuh reset akses? Hubungi Admin Kalurahan / Carik.
                                    </p>
                                </div>
                            </div>

                            <div className="login-support-card">
                                <div className="login-support-left">
                                    <div className="login-support-icon">
                                        <UserCheck size={18} />
                                    </div>
                                    <div className="login-support-text">
                                        <h4>Kendala Akun & Akses Masuk?</h4>
                                        <p>Administrator Kalurahan / Layanan Pamong Hargomulyo</p>
                                    </div>
                                </div>

                                <a 
                                    href="tel:+62123456789" 
                                    className="login-support-btn"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        alert('Layanan Bantuan Pamong: Hubungi WhatsApp / Telp 0812-3456-7890.');
                                    }}
                                >
                                    <MessageSquare size={14} />
                                    <span>+62 123 – 456 – 789</span>
                                </a>
                            </div>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
}

export default Login;
