import { MatchScreen } from '@/features/match/MatchScreen'
import { ResultScreen } from '@/features/result/ResultScreen'
import { SetupScreen } from '@/features/setup/SetupScreen'
import { TitleScreen } from '@/features/title/TitleScreen'
import { useScreenStore } from './screenStore'

/** App shell: shows the screen selected in the screen store. */
export function App() {
  const screen = useScreenStore((s) => s.screen)
  switch (screen) {
    case 'title':
      return <TitleScreen />
    case 'setup':
      return <SetupScreen />
    case 'match':
      return <MatchScreen />
    case 'result':
      return <ResultScreen />
  }
}
