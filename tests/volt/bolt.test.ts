// @ts-nocheck
// Bolt, the robot companion: freed from his cage in stage 4, called with B, he drops in as a spring pad that throws the hero higher than
// any jump, for Volt; he barks at hidden stashes; the extra secrets hang on ledges only his pad reaches.
import { describe, expect, it } from 'vitest'
import { LEVELS } from '@/game/volt/levels.js'
import { BOLT } from '@/game/volt/bolt.js'
import { TUNING as T } from '@/game/volt/tuning.js'
import { TH } from '@/game/volt/secondAct.js'
import { DT, makeGame } from './bossBot'

const idx = (id) => LEVELS.findIndex((l) => l.id === id)
const game = (id, opts = {}) => {
  const saved = []
  const g = makeGame(idx(id), 1, undefined, { bolt: { load: () => !!opts.unlocked, save: (v) => saved.push(v) } })
  g.introT = 0; g.tut.retire(); g.world.enemies = []
  return { g, saved }
}
// where his stash stands: Threshold is written whole (secondAct.js), its kennel by the second beacon; later stages cut in a nook
const kennelOf = (id, kind = 'nook') => id === 4
  ? { x: TH.boltLedge[0] - 400, w: 800, floorY: 720 }
  : LEVELS[idx(id)].passages.find((p) => p.kind === kind)
const onFloor = (g, x, floorY) => { const p = g.player; p.reset(x, floorY - p.h, 1); p.onGround = true; p.volt = 100; for (let t = 0; t < 0.3; t += DT) g._step(DT) }

describe('Bolt', () => {
  it('is caged in stage 4 only, and breaking the cage frees him for good', () => {
    for (const l of LEVELS) expect((l.breakables || []).some((b) => b.cage), `stage ${l.id}`).toBe(l.id === 4)
    const { g, saved } = game(4)
    const cage = g.world.breakables.find((b) => b.cage), pas = kennelOf(4)
    expect(cage && cage.alive).toBe(true)
    expect(g.bolt.unlocked).toBe(false)
    g.world.damageBreakable(cage, 500, 'beam')
    for (let t = 0; t < 0.2; t += DT) g._step(DT)
    expect(g.bolt.unlocked).toBe(true)
    expect(saved).toEqual([true])
    expect(pas).toBeTruthy()
  })
  it('nothing happens before he is freed (B answers with nothing)', () => {
    const { g } = game(4)
    onFloor(g, 300, 760)
    expect(g.callBolt()).toBe(false)
    expect(g.world.boltPad).toBeFalsy()
  })
  it('B drops him under the hero as a spring pad: Volt is spent, a second call waits out the cooldown', () => {
    const { g } = game(4, { unlocked: true })
    const pas = kennelOf(4)
    onFloor(g, pas.x + 200, pas.floorY)
    const v = g.player.volt
    expect(g.callBolt()).toBe(true)
    expect(g.player.volt).toBeLessThanOrEqual(v - BOLT.cost + 1)
    expect(g.world.boltPad.spring).toBe(BOLT.spring)
    expect(g.callBolt()).toBe(false)
  })
  it('too poor, and he does not come', () => {
    const { g } = game(4, { unlocked: true })
    onFloor(g, 300, 760); g.player.volt = BOLT.cost - 5
    expect(g.callBolt()).toBe(false)
  })
  it('standing on his pad throws the hero far above any double jump, and the pad is spent', () => {
    const { g } = game(4, { unlocked: true })
    const pas = kennelOf(4)
    onFloor(g, pas.x + 200, pas.floorY)
    const p = g.player, y0 = p.y + p.h
    g.callBolt()
    let top = y0
    for (let t = 0; t < 2.4; t += DT) { g._step(DT); top = Math.min(top, p.y + p.h) }
    expect(y0 - top).toBeGreaterThan(400) // a double jump alone is 298
    expect(g.world.boltPad).toBeFalsy()
  })
  it('the ledges with his secrets are out of every jump, and his pad (and a double jump after it) reaches them', () => {
    for (const [id, kind] of [[4, 'kennel'], [5, 'nook'], [7, 'nook'], [8, 'nook'], [10, 'nook'], [11, 'nook']]) {
      const lv = LEVELS[idx(id)], pas = kennelOf(id, kind)
      expect(pas, `stage ${id}`).toBeTruthy()
      const stash = lv.capsules.filter((c) => c.bolt && c.x > pas.x && c.x < pas.x + pas.w)
      expect(stash.length, `stage ${id} stash`).toBeGreaterThanOrEqual(3)
      const h = pas.floorY - Math.min(...stash.map((c) => c.y))
      expect(h, `stage ${id}`).toBeGreaterThan(298 + 40)  // beyond the double jump
      expect(h, `stage ${id}`).toBeLessThan(430 + 298)    // within the pad and a double jump
    }
  })
  it('the hero reaches the stash of stage 4 with the pad (pad, double jump, drift), and Bolt barks near it', () => {
    const lv = LEVELS[idx(4)], pas = kennelOf(4)
    const ledge = lv.platforms.find((q) => !q.wall && q.x === TH.boltLedge[0] && q.y < pas.floorY - 400)
    // the bark
    const b = game(4, { unlocked: true }).g
    onFloor(b, ledge.x - 100, pas.floorY)
    b.bolt.barkT = 0
    for (let t = 0; t < 0.3; t += DT) b._step(DT)
    expect(b.world.boltBark || b.juice.callouts.cur?.kind === 'woof').toBeTruthy()
    // the climb: some start and drift timing lands on the ledge
    let landed = false
    for (const dx of [-260, -200, -150, -100]) for (const drift of [0.3, 0.6, 0.9]) {
      if (landed) break
      const { g } = game(4, { unlocked: true }), p = g.player
      onFloor(g, ledge.x + dx, pas.floorY)
      g.bolt.barkT = 99
      g.callBolt()
      for (let t = 0; t < 4 && !landed; t += DT) {
        g.uiMove = t > drift ? 1 : 0
        if (t > 0.97 && t < 1.0) g._jumpInput()
        g._step(DT)
        if (p.onGround && Math.abs(p.y + p.h - ledge.y) < 3 && p.x > ledge.x) landed = true
      }
    }
    expect(landed).toBe(true)
  })
})
