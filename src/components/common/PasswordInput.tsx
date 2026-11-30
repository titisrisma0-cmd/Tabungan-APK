import React, { useState } from 'react'
import { Eye, EyeOff, Lock } from 'lucide-react'

interface PasswordInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  showLeftIcon?: boolean
}

export const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  ({ className = '', showLeftIcon = true, ...props }, ref) => {
    const [visible, setVisible] = useState(false)

    return (
      <div className="relative">
        {showLeftIcon && (
          <Lock className="w-4 h-4 text-[#A18C98] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        )}
        <input
          ref={ref}
          type={visible ? 'text' : 'password'}
          className={`w-full ${showLeftIcon ? 'pl-10' : 'pl-3.5'} pr-10 py-2.5 rounded-2xl border border-[#F7C8DC] bg-[#FFF5F9]/50 text-sm focus:outline-none focus:ring-2 focus:ring-[#E88BB5] ${className}`}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[#A18C98] hover:text-[#D66E9E] transition cursor-pointer"
          aria-label={visible ? 'Sembunyikan password' : 'Lihat password'}
          title={visible ? 'Sembunyikan password' : 'Lihat password'}
        >
          {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
    )
  }
)

PasswordInput.displayName = 'PasswordInput'
