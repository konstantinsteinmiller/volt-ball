// @ts-nocheck
// The eight B-side rooms (bsides.js): each can be finished with the real movement, leg by leg (a search, bsideBot.ts), and the doors
// and the crystals are what they are for: without a switch's door, or without the crystals, the way on is shut.
import { describe, expect, it } from 'vitest'
import { roomLeg } from './bsideBot'
import { LEVELS } from '@/game/volt/levels.js'
import { BSIDE_OF } from '@/game/volt/bsides.js'

const index = (id) => LEVELS.findIndex((l) => l.id === id)
/** A room's frame: u from the room's left wall, v above its floor. */
const frame = (id) => {
  const l = LEVELS[index(id)], r = l.bsides[0], floorY = r.enter.y + 42, x0 = r.x0 + 40
  return { i: index(id), r, x0, floorY, X: (u) => x0 + u, F: (v) => floorY - v }
}
/** A leg: from a stand at u (on a surface v up) to a stand on a surface goalV up, anywhere in [g0, g1]. */
const leg = (id, a, b, extra = {}) => {
  const f = frame(id)
  return roomLeg(f.i, { x: f.X(a.u) - 17, feetY: f.F(a.v ?? 0), goalFeetY: f.F(b.v ?? 0), x0: f.X(b.u0), x1: f.X(b.u1), pitY: f.F(0) + 30, ...extra })
}
const door = (id, name) => `${frame(id).r.id}-${name}`

const LEGS = {
  15: [ // (the old stage 1's room: the generator yard's since the split)
    ['to the switch ledge', { u: 90 }, { v: 190, u0: 60, u1: 180 }],
    ['through the door, the phase wall and over the crumbling slabs', { u: 90 }, { u0: 1380, u1: 1700 }, { open: [door(15, 'a')] }],
    ['on the lift to the last ledge', { u: 1640 }, { v: 300, u0: 1960, u1: 2180 }],
    ['to the core', { u: 2000, v: 300 }, { v: 300, u0: 2300, u1: 2520 }]
  ],
  2: [
    ['the first island', { u: 90 }, { u0: 760, u1: 930 }],
    ['up and across, high', { u: 800 }, { v: 220, u0: 1650, u1: 1790 }],
    ['to the core', { u: 1700, v: 220 }, { v: 390, u0: 2340, u1: 2640 }]
  ],
  4: [
    ['over the pit on crystals', { u: 90 }, { u0: 1900, u1: 2120 }],
    ['the last climb', { u: 2000 }, { v: 330, u0: 2340, u1: 2600 }]
  ],
  5: [
    ['switch one: the crumbling stair', { u: 90 }, { v: 300, u0: 530, u1: 680 }],
    ['switch two: over the crystals and the spikes', { u: 90 }, { u0: 1330, u1: 1400 }],
    ['switch three: the pocket', { u: 1440 }, { v: 100, u0: 1560, u1: 1690 }],
    ['through the door to the core', { u: 90 }, { u0: 2000, u1: 2300 }, { open: [door(5, 'f')] }]
  ],
  7: [
    ['up the first column', { u: 90 }, { v: 400, u0: 520, u1: 680 }],
    ['the second column', { u: 600, v: 400 }, { v: 380, u0: 1040, u1: 1200 }],
    ['the spring and the last ledge', { u: 1100, v: 380 }, { v: 560, u0: 1750, u1: 1990 }]
  ],
  8: [
    ['the stair', { u: 90 }, { v: 450, u0: 600, u1: 730 }],
    ['the bridge', { u: 640, v: 450 }, { v: 450, u0: 1780, u1: 1900 }],
    ['the last crystals', { u: 1830, v: 450 }, { v: 760, u0: 2160, u1: 2440 }]
  ],
  10: [
    ['past the first door', { u: 90 }, { u0: 880, u1: 1030 }, { open: [door(10, 'a')] }],
    ['over the pit', { u: 900 }, { u0: 1940, u1: 2050 }],
    ['past the second door to the core', { u: 1960 }, { u0: 2560, u1: 2820 }, { open: [door(10, 'b')] }]
  ],
  11: [
    ['to the switch ledge', { u: 90 }, { v: 195, u0: 70, u1: 180 }],
    ['over the crystal pit', { u: 90 }, { u0: 1480, u1: 1620 }, { open: [door(11, 'a')] }],
    ['the climb and the lift', { u: 1500 }, { v: 400, u0: 2820, u1: 2960 }],
    ['to the core', { u: 2870, v: 400 }, { v: 600, u0: 3180, u1: 3440 }]
  ]
}

describe('every B-side room can be finished', () => {
  it('there is a room for each summit, and a plan for each', () => { expect(Object.keys(LEGS).map(Number).map((id) => LEVELS[index(id)].bsideKey ?? id).sort((x, y) => x - y)).toEqual(Object.keys(BSIDE_OF).map(Number)) }) // (the generator yard, id 15, keeps the old stage 1 room)
  for (const [id, legs] of Object.entries(LEGS)) for (const [name, a, b, extra] of legs) {
    it(`stage ${id}: ${name}`, () => {
      const r = leg(Number(id), a, b, extra)
      expect(r.reached, JSON.stringify(r)).toBe(true)
    }, 400000)
  }
})

// (a dash refunds the air jump, so a skilled player can chain dashes over a pit without its crystals: only the locks are tested shut)
describe('and not without what each room is built around', () => {
  const NO = [
    ['stage 1 (now the generator yard): the first door shuts the way', 15, 1, { open: [] }],
    ['stage 1 (now the generator yard): the phase wall needs a dash', 15, 1, { open: [door(15, 'a')], dash: false }],
    ['stage 4: the pit needs its crystals', 4, 0, { crystals: false }],
    ['stage 5: the pocket needs a dash through its phase wall', 5, 2, { dash: false }],
    ['stage 5: the locked door shuts the way to the core', 5, 3, { open: [] }],
    ['stage 10: the first door shuts the way', 10, 0, { open: [] }],
    ['stage 10: the second door shuts the way to the core', 10, 2, { open: [] }],
    ['stage 11: the first door shuts the way', 11, 1, { open: [] }]
  ]
  for (const [name, id, n, extra] of NO) {
    it(name, () => {
      const [, a, b, base] = LEGS[id][n]
      const r = leg(id, a, b, { ...(base || {}), ...extra, max: 60000 })
      expect(r.reached, JSON.stringify(r)).toBe(false)
    }, 400000)
  }
})

describe('the rooms are built from sound pieces', () => {
  it('every platform, door and blocker of a room has a positive size and lies inside the level', () => {
    for (const id of LEVELS.filter((q) => q.bsides?.length).map((q) => q.id)) {
      const l = LEVELS[index(id)], r = l.bsides[0]
      for (const list of ['platforms', 'doors', 'blockers']) for (const o of l[list] || []) {
        if (o.bside !== r.id) continue
        expect(o.w > 0 && o.h > 0, `stage ${id} ${list} ${JSON.stringify(o).slice(0, 80)}`).toBe(true)
        expect(o.x >= r.x0 - 1 && o.x + o.w <= r.x1 + 1, `stage ${id} ${list} x ${o.x}`).toBe(true)
      }
    }
  })
})
