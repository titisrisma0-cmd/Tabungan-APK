import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Search,
  UserPlus,
  Edit3,
  Power,
  Eye,
  X,
  Upload,
  Mail,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { savingsService } from '../../services/savingsService'
import type { AdminMemberSummary } from '../../types/database'
import { formatIDR, isValidWhatsAppNumber, normalizeWhatsAppNumber } from '../../utils/format'
import { Avatar } from '../../components/common/Avatar'
import { StatusBadge } from '../../components/common/StatusBadge'
import { TableSkeleton } from '../../components/common/Skeleton'
import { EmptyState } from '../../components/common/EmptyState'
import { ConfirmModal } from '../../components/common/ConfirmModal'
import { Pagination } from '../../components/common/Pagination'

const inviteSchema = z.object({
  full_name: z.string().min(3, 'Nama lengkap minimal 3 karakter'),
  username: z.string().min(3, 'Username minimal 3 karakter').optional().or(z.literal('')),
  email: z.string().email('Email tidak valid'),
  phone: z.string().refine(isValidWhatsAppNumber, 'Nomor WhatsApp tidak valid'),
})

type InviteForm = z.infer<typeof inviteSchema>

const editSchema = z.object({
  full_name: z.string().min(3, 'Nama lengkap minimal 3 karakter'),
  username: z.string().min(3, 'Username minimal 3 karakter').optional().or(z.literal('')),
  phone: z.string().refine(isValidWhatsAppNumber, 'Nomor WhatsApp tidak valid'),
  status: z.enum(['active', 'inactive']),
})

type EditForm = z.infer<typeof editSchema>

export function AdminMembersPage() {
  const { activeGroup } = useAuth()
  const { showToast } = useToast()

  const [loading, setLoading] = useState(true)
  const [members, setMembers] = useState<AdminMemberSummary[]>([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive' | 'shortage'>('all')
  const [page, setPage] = useState(1)
  const pageSize = 10

  const [inviteOpen, setInviteOpen] = useState(false)
  const [inviteMode, setInviteMode] = useState<'invite' | 'existing'>('invite')
  const [existingEmail, setExistingEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [inviteErrorMsg, setInviteErrorMsg] = useState<string | null>(null)
  const [inviteLinkInfo, setInviteLinkInfo] = useState<{
    fullName: string
    phone: string
    link: string
  } | null>(null)

  const [editingMember, setEditingMember] = useState<AdminMemberSummary | null>(null)
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [toggleTarget, setToggleTarget] = useState<AdminMemberSummary | null>(null)

  const inviteForm = useForm<InviteForm>({
    resolver: zodResolver(inviteSchema),
  })

  const editForm = useForm<EditForm>({
    resolver: zodResolver(editSchema),
  })

  const loadMembers = useCallback(async () => {
    if (!activeGroup) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const data = await savingsService.getAllMembersSummary(activeGroup.id)
      setMembers(data)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat daftar anggota', 'error')
    } finally {
      setLoading(false)
    }
  }, [activeGroup, showToast])

  useEffect(() => {
    loadMembers()
  }, [loadMembers])

  const filtered = useMemo(() => {
    return members.filter((m) => {
      const q = search.toLowerCase().trim()
      const matchesSearch =
        !q ||
        m.full_name.toLowerCase().includes(q) ||
        (m.username && m.username.toLowerCase().includes(q)) ||
        (m.email && m.email.toLowerCase().includes(q)) ||
        (m.phone && m.phone.includes(q))

      const matchesFilter =
        statusFilter === 'all'
          ? true
          : statusFilter === 'shortage'
          ? m.shortage > 0 && m.member_status === 'active'
          : m.member_status === statusFilter

      return matchesSearch && matchesFilter
    })
  }, [members, search, statusFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize)

  const handleInviteSubmit = async (values: InviteForm) => {
    if (!activeGroup) return
    setSubmitting(true)
    setInviteErrorMsg(null)
    setInviteLinkInfo(null)
    try {
      const res = await savingsService.inviteMember({
        email: values.email,
        full_name: values.full_name,
        username: values.username || undefined,
        phone: values.phone,
        group_id: activeGroup.id,
      })
      showToast(res.message || 'Anggota berhasil ditambahkan!', 'success')
      await loadMembers()
      if (res.email_sent === false && res.action_link) {
        setInviteLinkInfo({
          fullName: values.full_name,
          phone: values.phone,
          link: res.action_link,
        })
        inviteForm.reset()
      } else {
        setInviteOpen(false)
        inviteForm.reset()
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengundang anggota'
      setInviteErrorMsg(msg)
      showToast(msg, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleAddExisting = async () => {
    if (!activeGroup || !existingEmail.trim()) return
    setSubmitting(true)
    try {
      await savingsService.addExistingUserToGroup(activeGroup.id, existingEmail)
      showToast('Anggota berhasil ditambahkan ke grup!', 'success')
      setInviteOpen(false)
      setExistingEmail('')
      await loadMembers()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menambahkan anggota', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const openEditModal = (m: AdminMemberSummary) => {
    setEditingMember(m)
    setAvatarFile(null)
    editForm.reset({
      full_name: m.full_name,
      username: m.username || '',
      phone: m.phone || '',
      status: m.member_status,
    })
  }

  const handleEditSubmit = async (values: EditForm) => {
    if (!editingMember || !activeGroup) return
    setSubmitting(true)
    try {
      let avatarUrl = editingMember.avatar_url
      if (avatarFile) {
        avatarUrl = await savingsService.uploadAvatar(editingMember.member_id, avatarFile)
      }
      await savingsService.updateMemberProfile(editingMember.member_id, {
        full_name: values.full_name,
        username: values.username || null,
        phone: values.phone,
        avatar_url: avatarUrl,
      })
      if (values.status !== editingMember.member_status) {
        await savingsService.updateGroupMemberStatus(
          activeGroup.id,
          editingMember.member_id,
          values.status
        )
      }
      showToast('Data anggota berhasil diperbarui!', 'success')
      setEditingMember(null)
      await loadMembers()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui anggota', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleToggleStatus = async () => {
    if (!toggleTarget || !activeGroup) return
    setSubmitting(true)
    try {
      const nextStatus = toggleTarget.member_status === 'active' ? 'inactive' : 'active'
      await savingsService.updateGroupMemberStatus(activeGroup.id, toggleTarget.member_id, nextStatus)
      showToast(
        `Status ${toggleTarget.full_name} diubah menjadi ${nextStatus === 'active' ? 'Aktif' : 'Nonaktif'}.`,
        'success'
      )
      setToggleTarget(null)
      await loadMembers()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengubah status anggota', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  if (!activeGroup) {
    return (
      <EmptyState
        title="Belum Ada Grup Tabungan"
        description="Buat grup tabungan terlebih dahulu di menu Pengaturan Tabungan."
      />
    )
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-[#F7C8DC]/70 soft-shadow-sm flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
        <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-[#A18C98] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder="Cari nama, username, WA..."
              className="w-full pl-10 pr-4 py-2 rounded-2xl border border-[#F7C8DC] bg-[#FFF5F9]/50 text-sm focus:outline-none focus:ring-2 focus:ring-[#E88BB5]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as typeof statusFilter)
              setPage(1)
            }}
            className="px-3.5 py-2 rounded-2xl border border-[#F7C8DC] bg-[#FFF5F9]/50 text-sm font-semibold text-[#493642] focus:outline-none focus:ring-2 focus:ring-[#E88BB5]"
          >
            <option value="all">Semua Status</option>
            <option value="active">Aktif</option>
            <option value="inactive">Nonaktif</option>
            <option value="shortage">Memiliki Kekurangan</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => setInviteOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl pastel-gradient text-white text-sm font-bold shadow-xs hover:opacity-95 transition cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          <span>Tambah / Undang Anggota</span>
        </button>
      </div>

      {/* Content */}
      {loading ? (
        <TableSkeleton rows={6} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Tidak Ada Anggota Ditemukan"
          description="Belum ada anggota yang sesuai dengan filter atau pencarianmu."
        />
      ) : (
        <div className="bg-white rounded-3xl p-4 sm:p-5 border border-[#F7C8DC]/70 soft-shadow-sm">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#F7C8DC] text-[11px] uppercase text-[#A18C98]">
                  <th className="pb-3 font-bold">Anggota</th>
                  <th className="pb-3 font-bold">WhatsApp</th>
                  <th className="pb-3 font-bold text-right">Tabungan</th>
                  <th className="pb-3 font-bold text-right">Kekurangan</th>
                  <th className="pb-3 font-bold">Status Akun</th>
                  <th className="pb-3 font-bold">Status Setoran</th>
                  <th className="pb-3 font-bold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FFF5F9]">
                {paginated.map((m) => (
                  <tr key={m.member_id} className="hover:bg-[#FFF5F9]/50">
                    <td className="py-3">
                      <div className="flex items-center gap-3">
                        <Avatar src={m.avatar_url} name={m.full_name} size="sm" />
                        <div>
                          <p className="font-bold text-[#493642] text-xs">{m.full_name}</p>
                          <p className="text-[11px] text-[#A18C98]">
                            @{m.username || '-'} • {m.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 text-xs text-[#493642]">{m.phone || '-'}</td>
                    <td className="py-3 text-right font-bold text-xs text-[#3B8263]">
                      {formatIDR(m.total_paid)}
                    </td>
                    <td className="py-3 text-right font-bold text-xs text-[#E87886]">
                      {formatIDR(m.shortage)}
                    </td>
                    <td className="py-3">
                      <StatusBadge status={m.member_status} />
                    </td>
                    <td className="py-3">
                      <StatusBadge status={m.savings_status} />
                    </td>
                    <td className="py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          to={`/admin/members/${m.member_id}`}
                          className="p-2 rounded-xl bg-[#FFF5F9] hover:bg-[#F7C8DC]/40 text-[#493642]"
                          title="Detail Anggota"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => openEditModal(m)}
                          className="p-2 rounded-xl bg-[#FFF5F9] hover:bg-[#F7C8DC]/40 text-[#D66E9E] cursor-pointer"
                          title="Edit Anggota"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setToggleTarget(m)}
                          className="p-2 rounded-xl bg-[#FFF5F9] hover:bg-[#E87886]/15 text-[#E87886] cursor-pointer"
                          title={m.member_status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}
                        >
                          <Power className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {paginated.map((m) => (
              <div
                key={m.member_id}
                className="p-4 rounded-2xl bg-[#FFF5F9]/70 border border-[#F7C8DC]/60 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar src={m.avatar_url} name={m.full_name} size="md" />
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-[#493642] truncate">{m.full_name}</p>
                      <p className="text-xs text-[#A18C98] truncate">{m.phone || m.email}</p>
                    </div>
                  </div>
                  <StatusBadge status={m.member_status} />
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs bg-white p-3 rounded-xl border border-[#F7C8DC]/40">
                  <div>
                    <p className="text-[#A18C98]">Total Tabungan</p>
                    <p className="font-bold text-[#3B8263]">{formatIDR(m.total_paid)}</p>
                  </div>
                  <div>
                    <p className="text-[#A18C98]">Kekurangan</p>
                    <p className="font-bold text-[#E87886]">{formatIDR(m.shortage)}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <StatusBadge status={m.savings_status} />
                  <div className="flex items-center gap-1.5">
                    <Link
                      to={`/admin/members/${m.member_id}`}
                      className="px-3 py-1.5 rounded-xl bg-white border border-[#F7C8DC] text-xs font-bold text-[#493642]"
                    >
                      Detail
                    </Link>
                    <button
                      type="button"
                      onClick={() => openEditModal(m)}
                      className="px-3 py-1.5 rounded-xl bg-white border border-[#F7C8DC] text-xs font-bold text-[#D66E9E]"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setToggleTarget(m)}
                      className="px-3 py-1.5 rounded-xl bg-white border border-[#E87886]/40 text-xs font-bold text-[#E87886]"
                    >
                      {m.member_status === 'active' ? 'Nonaktif' : 'Aktifkan'}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </div>
      )}

      {/* Invite / Add Member Modal */}
      {inviteOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#493642]/40 backdrop-blur-xs p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl p-6 shadow-xl border border-[#F7C8DC] max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-extrabold text-[#493642]">Tambah / Undang Anggota</h3>
              <button
                type="button"
                onClick={() => {
                  setInviteOpen(false)
                  setInviteErrorMsg(null)
                  setInviteLinkInfo(null)
                }}
                className="p-1.5 rounded-xl text-[#A18C98] hover:text-[#493642]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {inviteErrorMsg && (
              <div className="mb-3 p-3 rounded-2xl bg-[#E87886]/15 border border-[#E87886]/40 text-xs font-semibold text-[#E87886]">
                {inviteErrorMsg}
              </div>
            )}

            {inviteLinkInfo && (
              <div className="mb-4 p-4 rounded-2xl bg-[#79BFA0]/15 border border-[#79BFA0]/40 space-y-2.5 text-xs">
                <p className="font-extrabold text-[#3B8263]">
                  Akun {inviteLinkInfo.fullName} sudah dibuat & masuk grup!
                </p>
                <p className="text-[#493642]">
                  Karena batas email gratis Supabase aktif, kirim link ini ke WhatsApp temanmu agar ia bisa langsung atur password:
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(inviteLinkInfo.link)
                      showToast('Link aktivasi disalin!', 'success')
                    }}
                    className="px-3 py-2 rounded-xl bg-white border border-[#79BFA0]/50 font-bold text-[#3B8263] cursor-pointer"
                  >
                    Salin Link Aktivasi
                  </button>
                  <a
                    href={`https://wa.me/${normalizeWhatsAppNumber(inviteLinkInfo.phone).replace(/^\+/, '')}?text=${encodeURIComponent(
                      `Halo ${inviteLinkInfo.fullName}! Kamu sudah dimasukkan ke grup Tabungan-APK. Klik link ini untuk atur password akunmu: ${inviteLinkInfo.link}`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-2 rounded-xl pastel-gradient text-white font-bold"
                  >
                    Kirim ke WhatsApp
                  </a>
                </div>
              </div>
            )}

            <div className="flex gap-2 mb-4 p-1 bg-[#FFF5F9] rounded-2xl border border-[#F7C8DC]">
              <button
                type="button"
                onClick={() => setInviteMode('invite')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  inviteMode === 'invite' ? 'bg-white text-[#D66E9E] shadow-xs' : 'text-[#A18C98]'
                }`}
              >
                Kirim Undangan Email
              </button>
              <button
                type="button"
                onClick={() => setInviteMode('existing')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  inviteMode === 'existing' ? 'bg-white text-[#D66E9E] shadow-xs' : 'text-[#A18C98]'
                }`}
              >
                Tambah Akun Terdaftar
              </button>
            </div>

            {inviteMode === 'invite' ? (
              <form onSubmit={inviteForm.handleSubmit(handleInviteSubmit)} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-[#493642] mb-1">Nama Lengkap *</label>
                  <input
                    type="text"
                    {...inviteForm.register('full_name')}
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-sm"
                    placeholder="Nama anggota"
                  />
                  {inviteForm.formState.errors.full_name && (
                    <p className="text-xs text-[#E87886] mt-1">
                      {inviteForm.formState.errors.full_name.message}
                    </p>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#493642] mb-1">Username</label>
                    <input
                      type="text"
                      {...inviteForm.register('username')}
                      className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-sm"
                      placeholder="username_unik"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#493642] mb-1">Nomor WhatsApp *</label>
                    <input
                      type="tel"
                      {...inviteForm.register('phone')}
                      className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-sm"
                      placeholder="081234567890"
                    />
                    {inviteForm.formState.errors.phone && (
                      <p className="text-xs text-[#E87886] mt-1">
                        {inviteForm.formState.errors.phone.message}
                      </p>
                    )}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#493642] mb-1">Email *</label>
                  <input
                    type="email"
                    {...inviteForm.register('email')}
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-sm"
                    placeholder="teman@email.com"
                  />
                  {inviteForm.formState.errors.email && (
                    <p className="text-xs text-[#E87886] mt-1">
                      {inviteForm.formState.errors.email.message}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 rounded-2xl pastel-gradient text-white font-bold text-sm cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  <Mail className="w-4 h-4" />
                  <span>{submitting ? 'Mengirim Undangan...' : 'Kirim Undangan Anggota'}</span>
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                <p className="text-xs text-[#A18C98]">
                  Jika temanmu sudah mendaftar lewat halaman Register, masukkan emailnya untuk memasukkannya ke grup tabungan ini.
                </p>
                <input
                  type="email"
                  value={existingEmail}
                  onChange={(e) => setExistingEmail(e.target.value)}
                  placeholder="Email anggota yang sudah terdaftar"
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-sm"
                />
                <button
                  type="button"
                  onClick={handleAddExisting}
                  disabled={submitting}
                  className="w-full py-3 rounded-2xl pastel-gradient text-white font-bold text-sm cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Menambahkan...' : 'Tambahkan ke Grup'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Edit Member Modal */}
      {editingMember && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#493642]/40 backdrop-blur-xs p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl p-6 shadow-xl border border-[#F7C8DC] max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-extrabold text-[#493642]">Edit Data Anggota</h3>
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className="p-1.5 rounded-xl text-[#A18C98] hover:text-[#493642]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={editForm.handleSubmit(handleEditSubmit)} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-[#493642] mb-1">Foto Profil</label>
                <label className="flex items-center gap-3 p-3 rounded-2xl border border-dashed border-[#E88BB5] bg-[#FFF5F9]/60 cursor-pointer">
                  <Upload className="w-4 h-4 text-[#D66E9E]" />
                  <span className="text-xs font-semibold text-[#493642]">
                    {avatarFile ? avatarFile.name : 'Pilih foto profil baru (opsional)'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => setAvatarFile(e.target.files?.[0] ?? null)}
                  />
                </label>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#493642] mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  {...editForm.register('full_name')}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#493642] mb-1">Username</label>
                  <input
                    type="text"
                    {...editForm.register('username')}
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#493642] mb-1">Nomor WhatsApp</label>
                  <input
                    type="tel"
                    {...editForm.register('phone')}
                    className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#493642] mb-1">Status Keanggotaan</label>
                <select
                  {...editForm.register('status')}
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-sm bg-white"
                >
                  <option value="active">Aktif</option>
                  <option value="inactive">Nonaktif (riwayat tetap tersimpan)</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-2xl pastel-gradient text-white font-bold text-sm cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(toggleTarget)}
        title={
          toggleTarget?.member_status === 'active'
            ? 'Nonaktifkan Anggota?'
            : 'Aktifkan Kembali Anggota?'
        }
        description={
          toggleTarget?.member_status === 'active'
            ? `Anggota ${toggleTarget?.full_name} akan dinonaktifkan (soft delete). Seluruh riwayat transaksi tetap tersimpan aman.`
            : `Anggota ${toggleTarget?.full_name} akan diaktifkan kembali di grup tabungan.`
        }
        confirmLabel={toggleTarget?.member_status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}
        variant={toggleTarget?.member_status === 'active' ? 'danger' : 'primary'}
        loading={submitting}
        onConfirm={handleToggleStatus}
        onCancel={() => setToggleTarget(null)}
      />
    </div>
  )
}
