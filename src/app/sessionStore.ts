import { create } from 'zustand'
import type { BiomeId } from '@/game/config/biomes'
import type { ClassId } from '@/game/config/classes'
import type { MatchResult } from '@/features/match/matchController'
import { recordMatch } from '@/storage/localStats'

interface SessionState {
  playerClass: ClassId
  /** Chosen biome, or null for "Surprise me". */
  biome: BiomeId | null
  /** Seed of the match to start; null picks a fresh one. */
  seed: number | null
  lastResult: MatchResult | null
  setPlayerClass: (classId: ClassId) => void
  setBiome: (biome: BiomeId | null) => void
  setSeed: (seed: number | null) => void
  setResult: (result: MatchResult) => void
}

/** Choices and results that carry over between screens. UI state only, never per-frame data. */
export const useSessionStore = create<SessionState>((set) => ({
  playerClass: 'shieldman',
  biome: null,
  seed: null,
  lastResult: null,
  setPlayerClass: (playerClass) => set({ playerClass }),
  setBiome: (biome) => set({ biome }),
  setSeed: (seed) => set({ seed }),
  setResult: (lastResult) => {
    recordMatch({ placement: lastResult.placement, secondsSurvived: lastResult.secondsSurvived })
    set({ lastResult })
  },
}))
