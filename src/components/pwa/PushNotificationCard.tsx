import { useCallback, useEffect, useState } from 'react'
import { BellRing, BellOff, Smartphone, AlertCircle, CheckCircle2 } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import {
  disablePushNotifications,
  enablePushNotifications,
  getPushStatus,
  type PushSupportStatus,
} from '../../utils/pushNotifications'

export function PushNotificationCard() {
  const { user } = useAuth()
  const { showToast } = useToast()

  const [status, setStatus] = useState<PushSupportStatus>('unsubscribed')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  const refreshStatus = useCallback(async () => {
    if (!user) return
    setLoading(true)
    const st = await getPushStatus(user.id)
    setStatus(st)
    setLoading(false)
  }, [user])

  useEffect(() => {
    refreshStatus()
  }, [refreshStatus])

  const handleEnable = async () => {
    if (!user) return
    setBusy(true)
    const res = await enablePushNotifications(user.id)
    setBusy(false)
    showToast(res.message, res.ok ? 'success' : 'error')
    await refreshStatus()
  }

  const handleDisable = async () => {
    if (!user) return
    setBusy(true)
    const res = await disablePushNotifications(user.id)
    setBusy(false)
    showToast(res.message, res.ok ? 'info' : 'error')
    await refreshStatus()
  }

  return (
    <div className="bg-white rounded-3xl p-5 border border-[#F4DCE7] soft-shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3.5">
        <div
          className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
            status === 'subscribed'
              ? 'bg-[#79BFA0]/20 text-[#3B8263]'
              : 'bg-[#FFF5F9] text-[#D66E9E] border border-[#F7C8DC]'
          }`}
        >
          {status === 'subscribed' ? (
            <BellRing className="w-5 h-5" />
          ) : (
            <Smartphone className="w-5 h-5" />
          )}
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-extrabold text-[#493642]">Push Notification HP</h3>
            {!loading && (
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                  status === 'subscribed'
                    ? 'bg-[#79BFA0]/20 text-[#3B8263]'
                    : status === 'denied'
                    ? 'bg-[#E87886]/20 text-[#E87886]'
                    : 'bg-[#F7C8DC]/40 text-[#6D5A65]'
                }`}
              >
                {status === 'subscribed'
                  ? 'Aktif'
                  : status === 'denied'
                  ? 'Diblokir Browser'
                  : status === 'unsupported'
                  ? 'Tidak Didukung'
                  : status === 'missing_vapid'
                  ? 'Menunggu VAPID Key'
                  : 'Nonaktif'}
              </span>
            )}
          </div>
          <p className="text-xs text-[#A18C98] mt-1 leading-relaxed">
            {status === 'subscribed'
              ? 'Pengingat setoran dan info tabungan akan masuk ke perangkat ini meskipun aplikasi ditutup.'
              : status === 'denied'
              ? 'Izin notifikasi diblokir di browser. Buka pengaturan situs browser untuk mengizinkannya.'
              : status === 'missing_vapid'
              ? 'Tambahkan VITE_VAPID_PUBLIC_KEY di .env untuk mengaktifkan Web Push.'
              : 'Aktifkan notifikasi agar tidak lupa setor tabungan dan langsung tahu saat pembayaran dicatat.'}
          </p>
        </div>
      </div>

      <div className="shrink-0">
        {loading ? (
          <span className="text-xs text-[#A18C98]">Memeriksa...</span>
        ) : status === 'subscribed' ? (
          <button
            type="button"
            disabled={busy}
            onClick={handleDisable}
            className="w-full sm:w-auto px-4 py-2.5 rounded-2xl border border-[#F4DCE7] text-xs font-bold text-[#E87886] hover:bg-[#E87886]/10 transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <BellOff className="w-4 h-4" />
            <span>{busy ? 'Memproses...' : 'Nonaktifkan'}</span>
          </button>
        ) : status === 'unsupported' || status === 'denied' ? (
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#A18C98]">
            <AlertCircle className="w-4 h-4 text-[#F3B96D]" />
            <span>Perlu Izin Browser</span>
          </div>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={handleEnable}
            className="w-full sm:w-auto px-4 py-2.5 rounded-2xl pastel-gradient text-white text-xs font-bold shadow-xs hover:opacity-95 transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{busy ? 'Mengaktifkan...' : 'Aktifkan Notifikasi'}</span>
          </button>
        )}
      </div>
    </div>
  )
}
