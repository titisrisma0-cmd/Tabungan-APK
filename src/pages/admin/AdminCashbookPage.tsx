import { useCallback, useEffect, useState } from 'react'
import { Plus, Edit3, Ban, Upload, X, Wallet, TrendingDown, PiggyBank } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { savingsService } from '../../services/savingsService'
import type { AdminDashboardStats, CashExpense } from '../../types/database'
import { formatDateID, formatIDR, todayJakartaISO } from '../../utils/format'
import { StatusBadge } from '../../components/common/StatusBadge'
import { TableSkeleton } from '../../components/common/Skeleton'
import { EmptyState } from '../../components/common/EmptyState'
import { ConfirmModal } from '../../components/common/ConfirmModal'

const EXPENSE_CATEGORIES = [
  'Transportasi',
  'Penginapan',
  'Makanan',
  'Tiket wisata',
  'Keperluan lainnya',
]

export function AdminCashbookPage() {
  const { user, activeGroup } = useAuth()
  const { showToast } = useToast()

  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState<AdminDashboardStats | null>(null)
  const [expenses, setExpenses] = useState<CashExpense[]>([])

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<CashExpense | null>(null)
  const [amount, setAmount] = useState('')
  const [expenseDate, setExpenseDate] = useState(todayJakartaISO())
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0])
  const [description, setDescription] = useState('')
  const [receiptFile, setReceiptFile] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [cancelTarget, setCancelTarget] = useState<CashExpense | null>(null)

  const loadData = useCallback(async () => {
    if (!activeGroup) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const [s, e] = await Promise.all([
        savingsService.getAdminDashboardStats(activeGroup.id),
        savingsService.getCashExpenses(activeGroup.id),
      ])
      setStats(s)
      setExpenses(e)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat buku kas', 'error')
    } finally {
      setLoading(false)
    }
  }, [activeGroup, showToast])

  useEffect(() => {
    loadData()
  }, [loadData])

  const openCreate = () => {
    setEditing(null)
    setAmount('')
    setExpenseDate(todayJakartaISO())
    setCategory(EXPENSE_CATEGORIES[0])
    setDescription('')
    setReceiptFile(null)
    setModalOpen(true)
  }

  const openEdit = (item: CashExpense) => {
    setEditing(item)
    setAmount(String(item.amount))
    setExpenseDate(item.expense_date)
    setCategory(item.category)
    setDescription(item.description || '')
    setReceiptFile(null)
    setModalOpen(true)
  }

  const handleSave = async () => {
    if (!activeGroup || !user) return
    if (!amount || Number(amount) <= 0) {
      showToast('Nominal pengeluaran harus lebih dari 0', 'error')
      return
    }
    setSubmitting(true)
    try {
      let receiptUrl = editing?.receipt_url ?? undefined
      if (receiptFile) {
        receiptUrl = await savingsService.uploadReceipt('expenses', receiptFile)
      }
      if (editing) {
        await savingsService.updateCashExpense(editing.id, {
          amount: Number(amount),
          expense_date: expenseDate,
          category,
          description,
          receipt_url: receiptUrl,
        })
        showToast('Pengeluaran berhasil diperbarui!', 'success')
      } else {
        await savingsService.createCashExpense({
          group_id: activeGroup.id,
          amount: Number(amount),
          expense_date: expenseDate,
          category,
          description,
          receipt_url: receiptUrl,
          recorded_by: user.id,
        })
        showToast('Pengeluaran berhasil dicatat!', 'success')
      }
      setModalOpen(false)
      await loadData()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan pengeluaran', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleCancelExpense = async () => {
    if (!cancelTarget) return
    setSubmitting(true)
    try {
      await savingsService.updateCashExpense(cancelTarget.id, { status: 'cancelled' })
      showToast('Pengeluaran dibatalkan. Saldo kas otomatis disesuaikan.', 'success')
      setCancelTarget(null)
      await loadData()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membatalkan pengeluaran', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* 3 Kas Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70 soft-shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#A18C98]">Total Uang Masuk</span>
            <PiggyBank className="w-5 h-5 text-[#79BFA0]" />
          </div>
          <p className="text-xl font-extrabold text-[#3B8263]">
            {formatIDR(stats?.total_collected ?? 0)}
          </p>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70 soft-shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#A18C98]">Total Pengeluaran</span>
            <TrendingDown className="w-5 h-5 text-[#E87886]" />
          </div>
          <p className="text-xl font-extrabold text-[#E87886]">
            {formatIDR(stats?.total_expenses ?? 0)}
          </p>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70 soft-shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#A18C98]">Saldo Kas Tersedia</span>
            <Wallet className="w-5 h-5 text-[#E88BB5]" />
          </div>
          <p className="text-xl font-extrabold text-[#493642]">
            {formatIDR(stats?.cash_balance ?? 0)}
          </p>
        </div>
      </div>

      {/* Expense List */}
      <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70 soft-shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-extrabold text-[#493642]">Riwayat Pengeluaran Kas</h3>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl pastel-gradient text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Pengeluaran</span>
          </button>
        </div>

        {loading ? (
          <TableSkeleton rows={4} />
        ) : expenses.length === 0 ? (
          <EmptyState
            title="Belum Ada Pengeluaran"
            description="Catat pengeluaran liburan seperti transportasi, penginapan, atau tiket wisata di sini."
          />
        ) : (
          <div className="space-y-3">
            {expenses.map((ex) => (
              <div
                key={ex.id}
                className="p-4 rounded-2xl bg-[#FFF5F9]/70 border border-[#F7C8DC]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#F7C8DC] text-[11px] font-bold text-[#D66E9E]">
                      {ex.category}
                    </span>
                    <StatusBadge status={ex.status} />
                  </div>
                  <p className="text-sm font-extrabold text-[#493642] mt-1">
                    {formatIDR(ex.amount)}
                  </p>
                  <p className="text-xs text-[#A18C98]">
                    {formatDateID(ex.expense_date)}
                    {ex.description ? ` • ${ex.description}` : ''}
                  </p>
                </div>

                {ex.status === 'active' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(ex)}
                      className="p-2 rounded-xl bg-white border border-[#F7C8DC] text-[#D66E9E] cursor-pointer"
                      title="Edit"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCancelTarget(ex)}
                      className="p-2 rounded-xl bg-white border border-[#E87886]/40 text-[#E87886] cursor-pointer"
                      title="Batalkan"
                    >
                      <Ban className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#493642]/40 p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-6 border border-[#F7C8DC] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-[#493642]">
                {editing ? 'Edit Pengeluaran' : 'Tambah Pengeluaran Kas'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="w-5 h-5 text-[#A18C98]" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Kategori</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-sm bg-white"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">Nominal (Rp)</label>
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#F7C8DC] text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Tanggal</label>
                <input
                  type="date"
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-2xl border border-[#F7C8DC] text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Keterangan</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Contoh: DP Villa 2 malam"
                className="w-full px-3.5 py-2 rounded-2xl border border-[#F7C8DC] text-sm"
              />
            </div>

            <label className="flex items-center gap-2 p-3 rounded-2xl border border-dashed border-[#E88BB5] bg-[#FFF5F9]/60 cursor-pointer text-xs font-semibold">
              <Upload className="w-4 h-4 text-[#D66E9E]" />
              <span>{receiptFile ? receiptFile.name : 'Unggah bukti struk (opsional)'}</span>
              <input
                type="file"
                accept="image/*,.pdf"
                className="hidden"
                onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
              />
            </label>

            <button
              type="button"
              onClick={handleSave}
              disabled={submitting}
              className="w-full py-3 rounded-2xl pastel-gradient text-white font-bold text-sm cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Menyimpan...' : 'Simpan Pengeluaran'}
            </button>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(cancelTarget)}
        title="Batalkan Pengeluaran?"
        description={`Pengeluaran sebesar ${formatIDR(cancelTarget?.amount)} (${cancelTarget?.category}) akan dibatalkan dan saldo kas akan bertambah kembali.`}
        confirmLabel="Ya, Batalkan"
        loading={submitting}
        onConfirm={handleCancelExpense}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  )
}
