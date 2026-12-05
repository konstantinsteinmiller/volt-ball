// @ts-nocheck — drives engine internals the JS modules do not type
// The 0.8.6 fit test follow-ups (reports/p4d-events-0.8.6, actions 1–4, and the owner's notes of 5 Dec 2026):
//  - Spark's guardian is a small tank parked against the gate, tied to it by a live tether, a bouncing charged-shot icon over it;
//  - Gap Run's charged field is 70 across, with a hatch in its ceiling a wall-jumper gets through, and its dash ghost stays up;
//  - the dash and the burst buttons arrive with the lesson that needs them;
//  - the stage-clear banner draws the road to the boss and promises the next skill;
//  - the Storm Flutter mocks the hero near Spark's exit;
//  - analytics: blocked / S01 / p10, jump / first / S01, focus / never / S01.
import { describe, expect, it } from 'vitest'
import { LEVELS, SPARK_OPEN as SO } from '@/game/volt/levels.js'
import { GATE_HOLE, ZAP_W } from '@/game/volt/mechPassages.js'
import { GAP_RUN_AT, NUDGE_S, SKILL_INTRO_REACH, SPARK_TAUNT_AT, skillsShown } from '@/game/volt/game.js'
import { clearRoad, STAGE_SKILLS } from '@/game/volt/clearRoad.js'
import { chargeHop } from '@/game/volt/render.js'
import { Analytics } from '@/game/volt/analytics.js'
import { TUNING } from '@/game/volt/tuning.js'
import { DT, makeGame } from './bossBot'

const SPARK = LEVELS.findIndex((l) => l.id === 1)
const GAP = LEVELS.findIndex((l) => l.id === 14)

describe("Spark's guardian (report action 1)", () => {
  it('is one small tank, parked just before the sealed gate, two plain taps from gone', () => {
    const g = makeGame(SPARK)
    const gs = g.world.enemies.filter((e) => e.guardian)
    expect(gs.length).toBe(1)
    const t = gs[0], e = g.world.exit
    expect(t.type).toBe('tank')
    expect(t.w).toBeLessThan(96) // smaller than the stage guardians' tanks
    expect(e.x - (t.x + t.w)).toBeGreaterThanOrEqual(40) // room for the tether to show between them
    expect(e.x - (t.x + t.w)).toBeLessThan(140)
    expect(t.y + t.h).toBe(e.y + e.h) // on the gate's floor
    expect(Math.ceil(t.hp / TUNING.beamTapDmg)).toBeLessThanOrEqual(2)
    expect(g.world.exitLocked).toBe(true)
  })
  it('a bouncing charged-shot icon hangs over it, and goes once the gate is open', () => {
    const l = LEVELS[SPARK], t = l.enemies.find((e) => e.guardian)
    const h = (l.chargeHints || []).find((q) => q.bounce)
    expect(h).toBeTruthy()
    expect(Math.abs(h.x - (t.x + t.w / 2))).toBeLessThan(160)
    expect(h.y).toBeLessThan(t.y)
    // the hop: up off the ground, then a squash on landing
    const lifts = Array.from({ length: 90 }, (_, k) => chargeHop(k / 100))
    expect(Math.max(...lifts.map((q) => q.lift))).toBeGreaterThan(20)
    expect(Math.max(...lifts.map((q) => q.sx))).toBeGreaterThan(1.05)
  })
  it('the gate opens when it falls', () => {
    const g = makeGame(SPARK); g.introT = 0
    const t = g.world.enemies.find((e) => e.guardian)
    t.alive = false
    g._step(DT)
    expect(g.world.exitLocked).toBe(false)
  })
  it('its tip may slow the world now, and points at the shot', async () => {
    const { NO_FREEZE } = await import('@/game/volt/tips.js')
    expect(NO_FREEZE.has('guardian')).toBe(false)
  })
})

describe("Gap Run's charged field (owner, 5 Dec 2026)", () => {
  const field = () => {
    const g = makeGame(GAP)
    const z = g.world.zaps[0]
    const sill = g.world.platforms.find((q) => q.gateHole && q.x < z.x && q.x + q.w > z.x + z.w)
    const lintel = g.world.platforms.find((q) => q.wall && q.slick && q.x === sill?.x && q.y + q.h <= sill.y)
    return { g, z, sill, lintel }
  }
  it('is 70 across, 20 % narrower than 87, on the same centre', () => {
    const { z } = field()
    expect(ZAP_W).toBe(70)
    expect(z.w).toBe(70)
    expect(Math.abs(z.x + z.w / 2 - (400 + 362 + 87 / 2))).toBeLessThanOrEqual(1)
  })
  it('has a hatch in its ceiling at the steel doors\' heights: stone under it, slick over it', () => {
    const { z, sill, lintel } = field()
    expect(sill).toBeTruthy(); expect(lintel).toBeTruthy()
    const floor = z.y + z.h
    expect(floor - sill.y).toBe(GATE_HOLE[0])
    expect(floor - (lintel.y + lintel.h)).toBe(GATE_HOLE[1])
    expect(sill.slick).toBeFalsy()
    expect(sill.y + sill.h).toBe(z.y) // the field's own ceiling: nothing between it and the stone
  })
  it('a ball that never dashes wall-jumps up the stone and through the hatch, unhurt by the field', () => {
    const { g, z, sill } = field()
    g.introT = 0; g.tut.retire?.(); g.tips.retire?.()
    const w = g.world, p = g.player
    w.enemies = []; w.projectiles = []
    const floor = z.y + z.h
    p.x = sill.x - p.w - 30; p.y = floor - p.h; p.vx = p.vy = 0; p.onGround = true; p.volt = 100
    let prev = false, through = false, bitten = false
    for (let t = 0; t < 10 && !through; t += DT) {
      const jump = p.onGround || p.wallDir !== 0 || (p.vy > -60 && p.airJumps > 0)
      g.uiMove = 1
      if (jump && !prev) g._jumpInput()
      prev = jump
      g._step(DT)
      if (z.flash > 0) bitten = true
      p.volt = 100
      if (p.x > sill.x + sill.w + 4) through = true
    }
    expect(through, `stuck at x=${p.x.toFixed(0)} y=${p.y.toFixed(0)}`).toBe(true)
    expect(bitten).toBe(false)
    expect(p.alive).toBe(true)
  })
  it('a plain double jump does not reach the hatch (it is the way for a ball that climbs, not a skip)', () => {
    const { z, sill } = field()
    expect(z.y + z.h - sill.y).toBeGreaterThan(298)
  })
  it('its dash ghost stays on a loop until the ball is through, and comes back at a field not crossed yet', async () => {
    const { TIP_IDS } = await import('@/game/volt/tips.js')
    // every tip seen already (the field's on an earlier attempt): only the ghost's return can show
    const box = { seen: [...TIP_IDS] }
    const g = makeGame(GAP, 1, undefined, { tips: { load: () => box.seen, save: (r) => { box.seen = r } } })
    g.introT = 0; g.tut.retire?.(); g.world.enemies = []
    const z = g.world.zaps[0], p = g.player
    const hold = () => { p.x = z.x - 200; p.y = z.y + z.h - p.h; p.vx = 0; p.vy = 0; p.onGround = true }
    const step = (sec) => { for (let t = 0; t < sec; t += 1 / 60) { hold(); g._view = g.computeView(); g.tips.frame(1 / 60); g._step(DT); g._step(DT) } }
    step(1)
    expect(g.tips.cur?.id).toBe('zap')
    expect(g.tips.cur?.frozen).toBe(false)
    expect(g.tips.cur?.ghost?.frames?.length).toBeGreaterThan(0)
    step(14) // long past a live tip's cap, still up while the ball waits before the field
    expect(g.tips.cur?.id).toBe('zap')
    // through it: gone, and not offered again
    p.x = z.x + z.w + 40
    for (let t = 0; t < 1; t += 1 / 60) { g.tips.frame(1 / 60); g._step(DT); g._step(DT) }
    expect(z.crossed).toBe(true)
    expect(g.tips.cur?.id).not.toBe('zap')
  })
})

describe('the dash and burst buttons arrive with their lessons (owner, 5 Dec 2026)', () => {
  const world = (zx, sx) => ({ zaps: [{ x: zx, y: 590, w: 70, h: 130 }], switches: [{ x: sx, y: 670, burst: true }], dashGaps: [] })
  const ball = (cx) => ({ cx, cy: 700 })
  it('neither on Spark; both from past Gap Run on, and on any stage once Gap Run was cleared', () => {
    expect(GAP_RUN_AT).toBe(1)
    expect(skillsShown(0, 1, ball(100), world(5000, 9000))).toEqual({ dash: false, radial: false })
    expect(skillsShown(2, 3, ball(100), world(5000, 9000))).toEqual({ dash: true, radial: true })
    expect(skillsShown(0, 3, ball(100), world(5000, 9000))).toEqual({ dash: true, radial: true })
  })
  it('on Gap Run: the dash at the charged field, the burst at the vault, and a shown one stays', () => {
    const w = world(800, 3400)
    expect(skillsShown(GAP_RUN_AT, 2, ball(100), w)).toEqual({ dash: false, radial: false })
    const atField = skillsShown(GAP_RUN_AT, 2, ball(800 - SKILL_INTRO_REACH + 20), w)
    expect(atField).toEqual({ dash: true, radial: false })
    expect(skillsShown(GAP_RUN_AT, 2, ball(100), w, atField)).toEqual({ dash: true, radial: false }) // a retry keeps it
    expect(skillsShown(GAP_RUN_AT, 2, ball(3400 - SKILL_INTRO_REACH + 20), w, atField)).toEqual({ dash: true, radial: true })
  })
  it('in the game: a new player on Gap Run gets the dash button as the field comes near, and the shell hears it once as fresh', () => {
    const g = makeGame(GAP); g.introT = 0; g.tut.retire?.(); g.tips.retire?.()
    const calls = []
    g.ui.skills = (v) => calls.push(v)
    g.prism_state.unlockedCount = 2
    g.loadLevel(GAP)
    expect(calls.at(-1)).toMatchObject({ dash: false, radial: false })
    const z = g.world.zaps[0], p = g.player
    p.reset(z.x - 300, z.y + z.h - p.h, 1)
    g._step(DT)
    expect(calls.at(-1)).toMatchObject({ dash: true, radial: false, fresh: 'dash' })
    const n = calls.length
    for (let i = 0; i < 20; i++) g._step(DT)
    expect(calls.length).toBe(n) // change-only
  })
  it('the static yard\'s first demand is the vault: no shield before its door, a burst sign before the vault', () => {
    const g = makeGame(GAP)
    const sw = g.world.switches.find((q) => q.burst)
    const door = g.world.doors.find((d) => d.id === sw.door)
    const shields = g.world.enemies.filter((e) => e.type === 'shielded' && !e.guardian)
    expect(shields.length).toBeGreaterThan(0)
    for (const e of shields) expect(Math.min(e.x, e.x1 ?? e.x)).toBeGreaterThan(door.x)
    const sign = g.world.signs.find((q) => q.kind === 'burst')
    expect(sign.x).toBeLessThan(sw.x)
    expect(sw.x - sign.x).toBeLessThan(400)
  })
  it('Conductor\'s lift switch has a burst sign too', () => {
    const l = LEVELS.find((q) => q.id === 2)
    const sw = l.switches.find((q) => q.burst)
    expect(l.signs.some((q) => q.kind === 'burst' && sw.x - q.x > 0 && sw.x - q.x < 400)).toBe(true)
  })
})

describe('the road on the stage-clear banner (report action 2)', () => {
  const boss = LEVELS.findIndex((l) => l.boss)
  it('after Spark: Spark done, Gap Run next, the rest, the Gunner; the dash and the burst promised', () => {
    const r = clearRoad(1)
    expect(r.nodes[0]).toBe('done')
    expect(r.nodes[1]).toBe('next')
    expect(r.nodes.at(-1)).toBe('boss')
    expect(r.nodes.length).toBe(boss + 1)
    expect(r.left).toBe(boss - 1)
    expect(r.boss).toBe(LEVELS[boss].boss.archetype)
    expect(r.skills).toEqual(STAGE_SKILLS[14])
  })
  it('the stage before the boss says the boss is next', () => {
    expect(clearRoad(boss).left).toBe(0)
    expect(clearRoad(boss).nodes.at(-1)).toBe('boss')
  })
  it('every promised skill has its painted icon', async () => {
    const index = (await import('@/game/volt/art-index.json')).default
    for (const keys of Object.values(STAGE_SKILLS)) for (const k of keys) expect(index[k], k).toBeTruthy()
    expect(index['ui/sign-burst']).toBeTruthy()
  })
})

describe('the Storm Flutter at Spark\'s exit (owner, 5 Dec 2026)', () => {
  it('crosses and mocks the hero once as the exit comes near, and not again', () => {
    const g = makeGame(SPARK); g.introT = 0; g.tut.retire?.(); g.tips.retire?.()
    g.flyby = null
    const e = g.world.exit, p = g.player
    p.reset(e.x - SPARK_TAUNT_AT - 200, e.y + e.h - p.h, 1)
    g._sparkTaunt()
    expect(g.flyby).toBeNull()
    p.reset(e.x - SPARK_TAUNT_AT + 100, e.y + e.h - p.h, 1)
    g._sparkTaunt()
    expect(g.flyby?.taunt).toBe(true)
    g.flyby = null
    g._sparkTaunt()
    expect(g.flyby).toBeNull()
  })
})

describe('the first click and the new analytics (report actions 3 and 4)', () => {
  it('the click that focuses the game rolls the ball a step', () => {
    const g = makeGame(SPARK); g.introT = 0
    expect(g._moveDir()).toBe(0)
    g.nudgeT = NUDGE_S
    expect(g._moveDir()).toBe(1)
  })
  const an = () => {
    const sent = []
    const a = new Analytics((c, w, x) => sent.push([c, w, x].join('/')))
    a.levelStart(1)
    return { a, sent }
  }
  it('blocked / S01 / p10 and jump / first / S01, each once', () => {
    const { a, sent } = an()
    a.blocked(0.12); a.blocked(0.13)
    a.firstJump(); a.firstJump()
    expect(sent.filter((s) => s.startsWith('blocked/'))).toEqual(['blocked/S01/p10'])
    expect(sent.filter((s) => s.startsWith('jump/'))).toEqual(['jump/first/S01'])
  })
})

describe('owner, 5 Dec 2026 (second round)', () => {
  it('the key legend holds on Spark until the ball is half way along, then may go for the rest of the attempt', async () => {
    const { LEGEND_HOLD } = await import('@/game/volt/game.js')
    const g = makeGame(SPARK); g.introT = 0
    const seen = []
    g.ui.legendHold = (v) => seen.push(v)
    const e = g.world.exit, x0 = g.world.spawn.x, at = (f) => { g.player.x = x0 + (e.x + e.w / 2 - x0) * f - g.player.w / 2; g._rs() }
    at(0.1); expect(seen.at(-1)).toBe(true)
    at(LEGEND_HOLD - 0.05); expect(seen.at(-1)).toBe(true)
    at(LEGEND_HOLD + 0.02); expect(seen.at(-1)).toBe(false)
    at(0.2); expect(seen.at(-1)).toBe(false) // walking back does not bring the hold back
    // ...and no other stage holds it
    const h = makeGame(GAP); const s2 = []; h.ui.legendHold = (v) => s2.push(v); h._rs()
    expect(s2.includes(true)).toBe(false)
  })
  it("Conductor's B-side door is open on a first visit; Generator Yard's stays locked until that stage is cleared", async () => {
    const { BSIDE_OPEN_AT } = await import('@/game/volt/game.js')
    expect(LEVELS[BSIDE_OPEN_AT].id).toBe(2)
    const c = makeGame(BSIDE_OPEN_AT)
    expect(c.prism_state.unlockedCount).toBeLessThanOrEqual(BSIDE_OPEN_AT + 1)
    expect(c.world.warps.length).toBeGreaterThan(0)
    for (const d of c.world.warps) expect(d.locked).toBe(false)
    const y = makeGame(LEVELS.findIndex((l) => l.id === 15))
    for (const d of y.world.warps) expect(d.locked).toBe(true)
  })
})

describe('owner, 5 Dec 2026 (third round)', () => {
  it('the airship drops a foe half way along Spark and Gap Run (a foe, not the prize)', async () => {
    const { dropSpots } = await import('@/game/volt/hooks.js')
    for (const i of [SPARK, GAP]) {
      const l = LEVELS[i], g = makeGame(i), x0 = l.spawn.x, x1 = l.exit.x + l.exit.w / 2
      const mid = dropSpots(l).find((d) => d.kind !== 'carrier')
      expect(mid, l.name).toBeTruthy()
      const f = (mid.x - x0) / (x1 - x0)
      expect(f, l.name).toBeGreaterThan(0.35); expect(f, l.name).toBeLessThan(0.65)
      expect(g.world.drops.some((d) => d.x === mid.x && !d.opening), l.name).toBe(true)
    }
  })
  it("Spark's mid drop is played: the ship crosses as the ball comes up to it and the drone lands over the floor", () => {
    const g = makeGame(SPARK); g.introT = 0; g.tut?.retire?.(); g.tips?.retire?.(); g.flyby = null
    g.world.hook = null // (Spark's opening ship has long crossed by the middle: one ship in the sky at a time)
    const d = g.world.drops[0], p = g.player
    g._view = { camX: d.x - 900, camY: d.y - 560, w: 1450, h: 720, scale: 1 }
    const at = d.x - 300
    p.reset(at, d.y - p.h, 1); p.onGround = true
    for (let t = 0; t < 8 && d.state !== 'done'; t += DT) { p.x = at; p.y = d.y - p.h; p.vy = 0; p.volt = 100; p.invuln = 9; g.flyby = null; g._step(DT) }
    expect(d.state).toBe('done')
    expect(d.foe.alive).toBe(true)
    expect(d.foe.type).toBe('float')
    expect(d.foe.carrier).toBeFalsy()
  })
  it("the Storm Flutter crosses Spark 2 s after the hero's arrival", async () => {
    const { SPARK_FLYBY_DELAY } = await import('@/game/volt/game.js')
    expect(SPARK_FLYBY_DELAY).toBe(2)
    const g = makeGame(SPARK)
    expect(g.flyby.t).toBeCloseTo(-2, 5)
    expect(makeGame(LEVELS.findIndex((l, i) => i > 0 && l.id !== 1 && !!LEVELS[i - 1]?.boss && !l.boss))?.flyby?.t ?? -5).toBeLessThan(-2) // (the others keep their 5 s)
  })
  it('every helper that teaches the charged shot fills like the hero ring: a loop that fills, then holds full', async () => {
    const { chargeLoop, CHARGE_HINT } = await import('@/game/volt/render.js')
    expect(chargeLoop(0)).toBe(0)
    expect(chargeLoop(CHARGE_HINT.fill / 2)).toBeCloseTo(0.5, 5)
    expect(chargeLoop(CHARGE_HINT.fill + 0.1)).toBe(1)
    expect(chargeLoop(CHARGE_HINT.fill + CHARGE_HINT.hold + 0.01)).toBeLessThan(0.05)
  })
})
