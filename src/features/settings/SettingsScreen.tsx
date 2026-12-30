import { useMemo } from 'react'
import { useScreenStore } from '@/app/screenStore'
import { ScreenBar } from '@/components/ScreenBar'
import { Button } from '@/components/ui/Button'
import { t } from '@/i18n'
import { loadStats } from '@/storage/localStats'
import { Segmented, SettingsPanel, Slider, Toggle } from './SettingControls'
import { volumeFromPercent, volumePercent } from './settingsLogic'
import { useSettingsStore } from './settingsStore'

/** Formats the longest survived time as minutes and seconds. */
function minutesAndSeconds(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`
}

/**
 * Settings: music and effects volume, vibration, reduced motion, graphics quality and the chest
 * mode, plus a short record of the player's matches. Changes apply and save at once.
 */
export function SettingsScreen() {
  const go = useScreenStore((s) => s.go)
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const reset = useSettingsStore((s) => s.reset)
  const stats = useMemo(() => loadStats(), [])
  const on = t('settings.on')
  const off = t('settings.off')

  return (
    <main className="flex h-full flex-col gap-3 overflow-y-auto p-4 pt-[max(1rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]">
      <ScreenBar title={t('settings.title')} onBack={() => go('title')} />

      <div className="flex min-h-0 flex-1 gap-4">
        <SettingsPanel title={t('settings.feel')}>
          <Slider label={t('settings.music')} value={volumePercent(settings.musicVolume)} onChange={(v) => update({ musicVolume: volumeFromPercent(v) })} />
          <Slider label={t('settings.effects')} value={volumePercent(settings.effectsVolume)} onChange={(v) => update({ effectsVolume: volumeFromPercent(v) })} />
          <Toggle label={t('settings.haptics')} on={settings.haptics} onText={on} offText={off} onChange={(haptics) => update({ haptics })} />
          <Toggle
            label={t('settings.reducedMotion')}
            hint={t('settings.reducedMotionHint')}
            on={settings.reducedMotion}
            onText={on}
            offText={off}
            onChange={(reducedMotion) => update({ reducedMotion })}
          />
        </SettingsPanel>

        <SettingsPanel title={t('settings.play')}>
          <Segmented
            label={t('settings.graphics')}
            value={settings.graphics}
            options={[
              { value: 'high', text: t('settings.graphicsHigh') },
              { value: 'low', text: t('settings.graphicsLow') },
            ]}
            onChange={(graphics) => update({ graphics })}
          />
          <Segmented
            label={t('settings.chestMode')}
            value={settings.chestMode}
            options={[
              { value: 'normal', text: t('settings.chestNormal') },
              { value: 'choice', text: t('settings.chestChoice') },
            ]}
            onChange={(chestMode) => update({ chestMode })}
          />
          <dl className="mt-1 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
            <dt className="col-span-2 font-heading font-bold">{t('stats.heading')}</dt>
            <dt className="opacity-80">{t('stats.played')}</dt>
            <dd className="font-bold">{stats.matchesPlayed}</dd>
            <dt className="opacity-80">{t('stats.wins')}</dt>
            <dd className="font-bold">{stats.wins}</dd>
            <dt className="opacity-80">{t('stats.best')}</dt>
            <dd className="font-bold">{stats.bestPlacement === null ? '-' : `#${stats.bestPlacement}`}</dd>
            <dt className="opacity-80">{t('stats.longest')}</dt>
            <dd className="font-bold">{minutesAndSeconds(stats.longestSeconds)}</dd>
          </dl>
          <Button variant="secondary" className="mt-auto" onClick={reset}>
            {t('settings.reset')}
          </Button>
        </SettingsPanel>
      </div>
    </main>
  )
}
