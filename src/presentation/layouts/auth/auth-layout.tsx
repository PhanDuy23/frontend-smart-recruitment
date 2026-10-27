import type { ReactNode } from 'react'

type AuthLayoutProps = {
  children: ReactNode
}

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="min-h-screen bg-[#FBF9F7] text-stone-900 font-sans flex flex-col justify-center items-center p-4 sm:p-6 select-none relative overflow-hidden">
      {/* Subtle warm ambient background glow */}
      <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-96 bg-gradient-to-b from-stone-200/50 via-stone-100/30 to-transparent blur-3xl" />

      {/* Centered clean card container */}
      <div className="relative z-10 w-full max-w-md">
        {children}
      </div>

      {/* Simple footer note */}
      <div className="mt-8 text-center text-xs text-stone-400 font-medium">
        Smart Recruitment System &copy; {new Date().getFullYear()}
      </div>
    </div>
  )
}
