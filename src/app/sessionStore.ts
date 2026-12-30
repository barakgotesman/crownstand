import { create } from 'zustand'
import type { ClassId } from '@/game/config/classes'
import type { MatchResult } from '@/features/match/matchController'

interface SessionState {
  playerClass: ClassId
  /** Seed of the match to start; null picks a fresh one. */
  seed: number | null
  lastResult: MatchResult | null
  setPlayerClass: (classId: ClassId) => void
  setSeed: (seed: number | null) => void
  setResult: (result: MatchResult) => void
}

/** Choices and results that carry over between screens. UI state only, never per-frame data. */
export const useSessionStore = create<SessionState>((set) => ({
  playerClass: 'shieldman',
  seed: null,
  lastResult: null,
  setPlayerClass: (playerClass) => set({ playerClass }),
  setSeed: (seed) => set({ seed }),
  setResult: (lastResult) => set({ lastResult }),
}))
