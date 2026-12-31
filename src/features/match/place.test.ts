import { describe, expect, it } from 'vitest'
import { ordinalSuffix } from './place'

describe('ordinalSuffix', () => {
  it('uses st, nd and rd for 1, 2 and 3', () => {
    expect([1, 2, 3, 21, 32, 103].map(ordinalSuffix)).toEqual(['st', 'nd', 'rd', 'st', 'nd', 'rd'])
  })

  it('uses th for the teens and everything else', () => {
    expect([4, 10, 11, 12, 13, 111, 20].map(ordinalSuffix)).toEqual(['th', 'th', 'th', 'th', 'th', 'th', 'th'])
  })
})
