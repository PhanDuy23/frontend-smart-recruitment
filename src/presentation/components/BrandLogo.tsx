// Component hiển thị logo thương hiệu Smart Recruitment.
interface BrandLogoProps {
  className?: string
  size?: number | string
  color?: string
}

export function BrandLogo({
  className = '',
  size = 28,
  color = '#0D9488',
}: BrandLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Letter S */}
      <path
        d="M 27 21 C 27 15, 23 12, 18 12 C 13 12, 9 15, 9 21 C 9 29, 27 29, 27 39 C 27 47, 23 52, 18 52 C 13 52, 9 48, 9 43"
        stroke={color}
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Letter R Stem */}
      <line
        x1="35"
        y1="12"
        x2="35"
        y2="52"
        stroke={color}
        strokeWidth="5"
        strokeLinecap="round"
      />
      {/* Letter R Lens glass interior */}
      <circle cx="45" cy="22" r="7.5" fill="currentColor" fillOpacity="0.08" />
      {/* Letter R Lens rim */}
      <circle
        cx="45"
        cy="22"
        r="9.5"
        stroke={color}
        strokeWidth="4.5"
      />
      {/* Letter R Leg = Magnifier Handle */}
      <line
        x1="43"
        y1="30"
        x2="55"
        y2="52"
        stroke={color}
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  )
}

