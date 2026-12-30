import type { ReactNode } from 'react'

interface ScreenFrameProps {
  title: string
  children?: ReactNode
}

/**
 * Shared full-screen layout for the simple menu screens. Respects safe areas.
 * @param props - Heading text and screen content.
 */
export function ScreenFrame({ title, children }: ScreenFrameProps) {
  return (
    <main className="flex h-full flex-col items-center justify-center gap-6 p-4 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <h1 className="text-3xl font-bold">{title}</h1>
      {children}
    </main>
  )
}
