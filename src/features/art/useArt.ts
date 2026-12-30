import { useEffect, useState } from 'react'
import type { BiomeId } from '@/game/config/biomes'
import type { PortraitKey } from '@/game/rendering/portrait'

/**
 * Runs a loader after the screen has painted and hands back its result. The 3D renderer is
 * loaded on demand so the menus appear at once and three.js stays out of the first download.
 * @param load - Loads the art; may throw if the device cannot draw 3D.
 * @returns The art, or null while it is being made (or if it could not be).
 */
function useArt<T>(load: () => Promise<T>): T | null {
  const [art, setArt] = useState<T | null>(null)
  useEffect(() => {
    let cancelled = false
    // Wait a frame so the menu paints first; rendering the pictures takes about a second.
    const timer = window.setTimeout(() => {
      load()
        .then((result) => {
          if (!cancelled) setArt(result)
        })
        .catch(() => undefined)
    }, 50)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [load])
  return art
}

const loadPortraits = (): Promise<Record<PortraitKey, string>> => import('@/game/rendering/portrait').then((m) => m.renderUnitPortraits())
const loadPreviews = (): Promise<Record<BiomeId, string>> => import('@/game/rendering/portrait').then((m) => m.renderBiomePreviews())

/** 2D pictures of every unit class, plain and knighted, or null while they are being made. */
export function useUnitPortraits(): Record<PortraitKey, string> | null {
  return useArt(loadPortraits)
}

/** 2D previews of every battlefield, or null while they are being made. */
export function useBiomePreviews(): Record<BiomeId, string> | null {
  return useArt(loadPreviews)
}
