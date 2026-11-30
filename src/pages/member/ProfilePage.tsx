import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Camera, Save, Lock, Download, CheckCircle2, LogOut } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { usePWA } from '../../context/PWAContext'
import { useToast } from '../../context/ToastContext'
import { savingsService } from '../../services/savingsService'
import { supabase } from '../../lib/supabase'
import { isValidWhatsAppNumber } from '../../utils/format'
import { Avatar } from '../../components/common/Avatar'
import { PasswordInput } from '../../components/common/PasswordInput'
import { PushNotificationCard } from '../../components/pwa/PushNotificationCard'

const profileSchema = z.object({
  full_name: z.string().min(3, 'Nama minimal 3 karakter'),
  username: z.string().min(3, 'Username minimal 3 karakter').optional().or(z.literal('')),
  phone: z.string().refine(isValidWhatsAppNumber, 'Nomor WhatsApp tidak valid'),
})

type ProfileForm = z.infer<typeof profileSchema>

export function ProfilePage() {
  const { user, profile, refreshProfile, signOut } = useAuth()
  const { isInstalled, openInstallModal } = usePWA()
  const { showToast } = useToast()
  const navigate = useNavigate()

  const [savingProfile, setSavingProfile] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
  })

  useEffect(() => {
    if (profile) {
      reset({
        full_name: profile.full_name,
        username: profile.username || '',
        phone: profile.phone || '',
      })
    }
  }, [profile, reset])

  const handleAvatarChange = async (file: File | undefined) => {
    if (!file || !user) return
    setUploadingAvatar(true)
    try {
      const publicUrl = await savingsService.uploadAvatar(user.id, file)
      await savingsService.updateMemberProfile(user.id, { avatar_url: publicUrl })
      await refreshProfile()
      showToast('Foto profil berhasil diperbarui!', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengunggah foto profil', 'error')
    } finally {
      setUploadingAvatar(false)
    }
  }

  const onSaveProfile = async (values: ProfileForm) => {
    if (!user) return
    setSavingProfile(true)
    try {
      await savingsService.updateMemberProfile(user.id, {
        full_name: values.full_name,
        username: values.username || null,
        phone: values.phone,
      })
      await refreshProfile()
      showToast('Profil berhasil diperbarui!', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui profil', 'error')
    } finally {
      setSavingProfile(false)
    }
  }

  const handleChangePassword = async () => {
    if (newPassword.length < 6) {
      showToast('Password baru minimal 6 karakter', 'error')
      return
    }
    setSavingPassword(true)
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    setSavingPassword(false)
    if (error) {
      showToast(error.message, 'error')
      return
    }
    setNewPassword('')
    showToast('Password berhasil diganti!', 'success')
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Avatar & Info */}
      <div className="bg-white rounded-3xl p-6 border border-[#F7C8DC]/70 soft-shadow-sm flex flex-col sm:flex-row items-center gap-5">
        <div className="relative">
          <Avatar src={profile?.avatar_url} name={profile?.full_name || user?.email} size="xl" />
          <label className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full pastel-gradient text-white flex items-center justify-center shadow-md cursor-pointer">
            <Camera className="w-4 h-4" />
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={uploadingAvatar}
              onChange={(e) => handleAvatarChange(e.target.files?.[0])}
            />
          </label>
        </div>
        <div className="text-center sm:text-left">
          <h2 className="text-lg font-extrabold text-[#493642]">{profile?.full_name || 'Pengguna'}</h2>
          <p className="text-xs text-[#A18C98]">{user?.email}</p>
          {uploadingAvatar && <p className="text-xs text-[#D66E9E] mt-1">Mengunggah foto...</p>}
        </div>
      </div>

      {/* Edit Profile Form */}
      <div className="bg-white rounded-3xl p-6 border border-[#F7C8DC]/70 soft-shadow-sm">
        <h3 className="text-base font-extrabold text-[#493642] mb-4">Informasi Pribadi</h3>
        <form onSubmit={handleSubmit(onSaveProfile)} className="space-y-4">
          <div>
            <label className="block text-xs font-bold mb-1">Nama Lengkap</label>
            <input
              type="text"
              {...register('full_name')}
              className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-sm"
            />
            {errors.full_name && <p className="text-xs text-[#E87886] mt-1">{errors.full_name.message}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">Username</label>
              <input
                type="text"
                {...register('username')}
                className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Nomor WhatsApp</label>
              <input
                type="tel"
                {...register('phone')}
                className="w-full px-3.5 py-2.5 rounded-2xl border border-[#F7C8DC] text-sm"
              />
              {errors.phone && <p className="text-xs text-[#E87886] mt-1">{errors.phone.message}</p>}
            </div>
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="px-6 py-2.5 rounded-2xl pastel-gradient text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{savingProfile ? 'Menyimpan...' : 'Simpan Profil'}</span>
          </button>
        </form>
      </div>

      {/* Change Password */}
      <div className="bg-white rounded-3xl p-6 border border-[#F7C8DC]/70 soft-shadow-sm space-y-4">
        <h3 className="text-base font-extrabold text-[#493642] flex items-center gap-2">
          <Lock className="w-4 h-4 text-[#E88BB5]" />
          <span>Ganti Password</span>
        </h3>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <PasswordInput
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Password baru (minimal 6 karakter)"
            />
          </div>
          <button
            type="button"
            onClick={handleChangePassword}
            disabled={savingPassword}
            className="px-5 py-2.5 rounded-2xl bg-[#FFF5F9] border border-[#F7C8DC] text-sm font-bold text-[#D66E9E] cursor-pointer disabled:opacity-60"
          >
            {savingPassword ? 'Memperbarui...' : 'Ubah Password'}
          </button>
        </div>
      </div>

      {/* Push Notification Settings */}
      <PushNotificationCard />

      {/* Install PWA Card */}
      <div className="bg-white rounded-3xl p-5 border border-[#F4DCE7] soft-shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-extrabold text-[#493642]">Pasang Aplikasi di HP (PWA)</h3>
          <p className="text-xs text-[#A18C98] mt-0.5">
            {isInstalled
              ? 'Aplikasi sudah terpasang di perangkat kamu.'
              : 'Tambahkan Tabungan-APK ke layar utama Android, iPhone, atau komputer.'}
          </p>
        </div>
        {isInstalled ? (
          <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#79BFA0]/15 text-[#3B8263] text-xs font-bold w-fit">
            <CheckCircle2 className="w-4 h-4" />
            <span>Terpasang</span>
          </span>
        ) : (
          <button
            type="button"
            onClick={openInstallModal}
            className="px-4 py-2.5 rounded-2xl pastel-gradient text-white text-xs font-bold shadow-xs hover:opacity-95 transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Install / Panduan</span>
          </button>
        )}
      </div>

      {/* Logout Button (Penting untuk HP) */}
      <button
        type="button"
        onClick={async () => {
          await signOut()
          navigate('/login', { replace: true })
        }}
        className="w-full py-3.5 rounded-2xl bg-[#E87886]/15 hover:bg-[#E87886]/25 border border-[#E87886]/30 text-[#E87886] text-sm font-extrabold transition flex items-center justify-center gap-2 cursor-pointer"
      >
        <LogOut className="w-4 h-4" />
        <span>Keluar dari Akun</span>
      </button>
    </div>
  )
}
