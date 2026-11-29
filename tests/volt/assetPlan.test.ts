// @ts-nocheck
// Roadmap #hot-1: what loads before the loader clears, and what waits.
import { describe, expect, it } from 'vitest'
import { backgroundArt, FIRST_SFX, lateArt, stageArt } from '@/game/volt/assetPlan.js'
import { LEVELS } from '@/game/volt/levels.js'
import INDEX from '@/game/volt/art-index.json'

const KEYS = Object.keys(INDEX)

describe('stage art', () => {
  it('names only paintings that ship (nothing could 404)', () => {
    // enemy/relay, pickup/* and friends are all in the index; a typo would be a silent pop-in
    for (const l of LEVELS) for (const k of stageArt(l, { weapons: 4, tanks: 1 })) expect(KEYS, `stage ${l.id}: ${k}`).toContain(k)
  })
  it('covers every foe, boss and backdrop of every stage', () => {
    for (const l of LEVELS) {
      const art = stageArt(l)
      expect(art).toContain(`bg/${l.backdrop}`); expect(art).toContain(`bg/par-${l.backdrop}`)
      for (const e of l.enemies) expect(art.some((k) => k.startsWith('rig/') || k === 'enemy/relay'), `${l.id} ${e.type}`).toBe(true)
      if (l.boss) expect(art).toContain(`boss/${l.boss.archetype || 'gunner'}`)
      if (l.grids?.length) expect(art).toContain('prop/grid-on')
      if (l.platforms.some((p) => p.spring)) expect(art).toContain('prop/spring')
    }
  })
  it('keeps the first load small: one backdrop, a fraction of the paintings', () => {
    const first = stageArt(LEVELS[0])
    expect(first.filter((k) => k.startsWith('bg/'))).toHaveLength(2) // the plate and its parallax layer
    expect(first.length).toBeLessThan(KEYS.length / 2)
    expect(first.some((k) => k.includes('overlord'))).toBe(false)
  })
  it('queues the rest in play order, once each, and ends with everything', () => {
    const crit = stageArt(LEVELS[3]), rest = backgroundArt(LEVELS, 3, KEYS)
    expect(new Set(rest).size).toBe(rest.length)
    expect(rest.some((k) => crit.includes(k))).toBe(false)
    expect(new Set([...crit, ...rest])).toEqual(new Set([...KEYS, ...crit]))
    // the next stage's backdrop comes before an earlier stage's
    expect(rest.indexOf(`bg/${LEVELS[4].backdrop}`)).toBeLessThan(rest.indexOf(`bg/${LEVELS[0].backdrop}`))
  })
  it('the boot priming leaves the far-off art for later, like the scene does', async () => {
    const { readFileSync } = await import('node:fs')
    expect(readFileSync('src/game/volt/bootArt.ts', 'utf8')).toMatch(/filter\(\(k\) => !late\.has\(k\)\)/)
    const late = lateArt(LEVELS[0])
    for (const k of ['prop/extractor-off', 'rig/mech-body', 'prop/mech-gate']) expect(late, k).toContain(k)
  })
  it('names real sound cues', () => { expect(FIRST_SFX.length).toBeGreaterThan(8) })
})

// A relative base (every portal zip) must still give CSS an address next to the page,
// never one next to the stylesheet that uses it.
import { fromPage } from '@/game/volt/art.js'

describe('painted UI addresses', () => {
  it('are absolute, resolved from the page', () => {
    expect(fromPage('./images/art/ui/socket.webp', 'https://portal.example/g/123/index.html')).toBe('https://portal.example/g/123/images/art/ui/socket.webp')
  })
})
