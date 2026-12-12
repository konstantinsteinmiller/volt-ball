// @ts-nocheck — drives engine internals
// The later stages' foes (bomber, swarm, the Diver's chicks, the stage 7 foreman) and what the bosses gained: slams,
// the half-health rampage, new attacks.
import { describe, expect, it } from 'vitest'
import { LEVELS } from '@/game/volt/levels.js'
import { TUNING as T } from '@/game/volt/tuning.js'
import { bossTakeHit, resetFoes } from '@/game/volt/enemies.js'
import { stageArt } from '@/game/volt/assetPlan.js'
import { DT, makeGame } from './bossBot'

const flat = () => {
  const g = makeGame(LEVELS.findIndex((l) => l.id === 4)); g.introT = 0; g.tut.retire() // (Threshold: a long stage with no first-play lessons — the first three are short and gentle)
  g.world.enemies = []; g.world.traps = []; g.world.breakables = []; g.world.mechs = []
  g.world.platforms = [{ x: 0, y: 720, w: 3000, h: 200 }]
  g.player.reset(900, 678, 1)
  return g
}
const foe = (type, x, y, extra = {}) => ({ x, y, w: 52, h: 40, type, x1: x, x2: x, baseX: x, baseY: y, phase: 0, hp: 24, maxHp: 24, shield: false, dir: -1, vx: 0, vy: 0, alive: true, hitFlash: 0, shootT: 0, noContact: type === 'swarm', ...extra })
const step = (g, secs, each) => { for (let t = 0; t < secs; t += DT) { each?.(t); g._step(DT) } }

describe('which stages carry them', () => {
  it('levels 5, 8, 10 and 11 have an air raid, level 7 the foreman; none appears before level 5', () => {
    // (Generator Yard, id 15, has the first hour's own red bugs: hp 12, asleep or nibbling — firstHour.js, firstHour.test.ts)
    for (const l of LEVELS.filter((q) => !q.boss && q.id !== 15)) {
      const types = new Set(l.enemies.map((e) => e.type))
      expect(types.has('swarm') || types.has('bomber'), `stage ${l.id}`).toBe([5, 8, 10, 11].includes(l.id))
      expect(types.has('brute'), `stage ${l.id}`).toBe(l.id === 7)
    }
  })
  it('their paintings are loaded with their stage', () => {
    expect(stageArt(LEVELS[6])).toEqual(expect.arrayContaining(['rig/bomber-body', 'rig/swarm-bug']))
    expect(stageArt(LEVELS[8])).toEqual(expect.arrayContaining(['rig/brute-body', 'prop/mech-wrecked']))
    expect(stageArt(LEVELS[7])).toContain('rig/chick-body')
  })
})

describe('the bomber', () => {
  const setup = () => { const g = flat(); g.world.enemies = [foe('bomber', 900 - 11, 400, { x1: 889, x2: 889 })]; return g }
  it('bombs a ball underneath, and the blast drains it', () => {
    const g = setup(), v = g.player.volt
    step(g, 3)
    expect(g.player.volt).toBeLessThan(v - T.bombDrain + 2)
  })
  it('a girder is a roof: nothing reaches a ball under it', () => {
    const g = setup()
    g.world.platforms.push({ x: 840, y: 550, w: 150, h: 18 })
    const v = g.player.volt
    step(g, 6)
    expect(g.player.volt).toBeGreaterThan(v - 4) // only the passive drain
  })
})

describe('the swarm', () => {
  const setup = (x = 1250) => { const g = flat(); g.world.enemies = [foe('swarm', x, 600)]; return g }
  it('sleeps until the ball is near, then follows for good, through walls', () => {
    const g = setup(2400), e = g.world.enemies[0]
    step(g, 2)
    expect(e.awake).toBeFalsy()
    g.player.x = 2200
    step(g, 0.5)
    expect(e.awake).toBe(true)
    g.world.platforms.push({ x: 1800, y: 300, w: 40, h: 420, wall: true })
    g.player.x = 1500
    step(g, 6, () => { g.player.volt = 100 })
    expect(Math.abs(e.x - g.player.x)).toBeLessThan(90)
  })
  it('bites once a second while it is on the ball, 5 to 8 percent a time', () => {
    expect(T.swarmDrain).toBeGreaterThanOrEqual(5); expect(T.swarmDrain).toBeLessThanOrEqual(8)
    const g = setup(960)
    step(g, 2)
    const v = g.player.volt
    step(g, 4)
    const lost = v - g.player.volt - T.voltDecayPerSec * 4
    expect(lost / T.swarmDrain).toBeGreaterThanOrEqual(3.5)
    expect(lost / T.swarmDrain).toBeLessThanOrEqual(4.5)
  })
  it('a few quick shots kill it, and a respawn puts it back to sleep', () => {
    const g = setup(960), e = g.world.enemies[0]
    step(g, 1)
    resetFoes(g.world)
    expect(e.awake).toBe(false)
    for (let i = 0; i < 3; i++) g.world.damageEnemy(e, T.beamTapDmg)
    expect(e.alive).toBe(false)
  })
})

describe('the Diver and its chicks', () => {
  it('spawns up to three that follow, barely hurt and drop no energy', () => {
    const g = makeGame(7); g.introT = 0
    step(g, 14, () => { g.player.volt = 100; g.player.invuln = 1 })
    const chicks = g.world.enemies.filter((e) => e.type === 'chick' && e.alive)
    expect(chicks.length).toBeGreaterThanOrEqual(1)
    expect(chicks.length).toBeLessThanOrEqual(T.chickMax + 1)
    expect(chicks[0].contact).toBeLessThanOrEqual(5)
    expect(chicks[0].noDrop).toBe(true)
  })
})

describe('every boss', () => {
  const states = (lv, secs, hurt = 0) => {
    const g = makeGame(lv, 3); g.introT = 0
    const b = g.world.boss
    if (hurt) b.armor = Math.max(1, Math.floor(b.maxArmor * (1 - hurt)))
    const seen = new Set(); let raged = 0, mines = 0, wind = 0, barrage = 0, cross = 0
    step(g, secs, () => {
      g.player.volt = 100; g.player.invuln = 1; g.player.alive = true
      seen.add(b.state); if (b.rampage > 0) raged += DT
      mines += g.world.mines.length ? 1 : 0; wind += g.world.wind ? 1 : 0; barrage += b.walk ? 1 : 0; cross += g.world.projectiles.some((q) => q.skin === 'cross') ? 1 : 0
    })
    return { seen, raged, mines, wind, barrage, cross }
  }
  for (const [lv, name] of [[3, 'Gunner'], [7, 'Storm Flutter'], [10, 'Bastion Flicker'], [13, 'The Final Flicker']]) {
    it(`${name} slams, gets stuck on the floor, and rages once for 8 seconds below half`, () => {
      const r = states(lv, 60, 0.6)
      expect(r.seen.has('plunge'), 'slams').toBe(true)
      expect(r.seen.has('grounded'), 'is stuck after').toBe(true)
      expect(r.raged).toBeGreaterThan(7.5)
      expect(r.raged).toBeLessThan(8.5)
    })
    it(`${name} does not rage while it is above half`, () => { expect(states(lv, 12).raged).toBe(0) })
  }
  it('each has its own new attacks', () => {
    const gunner = states(3, 90, 0.45), diver = states(7, 90, 0.45), warden = states(10, 200, 0.45)
    // the Gunner fights with three moves only since 5 Dec 2026 (gunnerMoves.test.ts): no mines, no walking barrage
    expect(gunner.seen.has('fan') && gunner.seen.has('rain') && gunner.seen.has('plunge'), 'fan, flight, slam').toBe(true)
    expect(gunner.mines + gunner.barrage, 'no mines, no barrage').toBe(0)
    expect(diver.wind, 'gust').toBeGreaterThan(0)
    expect(warden.cross, 'crossfire').toBeGreaterThan(0)
  })
  it('a slam hits 35 percent harder than it did', () => { expect(T.slamMult).toBe(1.35) })
  it('a shot from the floor wins back less than one from a perch', () => {
    const caps = (y) => {
      const g = makeGame(3); g.world.capsules = []
      g.player.y = y
      bossTakeHit(g.world, null, null, g.player, 1)
      return g.world.capsules.reduce((t, c) => t + (c.big ? 30 : 10), 0)
    }
    expect(caps(680 - 42)).toBeLessThan(caps(200))
  })
})

describe('the foreman (stage 7)', () => {
  const arena = () => {
    const g = makeGame(8); g.introT = 0
    const pas = g.world.level.passages.find((p) => p.kind === 'boss')
    const boss = g.world.enemies.find((e) => e.type === 'brute')
    const m = g.world.mechs.find((q) => q.noReboot)
    const door = g.world.doors.find((d) => d.openOnKill === 'foreman')
    g.world.enemies = g.world.enemies.filter((e) => e === boss)
    g.player.reset(m.x - 120, pas.floorY - 42, 1)
    return { g, boss, m, door, pas, p: g.player }
  }
  it('is armoured: no shot takes it in one, fists bite best', () => {
    const { g, boss } = arena()
    g.world.damageEnemy(boss, T.beamMaxDmg, 'beam')
    expect(boss.hp).toBe(boss.maxHp - 250)
    g.world.damageEnemy(boss, 900, 'fist')
    expect(boss.hp).toBe(boss.maxHp - 340)
  })
  it('the door holds until it falls', () => {
    const { g, boss, door } = arena()
    step(g, 0.2)
    expect(door.open).toBe(false)
    boss.alive = false
    step(g, 0.2)
    expect(door.open).toBe(true)
  })
  it('the suit beats it: walk up, punch, hop its shockwaves, and the door opens', () => {
    const { g, boss, m, door, p } = arena()
    let j = false
    for (let t = 0; t < 90 && !door.open; t += DT) {
      const dx = boss.x + boss.w / 2 - p.cx
      const wave = g.world.projectiles.some((q) => q.skin === 'shock' && Math.abs(q.x - p.cx) < 160)
      g.uiMove = !p.ride ? 1 : Math.abs(dx) > 100 ? Math.sign(dx) : (p.facing !== Math.sign(dx) ? Math.sign(dx) : 0)
      g.dbgHold.beam = !!p.ride
      if (wave && p.onGround && !j) { g._jumpInput(); j = true }
      if (!wave) j = false
      p.volt = 100
      g._step(DT)
    }
    expect(door.open, `foreman hp ${boss.hp}, suit ${m.state} ${m.armor}`).toBe(true)
  })
  it('wrecked, the suit stays a wreck and the ball can still finish on foot', () => {
    const { g, boss, m, door, p } = arena()
    for (let t = 0; t < 2 && !p.ride; t += DT) { g.uiMove = 1; g._step(DT) }
    expect(p.ride).toBe(m)
    for (let k = 0; k < 8; k++) { p.invuln = 0; p.dashing = false; p.hit(5) }
    g.uiMove = 0
    step(g, 6, () => { p.volt = 100; p.invuln = 1 })
    expect(m.state).toBe('wrecked')
    expect(p.ride).toBeNull()
    for (let i = 0; i < 6 && boss.alive; i++) g.world.damageEnemy(boss, T.beamMaxDmg, 'beam')
    expect(boss.alive).toBe(false)
    step(g, 0.2)
    expect(door.open).toBe(true)
  })
  it('a death puts the foreman back whole and the suit back in one piece', () => {
    const { g, boss, m } = arena()
    g.world.damageEnemy(boss, 900, 'fist'); m.state = 'wrecked'
    g._die()
    expect(boss.hp).toBe(boss.maxHp)
    expect(m.state).toBe('parked')
  })
})
