import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { CheckCircle2, Upload } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { savingsService } from '../../services/savingsService'
import type { AdminMemberSummary } from '../../types/database'
import { formatIDR, todayJakartaISO } from '../../utils/format'
import { EmptyState } from '../../components/common/EmptyState'

const paymentSchema = z.object({
  member_id: z.string().min(1, 'Pilih anggota terlebih dahulu'),
  amount: z.coerce.number().min(500, 'Nominal pembayaran minimal Rp500'),
  payment_date: z.string().min(1, 'Tanggal pembayaran wajib diisi'),
  payment_method: z.enum(['transfer', 'cash', 'ewallet', 'qris']),
  description: z.string().optional(),
})

type PaymentForm = z.infer<typeof paymentSchema>

export function AdminRecordPaymentPage() {
  const { activeGroup } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()

  const [members, setMembers] = useState<AdminMemberSummary[]>([])
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<PaymentForm>({
    resolver: zodResolver(paymentSchema) as never,
    defaultValues: {
      payment_date: todayJakartaISO(),
      payment_method: 'transfer',
      amount: 10000,
    },
  })

  const selectedMemberId = watch('member_id')
  const selectedMember = members.find((m) => m.member_id === selectedMemberId)

  useEffect(() => {
    if (!activeGroup) return
    savingsService
      .getAllMembersSummary(activeGroup.id)
      .then((data) => setMembers(data.filter((m) => m.member_status === 'active')))
      .catch((err) =>
        showToast(err instanceof Error ? err.message : 'Gagal memuat anggota', 'error')
      )
  }, [activeGroup, showToast])

  const onSubmit = async (values: PaymentForm) => {
    if (!activeGroup) return
    setSubmitting(true)
    try {
      let proofUrl: string | undefined
      if (proofFile) {
        proofUrl = await savingsService.uploadReceipt('payments', proofFile)
      }
      await savingsService.recordPayment({
        group_id: activeGroup.id,
        member_id: values.member_id,
        amount: values.amount,
        payment_date: values.payment_date,
        payment_method: values.payment_method,
        description: values.description,
        proof_url: proofUrl,
      })
      showToast('Pembayaran berhasil dicatat & notifikasi terkirim ke anggota!', 'success')
      navigate('/admin/transactions')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mencatat pembayaran', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  if (!activeGroup) {
    return (
      <EmptyState
        title="Belum Ada Grup Tabungan"
        description="Buat grup tabungan terlebih dahulu sebelum mencatat pembayaran."
      />
    )
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#F7C8DC]/70 soft-shadow-sm">
        <h2 className="text-lg font-extrabold text-[#493642] mb-1">Catat Pembayaran Anggota</h2>
        <p className="text-xs text-[#A18C98] mb-6">
          Saldo tabungan, progress, dashboard, dan notifikasi anggota akan langsung diperbarui otomatis.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#493642] mb-1.5">Pilih Anggota *</label>
            <select
              {...register('member_id')}
              className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-sm bg-white"
            >
              <option value="">-- Pilih Anggota --</option>
              {members.map((m) => (
                <option key={m.member_id} value={m.member_id}>
                  {m.full_name} (Kurang: {formatIDR(m.shortage)})
                </option>
              ))}
            </select>
            {errors.member_id && (
              <p className="text-xs text-[#E87886] mt-1">{errors.member_id.message}</p>
            )}
          </div>

          {selectedMember && (
            <div className="p-3.5 rounded-2xl bg-[#FFF5F9] border border-[#F7C8DC] grid grid-cols-3 gap-2 text-xs">
              <div>
                <p className="text-[#A18C98]">Sudah Dibayar</p>
                <p className="font-bold text-[#3B8263]">{formatIDR(selectedMember.total_paid)}</p>
              </div>
              <div>
                <p className="text-[#A18C98]">Kekurangan</p>
                <p className="font-bold text-[#E87886]">{formatIDR(selectedMember.shortage)}</p>
              </div>
              <div>
                <p className="text-[#A18C98]">Sisa Target</p>
                <p className="font-bold text-[#493642]">
                  {formatIDR(selectedMember.remaining_target)}
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#493642] mb-1.5">
                Nominal Pembayaran (Rp) *
              </label>
              <input
                type="number"
                {...register('amount')}
                className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-sm font-bold"
              />
              {errors.amount && (
                <p className="text-xs text-[#E87886] mt-1">{errors.amount.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-[#493642] mb-1.5">
                Tanggal Pembayaran *
              </label>
              <input
                type="date"
                {...register('payment_date')}
                className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#493642] mb-1.5">
              Metode Pembayaran
            </label>
            <select
              {...register('payment_method')}
              className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-sm bg-white"
            >
              <option value="transfer">Transfer Bank</option>
              <option value="qris">QRIS</option>
              <option value="ewallet">E-Wallet (GoPay/OVO/DANA)</option>
              <option value="cash">Tunai</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#493642] mb-1.5">
              Keterangan (Opsional)
            </label>
            <input
              type="text"
              {...register('description')}
              placeholder="Contoh: Setoran minggu ke-3"
              className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#493642] mb-1.5">
              Bukti Pembayaran (Opsional)
            </label>
            <label className="flex items-center gap-3 p-3.5 rounded-2xl border border-dashed border-[#E88BB5] bg-[#FFF5F9]/60 cursor-pointer">
              <Upload className="w-4 h-4 text-[#D66E9E]" />
              <span className="text-xs font-semibold text-[#493642]">
                {proofFile ? proofFile.name : 'Unggah gambar bukti transfer/kwitansi'}
              </span>
              <input
                type="file"
                accept="image/*,.pdf"
                className="hidden"
                onChange={(e) => setProofFile(e.target.files?.[0] ?? null)}
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-2xl pastel-gradient text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{submitting ? 'Menyimpan Pembayaran...' : 'Simpan Pembayaran'}</span>
          </button>
        </form>
      </div>
    </div>
  )
}
