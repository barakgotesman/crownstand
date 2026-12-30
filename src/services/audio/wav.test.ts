import { describe, expect, it } from 'vitest'
import { encodeWav } from './wav'

const text = (bytes: Uint8Array, from: number, length: number): string => String.fromCharCode(...bytes.slice(from, from + length))

describe('encodeWav', () => {
  const bytes = encodeWav([0, 0.5, -0.5, 1, -1, 2], 22050)
  const view = new DataView(bytes.buffer)

  it('writes a valid mono 16-bit PCM header for the given rate and length', () => {
    expect(text(bytes, 0, 4)).toBe('RIFF')
    expect(text(bytes, 8, 4)).toBe('WAVE')
    expect(text(bytes, 12, 4)).toBe('fmt ')
    expect(view.getUint16(20, true)).toBe(1)
    expect(view.getUint16(22, true)).toBe(1)
    expect(view.getUint32(24, true)).toBe(22050)
    expect(view.getUint16(34, true)).toBe(16)
    expect(text(bytes, 36, 4)).toBe('data')
    expect(view.getUint32(40, true)).toBe(12)
    expect(view.getUint32(4, true)).toBe(bytes.length - 8)
    expect(bytes.length).toBe(44 + 12)
  })

  it('scales samples to 16 bits and clips anything louder than full scale', () => {
    expect(view.getInt16(44, true)).toBe(0)
    // Half of full scale, to within one step of rounding.
    expect(Math.abs(view.getInt16(46, true) - 16384)).toBeLessThanOrEqual(1)
    expect(Math.abs(view.getInt16(48, true) + 16384)).toBeLessThanOrEqual(1)
    expect(view.getInt16(50, true)).toBe(32767)
    expect(view.getInt16(52, true)).toBe(-32767)
    expect(view.getInt16(54, true)).toBe(32767)
  })
})
