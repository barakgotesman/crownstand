import { createBots, type Bots } from '@/game/ai/bot'
import type { BiomeId } from '@/game/config/biomes'
import type { ClassId } from '@/game/config/classes'
import { MATCH } from '@/game/config/match'
import { createMatch } from '@/game/engine/create'
import { hudSnapshot, type HudSnapshot } from '@/game/engine/snapshot'
import { drainEvents, stepMatch } from '@/game/engine/step'
import type { Command, GameEvent, GameState } from '@/game/engine/types'

/** The player's steering, written by the input layer and read each simulation step. */
export interface PlayerInput {
  move: { x: number; z: number }
  march: boolean
}

/** What the result screen shows once the match is over. */
export interface MatchResult {
  seed: number
  biome: BiomeId
  /** 1 means the player won. */
  placement: number
  winnerName: string
  /** Seconds the player's warband lasted. */
  secondsSurvived: number
  warbandsRouted: number
}

/** The player is always warband 0 in a match that has a player. */
export const PLAYER_ID = 0

/** Longest frame time the loop will catch up on, so a stalled tab cannot cause a spiral. */
const MAX_FRAME = 0.1

/**
 * Runs one match: owns the engine state and bots, and advances the simulation on a fixed
 * step from variable frame times. It is plain TypeScript so React only draws and relays input.
 */
export class MatchController {
  readonly state: GameState
  private readonly input: PlayerInput = { move: { x: 0, z: 0 }, march: false }
  /** How far we are between the previous and the current step (0 to 1), for interpolation. */
  alpha = 0
  /** While true the simulation stands still. */
  private paused = false

  private readonly bots: Bots
  private accumulator = 0

  /**
   * @param seed - Match seed; the same seed gives the same arena and rivals.
   * @param playerClass - Class the player starts with.
   * @param biome - Biome of the arena, or null to pick one from the seed.
   */
  constructor(seed: number, playerClass: ClassId, biome: BiomeId | null) {
    this.state = createMatch({ seed, playerClass, biome })
    this.bots = createBots(seed)
  }

  /** True once the match is decided or the player's warband is routed. */
  get isOver(): boolean {
    return this.state.ended || (this.state.warbands[PLAYER_ID]?.routed ?? true)
  }

  /**
   * Advances the simulation by a frame's worth of fixed steps.
   * @param frameSeconds - Real time since the last frame.
   * @returns Everything that happened, for effects, sound and haptics.
   */
  advance(frameSeconds: number): GameEvent[] {
    const events: GameEvent[] = []
    if (this.paused) return events
    this.accumulator += Math.min(frameSeconds, MAX_FRAME)
    while (this.accumulator >= MATCH.dt && !this.isOver) {
      const commands = this.bots.think(this.state)
      commands.set(PLAYER_ID, this.playerCommand())
      stepMatch(this.state, commands)
      events.push(...drainEvents(this.state))
      this.accumulator -= MATCH.dt
    }
    this.alpha = this.accumulator / MATCH.dt
    return events
  }

  /**
   * Sets the player's steering. A tiny vector counts as standing still, which is what lets the warband fight.
   * @param x - Sideways steering, -1 to 1.
   * @param z - Forward/back steering, -1 to 1.
   */
  steer(x: number, z: number): void {
    this.input.move = { x, z }
  }

  /** Freezes or resumes the simulation, for example while the phone is turned upright. */
  setPaused(paused: boolean): void {
    this.paused = paused
  }

  /** Turns the player's March (speed burst) on or off. */
  setMarch(on: boolean): void {
    this.input.march = on
  }

  /** Summary of the match for the result screen. Call once `isOver` is true. */
  result(): MatchResult {
    const { state } = this
    const player = state.warbands[PLAYER_ID]
    const winner = state.warbands.find((w) => w.id === state.winnerId)
    return {
      seed: state.seed,
      biome: state.map.biome,
      placement: player?.placement || state.warbands.filter((w) => !w.routed).length,
      winnerName: winner?.name ?? '',
      secondsSurvived: Math.round(state.time),
      warbandsRouted: state.warbands.filter((w) => w.routed && w.id !== PLAYER_ID).length,
    }
  }

  /** The small snapshot the HUD reads a few times per second. */
  snapshot(): HudSnapshot {
    return hudSnapshot(this.state, PLAYER_ID)
  }

  /** Turns the raw steering into a command. The player opens chests on the move when they can pay. */
  private playerCommand(): Command {
    return { move: { ...this.input.move }, march: this.input.march, openChest: true }
  }
}
