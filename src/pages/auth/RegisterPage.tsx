import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { User, AtSign, Mail, Phone, Lock, UserPlus } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { isValidWhatsAppNumber } from '../../utils/format'
import { AppLogo } from '../../components/common/CuteIllustration'

const registerSchema = z
  .object({
    full_name: z.string().min(3, 'Nama lengkap minimal 3 karakter'),
    username: z
      .string()
      .min(3, 'Username minimal 3 karakter')
      .max(20, 'Username maksimal 20 karakter')
      .regex(/^[a-zA-Z0-9_]+$/, 'Username hanya boleh huruf, angka, dan underscore'),
    email: z.string().email('Format email tidak valid'),
    phone: z
      .string()
      .min(9, 'Nomor WhatsApp wajib diisi')
      .refine(isValidWhatsAppNumber, 'Format nomor WhatsApp tidak valid (contoh: 081234567890)'),
    password: z.string().min(6, 'Password minimal 6 karakter'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Konfirmasi password tidak cocok',
    path: ['confirmPassword'],
  })

type RegisterForm = z.infer<typeof registerSchema>

export function RegisterPage() {
  const { signUpWithEmail } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [submitting, setSubmitting] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
  })

  const onSubmit = async (values: RegisterForm) => {
    setSubmitting(true)
    const { error } = await signUpWithEmail({
      email: values.email,
      password: values.password,
      full_name: values.full_name,
      username: values.username,
      phone: values.phone,
    })
    setSubmitting(false)
    if (error) {
      showToast(error, 'error')
      return
    }
    showToast('Pendaftaran berhasil! Silakan cek email untuk verifikasi atau login.', 'success')
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-[#FFF5F9] flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white rounded-3xl soft-shadow border border-[#F7C8DC]/80 p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-5">
          <AppLogo size={38} />
          <div>
            <h1 className="text-xl font-extrabold text-[#493642]">Daftar Akun Anggota</h1>
            <p className="text-xs text-[#A18C98]">Tabungan-APK — Save Together, Travel Together.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-[#493642] mb-1">Nama Lengkap</label>
            <div className="relative">
              <User className="w-4 h-4 text-[#A18C98] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Contoh: Siti Rahmawati"
                {...register('full_name')}
                className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-[#F7C8DC] bg-[#FFF5F9]/50 text-sm focus:outline-none focus:ring-2 focus:ring-[#E88BB5]"
              />
            </div>
            {errors.full_name && <p className="text-xs text-[#E87886] mt-1">{errors.full_name.message}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#493642] mb-1">Username</label>
              <div className="relative">
                <AtSign className="w-4 h-4 text-[#A18C98] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="siti_rahma"
                  {...register('username')}
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-[#F7C8DC] bg-[#FFF5F9]/50 text-sm focus:outline-none focus:ring-2 focus:ring-[#E88BB5]"
                />
              </div>
              {errors.username && <p className="text-xs text-[#E87886] mt-1">{errors.username.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-bold text-[#493642] mb-1">Nomor WhatsApp *</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#A18C98] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  placeholder="081234567890"
                  {...register('phone')}
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-[#F7C8DC] bg-[#FFF5F9]/50 text-sm focus:outline-none focus:ring-2 focus:ring-[#E88BB5]"
                />
              </div>
              {errors.phone && <p className="text-xs text-[#E87886] mt-1">{errors.phone.message}</p>}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#493642] mb-1">Email</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#A18C98] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                placeholder="nama@email.com"
                {...register('email')}
                className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-[#F7C8DC] bg-[#FFF5F9]/50 text-sm focus:outline-none focus:ring-2 focus:ring-[#E88BB5]"
              />
            </div>
            {errors.email && <p className="text-xs text-[#E87886] mt-1">{errors.email.message}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#493642] mb-1">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#A18C98] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  placeholder="Minimal 6 karakter"
                  {...register('password')}
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-[#F7C8DC] bg-[#FFF5F9]/50 text-sm focus:outline-none focus:ring-2 focus:ring-[#E88BB5]"
                />
              </div>
              {errors.password && <p className="text-xs text-[#E87886] mt-1">{errors.password.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-bold text-[#493642] mb-1">Konfirmasi Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#A18C98] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  placeholder="Ulangi password"
                  {...register('confirmPassword')}
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-[#F7C8DC] bg-[#FFF5F9]/50 text-sm focus:outline-none focus:ring-2 focus:ring-[#E88BB5]"
                />
              </div>
              {errors.confirmPassword && (
                <p className="text-xs text-[#E87886] mt-1">{errors.confirmPassword.message}</p>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-2xl pastel-gradient text-white font-bold text-sm shadow-sm hover:opacity-95 transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 mt-2"
          >
            <UserPlus className="w-4 h-4" />
            <span>{submitting ? 'Mendaftarkan...' : 'Daftar Sekarang'}</span>
          </button>
        </form>

        <p className="text-center text-xs text-[#A18C98] mt-5">
          Sudah punya akun?{' '}
          <Link to="/login" className="font-bold text-[#D66E9E] hover:underline">
            Masuk di sini
          </Link>
        </p>
      </div>
    </div>
  )
}
