import { useCallback, useEffect, useRef } from 'react'
import type { GameEvent } from '@/game/engine/types'
import { audio, gameEventToSound, musicPhaseFor } from '@/services/audio'
import { hapticForEvent, haptics } from '@/services/haptics'
import { PLAYER_ID, type MatchController } from './matchController'

/** While the player stands in the Tide's fire, its crackle and buzz repeat this often (milliseconds). */
const BURN_INTERVAL = 900
/** The music fades out over this long when the match ends (milliseconds). */
const END_FADE = 2000

/**
 * Gives the match its sound and touch: music that follows the mood of the match, a sound for
 * every engine event, and vibrations for what happens to the player. It starts the music with the
 * match and stops it, and everything else, when the match screen goes away.
 * @param controller - The running match, read for the player's place and the Tide.
 * @param passOn - Another handler for the same events (the popups), called after this one.
 * @returns The handler to give to the arena, called every frame with that frame's events.
 */
export function useMatchFeedback(controller: MatchController, passOn?: (events: GameEvent[]) => void): (events: GameEvent[]) => void {
  const lastBurn = useRef(-Infinity)

  useEffect(() => {
    audio.attach({ win: window, doc: document })
    // A tap on Play already happened, so the browser allows sound from the start of the match.
    if (navigator.userActivation?.hasBeenActive) audio.unlock()
    audio.startMusic(musicPhaseFor(controller.state))
    return () => {
      audio.stopMusic()
      audio.detach()
      haptics.cancel()
    }
  }, [controller])

  return useCallback(
    (events: GameEvent[]): void => {
      const { state } = controller
      const player = state.warbands[PLAYER_ID]
      const leader = player && !player.routed ? player.leader : null

      for (const event of events) {
        const cue = gameEventToSound(event, PLAYER_ID)
        if (cue) audio.play(cue, leader ?? undefined)
        const touch = hapticForEvent(event, PLAYER_ID, leader)
        if (touch) haptics.play(touch)
        if (event.type === 'matchEnded') audio.stopMusic(END_FADE)
      }

      audio.setMusicPhase(musicPhaseFor(state))

      const now = performance.now()
      if (player?.burning && now - lastBurn.current >= BURN_INTERVAL) {
        lastBurn.current = now
        audio.play({ name: 'tide.burn' })
        haptics.play('fire')
      }
      passOn?.(events)
    },
    [controller, passOn],
  )
}
