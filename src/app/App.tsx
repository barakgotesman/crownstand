import { lazy, Suspense } from 'react'
import { MapsScreen } from '@/features/maps/MapsScreen'
import { ResultScreen } from '@/features/result/ResultScreen'
import { TitleScreen } from '@/features/title/TitleScreen'
import { UnitsScreen } from '@/features/units/UnitsScreen'
import { RotatePrompt } from '@/components/RotatePrompt'
import { useScreenStore } from './screenStore'
import { usePortraitPhone } from './usePortraitPhone'

/** Loaded on demand so three.js stays out of the first screen's download. */
const MatchScreen = lazy(() => import('@/features/match/MatchScreen').then((m) => ({ default: m.MatchScreen })))

/** The screen selected in the screen store. */
function CurrentScreen() {
  const screen = useScreenStore((s) => s.screen)
  switch (screen) {
    case 'title':
      return <TitleScreen />
    case 'units':
      return <UnitsScreen />
    case 'maps':
      return <MapsScreen />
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

/** App shell: shows the current screen, with a rotate request on top while a phone is upright. */
export function App() {
  const portraitPhone = usePortraitPhone()
  return (
    <>
      <CurrentScreen />
      {portraitPhone && <RotatePrompt />}
    </>
  )
}
