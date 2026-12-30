import { t } from '@/i18n'

/** Full-screen request to turn the phone sideways. Sits above every screen while in portrait. */
export function RotatePrompt() {
  return (
    <div
      role="alert"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-[var(--bg)] p-8 text-center"
    >
      <span className="text-6xl" aria-hidden>
        ⟲
      </span>
      <p className="text-xl font-semibold">{t('rotate.prompt')}</p>
      <p className="opacity-70">{t('rotate.hint')}</p>
    </div>
  )
}
