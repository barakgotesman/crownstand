import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { Group } from 'three'
import { t } from '@/i18n'
import { FONTS, RADIUS, UI_COLORS } from '@/styles/tokens'
import { chestLabels, labelSignature, LABEL_SLOTS, type ChestLabel, type ChestLabelState } from './chestPrices'
import { PLAYER_ID, type MatchController } from './matchController'

/** Height above the ground where a label floats, just over a chest. */
const LABEL_HEIGHT = 2.1
/** Seconds one pulse of the "opening" label takes. */
const PULSE_MS = 700
/** Milliseconds of the short sideways shake when a chest turns out to be too dear. */
const SHAKE_MS = 360

/** Colors of each state: a gold chip when the player can pay, a red-tinted one when not. */
const STATE_STYLE: Record<ChestLabelState, { border: string; color: string; background: string; opacity: string }> = {
  affordable: { border: UI_COLORS.gold, color: UI_COLORS.gold, background: UI_COLORS.wood, opacity: '1' },
  opening: { border: UI_COLORS.sealEdge, color: UI_COLORS.wood, background: UI_COLORS.gold, opacity: '1' },
  short: { border: UI_COLORS.fire, color: UI_COLORS.parchment, background: UI_COLORS.sealEdge, opacity: '0.95' },
  full: { border: UI_COLORS.line, color: UI_COLORS.parchment, background: UI_COLORS.panel, opacity: '0.8' },
}

/** The words that go next to the price for each state. */
function noteFor(label: ChestLabel): string {
  switch (label.state) {
    case 'opening':
      return t('chest.opening')
    case 'short':
      return `${t('chest.short')} ${label.missing}`
    case 'full':
      return t('chest.full')
    case 'affordable':
      return ''
  }
}

interface Slot {
  group: Group | null
  pill: HTMLDivElement | null
  price: HTMLSpanElement | null
  note: HTMLSpanElement | null
  /** What the pill shows now, so an unchanged label is not rewritten. */
  signature: string
  pulse: Animation | null
}

/** The slot at an index, created empty the first time it is asked for. */
function slotAt(slots: Slot[], index: number): Slot {
  return (slots[index] ??= { group: null, pill: null, price: null, note: null, signature: '-', pulse: null })
}

/**
 * Price labels floating over the few chests nearest the player: a coin and the price, gold when
 * the player can pay and dim red with "Short by N" when not. When the player is in reach and can
 * pay, the label pulses "Opening...". A fixed pool of labels is reused every frame and written
 * straight to the page, so no React state changes while the match runs.
 * @param props - The running match.
 */
export function ChestLabels({ controller }: { controller: MatchController }) {
  const slots = useRef<Slot[]>([])
  const reducedMotion = useRef(window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  useFrame(() => {
    const labels = chestLabels(controller.state, PLAYER_ID)
    for (let i = 0; i < LABEL_SLOTS; i++) {
      const slot = slotAt(slots.current, i)
      const label = labels[i] ?? null
      const { group, pill, price, note } = slot
      if (!group || !pill || !price || !note) continue
      group.visible = label !== null
      if (!label) {
        if (slot.signature !== '') pill.style.display = 'none'
        slot.signature = ''
        slot.pulse?.cancel()
        slot.pulse = null
        continue
      }
      group.position.set(label.pos.x, LABEL_HEIGHT, label.pos.z)

      const signature = labelSignature(label)
      if (signature === slot.signature) continue
      slot.signature = signature
      const style = STATE_STYLE[label.state]
      pill.style.display = 'flex'
      pill.style.borderColor = style.border
      pill.style.color = style.color
      pill.style.background = style.background
      pill.style.opacity = style.opacity
      price.textContent = String(label.price)
      note.textContent = noteFor(label)
      note.style.display = label.state === 'affordable' ? 'none' : 'inline'

      slot.pulse?.cancel()
      slot.pulse = null
      // A chest that is too dear shakes once, like a refused latch.
      if (label.state === 'short' && !reducedMotion.current) {
        pill.animate(
          [{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }],
          { duration: SHAKE_MS },
        )
      }
      if (label.state === 'opening' && !reducedMotion.current) {
        slot.pulse = pill.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.14)' }, { transform: 'scale(1)' }], { duration: PULSE_MS, iterations: Infinity })
      }
    }
  })

  return (
    <>
      {Array.from({ length: LABEL_SLOTS }, (_, i) => (
        <group
          key={i}
          visible={false}
          ref={(group) => {
            slotAt(slots.current, i).group = group
          }}
        >
          <Html center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
            <div
              ref={(pill) => {
                slotAt(slots.current, i).pill = pill
              }}
              role="status"
              style={{
                display: 'none',
                alignItems: 'center',
                gap: 6,
                padding: '5px 12px',
                borderRadius: RADIUS.chip,
                border: '2px solid',
                fontFamily: FONTS.heading,
                fontWeight: 800,
                fontSize: 18,
                lineHeight: 1.1,
                whiteSpace: 'nowrap',
                boxShadow: '0 2px 0 rgba(0,0,0,0.45)',
              }}
            >
              <span aria-hidden style={{ width: 16, height: 16, borderRadius: '50%', background: UI_COLORS.gold, border: `2px solid ${UI_COLORS.sealEdge}`, flexShrink: 0 }} />
              <span
                ref={(el) => {
                  slotAt(slots.current, i).price = el
                }}
              />
              <span
                ref={(el) => {
                  slotAt(slots.current, i).note = el
                }}
                style={{ fontFamily: FONTS.body, fontWeight: 700, fontSize: 13 }}
              />
            </div>
          </Html>
        </group>
      ))}
    </>
  )
}
