import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { Group } from 'three'
import { FONTS, TOON, UI_COLORS } from '@/styles/tokens'
import { PLAYER_ID, type MatchController } from './matchController'
import { BADGE_SHIELDS, NAME_SLOTS, nearbyWarbandNames, type WarbandName } from './warbandNames'

/** Height above the ground of a tag: just over the wooden bases, so it reads as "under" the team. */
const TAG_HEIGHT = 0.1
/** How far toward the viewer the tag sits, so it falls below the figures on screen. */
const TAG_DEPTH = 2.2

interface Slot {
  group: Group | null
  name: HTMLSpanElement | null
  shield: SVGPathElement | null
  count: SVGTextElement | null
  disc: SVGCircleElement | null
  cross: SVGGElement | null
}

/** The slot at an index, created empty the first time it is asked for. */
function slotAt(slots: Slot[], index: number): Slot {
  return (slots[index] ??= { group: null, name: null, shield: null, count: null, disc: null, cross: null })
}

/** Writes a badge's shield, colors, emblem and count into a slot, touching the page only where something changed. */
function writeBadge(slot: Slot, entry: WarbandName): void {
  const { shield, count, disc, cross, name } = slot
  if (!shield || !count || !disc || !cross || !name) return
  const { badge } = entry
  const outline = BADGE_SHIELDS[badge.shield] ?? ''
  if (shield.getAttribute('d') !== outline) shield.setAttribute('d', outline)
  if (shield.getAttribute('fill') !== badge.color) shield.setAttribute('fill', badge.color)
  if (count.getAttribute('fill') !== badge.ink) {
    count.setAttribute('fill', badge.ink)
    disc.setAttribute('fill', badge.ink)
    cross.setAttribute('fill', badge.ink)
  }
  const text = String(entry.count)
  if (count.textContent !== text) count.textContent = text
  disc.style.display = badge.emblem === 0 ? '' : 'none'
  cross.style.display = badge.emblem === 1 ? '' : 'none'
  if (name.textContent !== entry.name) name.textContent = entry.name
}

/**
 * Names of the rival warbands near the player, floating under each one. A fixed pool of tags is
 * reused every frame and written straight to the page, so no React state changes while the match runs.
 * @param props - The running match.
 */
export function WarbandNameTags({ controller }: { controller: MatchController }) {
  const slots = useRef<Slot[]>([])

  useFrame(() => {
    const names = nearbyWarbandNames(controller.state, PLAYER_ID)
    for (let i = 0; i < NAME_SLOTS; i++) {
      const slot = slotAt(slots.current, i)
      if (!slot.group) continue
      const entry = names[i]
      slot.group.visible = entry !== undefined
      if (!entry) continue
      slot.group.position.set(entry.pos.x, TAG_HEIGHT, entry.pos.z + TAG_DEPTH)
      writeBadge(slot, entry)
    }
  })

  return (
    <>
      {Array.from({ length: NAME_SLOTS }, (_, i) => (
        <group
          key={i}
          visible={false}
          ref={(group) => {
            slotAt(slots.current, i).group = group
          }}
        >
          <Html center zIndexRange={[15, 0]} style={{ pointerEvents: 'none' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '2px 10px 2px 4px',
                borderRadius: 999,
                background: UI_COLORS.panel,
                border: `2px solid ${UI_COLORS.line}`,
                color: UI_COLORS.parchment,
                fontFamily: FONTS.heading,
                fontWeight: 800,
                fontSize: 12,
                lineHeight: 1.2,
                whiteSpace: 'nowrap',
                boxShadow: '0 2px 0 rgba(0,0,0,0.45)',
              }}
            >
              <svg width={24} height={28} viewBox="0 0 24 28" aria-hidden="true" style={{ flex: 'none' }}>
                <path
                  ref={(shield) => {
                    slotAt(slots.current, i).shield = shield
                  }}
                  stroke={TOON.ink}
                  strokeWidth={2}
                  strokeLinejoin="round"
                />
                <circle
                  ref={(disc) => {
                    slotAt(slots.current, i).disc = disc
                  }}
                  cx={12}
                  cy={7.5}
                  r={2.4}
                />
                <g
                  ref={(cross) => {
                    slotAt(slots.current, i).cross = cross
                  }}
                >
                  <rect x={9.5} y={6.5} width={5} height={2} />
                  <rect x={11} y={5} width={2} height={5} />
                </g>
                <text
                  ref={(count) => {
                    slotAt(slots.current, i).count = count
                  }}
                  x={12}
                  y={20}
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={800}
                  fontFamily={FONTS.heading}
                />
              </svg>
              <span
                ref={(name) => {
                  slotAt(slots.current, i).name = name
                }}
              />
            </div>
          </Html>
        </group>
      ))}
    </>
  )
}
