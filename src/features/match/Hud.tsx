import { SprintIcon } from '@/components/SprintIcon'
import { MATCH } from '@/game/config/match'
import type { HudSnapshot } from '@/game/engine/snapshot'
import { t } from '@/i18n'
import type { MatchController } from './matchController'
import { Scoreboard } from './Scoreboard'

interface HudProps {
  snapshot: HudSnapshot | null
  controller: MatchController
  onLeave: () => void
  /** Opens the pause menu. */
  onPause: () => void
}

/**
 * Match HUD. Reads a small snapshot a few times per second; it never touches per-frame data.
 * Sits at the screen edges so the warband stays visible.
 * The March button is a winged boot; the floor circle under the warband is its meter.
 * @param props - Latest snapshot, the match (for March) and the pause and leave handlers.
 */
export function Hud({ snapshot, controller, onLeave, onPause }: HudProps) {
  if (!snapshot) return null
  const canAfford = snapshot.coin >= snapshot.chestPrice
  // Out of breath: a march cannot start until the meter has recovered a little.
  const spent = snapshot.march < MATCH.marchResume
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
        <div className="flex gap-2">
          <button
            className="pointer-events-auto min-h-12 min-w-12 rounded-chip border-2 border-line bg-panel/90 px-3 font-heading font-bold"
            onClick={onPause}
            aria-label={t('hud.pause')}
          >
            <span aria-hidden>II</span>
          </button>
          <button
            className="pointer-events-auto min-h-12 min-w-12 rounded-chip border-2 border-line bg-panel/90 px-3 font-heading font-bold"
            onClick={onLeave}
          >
            {t('hud.leave')}
          </button>
        </div>
      </div>

      <Scoreboard rows={snapshot.scoreboard} />

      {snapshot.burning && (
        <p className="relative self-center rounded-lg bg-fire px-4 py-2 font-heading font-bold text-wood">{t('hud.burning')}</p>
      )}

      <div className="relative flex items-end justify-end gap-2">
        <button
          className="pointer-events-auto flex h-20 w-20 shrink-0 touch-none items-center justify-center self-end rounded-full border-[3px] border-seal-edge bg-seal text-seal-text shadow-[0_4px_0_var(--ui-seal-edge)] transition-[transform,box-shadow,opacity,filter] duration-(--motion-press) select-none active:translate-y-[3px] active:shadow-[0_1px_0_var(--ui-seal-edge)]"
          style={{ opacity: 0.45 + 0.55 * snapshot.march, filter: spent ? 'grayscale(0.7)' : undefined }}
          aria-label={t('hud.march')}
          aria-disabled={spent}
          onPointerDown={() => controller.setMarch(true)}
          onPointerUp={() => controller.setMarch(false)}
          onPointerLeave={() => controller.setMarch(false)}
          onPointerCancel={() => controller.setMarch(false)}
        >
          <SprintIcon className="h-10 w-10" />
        </button>
      </div>
    </div>
  )
}
