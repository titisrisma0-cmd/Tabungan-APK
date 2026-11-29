import React from 'react'
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import { PWAProvider } from './context/PWAContext'
import { AppLayout } from './components/layout/AppLayout'
import { SplashScreen } from './components/common/SplashScreen'
import { InstallPWAModal } from './components/pwa/InstallPWAModal'
import { OfflineOverlay } from './components/pwa/OfflineOverlay'
import type { UserRole } from './types/database'

import { LoginPage } from './pages/auth/LoginPage'
import { RegisterPage } from './pages/auth/RegisterPage'
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage'
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage'
import { InviteAcceptPage } from './pages/auth/InviteAcceptPage'

import { AdminDashboardPage } from './pages/admin/AdminDashboardPage'
import { AdminMembersPage } from './pages/admin/AdminMembersPage'
import { AdminMemberDetailPage } from './pages/admin/AdminMemberDetailPage'
import { AdminSavingsSettingsPage } from './pages/admin/AdminSavingsSettingsPage'
import { AdminRecordPaymentPage } from './pages/admin/AdminRecordPaymentPage'
import { AdminTransactionsPage } from './pages/admin/AdminTransactionsPage'
import { AdminNotificationsPage } from './pages/admin/AdminNotificationsPage'
import { AdminCashbookPage } from './pages/admin/AdminCashbookPage'
import { AdminReportsPage } from './pages/admin/AdminReportsPage'
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage'

import { MemberHomePage } from './pages/member/MemberHomePage'
import { MemberSavingsPage } from './pages/member/MemberSavingsPage'
import { MemberHistoryPage } from './pages/member/MemberHistoryPage'
import { NotificationsPage } from './pages/member/NotificationsPage'
import { ProfilePage } from './pages/member/ProfilePage'

function FullPageLoader() {
  return <SplashScreen message="Menyiapkan Tabungan-APK..." />
}

function AccessDeniedPage() {
  const navigate = useNavigate()
  return (
    <div className="min-h-screen bg-[#FFF5F9] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl p-8 border border-[#F7C8DC] soft-shadow text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-[#E87886]/15 text-[#E87886] flex items-center justify-center mx-auto">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-extrabold text-[#493642]">Akses Ditolak</h2>
        <p className="text-sm text-[#A18C98] leading-relaxed">
          Halaman ini khusus untuk Admin Utama Tabungan-APK. Akun kamu tidak memiliki izin untuk mengakses area ini.
        </p>
        <button
          type="button"
          onClick={() => navigate('/member/home', { replace: true })}
          className="w-full py-3 rounded-2xl pastel-gradient text-white font-bold text-sm shadow-sm hover:opacity-95 transition cursor-pointer"
        >
          Kembali ke Beranda Saya
        </button>
      </div>
    </div>
  )
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <FullPageLoader />
  if (!user) return <Navigate to="/login" replace />
  return <>{children}</>
}

function RequireRole({ role: allowedRole, children }: { role: UserRole; children: React.ReactNode }) {
  const { role, loading, user } = useAuth()

  // Tunggu sampai session dan role selesai dibaca sepenuhnya dari database
  if (loading || (user && !role)) {
    return <FullPageLoader />
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  // Jika member mencoba membuka halaman admin -> tampilkan Akses Ditolak
  if (allowedRole === 'admin' && role !== 'admin') {
    return <AccessDeniedPage />
  }

  // Jika admin membuka halaman member -> arahkan ke dashboard admin
  if (allowedRole === 'member' && role === 'admin') {
    return <Navigate to="/admin/dashboard" replace />
  }

  if (role !== allowedRole) {
    return <Navigate to={role === 'admin' ? '/admin/dashboard' : '/member/home'} replace />
  }

  return <>{children}</>
}

function RootRedirect() {
  const { user, role, loading } = useAuth()
  // Jangan redirect sebelum role selesai dibaca!
  if (loading || (user && !role)) return <FullPageLoader />
  if (!user) return <Navigate to="/login" replace />
  return <Navigate to={role === 'admin' ? '/admin/dashboard' : '/member/home'} replace />
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <PWAProvider>
          <AuthProvider>
            <OfflineOverlay />
            <InstallPWAModal />
            <Routes>
            {/* Public Auth Routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/invite" element={<InviteAcceptPage />} />

            {/* Root Redirect */}
            <Route path="/" element={<RootRedirect />} />

            {/* Protected App Layout */}
            <Route
              element={
                <RequireAuth>
                  <AppLayout />
                </RequireAuth>
              }
            >
              {/* Admin Routes */}
              <Route
                path="/admin/dashboard"
                element={
                  <RequireRole role="admin">
                    <AdminDashboardPage />
                  </RequireRole>
                }
              />
              <Route
                path="/admin/members"
                element={
                  <RequireRole role="admin">
                    <AdminMembersPage />
                  </RequireRole>
                }
              />
              <Route
                path="/admin/members/:memberId"
                element={
                  <RequireRole role="admin">
                    <AdminMemberDetailPage />
                  </RequireRole>
                }
              />
              <Route
                path="/admin/savings-settings"
                element={
                  <RequireRole role="admin">
                    <AdminSavingsSettingsPage />
                  </RequireRole>
                }
              />
              <Route
                path="/admin/record-payment"
                element={
                  <RequireRole role="admin">
                    <AdminRecordPaymentPage />
                  </RequireRole>
                }
              />
              <Route
                path="/admin/transactions"
                element={
                  <RequireRole role="admin">
                    <AdminTransactionsPage />
                  </RequireRole>
                }
              />
              <Route
                path="/admin/notifications"
                element={
                  <RequireRole role="admin">
                    <AdminNotificationsPage />
                  </RequireRole>
                }
              />
              <Route
                path="/admin/cashbook"
                element={
                  <RequireRole role="admin">
                    <AdminCashbookPage />
                  </RequireRole>
                }
              />
              <Route
                path="/admin/expenses"
                element={
                  <RequireRole role="admin">
                    <AdminCashbookPage />
                  </RequireRole>
                }
              />
              <Route
                path="/admin/reports"
                element={
                  <RequireRole role="admin">
                    <AdminReportsPage />
                  </RequireRole>
                }
              />
              <Route
                path="/admin/settings"
                element={
                  <RequireRole role="admin">
                    <AdminSettingsPage />
                  </RequireRole>
                }
              />
              <Route
                path="/admin/profile"
                element={
                  <RequireRole role="admin">
                    <AdminSettingsPage />
                  </RequireRole>
                }
              />

              {/* Member Routes */}
              <Route
                path="/member/home"
                element={
                  <RequireRole role="member">
                    <MemberHomePage />
                  </RequireRole>
                }
              />
              <Route
                path="/member/savings"
                element={
                  <RequireRole role="member">
                    <MemberSavingsPage />
                  </RequireRole>
                }
              />
              <Route
                path="/member/history"
                element={
                  <RequireRole role="member">
                    <MemberHistoryPage />
                  </RequireRole>
                }
              />
              <Route
                path="/member/notifications"
                element={
                  <RequireRole role="member">
                    <NotificationsPage />
                  </RequireRole>
                }
              />
              <Route
                path="/member/profile"
                element={
                  <RequireRole role="member">
                    <ProfilePage />
                  </RequireRole>
                }
              />
            </Route>

            {/* Fallback */}
            <Route path="*" element={<RootRedirect />} />
          </Routes>
          </AuthProvider>
        </PWAProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}
