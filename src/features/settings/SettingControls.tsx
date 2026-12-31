import type { ReactNode } from 'react'

/** The wooden panel each group of settings sits in. */
export function SettingsPanel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-1 flex-col gap-3 rounded-panel border-[3px] border-line bg-panel/80 p-4 shadow-[0_4px_0_var(--ui-line)]">
      <h2 className="font-heading text-xl font-extrabold">{title}</h2>
      {children}
    </section>
  )
}

interface SliderProps {
  label: string
  /** Current value from 0 to 100. */
  value: number
  onChange: (value: number) => void
}

/** A labelled slider from 0 to 100 with a tall touch area. */
export function Slider({ label, value, onChange }: SliderProps) {
  return (
    <label className="flex min-h-12 items-center gap-3">
      <span className="w-32 shrink-0">{label}</span>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-12 min-w-0 flex-1 accent-gold"
      />
      <span className="w-12 text-right tabular-nums">{value}%</span>
    </label>
  )
}

interface ToggleProps {
  label: string
  hint?: string
  on: boolean
  onText: string
  offText: string
  onChange: (on: boolean) => void
}

/** An on/off switch as a large wooden lever: a track with a round knob that slides, 48 px tall. */
export function Toggle({ label, hint, on, onText, offText, onChange }: ToggleProps) {
  return (
    <button
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex min-h-12 w-full items-center justify-between gap-3 rounded-chip px-1 py-1 text-left"
    >
      <span className="flex flex-col">
        <span>{label}</span>
        {hint && <span className="text-xs opacity-70">{hint}</span>}
      </span>
      <span
        className={`relative flex h-10 w-24 shrink-0 items-center rounded-full border-[3px] px-2 font-heading text-xs font-bold ${on ? 'justify-start border-gold bg-gold text-wood' : 'justify-end border-line bg-wood text-parchment'}`}
      >
        {on ? onText : offText}
        <span
          aria-hidden
          className={`absolute top-1/2 h-7 w-7 -translate-y-1/2 rounded-full border-2 border-seal-edge bg-seal shadow-[0_2px_0_var(--ui-seal-edge)] transition-[left] duration-(--motion-press) ${on ? 'left-[calc(100%-2.25rem)]' : 'left-1'}`}
        />
      </span>
    </button>
  )
}

interface SegmentedProps<T extends string> {
  label: string
  value: T
  options: readonly { value: T; text: string }[]
  onChange: (value: T) => void
}

/** A row of exclusive choices, each a wooden token with a gold edge when chosen. */
export function Segmented<T extends string>({ label, value, options, onChange }: SegmentedProps<T>) {
  return (
    <div className="flex flex-col gap-2">
      <span id={`seg-${label}`}>{label}</span>
      <div className="flex gap-2" role="radiogroup" aria-labelledby={`seg-${label}`}>
        {options.map((option) => (
          <button
            key={option.value}
            role="radio"
            aria-checked={option.value === value}
            onClick={() => onChange(option.value)}
            className={`min-h-12 flex-1 rounded-chip border-2 px-3 py-2 font-heading text-sm font-bold ${option.value === value ? 'border-gold bg-panel' : 'border-line/40 bg-wood'}`}
          >
            {option.text}
          </button>
        ))}
      </div>
    </div>
  )
}
