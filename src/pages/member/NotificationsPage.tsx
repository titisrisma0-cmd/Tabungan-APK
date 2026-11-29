import { useCallback, useEffect, useState } from 'react'
import { Bell, CheckCheck } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { savingsService } from '../../services/savingsService'
import { supabase, isSupabaseConfigured } from '../../lib/supabase'
import type { AppNotification } from '../../types/database'
import { formatDateID } from '../../utils/format'
import { TableSkeleton } from '../../components/common/Skeleton'
import { EmptyState } from '../../components/common/EmptyState'
import { PushNotificationCard } from '../../components/pwa/PushNotificationCard'

export function NotificationsPage() {
  const { user } = useAuth()
  const { showToast } = useToast()

  const [loading, setLoading] = useState(true)
  const [items, setItems] = useState<AppNotification[]>([])

  const loadNotifications = useCallback(async () => {
    if (!user) return
    try {
      const data = await savingsService.getNotifications(user.id)
      setItems(data)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat notifikasi', 'error')
    } finally {
      setLoading(false)
    }
  }, [user, showToast])

  useEffect(() => {
    loadNotifications()
    if (!user || !isSupabaseConfigured) return

    const channel = supabase
      .channel(`notifs-page-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` },
        () => {
          loadNotifications()
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [user, loadNotifications])

  const handleMarkRead = async (id: string) => {
    await savingsService.markNotificationRead(id)
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)))
  }

  const handleMarkAllRead = async () => {
    if (!user) return
    await savingsService.markAllNotificationsRead(user.id)
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })))
    showToast('Semua notifikasi ditandai sudah dibaca.', 'success')
  }

  return (
    <div className="space-y-5">
      <PushNotificationCard />

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bell className="w-5 h-5 text-[#E88BB5]" />
          <h3 className="text-base font-extrabold text-[#493642]">Notifikasi Saya</h3>
        </div>
        {items.some((i) => !i.is_read) && (
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-white border border-[#F7C8DC] text-xs font-bold text-[#D66E9E] cursor-pointer"
          >
            <CheckCheck className="w-4 h-4" />
            <span>Tandai Semua Dibaca</span>
          </button>
        )}
      </div>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : items.length === 0 ? (
        <EmptyState
          title="Belum Ada Notifikasi"
          description="Pengingat setoran, catatan pembayaran, dan info perubahan jadwal akan muncul di sini secara real-time."
        />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <div
              key={n.id}
              onClick={() => !n.is_read && handleMarkRead(n.id)}
              className={`p-4 rounded-3xl border transition cursor-pointer ${
                n.is_read
                  ? 'bg-white border-[#F7C8DC]/50'
                  : 'bg-[#FFF5F9] border-[#E88BB5] soft-shadow-sm'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-extrabold text-[#493642]">{n.title}</p>
                  <p className="text-xs text-[#493642]/80 mt-1 whitespace-pre-line">{n.message}</p>
                  <p className="text-[11px] text-[#A18C98] mt-2">{formatDateID(n.created_at, true)}</p>
                </div>
                {!n.is_read && (
                  <span className="w-2.5 h-2.5 rounded-full bg-[#E88BB5] shrink-0 mt-1.5" />
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
