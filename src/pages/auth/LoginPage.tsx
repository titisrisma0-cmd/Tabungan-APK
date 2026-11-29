import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Mail, Lock, LogIn, AlertCircle } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { isSupabaseConfigured } from '../../lib/supabase'
import { AppLogo, TravelSavingsIllustration } from '../../components/common/CuteIllustration'

const loginSchema = z.object({
  email: z.string().email('Format email tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter'),
})

type LoginForm = z.infer<typeof loginSchema>

export function LoginPage() {
  const { signInWithEmail, signInWithOAuth } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [submitting, setSubmitting] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  })

  const onSubmit = async (values: LoginForm) => {
    setSubmitting(true)
    const { error, role: userRole } = await signInWithEmail(values.email, values.password)
    setSubmitting(false)
    if (error) {
      showToast(error, 'error')
      return
    }
    showToast('Selamat datang kembali!', 'success')
    if (userRole === 'admin') {
      navigate('/admin/dashboard', { replace: true })
    } else {
      navigate('/member/home', { replace: true })
    }
  }

  const handleGoogleLogin = async () => {
    const { error } = await signInWithOAuth('google')
    if (error) {
      if (error.toLowerCase().includes('not enabled') || error.toLowerCase().includes('unsupported')) {
        showToast(
          'Login Google belum diaktifkan di Supabase Dashboard (Authentication → Sign In / Providers).',
          'error'
        )
      } else {
        showToast(`Login Google gagal: ${error}`, 'error')
      }
    }
  }

  return (
    <div className="min-h-screen bg-[#FFF5F9] flex items-center justify-center p-4">
      <div className="w-full max-w-4xl bg-white rounded-3xl soft-shadow border border-[#F7C8DC]/80 overflow-hidden grid grid-cols-1 md:grid-cols-2">
        {/* Left Illustration Panel */}
        <div className="pastel-gradient-soft p-8 flex flex-col items-center justify-center text-center border-b md:border-b-0 md:border-r border-[#F7C8DC]/60">
          <div className="flex items-center gap-2.5 mb-4">
            <AppLogo size={42} />
            <div className="text-left">
              <h1 className="text-xl font-extrabold text-[#493642]">Tabungan-APK</h1>
              <p className="text-xs font-semibold text-[#D66E9E]">Save Together, Travel Together.</p>
            </div>
          </div>
          <TravelSavingsIllustration className="w-52 h-48 my-2" />
          <p className="text-sm text-[#493642]/80 max-w-xs leading-relaxed">
            Kumpulkan tabungan liburan bersama sahabat dengan transparan, rapi, dan menyenangkan.
          </p>
        </div>

        {/* Right Form Panel */}
        <div className="p-6 sm:p-8 flex flex-col justify-center">
          <h2 className="text-2xl font-extrabold text-[#493642] mb-1">Masuk ke Akun</h2>
          <p className="text-sm text-[#A18C98] mb-5">Pantau target dan setoran tabunganmu.</p>

          {!isSupabaseConfigured && (
            <div className="mb-4 p-3 rounded-2xl bg-[#F3B96D]/15 border border-[#F3B96D]/40 flex items-start gap-2.5 text-xs text-[#493642]">
              <AlertCircle className="w-4 h-4 text-[#F3B96D] shrink-0 mt-0.5" />
              <span>
                Konfigurasi Supabase belum diisi. Salin <code>.env.example</code> menjadi{' '}
                <code>.env</code> dan isi <code>VITE_SUPABASE_URL</code> serta{' '}
                <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>.
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#493642] mb-1.5">Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#A18C98] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  placeholder="nama@email.com"
                  {...register('email')}
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-[#F7C8DC] bg-[#FFF5F9]/50 text-sm focus:outline-none focus:ring-2 focus:ring-[#E88BB5]"
                />
              </div>
              {errors.email && (
                <p className="text-xs text-[#E87886] mt-1">{errors.email.message}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-[#493642]">Password</label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-[#D66E9E] hover:underline"
                >
                  Lupa password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#A18C98] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  placeholder="••••••••"
                  {...register('password')}
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-[#F7C8DC] bg-[#FFF5F9]/50 text-sm focus:outline-none focus:ring-2 focus:ring-[#E88BB5]"
                />
              </div>
              {errors.password && (
                <p className="text-xs text-[#E87886] mt-1">{errors.password.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-2xl pastel-gradient text-white font-bold text-sm shadow-sm hover:opacity-95 transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" />
              <span>{submitting ? 'Sedang masuk...' : 'Masuk'}</span>
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-[#F7C8DC]" />
            <span className="text-xs font-semibold text-[#A18C98]">atau masuk dengan</span>
            <div className="h-px flex-1 bg-[#F7C8DC]" />
          </div>

          <button
            type="button"
            onClick={handleGoogleLogin}
            className="w-full py-2.5 px-4 rounded-2xl border border-[#F7C8DC] bg-white hover:bg-[#FFF5F9] text-xs font-bold text-[#493642] transition cursor-pointer flex items-center justify-center gap-2.5"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
              />
            </svg>
            <span>Masuk dengan Google</span>
          </button>

          <p className="text-center text-xs text-[#A18C98] mt-6">
            Belum punya akun?{' '}
            <Link to="/register" className="font-bold text-[#D66E9E] hover:underline">
              Daftar Anggota
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
