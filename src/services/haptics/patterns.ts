import type { GameEvent, Vec2 } from '@/game/engine/types'

/** The kinds of vibration the game uses. */
export type HapticName = 'hit' | 'fall' | 'chest' | 'knight' | 'fire' | 'alert' | 'win' | 'lose'

/** Each vibration as milliseconds of buzz and pause, starting with a buzz. Short and soft: this is a phone in a hand. */
export const PATTERNS: Record<HapticName, readonly number[]> = {
  hit: [30],
  fall: [60, 40, 30],
  chest: [20, 40, 40],
  knight: [30, 50, 30, 50, 90],
  fire: [25],
  alert: [100, 60, 100],
  win: [60, 50, 60, 50, 60, 50, 220],
  lose: [220],
}

/** A blow lands on the player's warband when it strikes within this distance of the leader point. */
const HIT_RADIUS = 4

/**
 * Chooses a vibration for an engine event, for the player only.
 * @param event - Event emitted by the engine.
 * @param playerId - Id of the player's warband.
 * @param leader - Where the player's warband is, to tell whether a blow landed on it; null if routed.
 * @returns The vibration to play, or null.
 */
export function hapticForEvent(event: GameEvent, playerId: number, leader: Vec2 | null): HapticName | null {
  switch (event.type) {
    case 'attack':
      if (event.warbandId === playerId || !leader) return null
      return Math.hypot(event.to.x - leader.x, event.to.z - leader.z) <= HIT_RADIUS ? 'hit' : null
    case 'unitDied':
      return event.warbandId === playerId ? 'fall' : null
    case 'chestOpened':
      return event.warbandId === playerId ? 'chest' : null
    case 'knighted':
      return event.warbandId === playerId ? 'knight' : null
    case 'suddenDeath':
      return 'alert'
    case 'matchEnded':
      return event.winnerId === playerId ? 'win' : 'lose'
    default:
      return null
  }
}
