import { useScreenStore } from '@/app/screenStore'
import { t } from '@/i18n'

/**
 * A small round wax seal with a cog that opens Settings. It sits in the corner of the main menu,
 * at least 48 px wide so it is easy to hit.
 */
export function SettingsSeal() {
  const go = useScreenStore((s) => s.go)
  return (
    <button
      aria-label={t('settings.title')}
      onClick={() => go('settings')}
      className="absolute top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] z-20 grid h-12 w-12 place-items-center rounded-full border-[3px] border-seal-edge bg-seal text-seal-text shadow-[0_4px_0_var(--ui-seal-edge)] transition-[transform,box-shadow] duration-(--motion-press) ease-out active:translate-y-[3px] active:shadow-[0_1px_0_var(--ui-seal-edge)]"
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <circle cx="12" cy="12" r="3.2" />
        <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" />
      </svg>
    </button>
  )
}
