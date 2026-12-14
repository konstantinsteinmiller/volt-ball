// @ts-nocheck — the bot drives engine internals the JS modules do not type
// Owner, 4 Dec 2026: a playtester who had lost the suit stood at a steel door and rage-quit. Every steel barricade now has an
// opening in the wall above it, past a double jump: a ball without the suit wall-jumps up the stone under it and goes through.
import { describe, expect, it } from 'vitest'
import { LEVELS } from '@/game/volt/levels.js'
import { MECH } from '@/game/volt/mech.js'
import { GATE_HOLE } from '@/game/volt/mechPassages.js'
import { DT, makeGame } from './bossBot'

const JUMP_REACH = 298 // a jump and a double jump (the ball's feet)

/** Every steel barricade in every stage: [level index, the slab, the stone under the opening, the wall over it]. */
const gates = () => {
  const out = []
  LEVELS.forEach((L, i) => {
    const g = makeGame(i)
    for (const b of g.world.breakables) {
      if (!b.steel || b.machine) continue
      const sill = g.world.platforms.find((q) => q.gateHole && q.x <= b.x && q.x + q.w >= b.x + b.w)
      const lintel = g.world.platforms.find((q) => q.wall && q.slick && q.x === sill?.x && q.y + q.h <= sill.y)
      out.push({ i, name: L.name, b, sill, lintel })
    }
  })
  return out
}

/** The ball alone at the slab, facing it from `side` (-1: from the left), the foes and the suit gone. Plain controls: hold toward
 *  the wall; jump on the ground, again at the top of the jump, and whenever the ball is on the wall. */
const climb = (i, b, side) => {
  const g = makeGame(i)
  g.introT = 0; g.tut.retire?.()
  const w = g.world, p = g.player
  w.enemies = []; w.mechs = []; w.projectiles = []
  const floor = b.y + b.h
  p.x = side < 0 ? b.x - p.w - 30 : b.x + b.w + 30; p.y = floor - p.h; p.vx = p.vy = 0; p.onGround = true; p.volt = 100
  const toward = -side
  let prev = false, t = 0
  for (; t < 8; t += DT) {
    let jump = false
    if (p.onGround) jump = true
    else if (p.wallDir !== 0) jump = true
    else if (p.vy > -60 && p.airJumps > 0) jump = true
    g.uiMove = toward
    if (jump && !prev) g._jumpInput()
    prev = jump
    g._step(DT)
    if (side < 0 ? p.x > b.x + b.w + 4 : p.x + p.w < b.x - 4) return { through: true, t, alive: p.alive }
  }
  return { through: false, t, x: p.x, y: p.y, alive: p.alive }
}

describe('the opening over every steel barricade', () => {
  const all = gates()
  it('there are three, and each has its opening: a stone sill past a double jump, a gap the ball fits and the suit does not', () => {
    expect(all.length).toBe(3) // (Threshold's two went with its robot passage: it is written whole now, secondAct.js)
    for (const { name, b, sill, lintel } of all) {
      expect(sill, name).toBeTruthy(); expect(lintel, name).toBeTruthy()
      const floor = b.y + b.h
      expect(floor - sill.y, name).toBe(GATE_HOLE[0])
      expect(floor - sill.y, name).toBeGreaterThan(JUMP_REACH)
      expect(sill.slick, name).toBeFalsy() // stone: the wall jump holds on it
      const gap = sill.y - (lintel.y + lintel.h)
      expect(gap, name).toBeGreaterThanOrEqual(42 * 2)
      expect(gap, name).toBeLessThan(MECH.h)
    }
  })
  it('a ball without the suit cannot just jump in: it needs the wall', () => {
    expect(GATE_HOLE[0]).toBeGreaterThan(JUMP_REACH)
  })
  for (const side of [-1, 1]) {
    it(`a ball without the suit wall-jumps in and goes through every one, from the ${side < 0 ? 'left' : 'right'}`, () => {
      for (const { i, name, b } of all) {
        const r = climb(i, b, side)
        expect(r, `${name} at ${Math.round(b.x)}`).toMatchObject({ through: true, alive: true })
        expect(r.t, name).toBeLessThan(5)
      }
    })
  }
})
