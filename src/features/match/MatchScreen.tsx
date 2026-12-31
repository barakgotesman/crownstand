import { Canvas } from '@react-three/fiber'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useScreenStore } from '@/app/screenStore'
import { useSessionStore } from '@/app/sessionStore'
import { usePortraitPhone } from '@/app/usePortraitPhone'
import type { HudSnapshot } from '@/game/engine/snapshot'
import type { GameEvent } from '@/game/engine/types'
import { Arena } from './Arena'
import { EdgeArrows, EdgeArrowsLayer } from './EdgeArrows'
import { Hints } from './Hints'
import { Hud } from './Hud'
import { Intro } from './Intro'
import { KnightBanner, useKnightBanner } from './KnightBanner'
import { MatchController } from './matchController'
import { PauseScreen } from './PauseScreen'
import { dprRange } from '@/features/settings/settingsLogic'
import { useReducedMotion, useSettingsStore } from '@/features/settings/settingsStore'
import { SteeringPad } from './SteeringPad'
import { Vignette } from './Vignette'
import { Toasts, useToasts } from './Toasts'
import { useMatchFeedback } from './useMatchFeedback'

/** How often the HUD refreshes, in milliseconds. */
const HUD_INTERVAL = 250
/** Pause on the final frame before the result screen appears. */
const RESULT_DELAY = 1200

/** A fresh seed for a new match. Time is fine here: seeds are chosen by the UI, not by game rules. */
function newSeed(): number {
  return Date.now() % 1_000_000
}

/** One match: the 3D arena, the steering pad, the HUD, the pause menu and popups for the player's upgrades. */
function Match({ onRestart }: { onRestart: () => void }) {
  const go = useScreenStore((s) => s.go)
  const { playerClass, biome, seed, setSeed, setResult } = useSessionStore.getState()
  const [controller] = useState(() => new MatchController(seed ?? newSeed(), playerClass, biome))
  const [snapshot, setSnapshot] = useState<HudSnapshot | null>(null)
  const finishing = useRef(false)
  const portraitPhone = usePortraitPhone()
  const graphics = useSettingsStore((s) => s.settings.graphics)
  const { toasts, onEvents } = useToasts(controller)
  const knight = useKnightBanner()
  const { onEvents: onKnightEvents } = knight
  // Sound and touch for every event; the popups and the knighting banner get the same events after it.
  const passOn = useCallback(
    (events: GameEvent[]): void => {
      onEvents(events)
      onKnightEvents(events)
    },
    [onEvents, onKnightEvents],
  )
  const feedback = useMatchFeedback(controller, passOn)
  const [menuOpen, setMenuOpen] = useState(false)
  const reducedMotion = useReducedMotion()

  // The match begins with the camera flying in and a short countdown.
  useEffect(() => {
    controller.beginIntro(reducedMotion)
  }, [controller, reducedMotion])

  // The match waits while the pause menu is open.
  useEffect(() => {
    controller.setPaused('menu', menuOpen)
  }, [controller, menuOpen])

  // The match waits while the player is asked to turn the phone sideways.
  useEffect(() => {
    controller.setPaused('rotate', portraitPhone)
  }, [controller, portraitPhone])

  useEffect(() => {
    setSeed(null)
    let timer: number | undefined
    const interval = window.setInterval(() => {
      setSnapshot(controller.snapshot())
      if (controller.isOver && !finishing.current) {
        finishing.current = true
        setResult(controller.result())
        timer = window.setTimeout(() => go('result'), RESULT_DELAY)
      }
    }, HUD_INTERVAL)
    return () => {
      window.clearInterval(interval)
      window.clearTimeout(timer)
    }
  }, [controller, go, setResult, setSeed])

  const leave = (): void => {
    setResult(controller.result())
    go('result')
  }

  return (
    <main className="relative h-full w-full overflow-hidden">
      <Canvas dpr={dprRange(graphics)} camera={{ fov: 45, near: 0.5, far: 200 }}>
        <Arena controller={controller} onEvents={feedback} />
        <EdgeArrows controller={controller} />
      </Canvas>
      <Vignette />
      <EdgeArrowsLayer />
      <SteeringPad controller={controller} />
      <Hud snapshot={snapshot} controller={controller} onLeave={leave} onPause={() => setMenuOpen(true)} />
      <Toasts toasts={toasts} />
      <KnightBanner banner={knight.banner} onDone={knight.dismiss} reducedMotion={reducedMotion} />
      <Hints controller={controller} reducedMotion={reducedMotion} />
      <Intro controller={controller} reducedMotion={reducedMotion} />
      {menuOpen && (
        <PauseScreen onResume={() => setMenuOpen(false)} onRestart={onRestart} onLeave={leave} reducedMotion={reducedMotion} />
      )}
    </main>
  )
}

/**
 * Match screen. Each round is a fresh match: Restart in the pause menu starts the next round with the
 * same leader and battlefield choices.
 */
export function MatchScreen() {
  const [round, setRound] = useState(0)
  return <Match key={round} onRestart={() => setRound((r) => r + 1)} />
}
