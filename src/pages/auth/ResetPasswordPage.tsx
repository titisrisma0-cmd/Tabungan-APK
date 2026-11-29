import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Lock, CheckCircle2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../context/ToastContext'
import { AppLogo } from '../../components/common/CuteIllustration'

const schema = z
  .object({
    password: z.string().min(6, 'Password minimal 6 karakter'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Konfirmasi password tidak cocok',
    path: ['confirmPassword'],
  })

export function ResetPasswordPage() {
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<{ password: string; confirmPassword: string }>({
    resolver: zodResolver(schema),
  })

  const onSubmit = async (values: { password: string }) => {
    setLoading(true)
    const { error } = await supabase.auth.updateUser({ password: values.password })
    setLoading(false)
    if (error) {
      showToast(error.message, 'error')
      return
    }
    showToast('Password berhasil diperbarui! Silakan masuk.', 'success')
    navigate('/')
  }

  return (
    <div className="min-h-screen bg-[#FFF5F9] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl soft-shadow border border-[#F7C8DC]/80 p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-5">
          <AppLogo size={38} />
          <div>
            <h1 className="text-xl font-extrabold text-[#493642]">Atur Password Baru</h1>
            <p className="text-xs text-[#A18C98]">Buat password yang aman untuk akun Tabungan-APK kamu.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#493642] mb-1.5">Password Baru</label>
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
            <label className="block text-xs font-bold text-[#493642] mb-1.5">Konfirmasi Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#A18C98] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                placeholder="Ulangi password baru"
                {...register('confirmPassword')}
                className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-[#F7C8DC] bg-[#FFF5F9]/50 text-sm focus:outline-none focus:ring-2 focus:ring-[#E88BB5]"
              />
            </div>
            {errors.confirmPassword && (
              <p className="text-xs text-[#E87886] mt-1">{errors.confirmPassword.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-2xl pastel-gradient text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{loading ? 'Menyimpan...' : 'Simpan Password'}</span>
          </button>
        </form>
      </div>
    </div>
  )
}
