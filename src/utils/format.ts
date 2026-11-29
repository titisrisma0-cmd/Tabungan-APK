export function formatIDR(amount: number | null | undefined): string {
  const num = Number(amount ?? 0)
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number.isNaN(num) ? 0 : num)
}

export function formatNumberID(amount: number | null | undefined): string {
  const num = Number(amount ?? 0)
  return new Intl.NumberFormat('id-ID').format(Number.isNaN(num) ? 0 : num)
}

export function todayJakartaISO(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

export function formatDateID(dateStr: string | null | undefined, withTime = false): string {
  if (!dateStr) return '-'
  const date = new Date(dateStr.length === 10 ? `${dateStr}T00:00:00+07:00` : dateStr)
  if (Number.isNaN(date.getTime())) return dateStr
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(date)
}

export function normalizeWhatsAppNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  if (digits.startsWith('0')) return '62' + digits.slice(1)
  if (digits.startsWith('62')) return digits
  return '62' + digits
}

export function isValidWhatsAppNumber(phone: string): boolean {
  const digits = phone.replace(/\D/g, '')
  return /^(08|628|\+628)\d{7,13}$/.test(phone.replace(/[\s-]/g, '')) || (digits.length >= 9 && digits.length <= 15)
}

export function getFrequencyLabel(freq: string): string {
  switch (freq) {
    case 'daily':
      return 'Harian'
    case 'weekly':
      return 'Mingguan'
    case 'monthly':
      return 'Bulanan'
    case 'custom':
      return 'Jadwal Khusus'
    default:
      return freq
  }
}

export function getPaymentMethodLabel(method: string): string {
  switch (method) {
    case 'transfer':
      return 'Transfer Bank'
    case 'cash':
      return 'Tunai'
    case 'ewallet':
      return 'E-Wallet'
    case 'qris':
      return 'QRIS'
    default:
      return method
  }
}

export function getErrorMessage(err: unknown, fallback = 'Terjadi kesalahan'): string {
  if (err instanceof Error) return err.message
  if (typeof err === 'object' && err !== null && 'message' in err) {
    const msg = (err as { message?: unknown }).message
    if (typeof msg === 'string' && msg.trim()) return msg
  }
  if (typeof err === 'string' && err.trim()) return err
  return fallback
}
