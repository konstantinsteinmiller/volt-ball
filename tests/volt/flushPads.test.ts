// @ts-nocheck
// A SPRING PAD LAID FLUSH WITH THE FLOOR FIRES (owner, 14 Dec 2026: "that spring on threshold tower does not work"): the summit's pad
// shares its top with the floor, and the collision settled the ball on the floor, so the pad never became its ground. hazards.js
// now fires a pad under the ball's centre at its feet. Every short pad in every stage is rolled onto from the side and must throw.
// And the comic bursts: their words sit in a thick dark outline, so dark words sank into it (WUFF, the B-side burst): light ink only.
import { describe, it, expect } from 'vitest'
import { LEVELS } from '@/game/volt/levels.js'
import { CALLOUTS } from '@/game/volt/callouts.js'
import { makeGame, DT } from './bossBot'

describe('flush spring pads and burst labels', () => {
  it('every low spring pad throws a ball rolled onto it from the side', () => {
    let n = 0
    for (const [i, l] of LEVELS.entries()) for (const pad of l.platforms.filter((p) => p.spring && p.h <= 8)) {
      const g = makeGame(i); g.introT = 0; g.world.enemies = []; g.tut?.retire?.(); g.tips?.retire?.()
      g.player.reset(pad.x - 60, pad.y - g.player.h - 2, 1); g.player.volt = 90
      let top = 1e9
      for (let t = 0; t < 1.6; t += DT) { g.uiMove = g.player.cx < pad.x + pad.w / 2 ? 1 : 0; g._step(DT); top = Math.min(top, g.player.y) }
      expect(pad.y - g.player.h - top, `stage ${l.id}, pad at ${pad.x}`).toBeGreaterThan(200)
      n++
    }
    expect(n).toBeGreaterThanOrEqual(4)
  })

  it('every burst writes light words (its outline is dark ink)', () => {
    const lum = (hex) => { const v = [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] }
    for (const [kind, d] of Object.entries(CALLOUTS)) if (d.style === 'burst') expect(lum(d.ink), kind).toBeGreaterThan(0.75)
  })
})
