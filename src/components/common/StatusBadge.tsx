export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    'Target tercapai': 'bg-[#79BFA0]/15 text-[#3B8263] border-[#79BFA0]/30',
    'Sesuai jadwal': 'bg-[#79BFA0]/15 text-[#3B8263] border-[#79BFA0]/30',
    'Kurang setoran': 'bg-[#F3B96D]/20 text-[#9B6318] border-[#F3B96D]/40',
    'Belum membayar': 'bg-[#E87886]/15 text-[#B43C4C] border-[#E87886]/30',
    completed: 'bg-[#79BFA0]/15 text-[#3B8263] border-[#79BFA0]/30',
    cancelled: 'bg-[#E87886]/15 text-[#B43C4C] border-[#E87886]/30',
    active: 'bg-[#79BFA0]/15 text-[#3B8263] border-[#79BFA0]/30',
    inactive: 'bg-[#A18C98]/15 text-[#6D5A65] border-[#A18C98]/30',
    sent: 'bg-[#79BFA0]/15 text-[#3B8263] border-[#79BFA0]/30',
    simulated: 'bg-[#F3B96D]/20 text-[#9B6318] border-[#F3B96D]/40',
    failed: 'bg-[#E87886]/15 text-[#B43C4C] border-[#E87886]/30',
  }

  const labelMap: Record<string, string> = {
    completed: 'Berhasil',
    cancelled: 'Dibatalkan',
    active: 'Aktif',
    inactive: 'Nonaktif',
    sent: 'Terkirim',
    simulated: 'Simulasi',
    failed: 'Gagal',
  }

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${
        styles[status] || 'bg-[#F7C8DC]/40 text-[#493642] border-[#E88BB5]/30'
      }`}
    >
      {labelMap[status] || status}
    </span>
  )
}
