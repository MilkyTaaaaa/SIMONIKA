import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { NotificationProvider } from "./context/NotificationContext";
import ProtectedRoute from "./routes/ProtectedRoute";
import RoleRoute from "./routes/RoleRoute";

import Login from "./pages/auth/login";
import DashboardPamong from "./pages/pamong/DashboardPamong";
import PresensiPamong from "./pages/pamong/PresensiPamong";
import KegiatanPamong from "./pages/pamong/KegiatanPamong";
import KinerjaPamong from "./pages/pamong/KinerjaPamong";

import DashboardLurah from "./pages/lurah/DashboardLurah";
import PresensiLurah from "./pages/lurah/PresensiLurah";
import KinerjaLurah from "./pages/lurah/KinerjaLurah";
import FeedbackLurah from "./pages/lurah/FeedbackLurah";

import DashboardAdmin from "./pages/admin/DashboardAdmin";
import DataMasterAdmin from "./pages/admin/DataMasterAdmin";
import PresensiAdmin from "./pages/admin/PresensiAdmin";
import KinerjaAdmin from "./pages/admin/KinerjaAdmin";
import TukinAdmin from "./pages/admin/TukinAdmin";
import LaporanAdmin from "./pages/admin/LaporanAdmin";
import AccessDeniedPage from "./pages/AccessDeniedPage";

import "./index.css";
import "./styles/presensi.css";

function App() {
    return (
        <AuthProvider>
            <NotificationProvider>
                <BrowserRouter>
                    <Routes>
                        {/* Auth */}
                        <Route path="/" element={<Login />} />
                        <Route path="/login" element={<Login />} />

                        <Route element={<ProtectedRoute />}>
                            {/* Pamong */}
                            <Route element={<RoleRoute permission="selfPresensi" />}>
                                <Route path="/dashboardpamong" element={<DashboardPamong />} />
                                <Route path="/dashboard" element={<DashboardPamong />} />
                                <Route path="/presensipamong" element={<PresensiPamong />} />
                                <Route path="/presensi" element={<PresensiPamong />} />
                                <Route path="/kegiatanpamong" element={<KegiatanPamong />} />
                                <Route path="/kegiatan" element={<KegiatanPamong />} />
                                <Route path="/kinerjapamong" element={<KinerjaPamong />} />
                                <Route path="/kinerja" element={<KinerjaPamong />} />
                            </Route>

                            {/* Admin */}
                            <Route element={<RoleRoute permission="dataMaster" />}>
                                <Route path="/dashboardadmin" element={<DashboardAdmin />} />
                                <Route path="/datamasteradmin" element={<DataMasterAdmin />} />
                                <Route path="/data-master" element={<DataMasterAdmin />} />
                                <Route path="/presensiadmin" element={<PresensiAdmin />} />
                                <Route path="/kinerjaadmin" element={<KinerjaAdmin />} />
                                <Route path="/tukinadmin" element={<TukinAdmin />} />
                                <Route path="/laporanadmin" element={<LaporanAdmin />} />
                            </Route>

                            {/* Lurah */}
                            <Route element={<RoleRoute permission="peerStatus" />}>
                                <Route path="/dashboardlurah" element={<DashboardLurah />} />
                                <Route path="/presensilurah" element={<PresensiLurah />} />
                                <Route path="/kinerjalurah" element={<KinerjaLurah />} />
                                <Route path="/feedbacklurah" element={<FeedbackLurah />} />
                                <Route path="/feedback" element={<FeedbackLurah />} />
                            </Route>
                        </Route>

                        {/* Utility */}
                        <Route path="/akses-ditolak" element={<AccessDeniedPage />} />
                        <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                </BrowserRouter>
            </NotificationProvider>
        </AuthProvider>
    );
}

export default App;
