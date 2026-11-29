export function CardSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-white rounded-2xl p-5 border border-[#F7C8DC]/60 animate-pulse">
          <div className="h-3.5 w-24 bg-[#F7C8DC]/60 rounded-full mb-3" />
          <div className="h-7 w-36 bg-[#F7C8DC]/40 rounded-full mb-2" />
          <div className="h-3 w-20 bg-[#F7C8DC]/30 rounded-full" />
        </div>
      ))}
    </div>
  )
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="bg-white rounded-2xl p-5 border border-[#F7C8DC]/60 space-y-3 animate-pulse">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 py-2 border-b border-[#FFF5F9] last:border-none">
          <div className="w-9 h-9 rounded-full bg-[#F7C8DC]/60 shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-40 bg-[#F7C8DC]/50 rounded-full" />
            <div className="h-3 w-24 bg-[#F7C8DC]/30 rounded-full" />
          </div>
          <div className="h-6 w-20 bg-[#F7C8DC]/40 rounded-full" />
        </div>
      ))}
    </div>
  )
}
