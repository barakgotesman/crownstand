import { createBots, type Bots } from '@/game/ai/bot'
import type { BiomeId } from '@/game/config/biomes'
import type { ClassId } from '@/game/config/classes'
import { MATCH } from '@/game/config/match'
import { createMatch } from '@/game/engine/create'
import { pickFocus } from '@/game/engine/focus'
import { hudSnapshot, type HudSnapshot } from '@/game/engine/snapshot'
import { drainEvents, stepMatch } from '@/game/engine/step'
import type { Command, GameEvent, GameState, Vec2 } from '@/game/engine/types'
import { newProgress, noteEvents, noteMovement } from './hintProgress'
import { introLength, introStage, type IntroStage } from './introTimeline'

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

/** Why the simulation may stand still. Any one of them is enough to hold it, and each is released on its own. */
export type PauseReason = 'intro' | 'menu' | 'rotate'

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
  /** Turns a spot on the screen into a point on the ground; the 3D view registers it. */
  private projector: ((ndcX: number, ndcY: number) => Vec2 | null) | null = null
  /** A focus the player asked for that the next simulation step should carry out. */
  private pendingFocus: number | null | undefined = undefined
  /** The reasons the simulation is standing still right now. */
  private readonly pauses = new Set<PauseReason>()

  /** Seconds into the match intro, or null when there is none (or it is over). */
  private introElapsed: number | null = null
  private introReduced = false

  /** What the player has done so far, for the first-match hints. */
  readonly hintProgress = newProgress()
  private readonly hintStart: { x: number; z: number }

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
    const leader = this.state.warbands[PLAYER_ID]?.leader ?? { x: 0, z: 0 }
    this.hintStart = { ...leader }
  }

  /**
   * Starts the intro: the camera flies in and a countdown runs while the simulation is held still.
   * @param reducedMotion - True to skip the fly-in and count down faster.
   */
  beginIntro(reducedMotion: boolean): void {
    this.introElapsed = 0
    this.introReduced = reducedMotion
    this.setPaused('intro', true)
  }

  /** True while the intro is running. */
  get introActive(): boolean {
    return this.introElapsed !== null
  }

  /** Where the intro is now; once it is over, the camera is in place and there is no number. */
  get intro(): IntroStage {
    return this.introElapsed === null ? { amount: 1, count: null, done: true } : introStage(this.introElapsed, this.introReduced)
  }

  /**
   * Moves the intro clock on and releases the simulation when it ends. Called every frame, even
   * while the match is held still.
   * @param seconds - Real time since the last frame.
   */
  tickIntro(seconds: number): void {
    if (this.introElapsed === null) return
    this.introElapsed += Math.min(seconds, MAX_FRAME)
    if (this.introElapsed >= introLength(this.introReduced)) this.skipIntro()
  }

  /** Ends the intro at once, for a player who taps to skip it. */
  skipIntro(): void {
    this.introElapsed = null
    this.setPaused('intro', false)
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
    if (this.isPaused) return events
    this.accumulator += Math.min(frameSeconds, MAX_FRAME)
    while (this.accumulator >= MATCH.dt && !this.isOver) {
      const commands = this.bots.think(this.state)
      commands.set(PLAYER_ID, this.playerCommand())
      stepMatch(this.state, commands)
      events.push(...drainEvents(this.state))
      this.accumulator -= MATCH.dt
    }
    this.alpha = this.accumulator / MATCH.dt
    noteEvents(this.hintProgress, events, PLAYER_ID)
    const leader = this.state.warbands[PLAYER_ID]?.leader
    if (leader) noteMovement(this.hintProgress, this.hintStart, leader)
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

  /** True while any reason holds the simulation still. */
  get isPaused(): boolean {
    return this.pauses.size > 0
  }

  /**
   * Holds or releases the simulation for one reason. Reasons add up: a match stays paused until the
   * intro is over, the pause menu is closed and the phone is turned sideways, whatever order they come in.
   * @param reason - What is asking for the pause.
   * @param paused - True to hold the simulation, false to release this reason.
   */
  setPaused(reason: PauseReason, paused: boolean): void {
    if (paused) this.pauses.add(reason)
    else this.pauses.delete(reason)
  }

  /**
   * Registers how the screen maps to the ground, so a tap can find the units it landed near.
   * @param projector - Maps normalized screen space (-1 to 1) to a ground point, or null for the sky.
   */
  setGroundProjector(projector: ((ndcX: number, ndcY: number) => Vec2 | null) | null): void {
    this.projector = projector
  }

  /**
   * Handles a quick tap on the playfield: tapping near an enemy warband makes the player's units fight
   * it first, tapping the same warband again lets go of it, and tapping empty ground changes nothing.
   * @param ndcX - Horizontal tap position in normalized screen space, -1 at the left edge.
   * @param ndcY - Vertical tap position, -1 at the bottom edge.
   */
  tap(ndcX: number, ndcY: number): void {
    const ground = this.projector?.(ndcX, ndcY)
    if (!ground) return
    const focus = pickFocus(this.state, PLAYER_ID, ground)
    if (focus !== undefined) this.pendingFocus = focus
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
    const focus = this.pendingFocus
    this.pendingFocus = undefined
    return { move: { ...this.input.move }, march: this.input.march, openChest: true, ...(focus === undefined ? {} : { focus }) }
  }
}
