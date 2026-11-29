export function Avatar({
  src,
  name,
  size = 'md',
}: {
  src?: string | null
  name?: string | null
  size?: 'sm' | 'md' | 'lg' | 'xl'
}) {
  const sizeClass =
    size === 'sm'
      ? 'w-8 h-8 text-xs'
      : size === 'lg'
      ? 'w-14 h-14 text-lg'
      : size === 'xl'
      ? 'w-20 h-20 text-2xl'
      : 'w-10 h-10 text-sm'

  const initials = (name || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')

  if (src) {
    return (
      <img
        src={src}
        alt={name || 'Avatar'}
        className={`${sizeClass} rounded-full object-cover border-2 border-[#F7C8DC] shrink-0 bg-[#FFF5F9]`}
      />
    )
  }

  return (
    <div
      className={`${sizeClass} rounded-full pastel-gradient text-white font-bold flex items-center justify-center border-2 border-white shadow-sm shrink-0`}
    >
      {initials || 'U'}
    </div>
  )
}
