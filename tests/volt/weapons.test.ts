// @ts-nocheck
// The boss-weapon arsenal (roadmap Phase 4): the Gunner's Arc Mortar unlocks
// with the Gunner, costs Volt per shell, bursts in a radius, never replaces the
// Max Power shot for armor, and a switch never fires a charging beam.
import { describe, expect, it } from 'vitest'
import { mortarBlast, unlockedWeapons } from '@/game/volt/weapons.js'
import { makeGame } from './bossBot'
/** The listed prices: stage 1's actions are 30 % cheaper since the 0.6.1 fit test (fitTest061.test pins that relief). */
const base = (g) => { g.player.costMul = 1; return g }

const DT = 1 / 120
const step = (g, n, input = {}) => { for (let i = 0; i < n; i++) { g.dbgHold.beam = !!input.beam; g._step(DT) } }

describe('arsenal', () => {
  it('only the Volt Buster until the Gunner falls', () => {
    expect(unlockedWeapons(1).map((w) => w.id)).toEqual(['buster'])
    expect(unlockedWeapons(4).map((w) => w.id)).toEqual(['buster'])
    expect(unlockedWeapons(5).map((w) => w.id)).toEqual(['buster', 'mortar'])
    expect(unlockedWeapons(9).map((w) => w.id)).toEqual(['buster', 'mortar', 'feather'])
    expect(unlockedWeapons(12).map((w) => w.id)).toEqual(['buster', 'mortar', 'feather', 'coil'])
  })

  it('Storm Feather: three piercing darts, each enemy hit once per dart', () => {
    const g = base(makeGame(0)); g.introT = 0
    g.prism_state.unlockedCount = 10
    g.cycleWeapon(); g.cycleWeapon()
    expect(g.arsenal.current).toBe('feather')
    const p = g.player
    // a flat test floor, so no stage geometry stops the darts
    g.world.platforms = [{ x: 0, y: 800, w: 5000, h: 100, dx: 0, dy: 0 }]; g.world.breakables = []; g.world.doors = []; g.world.blockers = []
    p.x = 500; p.y = 800 - p.h; p.vx = p.vy = 0
    const mk = (x) => ({ x, y: p.cy - 15, w: 30, h: 30, type: 'patrol', x1: x, x2: x, baseY: p.cy - 15, baseX: x, phase: 0, hp: 50, maxHp: 50, shield: false, dir: 1, vx: 0, vy: 0, alive: true, hitFlash: 0 })
    g.player.facing = 1
    const a = mk(p.cx + 200), b = mk(p.cx + 320) // beyond where the spread darts drift past them
    g.world.enemies = [a, b]
    step(g, 1, { beam: true })
    expect(g.world.projectiles.filter((q) => q.kind === 'feather').length).toBe(3)
    step(g, 40)
    // the level dart passed through both, 20 each, once
    expect(a.hp).toBe(30); expect(b.hp).toBe(30)
  })

  it('Q does nothing with one weapon; with the mortar it cycles and back', () => {
    const g = base(makeGame(0))
    g.cycleWeapon(); expect(g.arsenal.current).toBe('buster')
    g.prism_state.unlockedCount = 6
    g.cycleWeapon(); expect(g.arsenal.current).toBe('mortar')
    g.cycleWeapon(); expect(g.arsenal.current).toBe('buster')
  })

  it('a shell costs its Volt, arcs under gravity and bursts on landing', () => {
    const g = base(makeGame(0)); g.introT = 0
    g.prism_state.unlockedCount = 6; g.cycleWeapon()
    g.world.enemies = []
    g.player.reset(1100, 678, 1) // (on the floor: Spark's arrival rides a cable, which charges the bar)
    g.player.volt = 100
    step(g, 1, { beam: true })
    const shell = g.world.projectiles.find((p) => p.kind === 'mortar')
    expect(shell).toBeTruthy()
    expect(g.player.volt).toBeLessThanOrEqual(100 - 6 + 0.01)
    const y0 = shell.y
    step(g, 30)
    expect(shell.vy).toBeGreaterThan(-640 + 1) // gravity bends it
    step(g, 400)
    expect(g.world.projectiles.some((p) => p.kind === 'mortar')).toBe(false)
    expect(y0).toBeTypeOf('number')
  })

  it('the blast kills a walker in its radius but not an armored turret', () => {
    const g = base(makeGame(0)); g.introT = 0
    const w = g.world
    const walker = { x: 600, y: 600, w: 30, h: 30, type: 'patrol', x1: 600, x2: 600, baseY: 600, baseX: 600, phase: 0, hp: 12, maxHp: 12, shield: false, dir: 1, vx: 0, vy: 0, alive: true, hitFlash: 0 }
    const turret = { ...walker, x: 650, type: 'shooter', hp: 900, maxHp: 900, shootT: 99 }
    w.enemies = [walker, turret]
    mortarBlast(w, 625, 615)
    expect(walker.alive).toBe(false)
    expect(turret.alive).toBe(true)
    expect(w.blasts.length).toBe(1)
  })

  it('switching while the buster charges drops the shot instead of firing it', () => {
    const g = base(makeGame(0)); g.introT = 0
    g.prism_state.unlockedCount = 6
    g.world.enemies = []
    step(g, 120, { beam: true }) // charging
    expect(g.skills.beamCharge).toBeGreaterThan(0.5)
    g.cycleWeapon()
    step(g, 2, { beam: false })
    expect(g.world.beamBlast).toBeFalsy()
  })

  it('beating the Gunner reports the mortar as a new weapon', () => {
    const g = makeGame(3)
    let res = null; g.ui.showResult = (r) => { res = r }
    g.prism_state.unlockedCount = 4
    g._win(true)
    expect(res.newWeapon).toBe('mortar')
  })

  it('Boomer Coil: one loop — out, up and over, sweeping back behind the thrower', () => {
    const g = base(makeGame(0)); g.introT = 0
    g.world.platforms = [{ x: 0, y: 800, w: 5000, h: 100, dx: 0, dy: 0 }]; g.world.breakables = []; g.world.doors = []; g.world.blockers = []; g.world.enemies = []
    const p = g.player; p.x = 1000; p.y = 800 - p.h; p.vx = p.vy = 0; p.facing = 1
    g.prism_state.unlockedCount = 13
    while (g.arsenal.current !== 'coil') g.cycleWeapon()
    step(g, 1, { beam: true })
    const c = g.world.projectiles.find((q) => q.kind === 'coil')
    let maxX = c.x, minX = c.x, minY = c.y
    for (let i = 0; i < 260 && g.world.projectiles.includes(c); i++) { step(g, 1); maxX = Math.max(maxX, c.x); minX = Math.min(minX, c.x); minY = Math.min(minY, c.y) }
    expect(maxX - p.cx).toBeGreaterThan(150)   // it went out
    expect(p.cy - minY).toBeGreaterThan(300)   // up and over: a loop, not a line
    expect(p.cx - minX).toBeGreaterThan(100)   // and swept back behind the thrower
  })
})
