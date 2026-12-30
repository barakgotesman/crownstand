import { create } from 'zustand'

export type Screen = 'title' | 'units' | 'maps' | 'settings' | 'match' | 'result'

interface ScreenState {
  screen: Screen
  /** Switches the visible screen. */
  go: (screen: Screen) => void
}

/** UI-only navigation state. Game state never lives here. */
export const useScreenStore = create<ScreenState>((set) => ({
  screen: 'title',
  go: (screen) => set({ screen }),
}))
