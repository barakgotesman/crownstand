import { lazy, Suspense } from 'react'
import { ResultScreen } from '@/features/result/ResultScreen'
import { SetupScreen } from '@/features/setup/SetupScreen'
import { TitleScreen } from '@/features/title/TitleScreen'
import { useScreenStore } from './screenStore'

/** Loaded on demand so three.js stays out of the first screen's download. */
const MatchScreen = lazy(() => import('@/features/match/MatchScreen').then((m) => ({ default: m.MatchScreen })))

/** App shell: shows the screen selected in the screen store. */
export function App() {
  const screen = useScreenStore((s) => s.screen)
  switch (screen) {
    case 'title':
      return <TitleScreen />
    case 'setup':
      return <SetupScreen />
    case 'match':
      return (
        <Suspense fallback={null}>
          <MatchScreen />
        </Suspense>
      )
    case 'result':
      return <ResultScreen />
  }
}
