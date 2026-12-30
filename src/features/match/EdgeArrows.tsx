import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { Vector3 } from 'three'
import { useReducedMotion } from '@/features/settings/settingsStore'
import { t } from '@/i18n'
import { UI_COLORS, WARBAND_COLORS } from '@/styles/tokens'
import { arrowElements } from './arrowElements'
import { directionToSafety, MAX_RIVAL_ARROWS, nearbyRivals, placeAtEdge } from './arrowPlacement'
import { PLAYER_ID, type MatchController } from './matchController'

/** Space kept between an arrow and the screen edge, in pixels; roomy enough to clear the HUD corners. */
const MARGIN = 56
/** Height above the ground that projected points aim for, about chest height on a figure. */
const AIM_HEIGHT = 1
/** How far the safe-ground arrow sits from the middle of the screen, as a share of the short side. */
const SAFE_RING = 0.3
/** How far ahead of the warband the safe-ground direction is sampled, in world units. */
const SAFE_LOOK = 10
const PULSE_MS = 600
const SHADOW = 'drop-shadow(0 2px 0 rgba(0,0,0,0.5))'

/** An arrow glyph pointing right, drawn in the wrapper's text color with a dark outline for contrast. */
function ArrowGlyph({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden>
      <path d="M4 4 L28 16 L4 28 L11 16 Z" fill="currentColor" stroke={UI_COLORS.wood} strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  )
}

/**
 * The page markup of the edge arrows: a few rival arrows and the safe-ground arrow with its label,
 * all hidden until the driver places them. Mount it above the canvas; it never takes touches.
 */
export function EdgeArrowsLayer() {
  useEffect(
    () => () => {
      arrowElements.rivals.length = 0
      arrowElements.safe = null
      arrowElements.safeArrow = null
    },
    [],
  )

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {Array.from({ length: MAX_RIVAL_ARROWS }, (_, i) => (
        <div
          key={i}
          ref={(el) => {
            arrowElements.rivals[i] = el
          }}
          style={{ position: 'absolute', display: 'none', filter: SHADOW }}
        >
          <ArrowGlyph size={30} />
        </div>
      ))}
      <div
        ref={(el) => {
          arrowElements.safe = el
        }}
        style={{ position: 'absolute', display: 'none', flexDirection: 'column', alignItems: 'center', gap: 2, translate: '-50% -50%', color: UI_COLORS.fire, filter: SHADOW }}
      >
        <div
          ref={(el) => {
            arrowElements.safeArrow = el
          }}
        >
          <ArrowGlyph size={54} />
        </div>
        <span style={{ font: '700 13px var(--typeface-heading)', color: UI_COLORS.parchment, textShadow: '0 1px 2px #000' }}>{t('arrow.safety')}</span>
      </div>
    </div>
  )
}

const point = new Vector3()
const camSpace = new Vector3()
const ahead = new Vector3()

/**
 * Moves the edge arrows every frame from inside the canvas, where the camera is: one arrow for each
 * of the nearest rival warbands that is off screen, in the warband's color, and a big pulsing arrow
 * toward safe ground whenever the player's warband stands outside the Tide. Positions are written
 * straight to the page, so no React state changes while the match runs.
 * @param props - The running match.
 */
export function EdgeArrows({ controller }: { controller: MatchController }) {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const pulse = useRef<Animation | null>(null)
  const reducedMotion = useReducedMotion()

  // Stop the pulse when motion is reduced, and when the arrows go away.
  useEffect(() => {
    if (reducedMotion) {
      pulse.current?.cancel()
      pulse.current = null
    }
    return () => pulse.current?.cancel()
  }, [reducedMotion])

  useFrame(() => {
    const { state } = controller
    const w = size.width
    const h = size.height
    const aspect = w / h
    const limitX = 1 - (2 * MARGIN) / w
    const limitY = 1 - (2 * MARGIN) / h
    const nearby = nearbyRivals(state, PLAYER_ID)

    for (let i = 0; i < MAX_RIVAL_ARROWS; i++) {
      const el = arrowElements.rivals[i]
      if (!el) continue
      const rival = nearby[i]
      let placement = null
      if (rival) {
        point.set(rival.pos.x, AIM_HEIGHT, rival.pos.z)
        const behind = camSpace.copy(point).applyMatrix4(camera.matrixWorldInverse).z > 0
        point.project(camera)
        placement = placeAtEdge(point.x, point.y, behind, aspect, limitX, limitY)
      }
      if (!rival || !placement) {
        el.style.display = 'none'
        continue
      }
      el.style.display = 'block'
      el.style.color = WARBAND_COLORS[rival.warbandId % WARBAND_COLORS.length] ?? '#ffffff'
      el.style.left = `${placement.x * w}px`
      el.style.top = `${placement.y * h}px`
      el.style.transform = `translate(-50%, -50%) rotate(${placement.angle}rad)`
    }

    const wrapper = arrowElements.safe
    const arrow = arrowElements.safeArrow
    if (!wrapper || !arrow) return
    const direction = directionToSafety(state, PLAYER_ID)
    const player = state.warbands[PLAYER_ID]
    if (!direction || !player) {
      wrapper.style.display = 'none'
      pulse.current?.cancel()
      pulse.current = null
      return
    }
    // Point the way on screen by projecting the warband and a spot toward safety.
    point.set(player.leader.x, 0, player.leader.z).project(camera)
    ahead.set(player.leader.x + direction.x * SAFE_LOOK, 0, player.leader.z + direction.z * SAFE_LOOK).project(camera)
    const angle = Math.atan2(-(ahead.y - point.y), (ahead.x - point.x) * aspect)
    const ring = SAFE_RING * Math.min(w, h)
    wrapper.style.display = 'flex'
    wrapper.style.left = `${w / 2 + Math.cos(angle) * ring}px`
    wrapper.style.top = `${h / 2 + Math.sin(angle) * ring}px`
    arrow.style.transform = `rotate(${angle}rad)`
    if (!pulse.current && !reducedMotion) {
      pulse.current = wrapper.animate([{ scale: '1' }, { scale: '1.18' }, { scale: '1' }], { duration: PULSE_MS, iterations: Infinity })
    }
  })

  return null
}
