import { WifiOff, RefreshCw, Wifi } from 'lucide-react'
import { usePWA } from '../../context/PWAContext'
import { AppLogo } from '../common/CuteIllustration'

export function ConnectionStatusBadge() {
  const { isOnline } = usePWA()

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border ${
        isOnline
          ? 'bg-[#79BFA0]/15 text-[#3B8263] border-[#79BFA0]/30'
          : 'bg-[#E87886]/15 text-[#E87886] border-[#E87886]/30'
      }`}
      title={isOnline ? 'Terhubung ke server' : 'Tidak ada koneksi internet'}
    >
      {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
      <span className="hidden sm:inline">{isOnline ? 'Online' : 'Offline'}</span>
    </span>
  )
}

export function OfflineOverlay() {
  const { isOnline, checkConnection } = usePWA()

  if (isOnline) return null

  return (
    <div
      className="fixed inset-0 z-[60] bg-[#FFF5F9] flex items-center justify-center p-6 text-center"
      role="alert"
      aria-live="assertive"
    >
      <div className="w-full max-w-md bg-white rounded-3xl p-8 border border-[#F4DCE7] soft-shadow space-y-5">
        <div className="relative mx-auto w-20 h-20 rounded-full bg-[#FFF5F9] border-2 border-[#F7C8DC] flex items-center justify-center">
          <WifiOff className="w-9 h-9 text-[#E87886]" />
          <div className="absolute -bottom-1 -right-1">
            <AppLogo size={28} />
          </div>
        </div>

        <div className="space-y-2">
          <h2 className="text-xl font-extrabold text-[#493642]">
            Yah, koneksi internet kamu sedang terputus.
          </h2>
          <p className="text-xs text-[#A18C98] leading-relaxed">
            Untuk menjaga keakuratan saldo dan keamanan data tabungan bersama, pencatatan transaksi dan data terbaru membutuhkan koneksi internet aktif.
          </p>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#FFF5F9] border border-[#F4DCE7] text-[11px] text-[#493642]/80">
          Setelah internet kembali tersambung, data tabunganmu akan otomatis disinkronkan dari server.
        </div>

        <button
          type="button"
          onClick={() => {
            const online = checkConnection()
            if (online) {
              window.location.reload()
            }
          }}
          className="w-full py-3 rounded-2xl pastel-gradient text-white font-bold text-sm shadow-sm hover:opacity-95 transition flex items-center justify-center gap-2 cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Coba Lagi</span>
        </button>
      </div>
    </div>
  )
}
