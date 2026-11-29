import { useCallback, useEffect, useState } from 'react'
import { Send, MessageCircle, Info, Clock, Save, Zap } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { savingsService } from '../../services/savingsService'
import type { AdminMemberSummary, NotificationLog } from '../../types/database'
import { formatDateID, formatIDR, getErrorMessage } from '../../utils/format'
import { StatusBadge } from '../../components/common/StatusBadge'
import { TableSkeleton } from '../../components/common/Skeleton'
import { PushNotificationCard } from '../../components/pwa/PushNotificationCard'

export function AdminNotificationsPage() {
  const { user, activeGroup } = useAuth()
  const { showToast } = useToast()

  const [members, setMembers] = useState<AdminMemberSummary[]>([])
  const [logs, setLogs] = useState<NotificationLog[]>([])
  const [loading, setLoading] = useState(true)

  const [targetMode, setTargetMode] = useState<'single' | 'all' | 'shortage'>('shortage')
  const [selectedMemberId, setSelectedMemberId] = useState('')
  const [title, setTitle] = useState('Pengingat Setoran Tabungan')
  const [note, setNote] = useState(
    'Yuk tetap semangat menabung agar target liburan bersama kita tercapai tepat waktu!'
  )
  const [sending, setSending] = useState(false)

  // Scheduled reminder state
  const [remEnabled, setRemEnabled] = useState(true)
  const [remFreq, setRemFreq] = useState<'daily' | 'weekly' | 'monthly'>('daily')
  const [remTime, setRemTime] = useState('19:00')
  const [savingRem, setSavingRem] = useState(false)
  const [triggeringRem, setTriggeringRem] = useState(false)

  const loadData = useCallback(async () => {
    if (!activeGroup) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const [m, l, rem] = await Promise.all([
        savingsService.getAllMembersSummary(activeGroup.id),
        savingsService.getNotificationLogs(),
        savingsService.getReminderSettings(activeGroup.id).catch(() => null),
      ])
      setMembers(m.filter((x) => x.member_status === 'active'))
      setLogs(l)
      if (rem) {
        setRemEnabled(rem.is_enabled)
        setRemFreq(rem.frequency)
        setRemTime(rem.reminder_time)
      }
    } catch (err) {
      showToast(getErrorMessage(err, 'Gagal memuat data notifikasi'), 'error')
    } finally {
      setLoading(false)
    }
  }, [activeGroup, showToast])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleSend = async () => {
    let recipients = members
    if (targetMode === 'single') {
      recipients = members.filter((m) => m.member_id === selectedMemberId)
    } else if (targetMode === 'shortage') {
      recipients = members.filter((m) => m.shortage > 0)
    }

    if (recipients.length === 0) {
      showToast('Tidak ada penerima yang sesuai dengan target pilihan.', 'info')
      return
    }

    setSending(true)
    try {
      const res = await savingsService.sendWhatsAppNotifications({
        recipients: recipients.map((r) => ({
          user_id: r.member_id,
          full_name: r.full_name,
          phone: r.phone,
          total_paid: Number(r.total_paid),
          target_amount: Number(r.target_amount),
          shortage: Number(r.shortage),
        })),
        title,
        reminder_note: note,
        notif_type: targetMode === 'shortage' ? 'shortage' : 'reminder',
      })
      // Best-effort Web Push notification to active devices
      await savingsService
        .sendPushNotification({
          user_ids: recipients.map((r) => r.member_id),
          title,
          body: note,
          url: '/member/notifications',
          type: targetMode === 'shortage' ? 'shortage' : 'reminder',
        })
        .catch(() => null)

      showToast(
        res.simulation_mode
          ? `Notifikasi aplikasi terkirim & ${res.processed} pesan WhatsApp disimulasikan (mode simulasi).`
          : `Berhasil mengirim ${res.processed} notifikasi, Push, & WhatsApp!`,
        'success'
      )
      await loadData()
    } catch (err) {
      showToast(getErrorMessage(err, 'Gagal mengirim notifikasi'), 'error')
    } finally {
      setSending(false)
    }
  }

  const handleSaveReminderSettings = async () => {
    if (!activeGroup || !user) return
    setSavingRem(true)
    try {
      await savingsService.upsertReminderSettings({
        group_id: activeGroup.id,
        is_enabled: remEnabled,
        frequency: remFreq,
        reminder_time: remTime,
        updated_by: user.id,
      })
      showToast(`Jadwal pengingat otomatis (${remTime} WIB) berhasil disimpan!`, 'success')
    } catch (err) {
      showToast(getErrorMessage(err, 'Gagal menyimpan jadwal pengingat'), 'error')
    } finally {
      setSavingRem(false)
    }
  }

  const handleTriggerRemindersNow = async () => {
    if (!activeGroup) return
    setTriggeringRem(true)
    try {
      const res = await savingsService.triggerScheduledReminders(activeGroup.id)
      showToast(
        `Pengingat diproses: ${res.notified} notifikasi dikirim, ${res.push_sent} push terkirim, ${res.skipped_duplicates} duplikat dilewati.`,
        'success'
      )
      await loadData()
    } catch (err) {
      showToast(getErrorMessage(err, 'Gagal menjalankan pengingat (pastikan Edge Function scheduled-reminders sudah di-deploy)'), 'error')
    } finally {
      setTriggeringRem(false)
    }
  }

  return (
    <div className="space-y-6">
      <PushNotificationCard />

      {/* Jadwal Pengingat Otomatis (Asia/Jakarta) */}
      <div className="bg-white rounded-3xl p-6 border border-[#F4DCE7] soft-shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-[#E88BB5]" />
            <div>
              <h3 className="text-base font-extrabold text-[#493642]">
                Pengaturan Pengingat Otomatis (WIB)
              </h3>
              <p className="text-xs text-[#A18C98]">
                Berjalan otomatis di server sesuai zona waktu Asia/Jakarta tanpa perlu membuka browser.
              </p>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={remEnabled}
              onChange={(e) => setRemEnabled(e.target.checked)}
              className="w-4 h-4 accent-[#E88BB5]"
            />
            <span className="text-xs font-bold text-[#493642]">
              {remEnabled ? 'Pengingat Aktif' : 'Nonaktif'}
            </span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-[#493642] mb-1">
              Jam Pengingat (Asia/Jakarta)
            </label>
            <input
              type="time"
              value={remTime}
              onChange={(e) => setRemTime(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#493642] mb-1">Frekuensi Pengingat</label>
            <select
              value={remFreq}
              onChange={(e) => setRemFreq(e.target.value as 'daily' | 'weekly' | 'monthly')}
              className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-sm bg-white"
            >
              <option value="daily">Harian (Setiap Hari)</option>
              <option value="weekly">Mingguan</option>
              <option value="monthly">Bulanan</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={savingRem || !activeGroup}
            onClick={handleSaveReminderSettings}
            className="px-5 py-2.5 rounded-2xl pastel-gradient text-white text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{savingRem ? 'Menyimpan...' : 'Simpan Jadwal Pengingat'}</span>
          </button>

          <button
            type="button"
            disabled={triggeringRem || !activeGroup}
            onClick={handleTriggerRemindersNow}
            className="px-4 py-2.5 rounded-2xl bg-[#FFF5F9] border border-[#F7C8DC] text-[#D66E9E] text-xs font-bold flex items-center gap-2 cursor-pointer disabled:opacity-60 hover:bg-[#F7C8DC]/30 transition"
          >
            <Zap className="w-4 h-4" />
            <span>{triggeringRem ? 'Memproses...' : 'Jalankan Pengingat Hari Ini Sekarang'}</span>
          </button>
        </div>
      </div>

      <div className="bg-white rounded-3xl p-6 border border-[#F7C8DC]/70 soft-shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <MessageCircle className="w-5 h-5 text-[#E88BB5]" />
          <h3 className="text-base font-extrabold text-[#493642]">
            Kirim Pengingat Aplikasi & WhatsApp
          </h3>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#FFF5F9] border border-[#F7C8DC] flex items-start gap-2.5 text-xs text-[#493642]">
          <Info className="w-4 h-4 text-[#D66E9E] shrink-0 mt-0.5" />
          <span>
            Pesan dikirim melalui Supabase Edge Function (<code>send-whatsapp</code>). Jika secret
            Meta WhatsApp Business API belum diatur, sistem otomatis menjalankan{' '}
            <strong>Mode Simulasi</strong> dan mencatat log pengiriman.
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => setTargetMode('shortage')}
            className={`p-3 rounded-2xl border text-xs font-bold text-left transition cursor-pointer ${
              targetMode === 'shortage'
                ? 'pastel-gradient text-white border-transparent'
                : 'bg-[#FFF5F9] border-[#F7C8DC] text-[#493642]'
            }`}
          >
            Anggota Kurang Setoran ({members.filter((m) => m.shortage > 0).length})
          </button>
          <button
            type="button"
            onClick={() => setTargetMode('all')}
            className={`p-3 rounded-2xl border text-xs font-bold text-left transition cursor-pointer ${
              targetMode === 'all'
                ? 'pastel-gradient text-white border-transparent'
                : 'bg-[#FFF5F9] border-[#F7C8DC] text-[#493642]'
            }`}
          >
            Semua Anggota Aktif ({members.length})
          </button>
          <button
            type="button"
            onClick={() => setTargetMode('single')}
            className={`p-3 rounded-2xl border text-xs font-bold text-left transition cursor-pointer ${
              targetMode === 'single'
                ? 'pastel-gradient text-white border-transparent'
                : 'bg-[#FFF5F9] border-[#F7C8DC] text-[#493642]'
            }`}
          >
            Pilih Satu Anggota
          </button>
        </div>

        {targetMode === 'single' && (
          <div>
            <label className="block text-xs font-bold mb-1">Pilih Anggota</label>
            <select
              value={selectedMemberId}
              onChange={(e) => setSelectedMemberId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-sm bg-white"
            >
              <option value="">-- Pilih Anggota --</option>
              {members.map((m) => (
                <option key={m.member_id} value={m.member_id}>
                  {m.full_name} ({m.phone || 'Belum ada WA'}) - Kurang {formatIDR(m.shortage)}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="block text-xs font-bold mb-1">Judul Notifikasi</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-bold mb-1">Pesan Pengingat</label>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-sm"
          />
          <p className="text-[11px] text-[#A18C98] mt-1">
            Sistem otomatis menyertakan Nama, Total Tabungan, Target, dan Kekurangan masing-masing anggota.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSend}
          disabled={sending}
          className="px-6 py-3 rounded-2xl pastel-gradient text-white font-bold text-sm flex items-center gap-2 cursor-pointer disabled:opacity-60"
        >
          <Send className="w-4 h-4" />
          <span>{sending ? 'Mengirim...' : 'Kirim Notifikasi & WhatsApp'}</span>
        </button>
      </div>

      {/* Delivery Logs */}
      <div className="bg-white rounded-3xl p-6 border border-[#F7C8DC]/70 soft-shadow-sm">
        <h3 className="text-sm font-extrabold text-[#493642] mb-4">Riwayat Pengiriman WhatsApp</h3>
        {loading ? (
          <TableSkeleton rows={4} />
        ) : logs.length === 0 ? (
          <p className="text-xs text-[#A18C98] py-6 text-center">Belum ada log pengiriman.</p>
        ) : (
          <div className="space-y-2.5">
            {logs.slice(0, 20).map((log) => (
              <div
                key={log.id}
                className="p-3.5 rounded-2xl bg-[#FFF5F9]/70 border border-[#F7C8DC]/50 flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-bold text-[#493642]">
                    {log.channel.toUpperCase()} • {formatDateID(log.sent_at, true)}
                  </p>
                  <p className="text-[11px] text-[#A18C98]">
                    {String((log.response as Record<string, unknown>)?.to || '')}
                  </p>
                </div>
                <StatusBadge status={log.status} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
