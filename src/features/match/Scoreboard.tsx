import type { ScoreRow } from '@/game/engine/scoreboard'
import { t } from '@/i18n'
import { WARBAND_COLORS } from '@/styles/tokens'

/**
 * Scoreboard: the three strongest warbands by power, so the player can see who to beat or avoid.
 * The player's own line is highlighted, and is added below the top three when they are not in it,
 * with their true place. Sits under the top-left stats and never takes touches.
 * @param props - Rows from the HUD snapshot, in rank order.
 */
export function Scoreboard({ rows }: { rows: readonly ScoreRow[] }) {
  if (rows.length === 0) return null
  return (
    <aside
      aria-label={t('hud.scoreboard')}
      className="absolute top-[4.75rem] left-[max(0.75rem,env(safe-area-inset-left))] w-48 rounded-chip border-2 border-line bg-panel/90 p-2 text-xs"
    >
      <h2 className="mb-1 font-heading text-xs font-bold tracking-wide uppercase opacity-80">{t('hud.scoreboard')}</h2>
      <ol className="flex flex-col gap-1">
        {rows.map((row) => (
          <li
            key={row.warbandId}
            className={`flex items-center gap-2 rounded-chip px-1.5 py-0.5 ${row.isPlayer ? 'border border-gold bg-wood' : ''}`}
          >
            <span className="w-4 font-heading font-bold">{row.rank}</span>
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
