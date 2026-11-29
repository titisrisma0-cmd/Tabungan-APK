import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Sparkles, Target, CheckCircle2, AlertCircle, Bell, ArrowRight } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { savingsService } from '../../services/savingsService'
import type {
  AppNotification,
  MemberSavingsSummary,
  SavingsTransaction,
} from '../../types/database'
import { formatDateID, formatIDR, getPaymentMethodLabel } from '../../utils/format'
import { Avatar } from '../../components/common/Avatar'
import { StatusBadge } from '../../components/common/StatusBadge'
import { CardSkeleton, TableSkeleton } from '../../components/common/Skeleton'
import { EmptyState } from '../../components/common/EmptyState'
import { TravelSavingsIllustration } from '../../components/common/CuteIllustration'

export function MemberHomePage() {
  const { user, profile, activeGroup } = useAuth()
  const { showToast } = useToast()

  const [loading, setLoading] = useState(true)
  const [summary, setSummary] = useState<MemberSavingsSummary | null>(null)
  const [transactions, setTransactions] = useState<SavingsTransaction[]>([])
  const [notifications, setNotifications] = useState<AppNotification[]>([])

  const loadData = useCallback(async () => {
    if (!user) return
    setLoading(true)
    try {
      const notifs = await savingsService.getNotifications(user.id)
      setNotifications(notifs.slice(0, 4))

      if (activeGroup) {
        const [sum, txs] = await Promise.all([
          savingsService.getMemberSummary(activeGroup.id, user.id),
          savingsService.getTransactions(activeGroup.id, user.id),
        ])
        setSummary(sum)
        setTransactions(txs.slice(0, 5))
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat beranda', 'error')
    } finally {
      setLoading(false)
    }
  }, [user, activeGroup, showToast])

  useEffect(() => {
    loadData()
  }, [loadData])

  if (loading) {
    return (
      <div className="space-y-6">
        <CardSkeleton count={4} />
        <TableSkeleton rows={4} />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Greeting Banner */}
      <div className="bg-white rounded-3xl p-6 border border-[#F7C8DC]/70 soft-shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar src={profile?.avatar_url} name={profile?.full_name} size="lg" />
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D66E9E]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Save Together, Travel Together</span>
            </div>
            <h2 className="text-xl font-extrabold text-[#493642]">
              Halo, {profile?.full_name || 'Sahabat'}!
            </h2>
            <p className="text-xs text-[#A18C98]">
              {activeGroup
                ? `Grup Tabungan: ${activeGroup.name}`
                : 'Kamu belum tergabung ke grup tabungan aktif. Hubungi admin.'}
            </p>
          </div>
        </div>
        <TravelSavingsIllustration className="w-28 h-24 shrink-0 hidden sm:block" />
      </div>

      {!activeGroup || !summary ? (
        <EmptyState
          title="Belum Ada Data Tabungan"
          description="Admin akan menambahkanmu ke grup tabungan liburan. Cek notifikasi atau hubungi admin."
        />
      ) : (
        <>
          {/* Progress Card */}
          <div className="pastel-gradient rounded-3xl p-6 text-white soft-shadow">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <p className="text-xs font-bold opacity-90">Total Tabungan Saya</p>
                <p className="text-3xl font-extrabold mt-0.5">{formatIDR(summary.total_paid)}</p>
              </div>
              <span className="px-3 py-1 rounded-full bg-white/25 text-xs font-bold backdrop-blur-xs">
                {summary.status}
              </span>
            </div>

            <div className="w-full h-3 rounded-full bg-white/30 overflow-hidden mb-2">
              <div
                className="h-full bg-white rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, summary.progress_pct)}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-xs font-semibold opacity-95">
              <span>Progress: {summary.progress_pct}%</span>
              <span>Target: {formatIDR(summary.target_amount)}</span>
            </div>
          </div>

          {/* Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70 soft-shadow-sm">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-[#A18C98]">Total Kewajiban</span>
                <Target className="w-4 h-4 text-[#E88BB5]" />
              </div>
              <p className="text-lg font-extrabold text-[#493642]">
                {formatIDR(summary.total_obligation)}
              </p>
              <p className="text-[11px] text-[#A18C98] mt-0.5">
                Sejak {formatDateID(summary.member_start_date)}
              </p>
            </div>

            <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70 soft-shadow-sm">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-[#A18C98]">Total Dibayar</span>
                <CheckCircle2 className="w-4 h-4 text-[#79BFA0]" />
              </div>
              <p className="text-lg font-extrabold text-[#3B8263]">
                {formatIDR(summary.total_paid)}
              </p>
              <p className="text-[11px] text-[#A18C98] mt-0.5">Transaksi berhasil</p>
            </div>

            <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70 soft-shadow-sm">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-[#A18C98]">Kekurangan Saat Ini</span>
                <AlertCircle className="w-4 h-4 text-[#E87886]" />
              </div>
              <p className="text-lg font-extrabold text-[#E87886]">
                {formatIDR(summary.shortage)}
              </p>
              <p className="text-[11px] text-[#A18C98] mt-0.5">Sisa target: {formatIDR(summary.remaining_target)}</p>
            </div>

            <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70 soft-shadow-sm">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-[#A18C98]">Kelebihan Setoran</span>
                <Sparkles className="w-4 h-4 text-[#F3B96D]" />
              </div>
              <p className="text-lg font-extrabold text-[#D66E9E]">
                {formatIDR(summary.overpayment)}
              </p>
              <p className="text-[11px] text-[#A18C98] mt-0.5">Cadangan setoran ke depan</p>
            </div>
          </div>

          {/* Recent Transactions & Notifications */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70 soft-shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-extrabold text-[#493642]">Transaksi Terbaru</h3>
                <Link
                  to="/member/history"
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#D66E9E] hover:underline"
                >
                  <span>Semua</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
              {transactions.length === 0 ? (
                <p className="text-xs text-[#A18C98] py-8 text-center">Belum ada transaksi.</p>
              ) : (
                <div className="space-y-2.5">
                  {transactions.map((tx) => (
                    <div
                      key={tx.id}
                      className="p-3.5 rounded-2xl bg-[#FFF5F9]/70 border border-[#F7C8DC]/50 flex items-center justify-between"
                    >
                      <div>
                        <p className="text-sm font-extrabold text-[#493642]">{formatIDR(tx.amount)}</p>
                        <p className="text-[11px] text-[#A18C98]">
                          {formatDateID(tx.payment_date)} • {getPaymentMethodLabel(tx.payment_method)}
                        </p>
                      </div>
                      <StatusBadge status={tx.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70 soft-shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-extrabold text-[#493642] flex items-center gap-1.5">
                  <Bell className="w-4 h-4 text-[#E88BB5]" />
                  <span>Notifikasi Terbaru</span>
                </h3>
                <Link
                  to="/member/notifications"
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#D66E9E] hover:underline"
                >
                  <span>Lihat Semua</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
              {notifications.length === 0 ? (
                <p className="text-xs text-[#A18C98] py-8 text-center">Belum ada notifikasi.</p>
              ) : (
                <div className="space-y-2.5">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`p-3.5 rounded-2xl border text-xs ${
                        n.is_read
                          ? 'bg-white border-[#F7C8DC]/40'
                          : 'bg-[#FFF5F9] border-[#E88BB5]/50'
                      }`}
                    >
                      <p className="font-bold text-[#493642]">{n.title}</p>
                      <p className="text-[#A18C98] mt-0.5 line-clamp-2">{n.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
