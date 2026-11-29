import { useCallback, useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Save, Calendar, History, Sparkles, CheckCircle2, Clock, Calculator, Edit3, Trash2, X } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { savingsService } from '../../services/savingsService'
import type {
  CustomSchedule,
  DepositFrequency,
  SavingsSetting,
  SavingsSettingHistory,
} from '../../types/database'
import {
  formatDateID,
  formatIDR,
  getErrorMessage,
  getFrequencyLabel,
  todayJakartaISO,
} from '../../utils/format'
import { calculateTotalTargetForGroup } from '../../utils/calculations'
import { TableSkeleton } from '../../components/common/Skeleton'
import { ConfirmModal } from '../../components/common/ConfirmModal'

const groupSchema = z.object({
  name: z.string().min(3, 'Nama tabungan minimal 3 karakter'),
  description: z.string().optional(),
  start_date: z.string().min(1, 'Tanggal mulai wajib diisi'),
  end_date: z.string().optional(),
})

type GroupForm = z.infer<typeof groupSchema>

const ruleSchema = z.object({
  deposit_amount: z.coerce.number().min(500, 'Nominal setoran minimal Rp500'),
  frequency: z.enum(['daily', 'weekly', 'monthly', 'custom']),
  effective_from: z.string().min(1, 'Tanggal efektif wajib diisi'),
  due_day: z.coerce.number().optional(),
  interval_days: z.coerce.number().optional(),
  note: z.string().optional(),
})

type RuleForm = z.infer<typeof ruleSchema>

interface PresetRule {
  label: string
  amount: number
  frequency: DepositFrequency
  badge?: string
}

const PRESET_RULES: PresetRule[] = [
  { label: 'Rp 5.000 / hari', amount: 5000, frequency: 'daily', badge: 'Kesepakatan Saat Ini ⭐' },
  { label: 'Rp 10.000 / hari', amount: 10000, frequency: 'daily' },
  { label: 'Rp 20.000 / hari', amount: 20000, frequency: 'daily' },
  { label: 'Rp 50.000 / minggu', amount: 50000, frequency: 'weekly' },
  { label: 'Rp 100.000 / bulan', amount: 100000, frequency: 'monthly' },
]

export function AdminSavingsSettingsPage() {
  const { user, activeGroup, refreshActiveGroup } = useAuth()
  const { showToast } = useToast()

  const [loading, setLoading] = useState(true)
  const [savingGroup, setSavingGroup] = useState(false)
  const [savingRule, setSavingRule] = useState(false)
  const [settings, setSettings] = useState<SavingsSetting[]>([])
  const [histories, setHistories] = useState<SavingsSettingHistory[]>([])

  // State edit & hapus histori aturan
  const [editingSetting, setEditingSetting] = useState<SavingsSetting | null>(null)
  const [editAmount, setEditAmount] = useState('')
  const [editFreq, setEditFreq] = useState<DepositFrequency>('daily')
  const [editFrom, setEditFrom] = useState('')
  const [editUntil, setEditUntil] = useState('')
  const [editNote, setEditNote] = useState('')
  const [savingEdit, setSavingEdit] = useState(false)

  const [deletingSetting, setDeletingSetting] = useState<SavingsSetting | null>(null)
  const [deletingBusy, setDeletingBusy] = useState(false)

  const groupForm = useForm<GroupForm>({
    resolver: zodResolver(groupSchema) as never,
    defaultValues: {
      name: activeGroup?.name || '',
      description: activeGroup?.description || '',
      start_date: activeGroup?.start_date || todayJakartaISO(),
      end_date: activeGroup?.end_date || '',
    },
  })

  const ruleForm = useForm<RuleForm>({
    resolver: zodResolver(ruleSchema) as never,
    defaultValues: {
      deposit_amount: 5000,
      frequency: 'daily',
      effective_from: todayJakartaISO(),
      due_day: undefined,
      interval_days: 3,
      note: 'Kesepakatan nabung harian Rp5.000',
    },
  })

  const watchedStartDate = groupForm.watch('start_date')
  const watchedEndDate = groupForm.watch('end_date')
  const watchedFreq = ruleForm.watch('frequency')
  const watchedAmount = ruleForm.watch('deposit_amount')
  const watchedDueDay = ruleForm.watch('due_day')
  const watchedIntervalDays = ruleForm.watch('interval_days')

  const loadSettings = useCallback(async () => {
    if (!activeGroup) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const [s, h] = await Promise.all([
        savingsService.getSettings(activeGroup.id),
        savingsService.getSettingHistories(activeGroup.id),
      ])
      setSettings(s)
      setHistories(h)
      if (s[0]) {
        ruleForm.reset({
          deposit_amount: Number(s[0].deposit_amount),
          frequency: s[0].frequency,
          effective_from: todayJakartaISO(),
          due_day: s[0].custom_schedule?.due_day,
          interval_days: s[0].custom_schedule?.interval_days || 3,
          note: s[0].custom_schedule?.note || '',
        })
      }
    } catch (err) {
      showToast(getErrorMessage(err, 'Gagal memuat pengaturan'), 'error')
    } finally {
      setLoading(false)
    }
  }, [activeGroup, showToast, ruleForm])

  useEffect(() => {
    if (activeGroup) {
      groupForm.reset({
        name: activeGroup.name,
        description: activeGroup.description || '',
        start_date: activeGroup.start_date,
        end_date: activeGroup.end_date || '',
      })
    }
    loadSettings()
  }, [activeGroup, groupForm, loadSettings])

  // Kalkulasi otomatis total tabungan dari Tanggal Mulai -> Target Tanggal Selesai
  const autoTargetPreview = useMemo(() => {
    if (!watchedStartDate || !watchedEndDate || watchedEndDate < watchedStartDate) {
      return { totalTarget: 0, totalPeriods: 0 }
    }

    if (settings.length > 0) {
      return calculateTotalTargetForGroup(watchedStartDate, watchedEndDate, settings)
    }

    const customSchedule: CustomSchedule = {}
    if (watchedDueDay && (watchedFreq === 'weekly' || watchedFreq === 'monthly')) {
      customSchedule.due_day = Number(watchedDueDay)
    }
    if (watchedFreq === 'custom' && watchedIntervalDays) {
      customSchedule.interval_days = Number(watchedIntervalDays)
    }

    return calculateTotalTargetForGroup(watchedStartDate, watchedEndDate, [
      {
        deposit_amount: Number(watchedAmount || 5000),
        frequency: (watchedFreq as DepositFrequency) || 'daily',
        custom_schedule: customSchedule,
        effective_from: watchedStartDate,
        effective_until: null,
      },
    ])
  }, [
    watchedStartDate,
    watchedEndDate,
    settings,
    watchedAmount,
    watchedFreq,
    watchedDueDay,
    watchedIntervalDays,
  ])

  const applyPreset = (preset: PresetRule) => {
    ruleForm.setValue('deposit_amount', preset.amount)
    ruleForm.setValue('frequency', preset.frequency)
    ruleForm.setValue('note', `Sesuai kesepakatan: ${preset.label}`)
    showToast(`Dipilih: ${preset.label}`, 'info')
  }

  const onSaveGroup = async (values: GroupForm) => {
    if (!user) return
    if (values.end_date && values.end_date < values.start_date) {
      showToast('Target tanggal selesai tidak boleh lebih awal dari tanggal mulai', 'error')
      return
    }

    setSavingGroup(true)
    try {
      const ruleAmount = Number(ruleForm.getValues('deposit_amount') || 5000)
      const ruleFreq = (ruleForm.getValues('frequency') as DepositFrequency) || 'daily'
      const ruleDueDay = ruleForm.getValues('due_day')
      const ruleInterval = ruleForm.getValues('interval_days')
      const ruleNote = ruleForm.getValues('note')

      const customSchedule: CustomSchedule = {}
      if (ruleDueDay && (ruleFreq === 'weekly' || ruleFreq === 'monthly')) {
        customSchedule.due_day = Number(ruleDueDay)
      }
      if (ruleFreq === 'custom' && ruleInterval) {
        customSchedule.interval_days = Number(ruleInterval)
      }
      if (ruleNote) customSchedule.note = ruleNote

      const rulesForCalc =
        settings.length > 0
          ? settings
          : [
              {
                deposit_amount: ruleAmount,
                frequency: ruleFreq,
                custom_schedule: customSchedule,
                effective_from: values.start_date,
                effective_until: null,
              },
            ]

      const { totalTarget } = calculateTotalTargetForGroup(
        values.start_date,
        values.end_date || null,
        rulesForCalc
      )

      if (activeGroup) {
        await savingsService.updateGroup(activeGroup.id, {
          name: values.name,
          description: values.description || null,
          target_amount: totalTarget,
          start_date: values.start_date,
          end_date: values.end_date || null,
        })
        showToast(
          totalTarget > 0
            ? `Pengaturan grup diperbarui! Total otomatis: ${formatIDR(totalTarget)}`
            : 'Pengaturan grup tabungan diperbarui!',
          'success'
        )
      } else {
        const created = await savingsService.createGroup({
          name: values.name,
          description: values.description,
          target_amount: totalTarget,
          start_date: values.start_date,
          end_date: values.end_date || null,
          created_by: user.id,
        })

        // Langsung terapkan aturan setoran awal agar tidak perlu 2x kerja
        await savingsService.updateSavingsSettings({
          group_id: created.id,
          deposit_amount: ruleAmount,
          frequency: ruleFreq,
          custom_schedule: customSchedule,
          effective_from: values.start_date,
        })

        showToast(
          `Grup "${created.name}" berhasil dibuat dengan setoran ${formatIDR(ruleAmount)}/${getFrequencyLabel(ruleFreq)}!`,
          'success'
        )
      }
      await refreshActiveGroup()
      await loadSettings()
    } catch (err) {
      showToast(getErrorMessage(err, 'Gagal menyimpan grup'), 'error')
    } finally {
      setSavingGroup(false)
    }
  }

  const onSaveRule = async (values: RuleForm) => {
    if (!activeGroup) return
    setSavingRule(true)
    try {
      const customSchedule: CustomSchedule = {}
      if (values.due_day && (values.frequency === 'weekly' || values.frequency === 'monthly')) {
        customSchedule.due_day = Number(values.due_day)
      }
      if (values.frequency === 'custom' && values.interval_days) {
        customSchedule.interval_days = Number(values.interval_days)
      }
      if (values.note) customSchedule.note = values.note

      await savingsService.updateSavingsSettings({
        group_id: activeGroup.id,
        deposit_amount: values.deposit_amount,
        frequency: values.frequency as DepositFrequency,
        custom_schedule: customSchedule,
        effective_from: values.effective_from,
      })

      // Hitung ulang total target otomatis jika grup memiliki target tanggal selesai
      const updatedSettings = await savingsService.getSettings(activeGroup.id)
      if (activeGroup.end_date) {
        const { totalTarget } = calculateTotalTargetForGroup(
          activeGroup.start_date,
          activeGroup.end_date,
          updatedSettings
        )
        await savingsService.updateGroup(activeGroup.id, { target_amount: totalTarget })
        await refreshActiveGroup()
      }

      showToast(
        `Aturan setoran baru (${formatIDR(values.deposit_amount)}/${getFrequencyLabel(values.frequency)}) berhasil diterapkan!`,
        'success'
      )
      await loadSettings()
    } catch (err) {
      showToast(getErrorMessage(err, 'Gagal menyimpan aturan setoran'), 'error')
    } finally {
      setSavingRule(false)
    }
  }

  const currentActiveSetting = settings.find((s) => !s.effective_until) ?? settings[0]

  const syncTargetAfterRuleChange = async () => {
    if (!activeGroup) return
    const updatedSettings = await savingsService.getSettings(activeGroup.id)
    if (activeGroup.end_date) {
      const { totalTarget } = calculateTotalTargetForGroup(
        activeGroup.start_date,
        activeGroup.end_date,
        updatedSettings
      )
      await savingsService.updateGroup(activeGroup.id, { target_amount: totalTarget })
      await refreshActiveGroup()
    }
    await loadSettings()
  }

  const openEditSetting = (s: SavingsSetting) => {
    setEditingSetting(s)
    setEditAmount(String(s.deposit_amount))
    setEditFreq(s.frequency)
    setEditFrom(s.effective_from)
    setEditUntil(s.effective_until || '')
    setEditNote(s.custom_schedule?.note || '')
  }

  const handleSaveEditSetting = async () => {
    if (!editingSetting) return
    const numAmt = Number(editAmount)
    if (numAmt < 500 || !editFrom) {
      showToast('Nominal minimal Rp500 dan tanggal berlaku wajib diisi', 'error')
      return
    }
    if (editUntil && editUntil < editFrom) {
      showToast('Tanggal berakhir tidak boleh lebih awal dari tanggal mulai', 'error')
      return
    }
    setSavingEdit(true)
    try {
      await savingsService.updateSavingsSettingById(editingSetting.id, {
        deposit_amount: numAmt,
        frequency: editFreq,
        effective_from: editFrom,
        effective_until: editUntil || null,
        custom_schedule: {
          ...editingSetting.custom_schedule,
          note: editNote || undefined,
        },
      })
      setEditingSetting(null)
      showToast('Aturan setoran berhasil diperbarui!', 'success')
      await syncTargetAfterRuleChange()
    } catch (err) {
      showToast(getErrorMessage(err, 'Gagal memperbarui aturan'), 'error')
    } finally {
      setSavingEdit(false)
    }
  }

  const handleConfirmDeleteSetting = async () => {
    if (!deletingSetting) return
    setDeletingBusy(true)
    try {
      await savingsService.deleteSavingsSettingById(deletingSetting.id)
      setDeletingSetting(null)
      showToast('Aturan setoran berhasil dihapus!', 'success')
      await syncTargetAfterRuleChange()
    } catch (err) {
      showToast(getErrorMessage(err, 'Gagal menghapus aturan'), 'error')
    } finally {
      setDeletingBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Banner Kesepakatan Fleksibel */}
      <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/80 soft-shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#79BFA0]/20 text-[#3B8263] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-[#A18C98]">Aturan Setoran Aktif Saat Ini:</span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#79BFA0]/20 text-[#3B8263]">
                {currentActiveSetting
                  ? `${formatIDR(currentActiveSetting.deposit_amount)} / ${getFrequencyLabel(currentActiveSetting.frequency)}`
                  : `${formatIDR(Number(watchedAmount || 5000))} / ${getFrequencyLabel(watchedFreq || 'daily')}`}
              </span>
            </div>
            <p className="text-xs text-[#493642]/80 mt-0.5">
              Total tabungan otomatis dihitung dari nominal per hari/periode dikalikan rentang tanggal mulai sampai target tanggal selesai.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Form 1: Identitas & Target Tanggal Grup */}
        <div className="bg-white rounded-3xl p-6 border border-[#F7C8DC]/70 soft-shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="w-5 h-5 text-[#E88BB5]" />
            <h3 className="text-base font-extrabold text-[#493642]">
              {activeGroup ? 'Identitas & Target Tanggal Tabungan' : 'Buat Grup Tabungan Baru'}
            </h3>
          </div>

          <form onSubmit={groupForm.handleSubmit(onSaveGroup)} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#493642] mb-1">Nama Tabungan</label>
              <input
                type="text"
                {...groupForm.register('name')}
                placeholder="Contoh: Liburan Bersama Sahabat 2026"
                className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] bg-[#FFF5F9]/30 text-sm focus:outline-none focus:ring-2 focus:ring-[#E88BB5]"
              />
              {groupForm.formState.errors.name && (
                <p className="text-xs text-[#E87886] mt-1">{groupForm.formState.errors.name.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-[#493642] mb-1">Deskripsi Tabungan</label>
              <textarea
                rows={2}
                {...groupForm.register('description')}
                placeholder="Tujuan liburan dan catatan bersama..."
                className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] bg-[#FFF5F9]/30 text-sm focus:outline-none focus:ring-2 focus:ring-[#E88BB5]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#493642] mb-1">Tanggal Mulai</label>
                <input
                  type="date"
                  {...groupForm.register('start_date')}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] bg-[#FFF5F9]/30 text-sm focus:outline-none focus:ring-2 focus:ring-[#E88BB5]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#493642] mb-1">
                  Target Tanggal Selesai
                </label>
                <input
                  type="date"
                  {...groupForm.register('end_date')}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] bg-[#FFF5F9]/30 text-sm focus:outline-none focus:ring-2 focus:ring-[#E88BB5]"
                />
              </div>
            </div>

            {/* Kotak Kalkulasi Otomatis */}
            <div className="p-4 rounded-2xl bg-[#FFF5F9] border border-[#F7C8DC] space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#D66E9E]">
                <Calculator className="w-4 h-4" />
                <span>Total Tabungan Otomatis Per Anggota</span>
              </div>
              {watchedEndDate && watchedEndDate >= watchedStartDate ? (
                <>
                  <p className="text-xl font-black text-[#493642]">
                    {formatIDR(autoTargetPreview.totalTarget)}
                  </p>
                  <p className="text-[11px] text-[#A18C98]">
                    Dihitung otomatis dari <strong>{autoTargetPreview.totalPeriods} periode setoran</strong>{' '}
                    ({formatDateID(watchedStartDate)} s/d {formatDateID(watchedEndDate)})
                  </p>
                </>
              ) : (
                <p className="text-xs text-[#A18C98]">
                  Pilih <strong>Target Tanggal Selesai</strong> untuk menghitung total tabungan otomatis dari setoran{' '}
                  {formatIDR(Number(watchedAmount || 5000))}/{getFrequencyLabel(watchedFreq || 'daily')}.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={savingGroup}
              className="w-full py-3 rounded-2xl pastel-gradient text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 hover:opacity-95 transition shadow-xs"
            >
              <Save className="w-4 h-4" />
              <span>{savingGroup ? 'Menyimpan...' : activeGroup ? 'Simpan Perubahan Grup' : 'Simpan & Aktifkan Grup'}</span>
            </button>
          </form>
        </div>

        {/* Form 2: Nominal & Jadwal Setoran Fleksibel */}
        <div className="bg-white rounded-3xl p-6 border border-[#F7C8DC]/70 soft-shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <Calendar className="w-5 h-5 text-[#E88BB5]" />
            <h3 className="text-base font-extrabold text-[#493642]">
              Atur Nominal Nabung (Bisa Diubah Kapan Saja)
            </h3>
          </div>

          <p className="text-xs text-[#A18C98] mb-4">
            Pilih nominal cepat atau isi sendiri sesuai kesepakatan bersama teman-teman:
          </p>

          {/* Preset Buttons */}
          <div className="mb-4">
            <span className="block text-[11px] font-bold text-[#A18C98] uppercase tracking-wider mb-2">
              Pilihan Cepat Kesepakatan:
            </span>
            <div className="flex flex-wrap gap-2">
              {PRESET_RULES.map((p) => {
                const isSelected = Number(watchedAmount) === p.amount && watchedFreq === p.frequency
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => applyPreset(p)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 ${
                      isSelected
                        ? 'pastel-gradient text-white border-transparent shadow-xs'
                        : 'bg-[#FFF5F9] text-[#493642] border-[#F7C8DC] hover:border-[#E88BB5]'
                    }`}
                  >
                    <span>{p.label}</span>
                    {p.badge && (
                      <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20">
                        ⭐
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          <form onSubmit={ruleForm.handleSubmit(onSaveRule)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#493642] mb-1">
                  Nominal Setoran (Rp)
                </label>
                <input
                  type="number"
                  step="500"
                  {...ruleForm.register('deposit_amount')}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] bg-[#FFF5F9]/30 text-sm font-extrabold text-[#D66E9E] focus:outline-none focus:ring-2 focus:ring-[#E88BB5]"
                />
                <p className="text-[11px] text-[#A18C98] mt-0.5">
                  Saat ini: {formatIDR(Number(watchedAmount || 0))}
                </p>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#493642] mb-1">Frekuensi</label>
                <select
                  {...ruleForm.register('frequency')}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#E88BB5]"
                >
                  <option value="daily">Harian (Setiap Hari)</option>
                  <option value="weekly">Mingguan (Setiap Minggu)</option>
                  <option value="monthly">Bulanan (Setiap Bulan)</option>
                  <option value="custom">Jadwal Khusus (Interval Hari)</option>
                </select>
              </div>
            </div>

            {activeGroup && (
              <div>
                <label className="block text-xs font-bold text-[#493642] mb-1">
                  Tanggal Efektif Berlaku
                </label>
                <input
                  type="date"
                  {...ruleForm.register('effective_from')}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] bg-[#FFF5F9]/30 text-sm focus:outline-none focus:ring-2 focus:ring-[#E88BB5]"
                />
                <p className="text-[11px] text-[#A18C98] mt-1">
                  Kewajiban dan total target akan otomatis menyesuaikan mulai tanggal ini ke depan.
                </p>
              </div>
            )}

            {(watchedFreq === 'weekly' || watchedFreq === 'monthly') && (
              <div>
                <label className="block text-xs font-bold text-[#493642] mb-1">
                  {watchedFreq === 'weekly'
                    ? 'Hari Jatuh Tempo (1=Senin .. 7=Minggu)'
                    : 'Tanggal Jatuh Tempo (1..31)'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={watchedFreq === 'weekly' ? 7 : 31}
                  {...ruleForm.register('due_day')}
                  placeholder={watchedFreq === 'weekly' ? 'Contoh: 1 (Senin)' : 'Contoh: 10'}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] bg-[#FFF5F9]/30 text-sm focus:outline-none focus:ring-2 focus:ring-[#E88BB5]"
                />
              </div>
            )}

            {watchedFreq === 'custom' && (
              <div>
                <label className="block text-xs font-bold text-[#493642] mb-1">
                  Setiap Berapa Hari (Interval Hari)
                </label>
                <input
                  type="number"
                  min={1}
                  {...ruleForm.register('interval_days')}
                  placeholder="Contoh: 3 (setiap 3 hari sekali)"
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] bg-[#FFF5F9]/30 text-sm focus:outline-none focus:ring-2 focus:ring-[#E88BB5]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#493642] mb-1">
                Catatan Kesepakatan (Opsional)
              </label>
              <input
                type="text"
                {...ruleForm.register('note')}
                placeholder="Contoh: Sepakat nabung 5.000 per hari mulai awal bulan"
                className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] bg-[#FFF5F9]/30 text-sm focus:outline-none focus:ring-2 focus:ring-[#E88BB5]"
              />
            </div>

            {activeGroup ? (
              <button
                type="submit"
                disabled={savingRule}
                className="w-full py-3 rounded-2xl pastel-gradient text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 hover:opacity-95 transition shadow-xs"
              >
                <Save className="w-4 h-4" />
                <span>{savingRule ? 'Menerapkan Aturan...' : 'Terapkan Perubahan Nominal'}</span>
              </button>
            ) : (
              <div className="p-3 rounded-2xl bg-[#FFF5F9] border border-[#F7C8DC] text-xs text-[#A18C98] text-center">
                Nominal pilihan di atas akan langsung aktif saat kamu klik <strong>"Simpan & Aktifkan Grup"</strong> di sebelah kiri.
              </div>
            )}
          </form>
        </div>
      </div>

      {/* Riwayat Perubahan Aturan */}
      {activeGroup && (
        <div className="bg-white rounded-3xl p-6 border border-[#F7C8DC]/70 soft-shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <History className="w-5 h-5 text-[#E88BB5]" />
            <h3 className="text-base font-extrabold text-[#493642]">
              Histori Aturan & Periode Berlaku
            </h3>
          </div>

          {loading ? (
            <TableSkeleton rows={3} />
          ) : settings.length === 0 ? (
            <p className="text-xs text-[#A18C98]">Belum ada aturan setoran yang disimpan.</p>
          ) : (
            <div className="space-y-3">
              {settings.map((s) => (
                <div
                  key={s.id}
                  className="p-4 rounded-2xl bg-[#FFF5F9]/70 border border-[#F7C8DC]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-extrabold text-[#493642]">
                        {formatIDR(s.deposit_amount)} / {getFrequencyLabel(s.frequency)}
                      </p>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          s.effective_until
                            ? 'bg-[#A18C98]/15 text-[#6D5A65]'
                            : 'bg-[#79BFA0]/15 text-[#3B8263]'
                        }`}
                      >
                        {s.effective_until ? 'Arsip Aturan Lama' : 'Aktif Saat Ini'}
                      </span>
                    </div>
                    <p className="text-xs text-[#A18C98] mt-0.5">
                      Berlaku: {formatDateID(s.effective_from)} —{' '}
                      {s.effective_until ? formatDateID(s.effective_until) : 'Sekarang'}
                      {s.custom_schedule?.note ? ` • ${s.custom_schedule.note}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditSetting(s)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#F7C8DC] text-xs font-bold text-[#D66E9E] hover:bg-[#FFF5F9] transition cursor-pointer"
                      title="Edit aturan ini"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingSetting(s)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E87886]/40 text-xs font-bold text-[#E87886] hover:bg-[#E87886]/10 transition cursor-pointer"
                      title="Hapus aturan ini"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </div>
              ))}

              {histories.length > 0 && (
                <div className="pt-3 border-t border-[#FFF5F9]">
                  <p className="text-xs font-bold text-[#A18C98] mb-2 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#D66E9E]" />
                    <span>Log Perubahan Kesepakatan</span>
                  </p>
                  <div className="space-y-2">
                    {histories.map((h) => (
                      <div key={h.id} className="text-xs text-[#493642] flex justify-between p-2 rounded-xl bg-white border border-[#F7C8DC]/40">
                        <span>
                          Efektif {formatDateID(h.effective_date)}: menjadi{' '}
                          <strong className="text-[#D66E9E]">{formatIDR(h.new_values.deposit_amount)}</strong> (
                          {getFrequencyLabel(h.new_values.frequency)})
                        </span>
                        <span className="text-[#A18C98] text-[11px]">{formatDateID(h.created_at, true)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Modal Edit Aturan Setoran */}
      {editingSetting && (
        <div className="fixed inset-0 z-50 bg-[#493642]/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl p-6 border border-[#F7C8DC] soft-shadow space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#493642]">Edit Aturan Setoran</h3>
              <button
                type="button"
                onClick={() => setEditingSetting(null)}
                className="p-1.5 rounded-xl bg-[#FFF5F9] text-[#493642] cursor-pointer"
                aria-label="Tutup modal edit"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#493642] mb-1">Nominal (Rp)</label>
                <input
                  type="number"
                  step="500"
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#493642] mb-1">Frekuensi</label>
                <select
                  value={editFreq}
                  onChange={(e) => setEditFreq(e.target.value as DepositFrequency)}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-sm bg-white"
                >
                  <option value="daily">Harian</option>
                  <option value="weekly">Mingguan</option>
                  <option value="monthly">Bulanan</option>
                  <option value="custom">Jadwal Khusus</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#493642] mb-1">Berlaku Mulai</label>
                <input
                  type="date"
                  value={editFrom}
                  onChange={(e) => setEditFrom(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#493642] mb-1">
                  Berakhir (Opsional)
                </label>
                <input
                  type="date"
                  value={editUntil}
                  onChange={(e) => setEditUntil(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#493642] mb-1">Catatan (Opsional)</label>
              <input
                type="text"
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                placeholder="Catatan kesepakatan..."
                className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-sm"
              />
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setEditingSetting(null)}
                className="flex-1 py-2.5 rounded-2xl border border-[#F7C8DC] text-xs font-bold text-[#A18C98] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={savingEdit}
                onClick={handleSaveEditSetting}
                className="flex-1 py-2.5 rounded-2xl pastel-gradient text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {savingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Aturan */}
      <ConfirmModal
        open={Boolean(deletingSetting)}
        title="Hapus Aturan Setoran?"
        description={
          deletingSetting
            ? `Aturan ${formatIDR(deletingSetting.deposit_amount)} / ${getFrequencyLabel(
                deletingSetting.frequency
              )} (${formatDateID(deletingSetting.effective_from)}) akan dihapus dan total target akan dihitung ulang.`
            : ''
        }
        confirmLabel="Ya, Hapus"
        variant="danger"
        loading={deletingBusy}
        onCancel={() => setDeletingSetting(null)}
        onConfirm={handleConfirmDeleteSetting}
      />
    </div>
  )
}
