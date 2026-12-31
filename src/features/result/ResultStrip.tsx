/** One figure of the strip: what it is, and its value. */
export interface Tally {
  label: string
  value: string
}

/**
 * One bordered parchment strip of tallies, each a small caption over a bold value, read left to
 * right like a line on a scroll.
 * @param props - The tallies to show, in order.
 * @returns A list styled as a parchment strip.
 */
export function ResultStrip({ tallies }: { tallies: readonly Tally[] }) {
  return (
    <dl className="flex divide-x-2 divide-wood/30 rounded-panel border-4 border-line bg-parchment py-2 text-wood shadow-[0_4px_0_var(--ui-line)]">
      {tallies.map((tally) => (
        <div key={tally.label} className="flex min-w-0 flex-1 flex-col items-center px-3 text-center">
          <dt className="text-[0.65rem] font-bold tracking-wide uppercase opacity-70">{tally.label}</dt>
          <dd className="max-w-full truncate font-heading text-xl font-extrabold">{tally.value}</dd>
        </div>
      ))}
    </dl>
  )
}
