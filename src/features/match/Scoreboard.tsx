import type { ScoreRow } from '@/game/engine/scoreboard'
import { format, t } from '@/i18n'
import { WARBAND_COLORS } from '@/styles/tokens'
import { ordinalSuffix } from './place'

interface ScoreboardProps {
  /** The three strongest warbands, in rank order. */
  rows: readonly ScoreRow[]
  /** The player's own place by power, shown as a big numeral even when outside the top three. */
  playerRank: number
}

/**
 * Standing: our own place as one big outlined numeral, with the three strongest warbands in a
 * short list under it so the player can see who to beat or avoid. Sits under the top-left chips
 * and never takes touches.
 * @param props - Top rows and the player's own place from the HUD snapshot.
 */
export function Scoreboard({ rows, playerRank }: ScoreboardProps) {
  if (rows.length === 0) return null
  return (
    <aside
      aria-label={t('hud.scoreboard')}
      className="absolute top-[5.25rem] left-[max(0.75rem,env(safe-area-inset-left))] flex w-44 flex-col gap-1"
    >
      <p
        className="flex items-baseline gap-1 font-heading font-extrabold text-gold [paint-order:stroke_fill] [-webkit-text-stroke:5px_var(--ui-wood)] [text-shadow:0_3px_0_var(--ui-wood)]"
        aria-label={format('hud.place', { place: `${playerRank}${ordinalSuffix(playerRank)}` })}
      >
        <span className="text-6xl leading-none tabular-nums" aria-hidden>
          {playerRank}
        </span>
        <span className="text-xl" aria-hidden>
          {ordinalSuffix(playerRank)}
        </span>
      </p>
      <ol className="flex flex-col gap-0.5 rounded-chip border border-gold/70 bg-wood/85 p-1.5 text-xs">
        {rows.map((row) => (
          <li
            key={row.warbandId}
            className={`flex items-center gap-2 rounded-chip px-1.5 py-0.5 ${row.isPlayer ? 'border border-gold bg-panel' : ''}`}
          >
            <span className="w-3 font-heading font-bold">{row.rank}</span>
            <span
              className="h-3 w-3 shrink-0 rounded-full border border-parchment/70"
              style={{ backgroundColor: WARBAND_COLORS[row.warbandId % WARBAND_COLORS.length] }}
              aria-hidden
            />
            <span className="min-w-0 flex-1 truncate">{row.isPlayer ? t('hud.you') : row.name}</span>
            <b className="text-gold">{row.power}</b>
          </li>
        ))}
      </ol>
    </aside>
  )
}
