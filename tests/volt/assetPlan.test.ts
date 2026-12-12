// @ts-nocheck
// Roadmap #hot-1: what loads before the loader clears, and what waits.
import { describe, expect, it } from 'vitest'
import { backgroundArt, FIRST_SFX, isBackdrop, lateArt, stageArt } from '@/game/volt/assetPlan.js'
import { Audio2 } from '@/game/volt/audio.js'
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
      // a wide slick block's steel faces wear the painted smooth wall too (Spark's double-jump gate drew in code: 4 Dec 2026)
      if (l.platforms.some((p) => p.slick)) expect(art, `${l.id} slick`).toContain('prop/wall-smooth')
    }
  })
  it('keeps the first load small: one backdrop, a fraction of the paintings', () => {
    const first = stageArt(LEVELS[0])
    expect(first.filter((k) => k.startsWith('bg/'))).toHaveLength(2) // the plate and its parallax layer
    expect(first.length).toBeLessThan(KEYS.length * 0.6) // (the painted doors and spike shutters, 2026-12-02, added four small pieces to stage 1)
    expect(first.some((k) => k.includes('overlord'))).toBe(false)
  })
  it('queues the rest in play order, once each, and ends with everything', () => {
    const crit = stageArt(LEVELS[4]), rest = backgroundArt(LEVELS, 4, KEYS)
    expect(new Set(rest).size).toBe(rest.length)
    expect(rest.some((k) => crit.includes(k))).toBe(false)
    expect(new Set([...crit, ...rest])).toEqual(new Set([...KEYS, ...crit]))
    // the next stage's backdrop comes before an earlier stage's
    expect(rest.indexOf(`bg/${LEVELS[6].backdrop}`)).toBeLessThan(rest.indexOf(`bg/${LEVELS[0].backdrop}`))
  })
  it('only the entered stage’s backdrops are part of its start; the others wait for the sound', async () => {
    const first = stageArt(LEVELS[0]).filter(isBackdrop)
    expect(first.sort()).toEqual([`bg/${LEVELS[0].backdrop}`, `bg/par-${LEVELS[0].backdrop}`].sort())
    const { readFileSync } = await import('node:fs')
    const scene = readFileSync('src/views/VoltScene.vue', 'utf8')
    expect(scene).toMatch(/audio\.cached\(\)\)\s*\.then\(\(\) => loadArt\(rest\.filter\(isBackdrop\), undefined, 1, 'low'\)\)/)
  })
  it('the sound counts as cached only after the first gesture and once its files are in', async () => {
    const a: any = new Audio2()
    const tick = () => new Promise((r) => setTimeout(r, 0))
    let done = false, finish: () => void = () => {}
    void a.cached().then(() => { done = true })
    await tick()
    expect(done).toBe(false) // no gesture yet
    a._queue(() => new Promise<void>((r) => { finish = r }))
    a._start()
    await tick()
    expect(done).toBe(false) // still downloading
    finish()
    await tick()
    expect(done).toBe(true)
  })
  it('the game container keeps its touch rules (a style block pasted into its middle once took them)', async () => {
    const { readFileSync } = await import('node:fs')
    const lines = readFileSync('src/views/VoltScene.vue', 'utf8').split(String.fromCharCode(10)).map((l) => l.trimEnd())
    const at = lines.indexOf('.volt-scene')
    // the rule's own lines: everything indented under the selector
    const rule: string[] = []
    for (let i = at + 1; lines[i]?.startsWith('  '); i++) rule.push(lines[i]!.trim())
    for (const line of ['background: #0e101c', 'touch-action: none', 'user-select: none']) expect(rule).toContain(line)
  })
  it('the boot priming leaves the far-off art for later, like the scene does', async () => {
    const { readFileSync } = await import('node:fs')
    expect(readFileSync('src/game/volt/bootArt.ts', 'utf8')).toMatch(/filter\(\(k\) => !late\.has\(k\)\)/)
    expect(lateArt(LEVELS[0])).toContain('prop/extractor-off')
    const late = lateArt(LEVELS[2]) // (the robot's yard is the generator yard's since stage 1 was split)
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
