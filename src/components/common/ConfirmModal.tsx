import { AlertTriangle, X } from 'lucide-react'

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = 'Ya, Lanjutkan',
  cancelLabel = 'Batal',
  variant = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  variant?: 'danger' | 'primary'
  loading?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#493642]/40 backdrop-blur-xs p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-6 shadow-xl border border-[#F7C8DC]">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                variant === 'danger' ? 'bg-[#E87886]/15 text-[#E87886]' : 'bg-[#F7C8DC]/40 text-[#E88BB5]'
              }`}
            >
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-[#493642]">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="text-[#A18C98] hover:text-[#493642] p-1 rounded-xl"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-[#A18C98] mb-6 leading-relaxed">{description}</p>

        <div className="flex flex-col-reverse sm:flex-row gap-2.5 sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2.5 rounded-xl border border-[#F7C8DC] text-sm font-semibold text-[#493642] hover:bg-[#FFF5F9] transition cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition cursor-pointer disabled:opacity-60 ${
              variant === 'danger'
                ? 'bg-[#E87886] hover:bg-[#d86472]'
                : 'bg-[#E88BB5] hover:bg-[#D66E9E]'
            }`}
          >
            {loading ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
