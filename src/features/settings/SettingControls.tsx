import type { ReactNode } from 'react'

/** The wooden panel each group of settings sits in. */
export function SettingsPanel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-1 flex-col gap-3 rounded-panel border-2 border-line/50 bg-panel/70 p-4">
      <h2 className="font-heading text-lg font-extrabold">{title}</h2>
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

/** An on/off switch as a wide wooden token, easy to hit with a thumb. */
export function Toggle({ label, hint, on, onText, offText, onChange }: ToggleProps) {
  return (
    <button
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-chip border-2 px-3 py-2 text-left ${on ? 'border-gold bg-panel' : 'border-line/40 bg-wood'}`}
    >
      <span className="flex flex-col">
        <span>{label}</span>
        {hint && <span className="text-xs opacity-70">{hint}</span>}
      </span>
      <span className={`rounded-full px-3 py-1 font-heading text-sm font-bold ${on ? 'bg-gold text-wood' : 'bg-wood text-parchment'}`}>{on ? onText : offText}</span>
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
