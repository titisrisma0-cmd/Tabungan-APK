import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, Edit3, Ban, Eye, PlusCircle, X } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { savingsService } from '../../services/savingsService'
import type { SavingsTransaction } from '../../types/database'
import { formatDateID, formatIDR, getPaymentMethodLabel } from '../../utils/format'
import { StatusBadge } from '../../components/common/StatusBadge'
import { TableSkeleton } from '../../components/common/Skeleton'
import { EmptyState } from '../../components/common/EmptyState'
import { ConfirmModal } from '../../components/common/ConfirmModal'
import { Pagination } from '../../components/common/Pagination'

export function AdminTransactionsPage() {
  const { activeGroup } = useAuth()
  const { showToast } = useToast()

  const [loading, setLoading] = useState(true)
  const [transactions, setTransactions] = useState<SavingsTransaction[]>([])
  const [search, setSearch] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'cancelled'>('all')
  const [page, setPage] = useState(1)
  const pageSize = 12

  const [detailTx, setDetailTx] = useState<SavingsTransaction | null>(null)
  const [proofSignedUrl, setProofSignedUrl] = useState<string | null>(null)

  const [editTx, setEditTx] = useState<SavingsTransaction | null>(null)
  const [editAmount, setEditAmount] = useState('')
  const [editDate, setEditDate] = useState('')
  const [editMethod, setEditMethod] = useState('transfer')
  const [editDesc, setEditDesc] = useState('')

  const [cancelTarget, setCancelTarget] = useState<SavingsTransaction | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const loadTransactions = useCallback(async () => {
    if (!activeGroup) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const data = await savingsService.getTransactions(activeGroup.id)
      setTransactions(data)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat transaksi', 'error')
    } finally {
      setLoading(false)
    }
  }, [activeGroup, showToast])

  useEffect(() => {
    loadTransactions()
  }, [loadTransactions])

  const filtered = useMemo(() => {
    return transactions.filter((tx) => {
      const q = search.toLowerCase().trim()
      const memberName = tx.member?.full_name?.toLowerCase() || ''
      const matchesSearch =
        !q ||
        memberName.includes(q) ||
        (tx.description && tx.description.toLowerCase().includes(q)) ||
        tx.payment_method.toLowerCase().includes(q)
      const matchesStatus = statusFilter === 'all' || tx.status === statusFilter
      const matchesFrom = !dateFrom || tx.payment_date >= dateFrom
      const matchesTo = !dateTo || tx.payment_date <= dateTo
      return matchesSearch && matchesStatus && matchesFrom && matchesTo
    })
  }, [transactions, search, statusFilter, dateFrom, dateTo])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize)

  const openDetail = async (tx: SavingsTransaction) => {
    setDetailTx(tx)
    setProofSignedUrl(null)
    if (tx.proof_url) {
      const url = await savingsService.getSignedReceiptUrl(tx.proof_url)
      setProofSignedUrl(url)
    }
  }

  const openEdit = (tx: SavingsTransaction) => {
    setEditTx(tx)
    setEditAmount(String(tx.amount))
    setEditDate(tx.payment_date)
    setEditMethod(tx.payment_method)
    setEditDesc(tx.description || '')
  }

  const handleSaveEdit = async () => {
    if (!editTx) return
    setSubmitting(true)
    try {
      await savingsService.updateTransaction({
        tx_id: editTx.id,
        amount: Number(editAmount),
        payment_date: editDate,
        payment_method: editMethod,
        description: editDesc,
      })
      showToast('Transaksi berhasil dikoreksi & dicatat di audit log!', 'success')
      setEditTx(null)
      await loadTransactions()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui transaksi', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleCancelTx = async () => {
    if (!cancelTarget) return
    setSubmitting(true)
    try {
      await savingsService.cancelTransaction(cancelTarget.id, 'Dibatalkan melalui riwayat transaksi')
      showToast('Transaksi dibatalkan. Saldo otomatis disesuaikan.', 'success')
      setCancelTarget(null)
      await loadTransactions()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membatalkan transaksi', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Filters */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-[#F7C8DC]/70 soft-shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row gap-3 justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-[#A18C98] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder="Cari nama anggota atau keterangan..."
              className="w-full pl-10 pr-4 py-2 rounded-2xl border border-[#F7C8DC] text-sm"
            />
          </div>

          <Link
            to="/admin/record-payment"
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-2xl pastel-gradient text-white text-sm font-bold"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Catat Pembayaran</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="px-3.5 py-2 rounded-2xl border border-[#F7C8DC] text-xs"
            aria-label="Dari tanggal"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="px-3.5 py-2 rounded-2xl border border-[#F7C8DC] text-xs"
            aria-label="Sampai tanggal"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="px-3.5 py-2 rounded-2xl border border-[#F7C8DC] text-xs bg-white font-semibold"
          >
            <option value="all">Semua Status</option>
            <option value="completed">Berhasil (Dihitung Saldo)</option>
            <option value="cancelled">Dibatalkan</option>
          </select>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={6} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Belum Ada Transaksi"
          description="Catat pembayaran pertama anggota untuk melihat riwayat transaksi di sini."
        />
      ) : (
        <div className="bg-white rounded-3xl p-4 sm:p-5 border border-[#F7C8DC]/70 soft-shadow-sm">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#F7C8DC] text-[11px] uppercase text-[#A18C98]">
                  <th className="pb-3 font-bold">Tanggal</th>
                  <th className="pb-3 font-bold">Anggota</th>
                  <th className="pb-3 font-bold">Metode</th>
                  <th className="pb-3 font-bold text-right">Nominal</th>
                  <th className="pb-3 font-bold">Status</th>
                  <th className="pb-3 font-bold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FFF5F9]">
                {paginated.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#FFF5F9]/50">
                    <td className="py-3 text-xs text-[#493642]">{formatDateID(tx.payment_date)}</td>
                    <td className="py-3">
                      <p className="text-xs font-bold text-[#493642]">{tx.member?.full_name || '-'}</p>
                      {tx.description && (
                        <p className="text-[11px] text-[#A18C98] truncate max-w-[200px]">
                          {tx.description}
                        </p>
                      )}
                    </td>
                    <td className="py-3 text-xs text-[#493642]">
                      {getPaymentMethodLabel(tx.payment_method)}
                    </td>
                    <td className="py-3 text-right font-extrabold text-xs text-[#493642]">
                      {formatIDR(tx.amount)}
                    </td>
                    <td className="py-3">
                      <StatusBadge status={tx.status} />
                    </td>
                    <td className="py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openDetail(tx)}
                          className="p-2 rounded-xl bg-[#FFF5F9] text-[#493642] cursor-pointer"
                          title="Detail"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {tx.status === 'completed' && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(tx)}
                              className="p-2 rounded-xl bg-[#FFF5F9] text-[#D66E9E] cursor-pointer"
                              title="Edit"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setCancelTarget(tx)}
                              className="p-2 rounded-xl bg-[#FFF5F9] text-[#E87886] cursor-pointer"
                              title="Batalkan"
                            >
                              <Ban className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="md:hidden space-y-3">
            {paginated.map((tx) => (
              <div
                key={tx.id}
                className="p-4 rounded-2xl bg-[#FFF5F9]/70 border border-[#F7C8DC]/60 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <p className="font-bold text-sm text-[#493642]">{tx.member?.full_name}</p>
                  <StatusBadge status={tx.status} />
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#A18C98]">
                    {formatDateID(tx.payment_date)} • {getPaymentMethodLabel(tx.payment_method)}
                  </span>
                  <span className="font-extrabold text-[#493642]">{formatIDR(tx.amount)}</span>
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openDetail(tx)}
                    className="px-3 py-1 rounded-xl bg-white border border-[#F7C8DC] text-xs font-bold"
                  >
                    Detail
                  </button>
                  {tx.status === 'completed' && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEdit(tx)}
                        className="px-3 py-1 rounded-xl bg-white border border-[#F7C8DC] text-xs font-bold text-[#D66E9E]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setCancelTarget(tx)}
                        className="px-3 py-1 rounded-xl bg-white border border-[#E87886]/40 text-xs font-bold text-[#E87886]"
                      >
                        Batalkan
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </div>
      )}

      {/* Detail Modal */}
      {detailTx && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#493642]/40 p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-6 border border-[#F7C8DC]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-extrabold text-base text-[#493642]">Detail Transaksi</h3>
              <button type="button" onClick={() => setDetailTx(null)}>
                <X className="w-5 h-5 text-[#A18C98]" />
              </button>
            </div>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-[#A18C98]">Anggota</span>
                <span className="font-bold">{detailTx.member?.full_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#A18C98]">Nominal</span>
                <span className="font-extrabold text-[#3B8263]">{formatIDR(detailTx.amount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#A18C98]">Tanggal</span>
                <span>{formatDateID(detailTx.payment_date)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#A18C98]">Metode</span>
                <span>{getPaymentMethodLabel(detailTx.payment_method)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#A18C98]">Status</span>
                <StatusBadge status={detailTx.status} />
              </div>
              {detailTx.description && (
                <div>
                  <span className="text-[#A18C98] block text-xs">Keterangan</span>
                  <p className="text-xs mt-0.5">{detailTx.description}</p>
                </div>
              )}
              {proofSignedUrl && (
                <div className="pt-2">
                  <a
                    href={proofSignedUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-bold text-[#D66E9E] underline"
                  >
                    Lihat Bukti Pembayaran
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editTx && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#493642]/40 p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-6 border border-[#F7C8DC] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-[#493642]">Koreksi Transaksi</h3>
              <button type="button" onClick={() => setEditTx(null)}>
                <X className="w-5 h-5 text-[#A18C98]" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Nominal (Rp)</label>
              <input
                type="number"
                value={editAmount}
                onChange={(e) => setEditAmount(e.target.value)}
                className="w-full px-3.5 py-2 rounded-2xl border border-[#F7C8DC] text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Tanggal</label>
              <input
                type="date"
                value={editDate}
                onChange={(e) => setEditDate(e.target.value)}
                className="w-full px-3.5 py-2 rounded-2xl border border-[#F7C8DC] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Metode</label>
              <select
                value={editMethod}
                onChange={(e) => setEditMethod(e.target.value)}
                className="w-full px-3.5 py-2 rounded-2xl border border-[#F7C8DC] text-sm bg-white"
              >
                <option value="transfer">Transfer Bank</option>
                <option value="qris">QRIS</option>
                <option value="ewallet">E-Wallet</option>
                <option value="cash">Tunai</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Keterangan</label>
              <input
                type="text"
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="w-full px-3.5 py-2 rounded-2xl border border-[#F7C8DC] text-sm"
              />
            </div>
            <button
              type="button"
              onClick={handleSaveEdit}
              disabled={submitting}
              className="w-full py-3 rounded-2xl pastel-gradient text-white font-bold text-sm cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Menyimpan...' : 'Simpan Koreksi'}
            </button>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(cancelTarget)}
        title="Batalkan Transaksi?"
        description={`Transaksi sebesar ${formatIDR(cancelTarget?.amount)} milik ${cancelTarget?.member?.full_name} akan ditandai dibatalkan dan tidak dihitung dalam saldo. Data tetap tersimpan untuk audit.`}
        confirmLabel="Ya, Batalkan Transaksi"
        loading={submitting}
        onConfirm={handleCancelTx}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  )
}
