// @ts-nocheck
// The Gunner (owner, 5 Dec 2026: "too hard with his constant slam attacks"): a quarter of its moves are a slam, a quarter
// the horizontal flight (the bombing run), half the three-fireball fan, whose outer fireballs fly past the perches;
// and the stage's perches are 30 % shorter so the fireballs find the gaps.
import { describe, expect, it } from 'vitest'
import { LEVELS } from '@/game/volt/levels.js'
import { GUNNER_BAG, GUNNER_SPREAD, OUTER_TRIES, outerFireballAngle, perchInPath } from '@/game/volt/enemies.js'
import { makeGame } from './bossBot'

const DT = 1 / 120
const GUNNER = LEVELS.findIndex((l) => l.name === 'Gunner')

/** Fight it for `secs` with an untouchable ball standing at `px` on the floor; every move it starts, and what each fan fired. */
const watch = (seed, secs, px = 700) => {
  const g = makeGame(GUNNER, seed); g.introT = 0
  const b = g.world.boss, p = g.player
  const moves = [], fans = []
  let was = b.state, slamsRunning = 0, maxRun = 0
  for (let t = 0; t < secs; t += DT) {
    p.x = px; p.y = 680 - p.h; p.vx = 0; p.vy = 0; p.volt = 100; p.invuln = 1; p.alive = true
    const before = g.world.projectiles.filter((q) => q.from === 'boss').length
    g._step(DT)
    const s = b.state
    if (s !== was) {
      if (was === 'sway' && s === 'fan') moves.push('fan')
      if (was === 'sway' && s === 'rain') moves.push('rain')
      if (was === 'sway' && s === 'rise') { moves.push('slam'); slamsRunning = 0 }
      if (s === 'plunge') { slamsRunning++; maxRun = Math.max(maxRun, slamsRunning) }
      if (was === 'fan') fans.push(g.world.projectiles.filter((q) => q.from === 'boss').slice(before))
    }
    was = s
  }
  return { moves, fans, maxRun }
}

describe('the Gunner: slam a quarter, flight a quarter, fireballs half', () => {
  it('draws its moves from a bag of four: fan, fan, flight, slam', () => {
    expect([...GUNNER_BAG].sort()).toEqual(['fan', 'fan', 'rain', 'slam'])
  })
  for (const seed of [1, 7, 42]) {
    it(`every full round of four moves is two fans, one flight and one slam (seed ${seed})`, () => {
      const { moves } = watch(seed, 150)
      const rounds = Math.floor(moves.length / 4)
      expect(rounds).toBeGreaterThanOrEqual(5)
      for (let r = 0; r < rounds; r++) expect(moves.slice(r * 4, r * 4 + 4).sort(), `round ${r}: ${moves.join(' ')}`).toEqual(['fan', 'fan', 'rain', 'slam'])
      // and no slam or flight twice running, even across rounds
      for (let i = 1; i < moves.length; i++) if (moves[i] !== 'fan') expect(moves[i], moves.join(' ')).not.toBe(moves[i - 1])
    })
  }
  it('a slam is a single one, even against a ball that stays on the floor (no forced or double slams)', () => {
    expect(watch(3, 150).maxRun).toBe(1)
  })
  it('a fan is three fireballs: the middle one at the ball', () => {
    const { fans } = watch(5, 60)
    expect(fans.length).toBeGreaterThan(3)
    for (const f of fans) expect(f.length).toBe(3)
  })
})

describe('the outer fireballs fly past the perches', () => {
  const arena = () => makeGame(GUNNER, 1).world
  const floorY = 680
  it('the stage\'s perches are 30 % shorter, same centres (the wall tops against their walls)', () => {
    const l = LEVELS[GUNNER]
    const perches = l.platforms.filter((p) => !p.wall && p.w < l.w * 0.8).map((p) => [p.x + p.w / 2, p.y, p.w])
    expect(perches).toEqual([[220, 500, 140], [1180, 500, 140], [700, 380, 140], [420, 280, 112], [980, 280, 112], [62.5, 200, 77], [1337.5, 200, 77]])
  })
  it('whenever a clear path exists on its side, the outer fireball takes it; most of them now reach the floor', () => {
    const w = arena()
    let shots = 0, clear = 0, couldClear = 0
    for (let bx = 160; bx <= 1240; bx += 60) for (let px = 60; px <= 1340; px += 40) {
      const cy = 230, ang = Math.atan2(floorY - 20 - cy, px - bx)
      for (const side of [-1, 1]) {
        const a = outerFireballAngle(w, bx, cy, ang, side)
        shots++
        const ok = !perchInPath(w, bx, cy, a)
        if (ok) clear++
        const any = OUTER_TRIES.some((o) => !perchInPath(w, bx, cy, ang + side * o))
        if (any) { couldClear++; expect(ok, `boss ${bx}, ball ${px}, side ${side}`).toBe(true) }
        expect(Math.sign(a - ang)).toBe(side) // stays on its own side of the middle fireball
      }
    }
    expect(clear).toBe(couldClear)
    // measured over this grid: 23 % got through with the old fixed spread and full perches, 36 % with the shorter perches
    // alone, 83 % now; the rest are boxed in (the Gunner right over a perch)
    expect(clear / shots).toBeGreaterThan(0.8)
  })
  it('the shorter perches and the steering together let far more outer fireballs through than the old fixed spread did', () => {
    const w = arena()
    const old = { ...w, platforms: w.platforms.map((p) => (!p.wall && !p.bound && p.w < w.w * 0.8 ? { ...p, x: p.x - p.w * 0.15 / 0.7, w: p.w / 0.7 } : p)) }
    let before = 0, now = 0, n = 0
    for (let bx = 160; bx <= 1240; bx += 60) for (let px = 60; px <= 1340; px += 40) {
      const cy = 230, ang = Math.atan2(floorY - 20 - cy, px - bx)
      for (const side of [-1, 1]) {
        n++
        if (!perchInPath(old, bx, cy, ang + side * GUNNER_SPREAD)) before++
        if (!perchInPath(w, bx, cy, outerFireballAngle(w, bx, cy, ang, side))) now++
      }
    }
    expect(now / n).toBeGreaterThan(before / n * 3)
  })
})
