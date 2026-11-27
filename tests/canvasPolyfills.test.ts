import { describe, expect, it } from 'vitest'
import { cornerRadii, roundRectFallback } from '../src/utils/canvasPolyfills'

describe('roundRect fallback for browsers without it', () => {
  it('expands the 1-4 radius forms like the native method', () => {
    expect(cornerRadii(4)).toEqual([4, 4, 4, 4])
    expect(cornerRadii([2, 6])).toEqual([2, 6, 2, 6])
    expect(cornerRadii([1, 2, 3])).toEqual([1, 2, 3, 2])
    expect(cornerRadii([1, 2, 3, 4])).toEqual([1, 2, 3, 4])
    expect(cornerRadii(undefined)).toEqual([0, 0, 0, 0])
  })

  it('draws a closed rounded rectangle path and clamps the radius to half the short side', () => {
    const calls: string[] = []
    const ctx = {
      moveTo: (x: number, y: number) => calls.push(`M${x},${y}`),
      lineTo: (x: number, y: number) => calls.push(`L${x},${y}`),
      arcTo: (_a: number, _b: number, x: number, y: number, r: number) => calls.push(`A${x},${y},${r}`),
      closePath: () => calls.push('Z')
    }
    roundRectFallback.call(ctx, 10, 20, 100, 8, 50)
    expect(calls[0]).toBe('M14,20') // radius clamped to 4 (half of the 8 px height)
    expect(calls.filter(c => c.startsWith('A')).every(c => c.endsWith(',4'))).toBe(true)
    expect(calls.at(-1)).toBe('Z')
  })
})
