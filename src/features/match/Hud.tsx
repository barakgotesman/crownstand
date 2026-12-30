import type { HudSnapshot } from '@/game/engine/snapshot'
import { t, type TextKey } from '@/i18n'
import type { MatchController } from './matchController'

interface HudProps {
  snapshot: HudSnapshot | null
  controller: MatchController
  onLeave: () => void
}

/**
 * Match HUD. Reads a small snapshot a few times per second; it never touches per-frame data.
 * Sits at the screen edges so the warband stays visible.
 * @param props - Latest snapshot, the match (for March) and the leave handler.
 */
export function Hud({ snapshot, controller, onLeave }: HudProps) {
  if (!snapshot) return null
  const canAfford = snapshot.coin >= snapshot.chestPrice
  const tideText =
    snapshot.secondsToTide > 0
      ? `${t('hud.tideIn')} ${Math.ceil(snapshot.secondsToTide)}s`
      : t('hud.tideMoving')

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between pt-[max(0.5rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))]">
      {snapshot.burning && (
        <div className="absolute inset-0 shadow-[inset_0_0_90px_20px_var(--ui-fire)]" aria-hidden />
      )}

      <div className="relative flex items-start justify-between gap-2 text-sm">
        <div className="rounded-chip border-2 border-line bg-panel/90 px-3 py-2">
          <div>
            {t('hud.warbandsLeft')}: <b>{snapshot.warbandsLeft}</b>
          </div>
          <div className="text-xs opacity-80">{tideText}</div>
        </div>
        <div className="rounded-chip border-2 border-line bg-panel/90 px-3 py-2 text-right">
          <div>
            {t('hud.coin')}: <b>{snapshot.coin}</b>
          </div>
          <div className={`text-xs ${canAfford ? 'text-gold' : 'opacity-80'}`}>
            {t('hud.nextChest')}: {snapshot.chestPrice}
          </div>
        </div>
        <button
          className="pointer-events-auto min-h-12 min-w-12 rounded-chip border-2 border-line bg-panel/90 px-3 font-heading font-bold"
          onClick={onLeave}
        >
          {t('hud.leave')}
        </button>
      </div>

      {snapshot.burning && (
        <p className="relative self-center rounded-lg bg-fire px-4 py-2 font-heading font-bold text-wood">{t('hud.burning')}</p>
      )}

      <div className="relative flex items-end justify-between gap-2">
        <ul className="mx-auto flex flex-wrap justify-center gap-1.5" aria-label="Warband">
          {snapshot.classes.map((c) => (
            <li key={c.classId} className="w-[4.75rem] rounded-chip border-2 border-line bg-panel/90 p-1.5 text-[11px]">
              <div className="flex justify-between">
                <span>{t(`class.${c.classId}` as TextKey)}</span>
                <b>
                  {c.knights > 0 ? '♛' : ''}×{c.count}
                </b>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded bg-white/20">
                <div className="h-full bg-safe" style={{ width: `${Math.round(c.health * 100)}%` }} />
              </div>
              <div className="mt-1 opacity-70">
                {t('hud.rank')} {c.rank}
              </div>
            </li>
          ))}
        </ul>
        <button
          className="pointer-events-auto h-20 w-20 shrink-0 self-end touch-none rounded-full border-[3px] border-seal-edge bg-seal font-heading font-extrabold text-seal-text shadow-[0_4px_0_var(--ui-seal-edge)] transition-[transform,box-shadow] duration-(--motion-press) select-none active:translate-y-[3px] active:shadow-[0_1px_0_var(--ui-seal-edge)]"
          style={{ opacity: 0.45 + 0.55 * snapshot.march }}
          onPointerDown={() => controller.setMarch(true)}
          onPointerUp={() => controller.setMarch(false)}
          onPointerLeave={() => controller.setMarch(false)}
          onPointerCancel={() => controller.setMarch(false)}
        >
          {t('hud.march')}
        </button>
      </div>
    </div>
  )
}
