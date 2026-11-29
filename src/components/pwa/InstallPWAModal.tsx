import { X, Download, Share, PlusSquare, Smartphone, CheckCircle2, Monitor } from 'lucide-react'
import { usePWA } from '../../context/PWAContext'
import { AppLogo } from '../common/CuteIllustration'

export function InstallPWAModal() {
  const {
    installModalOpen,
    closeInstallModal,
    isInstalled,
    platform,
    canPromptInstall,
    promptInstall,
  } = usePWA()

  if (!installModalOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 bg-[#493642]/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-pwa-title"
    >
      <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-[#F4DCE7] soft-shadow p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <AppLogo size={44} />
            <div>
              <h3 id="install-pwa-title" className="text-base font-extrabold text-[#493642]">
                Pasang Tabungan-APK
              </h3>
              <p className="text-xs text-[#A18C98]">
                Akses lebih cepat seperti aplikasi asli di HP
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeInstallModal}
            className="p-2 rounded-xl bg-[#FFF5F9] text-[#493642] hover:bg-[#F7C8DC]/40 transition cursor-pointer"
            aria-label="Tutup panduan instalasi"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isInstalled ? (
          <div className="p-4 rounded-2xl bg-[#79BFA0]/15 border border-[#79BFA0]/40 flex items-center gap-3">
            <CheckCircle2 className="w-6 h-6 text-[#3B8263] shrink-0" />
            <div>
              <p className="text-sm font-extrabold text-[#3B8263]">Sudah Terpasang!</p>
              <p className="text-xs text-[#493642]">
                Kamu sedang menjalankan Tabungan-APK dalam mode aplikasi standalone.
              </p>
            </div>
          </div>
        ) : platform === 'ios' ? (
          <div className="space-y-3">
            <div className="p-3.5 rounded-2xl bg-[#FFF5F9] border border-[#F4DCE7] text-xs text-[#493642]">
              <p className="font-bold text-[#D66E9E] mb-1">Panduan Khusus iPhone / iPad (Safari)</p>
              <p className="text-[#A18C98]">
                Apple iOS tidak mendukung tombol instalasi otomatis, ikuti 4 langkah mudah berikut:
              </p>
            </div>

            <ol className="space-y-2.5 text-xs text-[#493642]">
              <li className="flex items-start gap-3 p-3 rounded-2xl bg-[#FFF5F9]/60 border border-[#F4DCE7]">
                <span className="w-6 h-6 rounded-full pastel-gradient text-white font-extrabold flex items-center justify-center shrink-0">
                  1
                </span>
                <div>
                  <p className="font-bold">Pastikan dibuka lewat browser Safari</p>
                  <p className="text-[#A18C98]">Salin alamat web ini ke Safari jika membukanya dari WhatsApp/Instagram.</p>
                </div>
              </li>
              <li className="flex items-start gap-3 p-3 rounded-2xl bg-[#FFF5F9]/60 border border-[#F4DCE7]">
                <span className="w-6 h-6 rounded-full pastel-gradient text-white font-extrabold flex items-center justify-center shrink-0">
                  2
                </span>
                <div className="flex-1">
                  <p className="font-bold flex items-center gap-1.5">
                    <span>Tekan ikon Share</span>
                    <Share className="w-3.5 h-3.5 text-[#D66E9E]" />
                  </p>
                  <p className="text-[#A18C98]">Ikon kotak dengan panah menghadap ke atas di bar bagian bawah Safari.</p>
                </div>
              </li>
              <li className="flex items-start gap-3 p-3 rounded-2xl bg-[#FFF5F9]/60 border border-[#F4DCE7]">
                <span className="w-6 h-6 rounded-full pastel-gradient text-white font-extrabold flex items-center justify-center shrink-0">
                  3
                </span>
                <div className="flex-1">
                  <p className="font-bold flex items-center gap-1.5">
                    <span>Pilih &ldquo;Add to Home Screen&rdquo;</span>
                    <PlusSquare className="w-3.5 h-3.5 text-[#D66E9E]" />
                  </p>
                  <p className="text-[#A18C98]">Atau &ldquo;Tambah ke Layar Utama&rdquo; pada menu yang muncul.</p>
                </div>
              </li>
              <li className="flex items-start gap-3 p-3 rounded-2xl bg-[#FFF5F9]/60 border border-[#F4DCE7]">
                <span className="w-6 h-6 rounded-full pastel-gradient text-white font-extrabold flex items-center justify-center shrink-0">
                  4
                </span>
                <div>
                  <p className="font-bold">Tekan &ldquo;Add / Tambah&rdquo;</p>
                  <p className="text-[#A18C98]">Ikon celengan pink Tabungan akan langsung muncul di layar utama iPhone kamu!</p>
                </div>
              </li>
            </ol>
          </div>
        ) : (
          <div className="space-y-4">
            {canPromptInstall ? (
              <div className="space-y-3">
                <div className="p-4 rounded-2xl bg-[#FFF5F9] border border-[#F4DCE7] flex items-center gap-3">
                  {platform === 'android' ? (
                    <Smartphone className="w-6 h-6 text-[#D66E9E] shrink-0" />
                  ) : (
                    <Monitor className="w-6 h-6 text-[#D66E9E] shrink-0" />
                  )}
                  <p className="text-xs text-[#493642]">
                    Browser kamu mendukung instalasi langsung. Klik tombol di bawah untuk memasang Tabungan-APK ke layar utama.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => promptInstall()}
                  className="w-full py-3 rounded-2xl pastel-gradient text-white font-bold text-sm shadow-sm hover:opacity-95 transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Install Aplikasi</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5 text-xs text-[#493642]">
                <div className="p-3.5 rounded-2xl bg-[#FFF5F9] border border-[#F4DCE7]">
                  <p className="font-bold text-[#D66E9E] mb-1">
                    {platform === 'android' ? 'Cara Install di Android (Chrome)' : 'Cara Install di Komputer / Laptop'}
                  </p>
                  <p className="text-[#A18C98]">
                    Jika pop-up otomatis belum muncul, kamu tetap bisa memasangnya lewat menu browser:
                  </p>
                </div>
                <ol className="space-y-2 list-decimal list-inside p-3.5 rounded-2xl bg-[#FFF5F9]/60 border border-[#F4DCE7]">
                  <li>
                    Buka menu browser (ikon titik tiga <strong>⋮</strong> di pojok kanan atas Chrome/Edge).
                  </li>
                  <li>
                    Pilih <strong>&ldquo;Install Aplikasi&rdquo;</strong> atau <strong>&ldquo;Tambahkan ke Layar Utama&rdquo;</strong>.
                  </li>
                  <li>
                    Konfirmasi dengan menekan <strong>Install</strong>.
                  </li>
                </ol>
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={closeInstallModal}
          className="w-full py-2.5 rounded-2xl border border-[#F4DCE7] text-xs font-bold text-[#A18C98] hover:bg-[#FFF5F9] transition cursor-pointer"
        >
          Tutup
        </button>
      </div>
    </div>
  )
}
