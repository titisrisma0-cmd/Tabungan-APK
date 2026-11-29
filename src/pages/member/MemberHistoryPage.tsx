import { useEffect, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { savingsService } from '../../services/savingsService'
import type { SavingsTransaction } from '../../types/database'
import { formatDateID, formatIDR, getPaymentMethodLabel } from '../../utils/format'
import { StatusBadge } from '../../components/common/StatusBadge'
import { TableSkeleton } from '../../components/common/Skeleton'
import { EmptyState } from '../../components/common/EmptyState'
import { Pagination } from '../../components/common/Pagination'

export function MemberHistoryPage() {
  const { user, activeGroup } = useAuth()
  const { showToast } = useToast()

  const [loading, setLoading] = useState(true)
  const [transactions, setTransactions] = useState<SavingsTransaction[]>([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'cancelled'>('all')
  const [page, setPage] = useState(1)
  const pageSize = 10

  useEffect(() => {
    if (!user || !activeGroup) {
      setLoading(false)
      return
    }
    setLoading(true)
    savingsService
      .getTransactions(activeGroup.id, user.id)
      .then(setTransactions)
      .catch((err) => showToast(err instanceof Error ? err.message : 'Gagal memuat riwayat', 'error'))
      .finally(() => setLoading(false))
  }, [user, activeGroup, showToast])

  const filtered = useMemo(() => {
    return transactions.filter((t) => {
      const q = search.toLowerCase().trim()
      const matchesSearch =
        !q ||
        (t.description && t.description.toLowerCase().includes(q)) ||
        t.payment_method.toLowerCase().includes(q)
      const matchesStatus = statusFilter === 'all' || t.status === statusFilter
      return matchesSearch && matchesStatus
    })
  }, [transactions, search, statusFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize)

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-3xl p-4 border border-[#F7C8DC]/70 flex flex-col sm:flex-row gap-3 justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[#A18C98] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder="Cari keterangan atau metode..."
            className="w-full pl-10 pr-4 py-2 rounded-2xl border border-[#F7C8DC] text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className="px-3.5 py-2 rounded-2xl border border-[#F7C8DC] text-xs font-semibold bg-white"
        >
          <option value="all">Semua Status</option>
          <option value="completed">Berhasil</option>
          <option value="cancelled">Dibatalkan</option>
        </select>
      </div>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Belum Ada Riwayat Transaksi"
          description="Setoran tabunganmu yang dicatat admin akan muncul di sini."
        />
      ) : (
        <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70 soft-shadow-sm space-y-3">
          {paginated.map((tx) => (
            <div
              key={tx.id}
              className="p-4 rounded-2xl bg-[#FFF5F9]/70 border border-[#F7C8DC]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div>
                <p className="text-base font-extrabold text-[#493642]">{formatIDR(tx.amount)}</p>
                <p className="text-xs text-[#A18C98]">
                  {formatDateID(tx.payment_date)} • {getPaymentMethodLabel(tx.payment_method)}
                  {tx.description ? ` • ${tx.description}` : ''}
                </p>
              </div>
              <StatusBadge status={tx.status} />
            </div>
          ))}
          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </div>
      )}
    </div>
  )
}
