import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { Group } from 'three'
import { FONTS, UI_COLORS } from '@/styles/tokens'
import { PLAYER_ID, type MatchController } from './matchController'
import { NAME_SLOTS, nearbyWarbandNames } from './warbandNames'

/** Height above the ground of a tag: just over the wooden bases, so it reads as "under" the team. */
const TAG_HEIGHT = 0.1
/** How far toward the viewer the tag sits, so it falls below the figures on screen. */
const TAG_DEPTH = 2.2

interface Slot {
  group: Group | null
  tag: HTMLDivElement | null
}

/** The slot at an index, created empty the first time it is asked for. */
function slotAt(slots: Slot[], index: number): Slot {
  return (slots[index] ??= { group: null, tag: null })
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
      const { group, tag } = slotAt(slots.current, i)
      if (!group || !tag) continue
      const entry = names[i]
      group.visible = entry !== undefined
      if (!entry) continue
      group.position.set(entry.pos.x, TAG_HEIGHT, entry.pos.z + TAG_DEPTH)
      if (tag.textContent !== entry.name) tag.textContent = entry.name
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
              ref={(tag) => {
                slotAt(slots.current, i).tag = tag
              }}
              style={{
                padding: '2px 10px',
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
            />
          </Html>
        </group>
      ))}
    </>
  )
}
