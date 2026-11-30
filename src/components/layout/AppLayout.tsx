import React, { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  Users,
  SlidersHorizontal,
  History,
  Bell,
  BookOpen,
  FileSpreadsheet,
  TrendingDown,
  User,
  Home,
  PiggyBank,
  LogOut,
  Menu,
  X,
  Download,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { usePWA } from '../../context/PWAContext'
import { AppLogo } from '../common/CuteIllustration'
import { Avatar } from '../common/Avatar'
import { ConnectionStatusBadge } from '../pwa/OfflineOverlay'
import { supabase, isSupabaseConfigured } from '../../lib/supabase'

interface NavItem {
  to: string
  label: string
  shortLabel?: string
  icon: React.ComponentType<{ className?: string }>
}

const ADMIN_NAV: NavItem[] = [
  { to: '/admin/dashboard', label: 'Dashboard', shortLabel: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/members', label: 'Data Anggota', shortLabel: 'Anggota', icon: Users },
  { to: '/admin/savings-settings', label: 'Pengaturan Tabungan', icon: SlidersHorizontal },
  { to: '/admin/transactions', label: 'Transaksi Tabungan', shortLabel: 'Transaksi', icon: History },
  { to: '/admin/cashbook', label: 'Buku Kas', shortLabel: 'Buku Kas', icon: BookOpen },
  { to: '/admin/expenses', label: 'Pengeluaran', icon: TrendingDown },
  { to: '/admin/notifications', label: 'Notifikasi', icon: Bell },
  { to: '/admin/reports', label: 'Laporan', icon: FileSpreadsheet },
  { to: '/admin/settings', label: 'Profil & Pengaturan', icon: User },
]

const MEMBER_NAV: NavItem[] = [
  { to: '/member/home', label: 'Beranda', shortLabel: 'Beranda', icon: Home },
  { to: '/member/savings', label: 'Tabungan Saya', shortLabel: 'Tabungan', icon: PiggyBank },
  { to: '/member/history', label: 'Riwayat', shortLabel: 'Riwayat', icon: History },
  { to: '/member/notifications', label: 'Notifikasi', shortLabel: 'Notifikasi', icon: Bell },
  { to: '/member/profile', label: 'Profil', shortLabel: 'Profil', icon: User },
]

export function AppLayout() {
  const { user, profile, role, activeGroup, signOut } = useAuth()
  const { isInstalled, openInstallModal } = usePWA()
  const location = useLocation()
  const navigate = useNavigate()
  const [unreadCount, setUnreadCount] = useState(0)
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  const navItems = role === 'admin' ? ADMIN_NAV : MEMBER_NAV

  const currentTitle =
    navItems.find((item) => location.pathname.startsWith(item.to))?.label || 'Tabungan'

  useEffect(() => {
    if (!user || !isSupabaseConfigured) return

    const fetchUnread = async () => {
      const { count } = await supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('is_read', false)
      setUnreadCount(count ?? 0)
    }

    fetchUnread()

    const channel = supabase
      .channel(`notif-badge-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` },
        () => {
          fetchUnread()
        }
      )
      .subscribe()

    const onSync = () => fetchUnread()
    window.addEventListener('tabungan:online-sync', onSync)

    return () => {
      supabase.removeChannel(channel)
      window.removeEventListener('tabungan:online-sync', onSync)
    }
  }, [user])

  const handleLogout = async () => {
    await signOut()
    navigate('/login')
  }

  const notifRoute = role === 'admin' ? '/admin/notifications' : '/member/notifications'
  const profileRoute = role === 'admin' ? '/admin/settings' : '/member/profile'

  // Mobile Admin Bottom Nav: 1. Dashboard, 2. Anggota, 3. Transaksi, 4. Buku Kas, 5. Lainnya
  const mobileAdminTabs = [ADMIN_NAV[0], ADMIN_NAV[1], ADMIN_NAV[3], ADMIN_NAV[4]]

  return (
    <div className="min-h-screen flex bg-[#FFF5F9] text-[#493642] overflow-x-hidden">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-[#F4DCE7] z-30 transition-all duration-200 ${
          sidebarCollapsed ? 'lg:w-[78px]' : 'lg:w-[250px]'
        }`}
      >
        <div className="p-4 border-b border-[#FFF5F9] flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <AppLogo size={38} />
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <h1 className="font-extrabold text-base tracking-tight text-[#493642] truncate">
                  Tabungan-APK
                </h1>
                <p className="text-[10px] font-medium text-[#E88BB5] truncate">
                  Sedikit demi sedikit...
                </p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            className="p-1.5 rounded-xl text-[#A18C98] hover:bg-[#FFF5F9] hover:text-[#D66E9E] transition cursor-pointer shrink-0"
            title={sidebarCollapsed ? 'Perlebar sidebar' : 'Ciutkan sidebar'}
            aria-label={sidebarCollapsed ? 'Perlebar sidebar' : 'Ciutkan sidebar'}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        {activeGroup && !sidebarCollapsed && (
          <div className="mx-4 mt-4 px-3.5 py-2.5 rounded-2xl bg-[#FFF5F9] border border-[#F4DCE7]">
            <p className="text-[10px] uppercase tracking-wider font-bold text-[#A18C98]">
              Grup Aktif
            </p>
            <p className="text-xs font-bold text-[#493642] truncate">{activeGroup.name}</p>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon
            const isNotif = item.to === notifRoute
            return (
              <NavLink
                key={item.to}
                to={item.to}
                title={sidebarCollapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `relative flex items-center ${
                    sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-3.5'
                  } py-2.5 rounded-2xl text-sm font-semibold transition-all ${
                    isActive
                      ? 'pastel-gradient text-white shadow-sm'
                      : 'text-[#493642] hover:bg-[#FFF5F9] hover:text-[#D66E9E]'
                  }`
                }
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                </span>
                {isNotif && unreadCount > 0 && (
                  <span
                    className={`${
                      sidebarCollapsed ? 'absolute top-1 right-1 px-1.5' : 'px-2'
                    } py-0.5 text-[10px] font-bold rounded-full bg-[#E87886] text-white`}
                  >
                    {unreadCount}
                  </span>
                )}
              </NavLink>
            )
          })}
        </nav>

        <div className="p-3 border-t border-[#FFF5F9] space-y-1">
          {!isInstalled && (
            <button
              type="button"
              onClick={openInstallModal}
              title={sidebarCollapsed ? 'Install Aplikasi' : undefined}
              className={`w-full flex items-center ${
                sidebarCollapsed ? 'justify-center px-2' : 'gap-3 px-3.5'
              } py-2.5 rounded-2xl text-sm font-semibold text-[#D66E9E] bg-[#FFF5F9] hover:bg-[#F7C8DC]/40 transition cursor-pointer`}
            >
              <Download className="w-4 h-4 shrink-0" />
              {!sidebarCollapsed && <span>Install Aplikasi</span>}
            </button>
          )}
          <button
            type="button"
            onClick={handleLogout}
            title={sidebarCollapsed ? 'Keluar' : undefined}
            className={`w-full flex items-center ${
              sidebarCollapsed ? 'justify-center px-2' : 'gap-3 px-3.5'
            } py-2.5 rounded-2xl text-sm font-semibold text-[#E87886] hover:bg-[#E87886]/10 transition cursor-pointer`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span>Keluar</span>}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${
          sidebarCollapsed ? 'lg:pl-[78px]' : 'lg:pl-[250px]'
        }`}
      >
        {/* Topbar */}
        <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-[#F4DCE7] px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="lg:hidden shrink-0">
              <AppLogo size={32} />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-[#493642] truncate">
                <span className="lg:hidden">Tabungan</span>
                <span className="hidden lg:inline">{currentTitle}</span>
              </h2>
              <p className="text-[11px] text-[#A18C98] hidden sm:block truncate">
                {role === 'admin' ? 'Panel Admin Utama' : 'Tabungan Liburan Bersama'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <ConnectionStatusBadge />

            {!isInstalled && (
              <button
                type="button"
                onClick={openInstallModal}
                className="lg:hidden p-2 rounded-2xl bg-[#FFF5F9] text-[#D66E9E] border border-[#F4DCE7] hover:bg-[#F7C8DC]/40 transition cursor-pointer"
                aria-label="Install Aplikasi"
                title="Install Aplikasi"
              >
                <Download className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate(notifRoute)}
              className="relative p-2.5 rounded-2xl bg-[#FFF5F9] hover:bg-[#F7C8DC]/40 text-[#493642] transition cursor-pointer"
              aria-label="Notifikasi"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E87886] text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate(profileRoute)}
              className="flex items-center gap-2.5 p-1 pr-2 rounded-full hover:bg-[#FFF5F9] transition cursor-pointer"
            >
              <Avatar src={profile?.avatar_url} name={profile?.full_name || user?.email} size="sm" />
              <span className="hidden sm:inline text-xs font-bold text-[#493642] max-w-[120px] truncate">
                {profile?.full_name || 'Pengguna'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="lg:hidden p-2 rounded-2xl bg-[#E87886]/10 text-[#E87886] hover:bg-[#E87886]/20 transition cursor-pointer"
              aria-label="Keluar"
              title="Keluar"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-6 pb-safe-nav lg:pb-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#F4DCE7] px-1.5 py-1.5 flex items-center justify-around">
        {role === 'member' ? (
          MEMBER_NAV.map((item) => {
            const Icon = item.icon
            const isNotif = item.to === notifRoute
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `relative flex flex-col items-center justify-center py-1.5 px-2 rounded-2xl text-[10px] font-bold transition min-w-[56px] ${
                    isActive ? 'text-[#D66E9E] bg-[#FFF5F9]' : 'text-[#A18C98]'
                  }`
                }
              >
                <Icon className="w-5 h-5 mb-0.5" />
                <span className="truncate max-w-[60px]">{item.shortLabel || item.label}</span>
                {isNotif && unreadCount > 0 && (
                  <span className="absolute top-1 right-2 w-2 h-2 rounded-full bg-[#E87886]" />
                )}
              </NavLink>
            )
          })
        ) : (
          <>
            {mobileAdminTabs.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex flex-col items-center justify-center py-1.5 px-2 rounded-2xl text-[10px] font-bold transition min-w-[56px] ${
                      isActive ? 'text-[#D66E9E] bg-[#FFF5F9]' : 'text-[#A18C98]'
                    }`
                  }
                >
                  <Icon className="w-5 h-5 mb-0.5" />
                  <span className="truncate max-w-[60px]">{item.shortLabel || item.label}</span>
                </NavLink>
              )
            })}
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="relative flex flex-col items-center justify-center py-1.5 px-2 rounded-2xl text-[10px] font-bold text-[#A18C98] min-w-[56px] cursor-pointer"
            >
              <Menu className="w-5 h-5 mb-0.5" />
              <span>Lainnya</span>
              {unreadCount > 0 && (
                <span className="absolute top-1 right-2.5 w-2 h-2 rounded-full bg-[#E87886]" />
              )}
            </button>
          </>
        )}
      </nav>

      {/* Mobile Admin Full Menu Drawer */}
      {mobileDrawerOpen && role === 'admin' && (
        <div className="lg:hidden fixed inset-0 z-50 bg-[#493642]/40 backdrop-blur-xs flex items-end">
          <div className="bg-white w-full rounded-t-3xl p-5 max-h-[85vh] overflow-y-auto border-t border-[#F4DCE7]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-extrabold text-base text-[#493642]">Menu Lainnya</h3>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="p-2 rounded-xl bg-[#FFF5F9] text-[#493642]"
                aria-label="Tutup menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5 mb-4">
              {ADMIN_NAV.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileDrawerOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 p-3 rounded-2xl text-xs font-bold border transition ${
                        isActive
                          ? 'pastel-gradient text-white border-transparent'
                          : 'bg-[#FFF5F9] text-[#493642] border-[#F4DCE7]'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                )
              })}
            </div>

            {!isInstalled && (
              <button
                type="button"
                onClick={() => {
                  setMobileDrawerOpen(false)
                  openInstallModal()
                }}
                className="w-full flex items-center justify-center gap-2 py-3 mb-2.5 rounded-2xl bg-[#FFF5F9] border border-[#F4DCE7] text-[#D66E9E] text-sm font-bold"
              >
                <Download className="w-4 h-4" />
                <span>Install Aplikasi (PWA)</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-[#E87886]/15 text-[#E87886] text-sm font-bold"
            >
              <LogOut className="w-4 h-4" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
