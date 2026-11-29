import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Wallet,
  Users,
  Target,
  AlertCircle,
  UserPlus,
  PlusCircle,
  Bell,
  ArrowRight,
  Sparkles,
  TrendingDown,
  BookOpen,
  History,
  Clock,
  FileSpreadsheet,
  Coins,
  ChevronRight,
  Phone,
} from 'lucide-react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { savingsService } from '../../services/savingsService'
import type {
  ActivityLog,
  AdminDashboardStats,
  AdminMemberSummary,
  SavingsSetting,
  SavingsTransaction,
} from '../../types/database'
import {
  formatDateID,
  formatIDR,
  getErrorMessage,
  getFrequencyLabel,
  getPaymentMethodLabel,
  todayJakartaISO,
} from '../../utils/format'
import { calculateTotalTargetForGroup } from '../../utils/calculations'
import { CardSkeleton, TableSkeleton } from '../../components/common/Skeleton'
import { Avatar } from '../../components/common/Avatar'
import { StatusBadge } from '../../components/common/StatusBadge'

export function AdminDashboardPage() {
  const { user, activeGroup, refreshActiveGroup } = useAuth()
  const { showToast } = useToast()

  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState<AdminDashboardStats | null>(null)
  const [members, setMembers] = useState<AdminMemberSummary[]>([])
  const [transactions, setTransactions] = useState<SavingsTransaction[]>([])
  const [activities, setActivities] = useState<ActivityLog[]>([])
  const [activeRule, setActiveRule] = useState<SavingsSetting | null>(null)

  // Filter tab untuk daftar anggota
  const [memberFilter, setMemberFilter] = useState<'all' | 'shortage' | 'on_track'>('all')

  // Quick group creation state if no group exists yet
  const [creatingInitialGroup, setCreatingInitialGroup] = useState(false)
  const [initialGroupName, setInitialGroupName] = useState('Liburan Bareng Sahabat')
  const [initialStartDate, setInitialStartDate] = useState(todayJakartaISO())
  const [initialEndDate, setInitialEndDate] = useState('')
  const [initialDailyAmount, setInitialDailyAmount] = useState('5000')

  const initialAutoCalc = useMemo(() => {
    return calculateTotalTargetForGroup(initialStartDate, initialEndDate || null, [
      {
        deposit_amount: Number(initialDailyAmount || 5000),
        frequency: 'daily',
        effective_from: initialStartDate,
        effective_until: null,
      },
    ])
  }, [initialStartDate, initialEndDate, initialDailyAmount])

  const loadData = useCallback(async () => {
    if (!activeGroup) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const [s, m, tx, act, sett] = await Promise.all([
        savingsService.getAdminDashboardStats(activeGroup.id),
        savingsService.getAllMembersSummary(activeGroup.id),
        savingsService.getTransactions(activeGroup.id),
        savingsService.getActivityLogs(),
        savingsService.getSettings(activeGroup.id),
      ])
      setStats(s)
      setMembers(m)
      setTransactions(tx)
      setActivities(act)
      const current = sett.find((x) => !x.effective_until) ?? sett[0] ?? null
      setActiveRule(current)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat dashboard', 'error')
    } finally {
      setLoading(false)
    }
  }, [activeGroup, showToast])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Total nominal kekurangan pembayaran seluruh anggota
  const totalShortageAmount = useMemo(() => {
    return members.reduce((sum, m) => sum + Number(m.shortage || 0), 0)
  }, [members])

  // Anggota yang belum membayar atau ada kekurangan
  const unpaidMembers = useMemo(() => {
    return members.filter(
      (m) => m.savings_status === 'Belum membayar' || Number(m.shortage) > 0 || Number(m.total_paid) === 0
    )
  }, [members])

  // Filtered members list
  const filteredMembers = useMemo(() => {
    if (memberFilter === 'shortage') {
      return members.filter((m) => Number(m.shortage) > 0 || m.savings_status === 'Belum membayar')
    }
    if (memberFilter === 'on_track') {
      return members.filter((m) => Number(m.shortage) === 0 && Number(m.total_paid) > 0)
    }
    return members
  }, [members, memberFilter])

  // Progress persentase total tabungan grup
  const totalGroupProgress = useMemo(() => {
    if (!stats || !stats.total_group_target || Number(stats.total_group_target) <= 0) return 0
    return Math.min(
      100,
      Number(((Number(stats.total_collected) / Number(stats.total_group_target)) * 100).toFixed(1))
    )
  }, [stats])

  // Transaksi terbaru (5 teratas)
  const recentTransactions = useMemo(() => {
    return transactions.slice(0, 5)
  }, [transactions])

  // Chart: Kumulatif & Periode
  const periodChartData = useMemo(() => {
    const completed = transactions
      .filter((t) => t.status === 'completed')
      .sort((a, b) => a.payment_date.localeCompare(b.payment_date))

    const byDate = new Map<string, number>()
    for (const tx of completed) {
      byDate.set(tx.payment_date, (byDate.get(tx.payment_date) ?? 0) + Number(tx.amount))
    }

    let running = 0
    return Array.from(byDate.entries()).map(([date, amount]) => {
      running += amount
      return {
        date: formatDateID(date),
        harian: amount,
        kumulatif: running,
      }
    })
  }, [transactions])

  // Chart: Perbandingan Pembayaran Anggota
  const memberChartData = useMemo(() => {
    return members.slice(0, 10).map((m) => ({
      name: m.full_name ? m.full_name.split(' ')[0] : 'Anggota',
      dibayar: Number(m.total_paid),
      kewajiban: Number(m.total_obligation),
    }))
  }, [members])

  const handleCreateInitialGroup = async () => {
    if (!user) return
    const dailyAmt = Number(initialDailyAmount)
    if (!initialGroupName.trim() || dailyAmt < 500) {
      showToast('Nama grup dan nominal nabung harian (min Rp500) harus diisi dengan benar', 'error')
      return
    }
    if (initialEndDate && initialEndDate < initialStartDate) {
      showToast('Target tanggal selesai tidak boleh lebih awal dari tanggal mulai', 'error')
      return
    }

    setCreatingInitialGroup(true)
    try {
      const newGroup = await savingsService.createGroup({
        name: initialGroupName.trim(),
        description: 'Grup tabungan liburan bersama sahabat',
        target_amount: initialAutoCalc.totalTarget,
        start_date: initialStartDate,
        end_date: initialEndDate || null,
        created_by: user.id,
      })

      await savingsService.updateSavingsSettings({
        group_id: newGroup.id,
        deposit_amount: dailyAmt,
        frequency: 'daily',
        custom_schedule: {},
        effective_from: initialStartDate,
      })

      showToast(
        `Grup tabungan berhasil dibuat dengan aturan ${formatIDR(dailyAmt)}/hari!`,
        'success'
      )
      await refreshActiveGroup()
      await loadData()
    } catch (err) {
      showToast(getErrorMessage(err, 'Gagal membuat grup'), 'error')
    } finally {
      setCreatingInitialGroup(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <CardSkeleton count={6} />
        <TableSkeleton rows={5} />
      </div>
    )
  }

  // Jika belum ada grup tabungan aktif sama sekali
  if (!activeGroup) {
    return (
      <div className="max-w-2xl mx-auto py-8 space-y-6">
        <div className="bg-white rounded-3xl p-8 border border-[#F7C8DC] soft-shadow text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-[#F7C8DC]/40 text-[#D66E9E] flex items-center justify-center mx-auto">
            <Sparkles className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-extrabold text-[#493642]">Selamat Datang di Tabungan-APK!</h2>
          <p className="text-sm text-[#A18C98] max-w-md mx-auto">
            Atur nama grup, nominal setoran harian, dan target tanggal selesai. Total target per anggota otomatis terhitung dari rentang tanggal tersebut.
          </p>

          <div className="pt-4 text-left space-y-4 max-w-md mx-auto">
            <div>
              <label className="block text-xs font-bold text-[#493642] mb-1.5">Nama Grup Tabungan</label>
              <input
                type="text"
                value={initialGroupName}
                onChange={(e) => setInitialGroupName(e.target.value)}
                placeholder="Contoh: Liburan Bareng Sahabat 2026"
                className="w-full px-4 py-2.5 rounded-2xl border border-[#F7C8DC] bg-[#FFF5F9]/50 text-sm focus:outline-none focus:ring-2 focus:ring-[#E88BB5]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#493642] mb-1.5">Nominal Nabung Per Hari (Rp)</label>
              <input
                type="number"
                step="500"
                value={initialDailyAmount}
                onChange={(e) => setInitialDailyAmount(e.target.value)}
                placeholder="5000"
                className="w-full px-4 py-2.5 rounded-2xl border border-[#F7C8DC] bg-[#FFF5F9]/50 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#E88BB5]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#493642] mb-1.5">Tanggal Mulai</label>
                <input
                  type="date"
                  value={initialStartDate}
                  onChange={(e) => setInitialStartDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] bg-[#FFF5F9]/50 text-sm focus:outline-none focus:ring-2 focus:ring-[#E88BB5]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#493642] mb-1.5">Target Tanggal Selesai</label>
                <input
                  type="date"
                  value={initialEndDate}
                  onChange={(e) => setInitialEndDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] bg-[#FFF5F9]/50 text-sm focus:outline-none focus:ring-2 focus:ring-[#E88BB5]"
                />
              </div>
            </div>

            {initialEndDate && initialEndDate >= initialStartDate && (
              <div className="p-3.5 rounded-2xl bg-[#FFF5F9] border border-[#F7C8DC] text-xs">
                <p className="font-bold text-[#D66E9E]">Estimasi Total Tabungan Otomatis:</p>
                <p className="text-lg font-black text-[#493642] mt-0.5">
                  {formatIDR(initialAutoCalc.totalTarget)} / anggota
                </p>
                <p className="text-[11px] text-[#A18C98]">
                  {initialAutoCalc.totalPeriods} hari × {formatIDR(Number(initialDailyAmount || 0))}/hari
                </p>
              </div>
            )}

            <button
              type="button"
              disabled={creatingInitialGroup}
              onClick={handleCreateInitialGroup}
              className="w-full py-3 rounded-2xl pastel-gradient text-white font-bold text-sm shadow-sm hover:opacity-95 transition cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
            >
              <PlusCircle className="w-4 h-4" />
              <span>
                {creatingInitialGroup
                  ? 'Membuat grup...'
                  : `Inisialisasi Grup (${formatIDR(Number(initialDailyAmount || 5000))}/hari)`}
              </span>
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Group Header Banner */}
      <div className="pastel-gradient rounded-3xl p-6 text-white soft-shadow flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-white/20 backdrop-blur-xs mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Grup Aktif: {activeGroup.name}</span>
          </div>
          <h2 className="text-2xl font-black tracking-tight">Dashboard Admin Tabungan</h2>
          <p className="text-xs text-white/90 mt-1 max-w-xl">
            Target per anggota: <strong>{formatIDR(stats?.target_per_member ?? 0)}</strong> • Aturan setoran:{' '}
            <strong>
              {activeRule
                ? `${formatIDR(activeRule.deposit_amount)} / ${getFrequencyLabel(activeRule.frequency)}`
                : 'Rp 5.000 / hari'}
            </strong>
          </p>
        </div>

        <div className="flex flex-col items-end shrink-0 w-full md:w-auto">
          <div className="text-right">
            <p className="text-[11px] font-bold text-white/80 uppercase tracking-wider">Total Terkumpul</p>
            <p className="text-2xl font-black">{formatIDR(stats?.total_collected ?? 0)}</p>
          </div>
          <div className="w-full md:w-48 h-2.5 rounded-full bg-white/25 mt-2 overflow-hidden">
            <div
              className="h-full bg-white rounded-full transition-all duration-500"
              style={{ width: `${totalGroupProgress}%` }}
            />
          </div>
          <span className="text-[11px] font-bold text-white/90 mt-1">
            {totalGroupProgress}% dari target {formatIDR(stats?.total_group_target ?? 0)}
          </span>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 🚀 BAGIAN 1: AKSES CEPAT                                                   */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70 soft-shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#E88BB5]" />
            <h3 className="text-sm font-extrabold text-[#493642]">Akses Cepat Admin</h3>
          </div>
          <span className="text-[11px] text-[#A18C98]">Klik menu untuk aksi langsung</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {/* Akses Cepat 1: Catat Pembayaran */}
          <Link
            to="/admin/record-payment"
            className="p-3.5 rounded-2xl bg-[#FFF5F9] border border-[#F7C8DC] hover:border-[#E88BB5] hover:shadow-xs transition flex flex-col items-center text-center group"
          >
            <div className="w-10 h-10 rounded-2xl pastel-gradient text-white flex items-center justify-center mb-2 group-hover:scale-105 transition">
              <PlusCircle className="w-5 h-5" />
            </div>
            <p className="text-xs font-bold text-[#493642] group-hover:text-[#D66E9E] transition">Catat Setoran</p>
            <p className="text-[10px] text-[#A18C98] mt-0.5">Input uang masuk</p>
          </Link>

          {/* Akses Cepat 2: Data Anggota */}
          <Link
            to="/admin/members"
            className="p-3.5 rounded-2xl bg-[#FFF5F9] border border-[#F7C8DC] hover:border-[#E88BB5] hover:shadow-xs transition flex flex-col items-center text-center group"
          >
            <div className="w-10 h-10 rounded-2xl bg-[#F7C8DC]/50 text-[#D66E9E] flex items-center justify-center mb-2 group-hover:scale-105 transition">
              <Users className="w-5 h-5" />
            </div>
            <p className="text-xs font-bold text-[#493642] group-hover:text-[#D66E9E] transition">Data Anggota</p>
            <p className="text-[10px] text-[#A18C98] mt-0.5">Tambah & kelola</p>
          </Link>

          {/* Akses Cepat 3: Atur Nabung Rp5.000/hari */}
          <Link
            to="/admin/savings-settings"
            className="p-3.5 rounded-2xl bg-[#FFF5F9] border border-[#F7C8DC] hover:border-[#E88BB5] hover:shadow-xs transition flex flex-col items-center text-center group"
          >
            <div className="w-10 h-10 rounded-2xl bg-[#79BFA0]/20 text-[#3B8263] flex items-center justify-center mb-2 group-hover:scale-105 transition">
              <Coins className="w-5 h-5" />
            </div>
            <p className="text-xs font-bold text-[#493642] group-hover:text-[#D66E9E] transition">Aturan Nabung</p>
            <p className="text-[10px] text-[#3B8263] font-semibold mt-0.5">
              {activeRule ? `${formatIDR(activeRule.deposit_amount)}/hari` : 'Rp5.000/hari'}
            </p>
          </Link>

          {/* Akses Cepat 4: Catat Pengeluaran */}
          <Link
            to="/admin/expenses"
            className="p-3.5 rounded-2xl bg-[#FFF5F9] border border-[#F7C8DC] hover:border-[#E88BB5] hover:shadow-xs transition flex flex-col items-center text-center group"
          >
            <div className="w-10 h-10 rounded-2xl bg-[#F3B96D]/20 text-[#9B6318] flex items-center justify-center mb-2 group-hover:scale-105 transition">
              <TrendingDown className="w-5 h-5" />
            </div>
            <p className="text-xs font-bold text-[#493642] group-hover:text-[#D66E9E] transition">Pengeluaran</p>
            <p className="text-[10px] text-[#A18C98] mt-0.5">Buku kas keluar</p>
          </Link>

          {/* Akses Cepat 5: Kirim Pengingat */}
          <Link
            to="/admin/notifications"
            className="p-3.5 rounded-2xl bg-[#FFF5F9] border border-[#F7C8DC] hover:border-[#E88BB5] hover:shadow-xs transition flex flex-col items-center text-center group"
          >
            <div className="w-10 h-10 rounded-2xl bg-[#E87886]/15 text-[#E87886] flex items-center justify-center mb-2 group-hover:scale-105 transition">
              <Bell className="w-5 h-5" />
            </div>
            <p className="text-xs font-bold text-[#493642] group-hover:text-[#D66E9E] transition">Pengingat</p>
            <p className="text-[10px] text-[#E87886] font-semibold mt-0.5">
              {unpaidMembers.length} perlu setoran
            </p>
          </Link>

          {/* Akses Cepat 6: Unduh Laporan */}
          <Link
            to="/admin/reports"
            className="p-3.5 rounded-2xl bg-[#FFF5F9] border border-[#F7C8DC] hover:border-[#E88BB5] hover:shadow-xs transition flex flex-col items-center text-center group"
          >
            <div className="w-10 h-10 rounded-2xl bg-[#79BFA0]/20 text-[#3B8263] flex items-center justify-center mb-2 group-hover:scale-105 transition">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <p className="text-xs font-bold text-[#493642] group-hover:text-[#D66E9E] transition">Laporan</p>
            <p className="text-[10px] text-[#A18C98] mt-0.5">Export Excel</p>
          </Link>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 📊 BAGIAN 2: STATISTIK TABUNGAN                                            */}
      {/* ========================================================================= */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-extrabold text-[#493642] flex items-center gap-2">
            <Wallet className="w-4 h-4 text-[#E88BB5]" />
            <span>Statistik Tabungan Bersama</span>
          </h3>
          <span className="text-xs text-[#A18C98]">Update otomatis Asia/Jakarta</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {/* 1. Tabungan Terkumpul */}
          <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70 soft-shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-[#A18C98]">Total Terkumpul</span>
              <div className="w-9 h-9 rounded-2xl bg-[#79BFA0]/15 text-[#3B8263] flex items-center justify-center">
                <Wallet className="w-4 h-4" />
              </div>
            </div>
            <p className="text-xl font-extrabold text-[#3B8263]">
              {formatIDR(stats?.total_collected ?? 0)}
            </p>
            <p className="text-[11px] text-[#A18C98] mt-1">{totalGroupProgress}% dari total target</p>
          </div>

          {/* 2. Target Tabungan */}
          <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70 soft-shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-[#A18C98]">Target / Anggota</span>
              <div className="w-9 h-9 rounded-2xl bg-[#E88BB5]/15 text-[#D66E9E] flex items-center justify-center">
                <Target className="w-4 h-4" />
              </div>
            </div>
            <p className="text-xl font-extrabold text-[#493642]">
              {formatIDR(stats?.target_per_member ?? 0)}
            </p>
            <p className="text-[11px] text-[#A18C98] mt-1">
              Grup: {formatIDR(stats?.total_group_target ?? 0)}
            </p>
          </div>

          {/* 3. Saldo Kas Bersih */}
          <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70 soft-shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-[#A18C98]">Saldo Kas Aktual</span>
              <div className="w-9 h-9 rounded-2xl bg-[#F7C8DC]/40 text-[#D66E9E] flex items-center justify-center">
                <BookOpen className="w-4 h-4" />
              </div>
            </div>
            <p className="text-xl font-extrabold text-[#D66E9E]">
              {formatIDR(stats?.cash_balance ?? 0)}
            </p>
            <p className="text-[11px] text-[#A18C98] mt-1">Uang pegangan saat ini</p>
          </div>

          {/* 4. Total Kekurangan */}
          <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70 soft-shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-[#A18C98]">Total Kekurangan</span>
              <div className="w-9 h-9 rounded-2xl bg-[#E87886]/15 text-[#E87886] flex items-center justify-center">
                <AlertCircle className="w-4 h-4" />
              </div>
            </div>
            <p className="text-xl font-extrabold text-[#E87886]">
              {formatIDR(totalShortageAmount)}
            </p>
            <p className="text-[11px] text-[#E87886] mt-1 font-semibold">
              {stats?.shortage_member_count ?? 0} anggota menunggak
            </p>
          </div>

          {/* 5. Total Pengeluaran */}
          <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70 soft-shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-[#A18C98]">Total Pengeluaran</span>
              <div className="w-9 h-9 rounded-2xl bg-[#F3B96D]/20 text-[#9B6318] flex items-center justify-center">
                <TrendingDown className="w-4 h-4" />
              </div>
            </div>
            <p className="text-xl font-extrabold text-[#493642]">
              {formatIDR(stats?.total_expenses ?? 0)}
            </p>
            <p className="text-[11px] text-[#A18C98] mt-1">Tiket, hotel, dsb</p>
          </div>

          {/* 6. Aturan Setoran Aktif */}
          <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70 soft-shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-[#A18C98]">Aturan Setoran</span>
              <div className="w-9 h-9 rounded-2xl bg-[#79BFA0]/15 text-[#3B8263] flex items-center justify-center">
                <Coins className="w-4 h-4" />
              </div>
            </div>
            <p className="text-base font-black text-[#493642] truncate">
              {activeRule ? formatIDR(activeRule.deposit_amount) : 'Rp5.000'}
            </p>
            <p className="text-[11px] text-[#79BFA0] font-bold mt-1">
              {activeRule ? getFrequencyLabel(activeRule.frequency) : 'Harian'} (Fleksibel)
            </p>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 👥 BAGIAN 3: DAFTAR NAMA-NAMA ANGGOTA TABUNGAN                             */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-3xl p-6 border border-[#F7C8DC]/70 soft-shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#FFF5F9] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-[#E88BB5]" />
              <h3 className="text-base font-extrabold text-[#493642]">
                Daftar Anggota Tabungan ({members.length} Orang)
              </h3>
            </div>
            <p className="text-xs text-[#A18C98] mt-0.5">
              Pantau siapa saja yang sudah menabung, kewajiban, dan kekurangan masing-masing anggota.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {/* Filter Buttons */}
            <div className="flex rounded-2xl bg-[#FFF5F9] p-1 border border-[#F7C8DC]">
              <button
                type="button"
                onClick={() => setMemberFilter('all')}
                className={`px-3 py-1 rounded-xl text-xs font-bold transition cursor-pointer ${
                  memberFilter === 'all'
                    ? 'bg-white text-[#D66E9E] shadow-2xs'
                    : 'text-[#A18C98] hover:text-[#493642]'
                }`}
              >
                Semua ({members.length})
              </button>
              <button
                type="button"
                onClick={() => setMemberFilter('shortage')}
                className={`px-3 py-1 rounded-xl text-xs font-bold transition cursor-pointer ${
                  memberFilter === 'shortage'
                    ? 'bg-white text-[#E87886] shadow-2xs'
                    : 'text-[#A18C98] hover:text-[#493642]'
                }`}
              >
                Kurang Setor ({unpaidMembers.length})
              </button>
              <button
                type="button"
                onClick={() => setMemberFilter('on_track')}
                className={`px-3 py-1 rounded-xl text-xs font-bold transition cursor-pointer ${
                  memberFilter === 'on_track'
                    ? 'bg-white text-[#3B8263] shadow-2xs'
                    : 'text-[#A18C98] hover:text-[#493642]'
                }`}
              >
                Lancar ({members.length - unpaidMembers.length})
              </button>
            </div>

            <Link
              to="/admin/members"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl pastel-gradient text-white text-xs font-bold shadow-2xs"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Tambah Anggota</span>
            </Link>
          </div>
        </div>

        {filteredMembers.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <Users className="w-10 h-10 text-[#F7C8DC] mx-auto" />
            <p className="text-sm font-bold text-[#493642]">
              {memberFilter === 'shortage'
                ? 'Tidak ada anggota yang menunggak setoran!'
                : 'Belum ada anggota terdaftar.'}
            </p>
            <p className="text-xs text-[#A18C98]">
              {memberFilter === 'shortage'
                ? 'Semua anggota menabung tepat waktu sesuai kesepakatan.'
                : 'Klik tombol Tambah Anggota untuk mendaftarkan teman-temanmu.'}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#F7C8DC] text-[11px] uppercase font-bold text-[#A18C98]">
                    <th className="pb-3">Nama Anggota</th>
                    <th className="pb-3 text-right">Sudah Dibayar</th>
                    <th className="pb-3 text-right">Kewajiban</th>
                    <th className="pb-3 text-right">Kekurangan</th>
                    <th className="pb-3 text-center">Progress</th>
                    <th className="pb-3">Status Setoran</th>
                    <th className="pb-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#FFF5F9]">
                  {filteredMembers.map((m) => {
                    const isShortage = Number(m.shortage) > 0
                    return (
                      <tr key={m.member_id} className="hover:bg-[#FFF5F9]/60 transition">
                        <td className="py-3.5">
                          <div className="flex items-center gap-3">
                            <Avatar src={m.avatar_url} name={m.full_name} size="md" />
                            <div>
                              <p className="font-extrabold text-[#493642] text-sm">{m.full_name}</p>
                              <div className="flex items-center gap-2 text-[11px] text-[#A18C98]">
                                <span>@{m.username || 'user'}</span>
                                {m.phone && (
                                  <span className="flex items-center gap-1 text-[#79BFA0]">
                                    <Phone className="w-3 h-3" />
                                    <span>{m.phone}</span>
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 text-right font-black text-sm text-[#3B8263]">
                          {formatIDR(m.total_paid)}
                        </td>
                        <td className="py-3.5 text-right text-xs font-semibold text-[#493642]">
                          {formatIDR(m.total_obligation)}
                        </td>
                        <td className="py-3.5 text-right">
                          <span
                            className={`font-black text-xs ${
                              isShortage ? 'text-[#E87886]' : 'text-[#79BFA0]'
                            }`}
                          >
                            {isShortage ? formatIDR(m.shortage) : 'Lunas ✓'}
                          </span>
                        </td>
                        <td className="py-3.5">
                          <div className="w-28 mx-auto space-y-1">
                            <div className="w-full h-2 rounded-full bg-[#FFF5F9] border border-[#F7C8DC]/60 overflow-hidden">
                              <div
                                className="h-full pastel-gradient rounded-full"
                                style={{ width: `${Math.min(100, m.progress_pct)}%` }}
                              />
                            </div>
                            <p className="text-[10px] text-center font-bold text-[#A18C98]">
                              {m.progress_pct}%
                            </p>
                          </div>
                        </td>
                        <td className="py-3.5">
                          <StatusBadge status={m.savings_status} />
                        </td>
                        <td className="py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Link
                              to={`/admin/record-payment?memberId=${m.member_id}`}
                              className="px-2.5 py-1 rounded-xl bg-[#FFF5F9] hover:bg-[#F7C8DC]/50 text-xs font-bold text-[#D66E9E] transition"
                            >
                              + Setoran
                            </Link>
                            <Link
                              to={`/admin/members/${m.member_id}`}
                              className="p-1 rounded-xl text-[#A18C98] hover:text-[#493642] transition"
                              title="Lihat Detail Profil"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View */}
            <div className="md:hidden space-y-3">
              {filteredMembers.map((m) => {
                const isShortage = Number(m.shortage) > 0
                return (
                  <div
                    key={m.member_id}
                    className="p-4 rounded-3xl bg-[#FFF5F9]/80 border border-[#F7C8DC] space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar src={m.avatar_url} name={m.full_name} size="md" />
                        <div className="min-w-0">
                          <p className="font-extrabold text-sm text-[#493642] truncate">{m.full_name}</p>
                          <p className="text-[11px] text-[#A18C98]">@{m.username || 'user'}</p>
                        </div>
                      </div>
                      <StatusBadge status={m.savings_status} />
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs bg-white p-3 rounded-2xl border border-[#F7C8DC]/50">
                      <div>
                        <p className="text-[10px] text-[#A18C98]">Sudah Dibayar</p>
                        <p className="font-extrabold text-[#3B8263]">{formatIDR(m.total_paid)}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-[#A18C98]">Kewajiban</p>
                        <p className="font-bold text-[#493642]">{formatIDR(m.total_obligation)}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-[#A18C98]">Kekurangan</p>
                        <p
                          className={`font-black ${
                            isShortage ? 'text-[#E87886]' : 'text-[#79BFA0]'
                          }`}
                        >
                          {isShortage ? formatIDR(m.shortage) : 'Lunas ✓'}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] font-bold text-[#A18C98]">
                        <span>Progress Menabung</span>
                        <span>{m.progress_pct}%</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-white overflow-hidden border border-[#F7C8DC]">
                        <div
                          className="h-full pastel-gradient rounded-full"
                          style={{ width: `${Math.min(100, m.progress_pct)}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <Link
                        to={`/admin/record-payment?memberId=${m.member_id}`}
                        className="px-3 py-1.5 rounded-xl pastel-gradient text-white text-xs font-bold shadow-2xs"
                      >
                        + Catat Setoran
                      </Link>
                      <Link
                        to={`/admin/members/${m.member_id}`}
                        className="px-3 py-1.5 rounded-xl bg-white border border-[#F7C8DC] text-xs font-bold text-[#493642]"
                      >
                        Detail
                      </Link>
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 📈 BAGIAN 4: GRAFIK TABUNGAN                                               */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70 soft-shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-extrabold text-[#493642]">
              Perkembangan Tabungan & Setoran Kumulatif
            </h3>
            <span className="text-[11px] font-bold text-[#79BFA0]">Realtime</span>
          </div>
          {periodChartData.length === 0 ? (
            <p className="text-xs text-[#A18C98] py-12 text-center">
              Belum ada transaksi completed untuk ditampilkan dalam grafik.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={periodChartData}>
                  <defs>
                    <linearGradient id="pinkArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#E88BB5" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#E88BB5" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F7C8DC" opacity={0.4} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#A18C98' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#A18C98' }} />
                  <Tooltip formatter={(v) => formatIDR(Number(v))} />
                  <Area
                    type="monotone"
                    dataKey="kumulatif"
                    name="Total Terkumpul"
                    stroke="#E88BB5"
                    strokeWidth={2.5}
                    fill="url(#pinkArea)"
                  />
                  <Area
                    type="monotone"
                    dataKey="harian"
                    name="Setoran Periode"
                    stroke="#79BFA0"
                    strokeWidth={2}
                    fill="none"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70 soft-shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-extrabold text-[#493642]">
              Perbandingan Pembayaran vs Kewajiban Anggota
            </h3>
            <span className="text-[11px] font-bold text-[#A18C98]">Top 10 Anggota</span>
          </div>
          {memberChartData.length === 0 ? (
            <p className="text-xs text-[#A18C98] py-12 text-center">
              Belum ada anggota di grup tabungan ini.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={memberChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F7C8DC" opacity={0.4} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#A18C98' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#A18C98' }} />
                  <Tooltip formatter={(v) => formatIDR(Number(v))} />
                  <Bar dataKey="dibayar" name="Total Dibayar" fill="#79BFA0" radius={[8, 8, 0, 0]} />
                  <Bar dataKey="kewajiban" name="Kewajiban" fill="#F7C8DC" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 📜 BAGIAN 5: TRANSAKSI TERBARU & LOG AKTIVITAS                              */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Transaksi Terbaru */}
        <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70 soft-shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[#E88BB5]" />
              <h3 className="text-sm font-extrabold text-[#493642]">Transaksi Terbaru</h3>
            </div>
            <Link
              to="/admin/transactions"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#D66E9E] hover:underline"
            >
              <span>Lihat Semua</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {recentTransactions.length === 0 ? (
            <p className="text-xs text-[#A18C98] py-8 text-center">Belum ada transaksi tercatat.</p>
          ) : (
            <div className="space-y-2.5">
              {recentTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="p-3.5 rounded-2xl bg-[#FFF5F9]/70 border border-[#F7C8DC]/50 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-[#493642] truncate">
                      {formatIDR(tx.amount)}
                    </p>
                    <p className="text-[11px] text-[#A18C98] truncate">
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

        {/* 2. Log Aktivitas Terbaru */}
        <div className="bg-white rounded-3xl p-5 border border-[#F7C8DC]/70 soft-shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <Clock className="w-4 h-4 text-[#D66E9E]" />
            <h3 className="text-sm font-extrabold text-[#493642]">Aktivitas Sistem Terbaru</h3>
          </div>
          {activities.length === 0 ? (
            <p className="text-xs text-[#A18C98] py-8 text-center">Belum ada aktivitas tercatat.</p>
          ) : (
            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {activities.slice(0, 8).map((act) => (
                <div
                  key={act.id}
                  className="p-3 rounded-2xl bg-[#FFF5F9]/70 border border-[#F7C8DC]/50 text-xs"
                >
                  <p className="font-bold text-[#493642]">{act.action.replace(/_/g, ' ')}</p>
                  <p className="text-[11px] text-[#A18C98] mt-0.5">
                    {formatDateID(act.created_at, true)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
