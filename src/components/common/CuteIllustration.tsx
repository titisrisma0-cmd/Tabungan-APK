export function AppLogo({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 192 192" fill="none" className="shrink-0">
      <rect width="192" height="192" rx="48" fill="url(#logoGrad)" />
      <defs>
        <linearGradient id="logoGrad" x1="0" y1="0" x2="192" y2="192" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F7C8DC" />
          <stop offset="100%" stopColor="#E88BB5" />
        </linearGradient>
      </defs>
      <circle cx="96" cy="104" r="46" fill="#FFFFFF" />
      <ellipse cx="70" cy="66" rx="12" ry="15" transform="rotate(-20 70 66)" fill="#FFFFFF" />
      <ellipse cx="122" cy="66" rx="12" ry="15" transform="rotate(20 122 66)" fill="#FFFFFF" />
      <rect x="82" y="66" width="28" height="6" rx="3" fill="#E88BB5" />
      <circle cx="96" cy="48" r="13" fill="#F3B96D" stroke="#FFFFFF" strokeWidth="3" />
      <text x="96" y="52" textAnchor="middle" fontSize="11" fontWeight="bold" fill="#FFFFFF">
        Rp
      </text>
      <circle cx="78" cy="96" r="4.5" fill="#493642" />
      <circle cx="114" cy="96" r="4.5" fill="#493642" />
      <ellipse cx="96" cy="110" rx="15" ry="10" fill="#F7C8DC" />
      <circle cx="90" cy="110" r="2.5" fill="#E88BB5" />
      <circle cx="102" cy="110" r="2.5" fill="#E88BB5" />
      <ellipse cx="67" cy="106" rx="6" ry="3.5" fill="#F7C8DC" />
      <ellipse cx="125" cy="106" rx="6" ry="3.5" fill="#F7C8DC" />
    </svg>
  )
}

export function TravelSavingsIllustration({ className = 'w-56 h-56' }: { className?: string }) {
  return (
    <svg viewBox="0 0 280 240" fill="none" className={`${className} animate-float-slow`}>
      <circle cx="140" cy="122" r="96" fill="#FDEAF2" />
      <circle cx="62" cy="66" r="14" fill="#F7C8DC" opacity="0.6" />
      <circle cx="222" cy="176" r="10" fill="#F3B96D" opacity="0.45" />
      {/* Suitcase */}
      <rect x="82" y="96" width="116" height="86" rx="22" fill="#E88BB5" />
      <rect x="90" y="104" width="100" height="70" rx="16" fill="#FFFFFF" />
      <path d="M118 96V82C118 75.3726 123.373 70 130 70H150C156.627 70 162 75.3726 162 82V96" stroke="#D66E9E" strokeWidth="8" strokeLinecap="round" />
      {/* Cute face on suitcase */}
      <circle cx="122" cy="134" r="5" fill="#493642" />
      <circle cx="158" cy="134" r="5" fill="#493642" />
      <path d="M133 142C136 146 144 146 147 142" stroke="#E88BB5" strokeWidth="3.5" strokeLinecap="round" />
      <ellipse cx="110" cy="142" rx="7" ry="4" fill="#F7C8DC" />
      <ellipse cx="170" cy="142" rx="7" ry="4" fill="#F7C8DC" />
      {/* Floating Coins & Airplane */}
      <circle cx="72" cy="156" r="18" fill="#F3B96D" stroke="#FFFFFF" strokeWidth="4" />
      <text x="72" y="161" textAnchor="middle" fontSize="13" fontWeight="bold" fill="#FFFFFF">Rp</text>
      <circle cx="206" cy="78" r="16" fill="#79BFA0" stroke="#FFFFFF" strokeWidth="4" />
      <path d="M200 78L204 82L213 73" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
