import type { ReactNode } from 'react'

interface ScreenFrameProps {
  title: string
  children?: ReactNode
}

/**
 * Shared full-screen layout for the simple menu screens, tuned for a short landscape screen. Respects safe areas.
 * @param props - Heading text and screen content.
 */
export function ScreenFrame({ title, children }: ScreenFrameProps) {
  return (
    <main className="flex h-full flex-col items-center justify-center gap-4 overflow-y-auto p-4 pt-[max(1rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]">
      <h1 className="font-heading text-3xl font-extrabold tracking-wide [@media(max-height:500px)]:text-2xl">{title}</h1>
      {children}
    </main>
  )
}
