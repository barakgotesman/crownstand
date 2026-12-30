import type { GameEvent, GameState, Vec2 } from '@/game/engine/types'

/**
 * Every sound the game can ask for, by name. Game code only ever uses these names; how a name
 * becomes sound (ZzFX placeholders now, recorded files later) is the audio service's business.
 */
export type SoundName =
  | 'ui.tap'
  | 'chest.open'
  | 'coin.pickup'
  | 'unit.hit'
  | 'unit.die'
  | 'unit.knight'
  | 'unit.rankUp'
  | 'bow.loose'
  | 'flask.burst'
  | 'heal.chime'
  | 'tide.start'
  | 'tide.burn'
  | 'sudden.death'
  | 'match.win'
  | 'match.lose'

/** A sound to play, and where in the arena it happened if that matters for pan and volume. */
export interface SoundCue {
  name: SoundName
  position?: Vec2
}

/** The three layers of music, crossfaded as the match grows tenser. */
export type MusicPhase = 'calm' | 'tension' | 'final'

/** The last circle counts as "final" once the safe ground is smaller than this share of the arena. */
const FINAL_CIRCLE_SHARE = 0.3

/**
 * Chooses the sound for an engine event. Events of other warbands are heard too when they have a
 * place in the arena (so fights nearby are audible), but personal ones, such as upgrades and coin,
 * only sound for the player.
 * @param event - Event emitted by the engine.
 * @param playerId - Id of the player's warband.
 * @returns What to play, or null when the event makes no sound.
 */
export function gameEventToSound(event: GameEvent, playerId: number): SoundCue | null {
  switch (event.type) {
    case 'chestOpened':
      if (event.warbandId === playerId && event.result === 'rank') return { name: 'unit.rankUp', position: event.at }
      return { name: 'chest.open', position: event.at }
    case 'knighted':
      return event.warbandId === playerId ? { name: 'unit.knight' } : null
    case 'attack':
      if (event.classId === 'longbowman') return { name: 'bow.loose', position: event.from }
      if (event.classId === 'alchemist') return { name: 'flask.burst', position: event.to }
      return { name: 'unit.hit', position: event.to }
    case 'heal':
      return { name: 'heal.chime', position: event.from }
    case 'unitDied':
      return { name: 'unit.die', position: event.at }
    case 'creatureDied':
      return { name: 'unit.die', position: event.at }
    case 'coinCollected':
      return event.warbandId === playerId ? { name: 'coin.pickup' } : null
    case 'tideStarted':
      return { name: 'tide.start' }
    case 'suddenDeath':
      return { name: 'sudden.death' }
    case 'matchEnded':
      return { name: event.winnerId === playerId ? 'match.win' : 'match.lose' }
    case 'warbandRouted':
      return null
  }
}

/**
 * Picks the music layer for the state of the match: calm until the Tide starts, tense while the
 * circle shrinks, and final once it is small or has collapsed in sudden death.
 * @param state - The parts of the match state that decide the mood.
 */
export function musicPhaseFor(state: Pick<GameState, 'tide' | 'arenaRadius'>): MusicPhase {
  const { tide, arenaRadius } = state
  if (tide.suddenDeath || tide.radius < arenaRadius * FINAL_CIRCLE_SHARE) return 'final'
  return tide.active ? 'tension' : 'calm'
}
