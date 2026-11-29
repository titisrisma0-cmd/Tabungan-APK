import { useEffect, useState } from 'react'
import { Download, Calendar } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { savingsService } from '../../services/savingsService'
import type { MemberSavingsSummary, SavingsSetting, SavingsTransaction } from '../../types/database'
import { formatDateID, formatIDR, getFrequencyLabel, getPaymentMethodLabel } from '../../utils/format'
import { exportToStyledExcel } from '../../utils/excelExport'
import { StatusBadge } from '../../components/common/StatusBadge'
import { CardSkeleton } from '../../components/common/Skeleton'
import { EmptyState } from '../../components/common/EmptyState'

export function MemberSavingsPage() {
  const { user, profile, activeGroup } = useAuth()
  const { showToast } = useToast()

  const [loading, setLoading] = useState(true)
  const [summary, setSummary] = useState<MemberSavingsSummary | null>(null)
  const [settings, setSettings] = useState<SavingsSetting[]>([])
  const [transactions, setTransactions] = useState<SavingsTransaction[]>([])

  useEffect(() => {
    if (!user || !activeGroup) {
      setLoading(false)
      return
    }
    setLoading(true)
    Promise.all([
      savingsService.getMemberSummary(activeGroup.id, user.id),
      savingsService.getSettings(activeGroup.id),
      savingsService.getTransactions(activeGroup.id, user.id),
    ])
      .then(([sum, setts, txs]) => {
        setSummary(sum)
        setSettings(setts)
        setTransactions(txs)
      })
      .catch((err) => showToast(err instanceof Error ? err.message : 'Gagal memuat data', 'error'))
      .finally(() => setLoading(false))
  }, [user, activeGroup, showToast])

  const handleDownloadPersonalReport = async () => {
    if (!activeGroup || !summary) return
    await exportToStyledExcel({
      fileName: `tabungan-${profile?.username || 'saya'}`,
      sheetName: 'Tabungan Saya',
      reportTitle: `Laporan Tabungan Pribadi — ${profile?.full_name || ''}`,
      subtitle: activeGroup.name,
      columns: [
        { header: 'Tanggal', key: 'payment_date', width: 15 },
        { header: 'Metode', key: 'method', width: 16 },
        { header: 'Nominal', key: 'amount', isCurrency: true },
        { header: 'Status', key: 'status', width: 14 },
        { header: 'Keterangan', key: 'description', width: 28 },
      ],
      rows: transactions.map((t) => ({
        payment_date: formatDateID(t.payment_date),
        method: getPaymentMethodLabel(t.payment_method),
        amount: Number(t.amount),
        status: t.status === 'completed' ? 'Berhasil' : 'Dibatalkan',
        description: t.description || '-',
      })),
      totalsRow: {
        payment_date: 'TOTAL TABUNGAN',
        amount: Number(summary.total_paid),
      },
    })
    showToast('Laporan pribadimu berhasil diunduh!', 'success')
  }

  if (loading) return <CardSkeleton count={4} />
  if (!activeGroup || !summary) {
    return (
      <EmptyState
        title="Belum Ada Grup Tabungan"
        description="Kamu belum tergabung dalam grup tabungan aktif."
      />
    )
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl p-6 border border-[#F7C8DC]/70 soft-shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-extrabold text-[#493642]">{activeGroup.name}</h2>
          <p className="text-xs text-[#A18C98]">
            {activeGroup.description || 'Tabungan liburan bersama'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <StatusBadge status={summary.status} />
          <button
            type="button"
            onClick={handleDownloadPersonalReport}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl pastel-gradient text-white text-xs font-bold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Unduh Excel Pribadi</span>
          </button>
        </div>
      </div>

      {/* Ringkasan Angka */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70">
          <p className="text-xs font-bold text-[#A18C98]">Target Tabungan</p>
          <p className="text-xl font-extrabold text-[#493642] mt-1">
            {formatIDR(summary.target_amount)}
          </p>
        </div>
        <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70">
          <p className="text-xs font-bold text-[#A18C98]">Total Kewajiban Jatuh Tempo</p>
          <p className="text-xl font-extrabold text-[#493642] mt-1">
            {formatIDR(summary.total_obligation)}
          </p>
        </div>
        <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70">
          <p className="text-xs font-bold text-[#A18C98]">Total Sudah Dibayar</p>
          <p className="text-xl font-extrabold text-[#3B8263] mt-1">
            {formatIDR(summary.total_paid)}
          </p>
        </div>
        <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70">
          <p className="text-xs font-bold text-[#A18C98]">Kekurangan Kewajiban</p>
          <p className="text-xl font-extrabold text-[#E87886] mt-1">
            {formatIDR(summary.shortage)}
          </p>
        </div>
        <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70">
          <p className="text-xs font-bold text-[#A18C98]">Sisa Menuju Target</p>
          <p className="text-xl font-extrabold text-[#493642] mt-1">
            {formatIDR(summary.remaining_target)}
          </p>
        </div>
        <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70">
          <p className="text-xs font-bold text-[#A18C98]">Kelebihan Pembayaran</p>
          <p className="text-xl font-extrabold text-[#D66E9E] mt-1">
            {formatIDR(summary.overpayment)}
          </p>
        </div>
      </div>

      {/* Jadwal Setoran Berlaku */}
      <div className="bg-white rounded-3xl p-6 border border-[#F7C8DC]/70 soft-shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <Calendar className="w-5 h-5 text-[#E88BB5]" />
          <h3 className="text-sm font-extrabold text-[#493642]">Aturan & Jadwal Setoran Grup</h3>
        </div>
        {settings.length === 0 ? (
          <p className="text-xs text-[#A18C98]">Admin belum menetapkan jadwal setoran.</p>
        ) : (
          <div className="space-y-2.5">
            {settings.map((s) => (
              <div
                key={s.id}
                className="p-3.5 rounded-2xl bg-[#FFF5F9]/70 border border-[#F7C8DC]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-extrabold text-sm text-[#493642]">
                    {formatIDR(s.deposit_amount)} / {getFrequencyLabel(s.frequency)}
                  </p>
                  <p className="text-[#A18C98]">
                    Berlaku: {formatDateID(s.effective_from)} —{' '}
                    {s.effective_until ? formatDateID(s.effective_until) : 'Sekarang'}
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full font-bold w-fit ${
                    s.effective_until
                      ? 'bg-[#A18C98]/15 text-[#6D5A65]'
                      : 'bg-[#79BFA0]/15 text-[#3B8263]'
                  }`}
                >
                  {s.effective_until ? 'Aturan Lama' : 'Aktif'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
