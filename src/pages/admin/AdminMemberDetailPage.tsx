import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Phone, Mail, Calendar } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { savingsService } from '../../services/savingsService'
import { supabase } from '../../lib/supabase'
import type { MemberSavingsSummary, Profile, SavingsTransaction } from '../../types/database'
import { formatDateID, formatIDR, getPaymentMethodLabel } from '../../utils/format'
import { Avatar } from '../../components/common/Avatar'
import { StatusBadge } from '../../components/common/StatusBadge'
import { CardSkeleton, TableSkeleton } from '../../components/common/Skeleton'

export function AdminMemberDetailPage() {
  const { memberId } = useParams<{ memberId: string }>()
  const { activeGroup } = useAuth()
  const { showToast } = useToast()

  const [loading, setLoading] = useState(true)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [summary, setSummary] = useState<MemberSavingsSummary | null>(null)
  const [transactions, setTransactions] = useState<SavingsTransaction[]>([])

  useEffect(() => {
    if (!activeGroup || !memberId) return
    setLoading(true)
    Promise.all([
      supabase.from('profiles').select('*').eq('id', memberId).single(),
      savingsService.getMemberSummary(activeGroup.id, memberId),
      savingsService.getTransactions(activeGroup.id, memberId),
    ])
      .then(([profRes, sumRes, txRes]) => {
        if (profRes.data) setProfile(profRes.data as Profile)
        setSummary(sumRes)
        setTransactions(txRes)
      })
      .catch((err) => {
        showToast(err instanceof Error ? err.message : 'Gagal memuat detail anggota', 'error')
      })
      .finally(() => setLoading(false))
  }, [activeGroup, memberId, showToast])

  if (loading) {
    return (
      <div className="space-y-5">
        <CardSkeleton count={4} />
        <TableSkeleton rows={4} />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <Link
        to="/admin/members"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D66E9E] hover:underline"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Kembali ke Data Anggota</span>
      </Link>

      {/* Profile Header */}
      <div className="bg-white rounded-3xl p-6 border border-[#F7C8DC]/70 soft-shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar src={profile?.avatar_url} name={profile?.full_name} size="xl" />
          <div>
            <h2 className="text-xl font-extrabold text-[#493642]">{profile?.full_name}</h2>
            <p className="text-xs text-[#A18C98] mb-2">@{profile?.username || '-'}</p>
            <div className="flex flex-wrap gap-3 text-xs text-[#493642]">
              <span className="inline-flex items-center gap-1">
                <Phone className="w-3.5 h-3.5 text-[#E88BB5]" />
                {profile?.phone || '-'}
              </span>
              <span className="inline-flex items-center gap-1">
                <Mail className="w-3.5 h-3.5 text-[#E88BB5]" />
                {profile?.email || '-'}
              </span>
              {summary?.member_start_date && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-[#E88BB5]" />
                  Mulai: {formatDateID(summary.member_start_date)}
                </span>
              )}
            </div>
          </div>
        </div>
        {summary && <StatusBadge status={summary.status} />}
      </div>

      {/* Financial Summary */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white rounded-3xl p-4 border border-[#F7C8DC]/70">
            <p className="text-xs font-bold text-[#A18C98]">Total Tabungan</p>
            <p className="text-lg font-extrabold text-[#3B8263] mt-1">
              {formatIDR(summary.total_paid)}
            </p>
          </div>
          <div className="bg-white rounded-3xl p-4 border border-[#F7C8DC]/70">
            <p className="text-xs font-bold text-[#A18C98]">Target</p>
            <p className="text-lg font-extrabold text-[#493642] mt-1">
              {formatIDR(summary.target_amount)}
            </p>
          </div>
          <div className="bg-white rounded-3xl p-4 border border-[#F7C8DC]/70">
            <p className="text-xs font-bold text-[#A18C98]">Total Kewajiban</p>
            <p className="text-lg font-extrabold text-[#493642] mt-1">
              {formatIDR(summary.total_obligation)}
            </p>
          </div>
          <div className="bg-white rounded-3xl p-4 border border-[#F7C8DC]/70">
            <p className="text-xs font-bold text-[#A18C98]">Kekurangan</p>
            <p className="text-lg font-extrabold text-[#E87886] mt-1">
              {formatIDR(summary.shortage)}
            </p>
          </div>
          <div className="bg-white rounded-3xl p-4 border border-[#F7C8DC]/70">
            <p className="text-xs font-bold text-[#A18C98]">Kelebihan Bayar</p>
            <p className="text-lg font-extrabold text-[#D66E9E] mt-1">
              {formatIDR(summary.overpayment)}
            </p>
          </div>
        </div>
      )}

      {/* Transaction History */}
      <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70 soft-shadow-sm">
        <h3 className="text-sm font-extrabold text-[#493642] mb-4">Riwayat Transaksi Anggota</h3>
        {transactions.length === 0 ? (
          <p className="text-xs text-[#A18C98] py-8 text-center">Belum ada transaksi.</p>
        ) : (
          <div className="space-y-2.5">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-2xl bg-[#FFF5F9]/70 border border-[#F7C8DC]/50"
              >
                <div>
                  <p className="text-sm font-bold text-[#493642]">{formatIDR(tx.amount)}</p>
                  <p className="text-xs text-[#A18C98]">
                    {formatDateID(tx.payment_date)} • {getPaymentMethodLabel(tx.payment_method)}
                    {tx.description ? ` • ${tx.description}` : ''}
                  </p>
                </div>
                <StatusBadge status={tx.status} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
