import { useEffect, useRef, type PointerEvent } from 'react'
import type { MatchController } from './matchController'

/** Thumb travel, in pixels, that counts as full speed. */
const JOYSTICK_RADIUS = 56

const KEY_DIRECTIONS: Record<string, { x: number; z: number }> = {
  ArrowUp: { x: 0, z: -1 },
  KeyW: { x: 0, z: -1 },
  ArrowDown: { x: 0, z: 1 },
  KeyS: { x: 0, z: 1 },
  ArrowLeft: { x: -1, z: 0 },
  KeyA: { x: -1, z: 0 },
  ArrowRight: { x: 1, z: 0 },
  KeyD: { x: 1, z: 0 },
}

interface SteeringPadProps {
  controller: MatchController
}

/**
 * A floating joystick that appears where the left thumb lands, plus keyboard steering on desktop.
 * On touch screens it covers the left 60% so the right thumb stays free for the buttons.
 * It only tells the controller where to steer; the simulation reads that each step.
 * @param props - The match to steer.
 */
export function SteeringPad({ controller }: SteeringPadProps) {
  const baseRef = useRef<HTMLDivElement>(null)
  const knobRef = useRef<HTMLDivElement>(null)
  const origin = useRef<{ id: number; x: number; y: number } | null>(null)

  useEffect(() => {
    const held = new Set<string>()
    /** Combines the held keys into one steering direction (ignored while a thumb is down). */
    const apply = (): void => {
      if (origin.current) return
      let x = 0
      let z = 0
      for (const key of held) {
        const d = KEY_DIRECTIONS[key]
        if (d) {
          x += d.x
          z += d.z
        }
      }
      const length = Math.hypot(x, z)
      if (length > 0) controller.steer(x / length, z / length)
      else controller.steer(0, 0)
    }
    const down = (e: KeyboardEvent): void => {
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') controller.setMarch(true)
      held.add(e.code)
      apply()
    }
    const up = (e: KeyboardEvent): void => {
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') controller.setMarch(false)
      held.delete(e.code)
      apply()
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      controller.steer(0, 0)
      controller.setMarch(false)
    }
  }, [controller])

  const show = (x: number, y: number, dx: number, dy: number, visible: boolean): void => {
    const base = baseRef.current
    const knob = knobRef.current
    if (!base || !knob) return
    base.style.opacity = visible ? '1' : '0'
    base.style.transform = `translate(${x - JOYSTICK_RADIUS}px, ${y - JOYSTICK_RADIUS}px)`
    knob.style.transform = `translate(${dx}px, ${dy}px)`
  }

  const onDown = (e: PointerEvent<HTMLDivElement>): void => {
    if (origin.current) return
    e.currentTarget.setPointerCapture(e.pointerId)
    origin.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
    show(e.clientX, e.clientY, 0, 0, true)
  }

  const onMove = (e: PointerEvent<HTMLDivElement>): void => {
    const start = origin.current
    if (!start || start.id !== e.pointerId) return
    const dx = e.clientX - start.x
    const dy = e.clientY - start.y
    const length = Math.hypot(dx, dy)
    const k = length > JOYSTICK_RADIUS ? JOYSTICK_RADIUS / length : 1
    controller.steer((dx * k) / JOYSTICK_RADIUS, (dy * k) / JOYSTICK_RADIUS)
    show(start.x, start.y, dx * k, dy * k, true)
  }

  const onUp = (e: PointerEvent<HTMLDivElement>): void => {
    if (origin.current?.id !== e.pointerId) return
    origin.current = null
    controller.steer(0, 0)
    show(0, 0, 0, 0, false)
  }

  return (
    <div
      className="absolute inset-y-0 left-0 w-3/5 touch-none [@media(pointer:fine)]:w-full"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      <div
        ref={baseRef}
        className="pointer-events-none absolute top-0 left-0 h-28 w-28 rounded-full border-2 border-white/40 bg-white/10 opacity-0"
      >
        <div ref={knobRef} className="absolute top-1/2 left-1/2 -mt-6 -ml-6 h-12 w-12 rounded-full bg-white/60" />
      </div>
    </div>
  )
}
