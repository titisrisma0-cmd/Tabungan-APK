import { AppLogo } from './CuteIllustration'

interface SplashScreenProps {
  message?: string
}

export function SplashScreen({ message }: SplashScreenProps) {
  return (
    <div className="min-h-screen bg-[#FFF5F9] flex flex-col items-center justify-center p-6 text-center select-none animate-fadeIn">
      <div className="relative mb-5">
        <div className="w-24 h-24 rounded-[28px] pastel-gradient p-1 soft-shadow flex items-center justify-center animate-float">
          <div className="w-full h-full rounded-[24px] bg-white/95 flex items-center justify-center">
            <AppLogo size={68} />
          </div>
        </div>
        <span className="absolute -top-2 -right-2 px-2 py-0.5 rounded-full bg-[#F3B96D] text-white text-[10px] font-extrabold shadow-xs">
          Rp
        </span>
      </div>

      <h1 className="text-2xl font-black text-[#493642] tracking-tight">Tabungan</h1>
      <p className="text-xs font-semibold text-[#D66E9E] mt-1 max-w-xs">
        &ldquo;Sedikit demi sedikit, liburan jadi dekat.&rdquo;
      </p>

      <div className="mt-8 flex flex-col items-center gap-2">
        <div className="w-8 h-8 rounded-full border-[3px] border-[#F7C8DC] border-t-[#E88BB5] animate-spin" />
        {message && <p className="text-xs font-bold text-[#A18C98]">{message}</p>}
      </div>
    </div>
  )
}
