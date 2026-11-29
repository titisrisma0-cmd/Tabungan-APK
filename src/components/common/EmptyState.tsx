import React from 'react'
import { Sparkles } from 'lucide-react'

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: React.ReactNode
}) {
  return (
    <div className="bg-white rounded-3xl border border-[#F7C8DC]/70 p-8 text-center soft-shadow-sm flex flex-col items-center justify-center">
      <div className="w-14 h-14 rounded-2xl bg-[#FFF5F9] border border-[#F7C8DC] flex items-center justify-center mb-4">
        <Sparkles className="w-7 h-7 text-[#E88BB5]" />
      </div>
      <h3 className="text-base font-bold text-[#493642] mb-1">{title}</h3>
      <p className="text-sm text-[#A18C98] max-w-sm mb-4">{description}</p>
      {action}
    </div>
  )
}
