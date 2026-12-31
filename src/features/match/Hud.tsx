import { BannerIcon, CoinIcon, HourglassIcon } from '@/components/HudIcons'
import { Chip, ChipButton } from '@/components/ui/Chip'
import type { HudSnapshot } from '@/game/engine/snapshot'
import { useReducedMotion } from '@/features/settings/settingsStore'
import { t } from '@/i18n'
import { MarchButton } from './MarchButton'
import type { MatchController } from './matchController'
import { Scoreboard } from './Scoreboard'
import { HeatGlow } from './Vignette'

interface HudProps {
  snapshot: HudSnapshot | null
  controller: MatchController
  onLeave: () => void
  /** Opens the pause menu. */
  onPause: () => void
}

/**
 * Match HUD. Reads a small snapshot a few times per second; it never touches per-frame data.
 * Sits at the screen edges so the warband stays visible: warbands left and the Tide timer top-left,
 * coin with pause and leave top-right, the March button bottom-right.
 * @param props - Latest snapshot, the match (for March) and the pause and leave handlers.
 */
export function Hud({ snapshot, controller, onLeave, onPause }: HudProps) {
  const reducedMotion = useReducedMotion()
  if (!snapshot) return null
  const tideValue = snapshot.secondsToTide > 0 ? `${Math.ceil(snapshot.secondsToTide)}s` : '!'
  const tideLabel = snapshot.secondsToTide > 0 ? t('hud.tideIn') : t('hud.tideMoving')

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between pt-[max(0.5rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))]">
      <HeatGlow active={snapshot.burning} reducedMotion={reducedMotion} />

      <div className="relative flex items-start justify-between gap-2 text-sm">
        <div className="flex gap-2">
          <Chip icon={<BannerIcon />} label={t('hud.warbandsLeft')} value={snapshot.warbandsLeft} />
          <Chip icon={<HourglassIcon />} label={tideLabel} value={tideValue} tone={snapshot.secondsToTide > 0 ? 'plain' : 'danger'} />
        </div>
        <div className="flex gap-2">
          <Chip icon={<CoinIcon />} label={t('hud.coin')} value={snapshot.coin} tone="gold" />
          <ChipButton onClick={onPause} aria-label={t('hud.pause')}>
            <span aria-hidden>II</span>
          </ChipButton>
          <ChipButton onClick={onLeave}>{t('hud.leave')}</ChipButton>
        </div>
      </div>

      <Scoreboard rows={snapshot.scoreboard} playerRank={snapshot.playerRank} />

      {snapshot.burning && (
        <p className="relative self-center rounded-lg bg-fire px-4 py-2 font-heading font-bold text-wood">{t('hud.burning')}</p>
      )}

      <div className="relative flex items-end justify-end gap-2">
        <MarchButton march={snapshot.march} controller={controller} />
      </div>
    </div>
  )
}
