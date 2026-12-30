import type { ClassId } from '../config/classes'

/** Placeholder silhouettes: one distinct simple shape per class. Real models arrive in milestone 5. */
export interface UnitShape {
  kind: 'box' | 'cone' | 'sphere' | 'cylinder' | 'dodeca'
  /** Geometry arguments for the three.js geometry of that kind. */
  args: number[]
  /** Height of the shape's center above the ground. */
  lift: number
}

export const UNIT_SHAPES: Record<ClassId, UnitShape> = {
  shieldman: { kind: 'box', args: [1.3, 1.2, 0.8], lift: 0.7 },
  longbowman: { kind: 'cone', args: [0.45, 2, 6], lift: 1.1 },
  alchemist: { kind: 'sphere', args: [0.7, 10, 8], lift: 0.8 },
  herbalist: { kind: 'cylinder', args: [0.2, 0.55, 2.2, 6], lift: 1.2 },
  peddler: { kind: 'dodeca', args: [0.7], lift: 0.6 },
}
