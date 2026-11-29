import { Link } from 'react-router-dom'
import { Sparkles, ArrowRight } from 'lucide-react'
import { AppLogo } from '../../components/common/CuteIllustration'

export function InviteAcceptPage() {
  return (
    <div className="min-h-screen bg-[#FFF5F9] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl soft-shadow border border-[#F7C8DC]/80 p-8 text-center">
        <div className="flex justify-center mb-4">
          <AppLogo size={54} />
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF5F9] border border-[#F7C8DC] text-xs font-bold text-[#D66E9E] mb-3">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Undangan Anggota</span>
        </div>
        <h1 className="text-2xl font-extrabold text-[#493642] mb-2">
          Selamat Datang di Tabungan-APK!
        </h1>
        <p className="text-sm text-[#A18C98] mb-6 leading-relaxed">
          Kamu telah diundang oleh admin untuk bergabung dalam tabungan liburan bersama. Atur password akunmu atau masuk untuk mulai memantau tabungan.
        </p>
        <div className="flex flex-col gap-2.5">
          <Link
            to="/reset-password"
            className="w-full py-3 rounded-2xl pastel-gradient text-white font-bold text-sm flex items-center justify-center gap-2"
          >
            <span>Atur Password Akun</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/login"
            className="w-full py-3 rounded-2xl border border-[#F7C8DC] text-[#493642] font-bold text-sm hover:bg-[#FFF5F9]"
          >
            Sudah Punya Password? Masuk
          </Link>
        </div>
      </div>
    </div>
  )
}
