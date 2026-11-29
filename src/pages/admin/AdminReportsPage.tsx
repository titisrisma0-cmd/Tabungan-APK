import { useCallback, useEffect, useMemo, useState } from 'react'
import { Download, FileSpreadsheet } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { savingsService } from '../../services/savingsService'
import type {
  AdminDashboardStats,
  AdminMemberSummary,
  CashExpense,
  SavingsTransaction,
} from '../../types/database'
import { formatDateID, formatIDR, getPaymentMethodLabel } from '../../utils/format'
import { exportToStyledExcel } from '../../utils/excelExport'
import { TableSkeleton } from '../../components/common/Skeleton'

type ReportType =
  | 'all_members'
  | 'per_member'
  | 'transactions'
  | 'shortages'
  | 'expenses'
  | 'cash_balance'

export function AdminReportsPage() {
  const { activeGroup } = useAuth()
  const { showToast } = useToast()

  const [loading, setLoading] = useState(true)
  const [reportType, setReportType] = useState<ReportType>('all_members')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [selectedMemberId, setSelectedMemberId] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  const [members, setMembers] = useState<AdminMemberSummary[]>([])
  const [transactions, setTransactions] = useState<SavingsTransaction[]>([])
  const [expenses, setExpenses] = useState<CashExpense[]>([])
  const [stats, setStats] = useState<AdminDashboardStats | null>(null)

  const loadData = useCallback(async () => {
    if (!activeGroup) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const [m, t, e, s] = await Promise.all([
        savingsService.getAllMembersSummary(activeGroup.id),
        savingsService.getTransactions(activeGroup.id),
        savingsService.getCashExpenses(activeGroup.id),
        savingsService.getAdminDashboardStats(activeGroup.id),
      ])
      setMembers(m)
      setTransactions(t)
      setExpenses(e)
      setStats(s)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat data laporan', 'error')
    } finally {
      setLoading(false)
    }
  }, [activeGroup, showToast])

  useEffect(() => {
    loadData()
  }, [loadData])

  const filteredTx = useMemo(() => {
    return transactions.filter((t) => {
      if (selectedMemberId && t.member_id !== selectedMemberId) return false
      if (statusFilter !== 'all' && t.status !== statusFilter) return false
      if (dateFrom && t.payment_date < dateFrom) return false
      if (dateTo && t.payment_date > dateTo) return false
      return true
    })
  }, [transactions, selectedMemberId, statusFilter, dateFrom, dateTo])

  const filteredExpenses = useMemo(() => {
    return expenses.filter((e) => {
      if (statusFilter !== 'all' && e.status !== statusFilter) return false
      if (dateFrom && e.expense_date < dateFrom) return false
      if (dateTo && e.expense_date > dateTo) return false
      return true
    })
  }, [expenses, statusFilter, dateFrom, dateTo])

  const filteredMembers = useMemo(() => {
    return members.filter((m) => {
      if (reportType === 'shortages' && m.shortage <= 0) return false
      if (reportType === 'per_member' && selectedMemberId && m.member_id !== selectedMemberId) {
        return false
      }
      if (statusFilter !== 'all' && m.savings_status !== statusFilter && m.member_status !== statusFilter) {
        return false
      }
      return true
    })
  }, [members, reportType, selectedMemberId, statusFilter])

  const handleExport = async () => {
    if (!activeGroup) return
    try {
      if (reportType === 'all_members' || reportType === 'per_member' || reportType === 'shortages') {
        const titleMap: Record<string, string> = {
          all_members: `Laporan Semua Anggota — ${activeGroup.name}`,
          per_member: `Laporan Tabungan Per Anggota — ${activeGroup.name}`,
          shortages: `Laporan Kekurangan Setoran — ${activeGroup.name}`,
        }
        const totalPaid = filteredMembers.reduce((a, b) => a + Number(b.total_paid), 0)
        const totalOblig = filteredMembers.reduce((a, b) => a + Number(b.total_obligation), 0)
        const totalShort = filteredMembers.reduce((a, b) => a + Number(b.shortage), 0)

        await exportToStyledExcel({
          fileName: `laporan-${reportType}`,
          sheetName: 'Anggota',
          reportTitle: titleMap[reportType],
          columns: [
            { header: 'Nama Anggota', key: 'full_name', width: 24 },
            { header: 'WhatsApp', key: 'phone', width: 16 },
            { header: 'Target', key: 'target_amount', isCurrency: true },
            { header: 'Kewajiban', key: 'total_obligation', isCurrency: true },
            { header: 'Total Dibayar', key: 'total_paid', isCurrency: true },
            { header: 'Kekurangan', key: 'shortage', isCurrency: true },
            { header: 'Status', key: 'savings_status', width: 18 },
          ],
          rows: filteredMembers.map((m) => ({
            full_name: m.full_name,
            phone: m.phone || '-',
            target_amount: Number(m.target_amount),
            total_obligation: Number(m.total_obligation),
            total_paid: Number(m.total_paid),
            shortage: Number(m.shortage),
            savings_status: m.savings_status,
          })),
          totalsRow: {
            full_name: 'TOTAL KESELURUHAN',
            total_obligation: totalOblig,
            total_paid: totalPaid,
            shortage: totalShort,
          },
        })
      } else if (reportType === 'transactions') {
        const totalAmt = filteredTx
          .filter((t) => t.status === 'completed')
          .reduce((a, b) => a + Number(b.amount), 0)
        await exportToStyledExcel({
          fileName: 'laporan-transaksi',
          sheetName: 'Transaksi',
          reportTitle: `Laporan Transaksi Tabungan — ${activeGroup.name}`,
          columns: [
            { header: 'Tanggal', key: 'payment_date', width: 14 },
            { header: 'Anggota', key: 'member_name', width: 24 },
            { header: 'Metode', key: 'method', width: 16 },
            { header: 'Nominal', key: 'amount', isCurrency: true },
            { header: 'Status', key: 'status', width: 14 },
            { header: 'Keterangan', key: 'description', width: 28 },
          ],
          rows: filteredTx.map((t) => ({
            payment_date: formatDateID(t.payment_date),
            member_name: t.member?.full_name || '-',
            method: getPaymentMethodLabel(t.payment_method),
            amount: Number(t.amount),
            status: t.status === 'completed' ? 'Berhasil' : 'Dibatalkan',
            description: t.description || '-',
          })),
          totalsRow: {
            payment_date: 'TOTAL COMPLETED',
            amount: totalAmt,
          },
        })
      } else if (reportType === 'expenses') {
        const totalExp = filteredExpenses
          .filter((e) => e.status === 'active')
          .reduce((a, b) => a + Number(b.amount), 0)
        await exportToStyledExcel({
          fileName: 'laporan-pengeluaran',
          sheetName: 'Pengeluaran',
          reportTitle: `Laporan Pengeluaran Kas — ${activeGroup.name}`,
          columns: [
            { header: 'Tanggal', key: 'expense_date', width: 14 },
            { header: 'Kategori', key: 'category', width: 20 },
            { header: 'Nominal', key: 'amount', isCurrency: true },
            { header: 'Status', key: 'status', width: 14 },
            { header: 'Keterangan', key: 'description', width: 30 },
          ],
          rows: filteredExpenses.map((e) => ({
            expense_date: formatDateID(e.expense_date),
            category: e.category,
            amount: Number(e.amount),
            status: e.status === 'active' ? 'Aktif' : 'Dibatalkan',
            description: e.description || '-',
          })),
          totalsRow: {
            expense_date: 'TOTAL AKTIF',
            amount: totalExp,
          },
        })
      } else if (reportType === 'cash_balance') {
        await exportToStyledExcel({
          fileName: 'laporan-saldo-kas',
          sheetName: 'Saldo Kas',
          reportTitle: `Laporan Saldo Kas — ${activeGroup.name}`,
          columns: [
            { header: 'Komponen', key: 'label', width: 32 },
            { header: 'Nominal', key: 'amount', isCurrency: true },
          ],
          rows: [
            { label: 'Total Uang Masuk (Tabungan Completed)', amount: Number(stats?.total_collected ?? 0) },
            { label: 'Total Pengeluaran Kas (Aktif)', amount: Number(stats?.total_expenses ?? 0) },
          ],
          totalsRow: {
            label: 'SALDO KAS BERSIH',
            amount: Number(stats?.cash_balance ?? 0),
          },
        })
      }
      showToast('File Excel (.xlsx) berhasil diunduh!', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengekspor Excel', 'error')
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70 soft-shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-[#E88BB5]" />
            <h3 className="text-base font-extrabold text-[#493642]">Pusat Laporan & Ekspor Excel</h3>
          </div>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl pastel-gradient text-white text-sm font-bold cursor-pointer shadow-xs"
          >
            <Download className="w-4 h-4" />
            <span>Ekspor Excel (.xlsx)</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value as ReportType)}
            className="px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-xs font-bold bg-white"
          >
            <option value="all_members">Laporan Semua Anggota</option>
            <option value="per_member">Laporan Tabungan Per Anggota</option>
            <option value="transactions">Laporan Transaksi</option>
            <option value="shortages">Laporan Kekurangan</option>
            <option value="expenses">Laporan Pengeluaran</option>
            <option value="cash_balance">Laporan Saldo Kas</option>
          </select>

          <select
            value={selectedMemberId}
            onChange={(e) => setSelectedMemberId(e.target.value)}
            className="px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-xs bg-white"
          >
            <option value="">Semua Anggota</option>
            {members.map((m) => (
              <option key={m.member_id} value={m.member_id}>
                {m.full_name}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-xs"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-xs"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-xs bg-white"
          >
            <option value="all">Semua Status</option>
            <option value="completed">Completed / Aktif</option>
            <option value="cancelled">Dibatalkan</option>
          </select>
        </div>
      </div>

      {/* Preview */}
      <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70 soft-shadow-sm">
        <h4 className="text-sm font-extrabold text-[#493642] mb-4">Pratinjau Laporan</h4>
        {loading ? (
          <TableSkeleton rows={5} />
        ) : reportType === 'cash_balance' ? (
          <div className="space-y-3 max-w-md">
            <div className="flex justify-between p-3.5 rounded-2xl bg-[#FFF5F9]">
              <span className="text-xs font-bold">Total Uang Masuk</span>
              <span className="text-sm font-extrabold text-[#3B8263]">
                {formatIDR(stats?.total_collected ?? 0)}
              </span>
            </div>
            <div className="flex justify-between p-3.5 rounded-2xl bg-[#FFF5F9]">
              <span className="text-xs font-bold">Total Pengeluaran</span>
              <span className="text-sm font-extrabold text-[#E87886]">
                {formatIDR(stats?.total_expenses ?? 0)}
              </span>
            </div>
            <div className="flex justify-between p-3.5 rounded-2xl pastel-gradient text-white">
              <span className="text-xs font-bold">Saldo Kas Bersih</span>
              <span className="text-sm font-extrabold">{formatIDR(stats?.cash_balance ?? 0)}</span>
            </div>
          </div>
        ) : reportType === 'transactions' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#F7C8DC] text-[#A18C98]">
                  <th className="pb-2">Tanggal</th>
                  <th className="pb-2">Anggota</th>
                  <th className="pb-2">Metode</th>
                  <th className="pb-2 text-right">Nominal</th>
                  <th className="pb-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FFF5F9]">
                {filteredTx.map((t) => (
                  <tr key={t.id}>
                    <td className="py-2.5">{formatDateID(t.payment_date)}</td>
                    <td className="py-2.5 font-bold">{t.member?.full_name}</td>
                    <td className="py-2.5">{getPaymentMethodLabel(t.payment_method)}</td>
                    <td className="py-2.5 text-right font-bold">{formatIDR(t.amount)}</td>
                    <td className="py-2.5">{t.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : reportType === 'expenses' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#F7C8DC] text-[#A18C98]">
                  <th className="pb-2">Tanggal</th>
                  <th className="pb-2">Kategori</th>
                  <th className="pb-2 text-right">Nominal</th>
                  <th className="pb-2">Status</th>
                  <th className="pb-2">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FFF5F9]">
                {filteredExpenses.map((e) => (
                  <tr key={e.id}>
                    <td className="py-2.5">{formatDateID(e.expense_date)}</td>
                    <td className="py-2.5 font-bold">{e.category}</td>
                    <td className="py-2.5 text-right font-bold">{formatIDR(e.amount)}</td>
                    <td className="py-2.5">{e.status}</td>
                    <td className="py-2.5">{e.description || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#F7C8DC] text-[#A18C98]">
                  <th className="pb-2">Anggota</th>
                  <th className="pb-2 text-right">Target</th>
                  <th className="pb-2 text-right">Kewajiban</th>
                  <th className="pb-2 text-right">Dibayar</th>
                  <th className="pb-2 text-right">Kekurangan</th>
                  <th className="pb-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FFF5F9]">
                {filteredMembers.map((m) => (
                  <tr key={m.member_id}>
                    <td className="py-2.5 font-bold">{m.full_name}</td>
                    <td className="py-2.5 text-right">{formatIDR(m.target_amount)}</td>
                    <td className="py-2.5 text-right">{formatIDR(m.total_obligation)}</td>
                    <td className="py-2.5 text-right font-bold text-[#3B8263]">
                      {formatIDR(m.total_paid)}
                    </td>
                    <td className="py-2.5 text-right font-bold text-[#E87886]">
                      {formatIDR(m.shortage)}
                    </td>
                    <td className="py-2.5">{m.savings_status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
