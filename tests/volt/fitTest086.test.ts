// @ts-nocheck — drives engine internals the JS modules do not type
// The 0.8.6 fit test follow-ups (reports/p4d-events-0.8.6, actions 1–4, and the owner's notes of 5 Dec 2026):
//  - Spark's guardian is a small tank parked against the gate, tied to it by a live tether, a bouncing charged-shot icon over it;
//  - Gap Run's charged fields are 70 across; a ball that stands before one long enough has it short out (its fuse: the
//    hatch in the ceiling went with the first-hour redesign, firstHour.js), and the dash ghost stays up meanwhile;
//  - the dash and the burst buttons arrive with the lesson that needs them;
//  - the stage-clear banner draws the road to the boss and promises the next skill;
//  - the Storm Flutter mocks the hero near Spark's exit;
//  - analytics: blocked / S01 / p10, jump / first / S01, focus / never / S01.
import { describe, expect, it } from 'vitest'
import { LEVELS, SPARK_OPEN as SO } from '@/game/volt/levels.js'
import { ZAP_W } from '@/game/volt/mechPassages.js'
import { BURST_AT, GAP_RUN_AT, NUDGE_S, SKILL_INTRO_REACH, SPARK_TAUNT_AT, skillsShown } from '@/game/volt/game.js'
import { clearRoad, STAGE_SKILLS } from '@/game/volt/clearRoad.js'
import { chargeHop } from '@/game/volt/render.js'
import { Analytics } from '@/game/volt/analytics.js'
import { TUNING } from '@/game/volt/tuning.js'
import { DT, makeGame } from './bossBot'

const SPARK = LEVELS.findIndex((l) => l.id === 1)
const GAP = LEVELS.findIndex((l) => l.id === 14)
const YARD = LEVELS.findIndex((l) => l.id === 15)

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

describe("Gap Run's charged fields (owner, 5 Dec 2026; the first-hour redesign)", () => {
  const before = (g, z, back = 200) => { const p = g.player; p.x = z.x - back; p.y = z.y + z.h - p.h; p.vx = 0; p.vy = 0; p.onGround = true }
  const fresh = () => { const g = makeGame(GAP); g.introT = 0; g.tut.retire?.(); g.tips.retire?.(); g.world.enemies = []; g.world.projectiles = []; return g }
  it('are 70 across, each under a block to the sky, each with the dash on a post before it', () => {
    const l = LEVELS[GAP]
    expect(ZAP_W).toBe(70)
    expect(l.zaps.length).toBe(4)
    for (const z of l.zaps) {
      expect(z.w).toBe(70)
      expect(l.platforms.some((q) => q.x <= z.x && q.x + q.w >= z.x + z.w && q.y + q.h === z.y)).toBe(true)
      expect(l.signs.some((q) => q.kind === 'dash' && z.x - q.x > 0 && z.x - q.x < 260)).toBe(true)
    }
  })
  it('the first is SOFT: walking into it pushes the ball back and takes no Volt at all', () => {
    const g = fresh(), z = g.world.zaps[0], p = g.player
    expect(z.soft).toBe(true)
    before(g, z, 60); p.volt = 80
    let pushed = false
    for (let t = 0; t < 3; t += DT) { g.uiMove = 1; g._step(DT); if (p.vx < -100) pushed = true }
    expect(pushed).toBe(true)
    expect(p.volt).toBeGreaterThanOrEqual(80 - 3 * TUNING.voltDecayPerSec - 0.01) // (nothing but the passive trickle of 3 s)
    expect(p.x + p.w).toBeLessThanOrEqual(z.x + 2)
  })
  it('one dash crosses it', () => {
    const g = fresh(), z = g.world.zaps[0], p = g.player
    before(g, z, 60); p.volt = 100; p.dashCd = 0; p.facing = 1
    g.uiMove = 1; g._dashInput()
    for (let t = 0; t < 0.6; t += DT) g._step(DT)
    expect(p.x).toBeGreaterThan(z.x + z.w)
  })
  it('each has a fuse: it shorts out for a ball that stands before it that long (8 s the soft one, 10 s the others: 18 s was the longest wait of the bot playtest), and never while the ball is elsewhere', () => {
    expect(LEVELS[GAP].zaps.map((z) => z.fuse)).toEqual([8, 10, 10, 10])
    const g = fresh(), z = g.world.zaps[0]
    const n = g.world.zaps.length
    for (let t = 0; t < 30; t += DT) { g.player.x = 200; g.player.volt = 100; g._step(DT) } // back at the spawn: no fuse burns
    expect(g.world.zaps.length).toBe(n)
    for (let t = 0; t < z.fuse - 1; t += DT) { before(g, z); g._step(DT) }
    expect(g.world.zaps.includes(z)).toBe(true)
    for (let t = 0; t < 1.5; t += DT) { before(g, z); g._step(DT) }
    expect(g.world.zaps.includes(z)).toBe(false)
    // ...and the way is open on foot
    g.uiMove = 1
    for (let t = 0; t < 2; t += DT) g._step(DT)
    expect(g.player.x).toBeGreaterThan(z.x + z.w)
  })
  it('a biting field takes 10 % at most a touch (half that the first time), not the 20 the later stages take', () => {
    const g = fresh(), z = g.world.zaps[1], p = g.player
    expect(z.soft).toBeFalsy(); expect(z.drain).toBe(10)
    before(g, z, 60); p.volt = 80
    for (let t = 0; t < 0.6; t += DT) { g.uiMove = 1; g._step(DT) }
    expect(80 - p.volt).toBeGreaterThan(0)
    expect(80 - p.volt).toBeLessThanOrEqual(10)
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
    step(z.fuse - 3) // long past a live tip's cap, still up while the ball waits before the field (until its fuse blows)
    expect(g.tips.cur?.id).toBe('zap')
    // through it: gone, and not offered again
    p.x = z.x + z.w + 40
    for (let t = 0; t < 1; t += 1 / 60) { g.tips.frame(1 / 60); g._step(DT); g._step(DT) }
    expect(z.crossed).toBe(true)
    expect(g.world.zaps.includes(z)).toBe(true) // crossed with it still live: it stays for good
    expect(g.tips.cur?.id).not.toBe('zap')
  })
})

describe('the dash and burst buttons arrive with their lessons (owner, 5 Dec 2026)', () => {
  const world = (zx, sx) => ({ zaps: [{ x: zx, y: 590, w: 70, h: 130 }], switches: [{ x: sx, y: 670, burst: true }], dashGaps: [] })
  const ball = (cx) => ({ cx, cy: 700 })
  it('neither on Spark; the dash from past Gap Run on, the burst from past Generator Yard on, and each on any stage once its own was cleared', () => {
    expect(GAP_RUN_AT).toBe(1); expect(BURST_AT).toBe(2)
    expect(skillsShown(0, 1, ball(100), world(5000, 9000))).toEqual({ dash: false, radial: false })
    expect(skillsShown(2, 3, ball(100), world(5000, 9000))).toEqual({ dash: true, radial: false })
    expect(skillsShown(3, 4, ball(100), world(5000, 9000))).toEqual({ dash: true, radial: true })
    expect(skillsShown(0, 3, ball(100), world(5000, 9000))).toEqual({ dash: true, radial: false })
    expect(skillsShown(0, 4, ball(100), world(5000, 9000))).toEqual({ dash: true, radial: true })
  })
  it('on Gap Run: the dash at the charged field and no burst; on Generator Yard: the burst at its first burst switch (or its nest), and a shown one stays', () => {
    const w = world(800, 3400)
    expect(skillsShown(GAP_RUN_AT, 2, ball(100), w)).toEqual({ dash: false, radial: false })
    const atField = skillsShown(GAP_RUN_AT, 2, ball(800 - SKILL_INTRO_REACH + 20), w)
    expect(atField).toEqual({ dash: true, radial: false })
    expect(skillsShown(GAP_RUN_AT, 2, ball(100), w, atField)).toEqual({ dash: true, radial: false }) // a retry keeps it
    expect(skillsShown(GAP_RUN_AT, 2, ball(3400 - SKILL_INTRO_REACH + 20), w, atField)).toEqual({ dash: true, radial: false })
    expect(skillsShown(BURST_AT, 3, ball(100), w)).toEqual({ dash: true, radial: false })
    expect(skillsShown(BURST_AT, 3, ball(3400 - SKILL_INTRO_REACH + 20), w)).toEqual({ dash: true, radial: true })
    // the stage's own mark (the nest of sleeping bugs) comes before any switch
    const nest = { ...w, level: { skillAt: { radial: 1180 } } }
    expect(skillsShown(BURST_AT, 3, ball(1180 - SKILL_INTRO_REACH + 20), nest)).toEqual({ dash: true, radial: true })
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
  it('in the game: on Generator Yard the burst button arrives as the nest of sleeping bugs comes near', () => {
    const g = makeGame(YARD); g.introT = 0; g.tut.retire?.(); g.tips.retire?.()
    const calls = []
    g.ui.skills = (v) => calls.push(v)
    g.prism_state.unlockedCount = 3
    g.loadLevel(YARD)
    expect(calls.at(-1)).toMatchObject({ dash: true, radial: false })
    const at = LEVELS[YARD].skillAt.radial, p = g.player
    p.reset(at - 300, 720 - p.h, 1)
    g._step(DT)
    expect(calls.at(-1)).toMatchObject({ dash: true, radial: true, fresh: 'radial' })
  })
  it('every burst switch before the Gunner has the burst on a post before it, and no shielded foe stands anywhere on those stages', () => {
    for (const l of LEVELS.slice(0, 3)) {
      for (const sw of (l.switches || []).filter((q) => q.burst)) expect(l.signs.some((q) => q.kind === 'burst' && sw.x - q.x > 0 && sw.x - q.x < 420), `${l.name} switch at ${sw.x}`).toBe(true)
      expect((l.enemies || []).some((e) => e.type === 'shielded'), l.name).toBe(false)
    }
    expect(LEVELS[YARD].switches.filter((q) => q.burst).length).toBe(2)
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
  it("the first B-side door (Threshold's, the stage after the Gunner) is open on a first visit; no stage before the Gunner has one", async () => {
    const { BSIDE_OPEN_AT } = await import('@/game/volt/game.js')
    expect(LEVELS[BSIDE_OPEN_AT].id).toBe(4)
    const c = makeGame(BSIDE_OPEN_AT)
    expect(c.prism_state.unlockedCount).toBeLessThanOrEqual(BSIDE_OPEN_AT + 1)
    expect(c.world.warps.length).toBeGreaterThan(0)
    for (const d of c.world.warps) expect(d.locked).toBe(false)
    for (const i of [SPARK, GAP, YARD]) expect(makeGame(i).world.warps.length, LEVELS[i].name).toBe(0)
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
      // (Gap Run's comes after the tunnel and before the gap, ~37 %; Spark's over the walker past the crystal, ~45 %)
      expect(f, l.name).toBeGreaterThan(0.3); expect(f, l.name).toBeLessThan(0.65)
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
