import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Mail, ArrowLeft, Send } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../context/ToastContext'
import { AppLogo } from '../../components/common/CuteIllustration'

const schema = z.object({
  email: z.string().email('Format email tidak valid'),
})

export function ForgotPasswordPage() {
  const { showToast } = useToast()
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<{ email: string }>({ resolver: zodResolver(schema) })

  const onSubmit = async (values: { email: string }) => {
    setLoading(true)
    const { error } = await supabase.auth.resetPasswordForEmail(values.email, {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    setLoading(false)
    if (error) {
      showToast(error.message, 'error')
      return
    }
    setSent(true)
    showToast('Tautan reset password telah dikirim ke email kamu!', 'success')
  }

  return (
    <div className="min-h-screen bg-[#FFF5F9] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl soft-shadow border border-[#F7C8DC]/80 p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-5">
          <AppLogo size={38} />
          <div>
            <h1 className="text-xl font-extrabold text-[#493642]">Lupa Password</h1>
            <p className="text-xs text-[#A18C98]">Kami akan kirimkan tautan pemulihan ke emailmu.</p>
          </div>
        </div>

        {sent ? (
          <div className="p-4 rounded-2xl bg-[#79BFA0]/15 border border-[#79BFA0]/30 text-sm text-[#493642] mb-4">
            Silakan periksa kotak masuk atau folder spam email kamu dan klik tautan untuk mengatur password baru.
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#493642] mb-1.5">Email Terdaftar</label>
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

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-2xl pastel-gradient text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              <span>{loading ? 'Mengirim...' : 'Kirim Tautan Reset'}</span>
            </button>
          </form>
        )}

        <Link
          to="/login"
          className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-[#D66E9E] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali ke halaman masuk</span>
        </Link>
      </div>
    </div>
  )
}
