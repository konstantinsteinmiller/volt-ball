// @ts-nocheck
// The one-time mechanic tips (tips.js): each arms where the thing is first met,
// freezes the clock, hands it back on any input or by itself, and never repeats.
import { describe, expect, it } from 'vitest'
import { makeGame } from './bossBot'
import { FIND, TIP_IDS } from '@/game/volt/tips.js'
import en from '@/i18n/locales/en'
import { LEVELS, SPARK_OPEN } from '@/game/volt/levels.js'
import { TOWER_W } from '@/game/volt/towers.js'

/** A spot given in the stage's authored numbers, moved past the tower cut and the robot passage where there are any. */
const past = (lv, x) => {
  // every cut (tower or passage) has its FINAL x; its authored x is that minus the widths of the cuts that lie before it
  const cuts = [...(LEVELS[lv].towers || []).map((t) => ({ x: t.x, w: TOWER_W, slack: 120 })), ...(LEVELS[lv].passages || []).map((p) => ({ x: p.x, w: p.w, slack: 0 }))]
  for (const c of cuts) c.at = c.x - cuts.filter((o) => o !== c && o.x < c.x).reduce((a, o) => a + o.w, 0)
  let y = x
  for (const c of cuts.sort((a, b) => a.at - b.at)) if (y >= c.at - c.slack) y += c.w
  return y
}

const tipGame = (level, seen = []) => {
  const box = { seen }
  const g = makeGame(level, 1, undefined, { tips: { load: () => box.seen, save: (r) => { box.seen = r } } })
  g.introT = 0; g.world.enemies = g.world.enemies.filter((e) => e.type === 'relay')
  return { g, box }
}
const step = (g, n = 1) => { for (let i = 0; i < n; i++) { g.tips.frame(1 / 60); if (g.tips.timeScale > 0) g._step(1 / 120) } }
const put = (g, x, y) => { g.player.reset(x, y, 1); g.player.onGround = true; g.tips.wait = 0 }

describe('mechanic tips', () => {
  it('every tip has a finder and a caption', () => {
    for (const id of TIP_IDS) {
      expect(typeof FIND[id], id).toBe('function')
      expect(typeof en.volt.tip[id], id).toBe('string')
    }
  })
  it('a host without a tip store never shows one', () => {
    const g = makeGame(0)
    g.player.reset(2000, 678, 1); step(g, 5)
    expect(g.tips.render).toBe(null)
  })
  it('the beacon tip never stops the world: a pointer and its words, gone by itself, never repeats', () => {
    const { g, box } = tipGame(3, TIP_IDS.filter((t) => t !== 'beacon'))
    put(g, 1560, 958); step(g, 2)
    expect(g.tips.render?.id).toBe('beacon')
    expect(g.tips.render.frozen).toBe(false)
    expect(g.tips.timeScale).toBe(1)
    step(g, 60 * 13)
    expect(g.tips.render).toBe(null)
    expect(box.seen).toContain('beacon')
    put(g, 1560, 958); step(g, 5)
    expect(g.tips.render).toBe(null)
  })
  // a tip that does stop the world: the spring on Conductor's roofs
  const springTip = () => { const r = tipGame(3, TIP_IDS.filter((t) => t !== 'spring')); put(r.g, past(3, 3780), 958); step(r.g, 2); return r }
  it('the world slows into a tip over RAMP (its words up from the first frame), then holds', () => {
    const { g } = springTip()
    expect(g.tips.render?.id).toBe('spring')
    expect(g.tips.render.frozen).toBe(true)
    expect(g.tips.timeScale).toBeGreaterThan(0.85) // a few frames in: still nearly full speed
    step(g, 20)
    expect(g.tips.timeScale).toBeGreaterThan(0.05)
    expect(g.tips.timeScale).toBeLessThan(0.6)
    step(g, 30)
    expect(g.tips.timeScale).toBe(0)
  })
  it('an input after the countdown hands the clock back, one before it does not (the countdown includes the slow-down)', () => {
    const { g } = springTip()
    step(g, 90)
    g.tips.press('jump'); step(g, 1)
    expect(g.tips.timeScale).toBe(0) // 1.5 s in: the 0.75 + 1.5 s countdown is still running
    expect(g.tips.render.cd).toBeGreaterThan(0.5)
    step(g, 60 * 3)
    expect(g.tips.render.cd).toBe(0)
    g.tips.press('jump'); step(g, 1)
    expect(g.tips.timeScale).toBe(1)
  })
  it('three clicks in a row dismiss a tip during its countdown; two, or slow ones, do not', () => {
    const { g } = springTip()
    step(g, 50)
    g.tips.click(); step(g, 3); g.tips.click(); step(g, 3)
    expect(g.tips.timeScale).toBe(0) // two are not enough
    step(g, 45); g.tips.click(); step(g, 1) // 0.75 s later: the run starts again
    expect(g.tips.timeScale).toBe(0)
    g.tips.click(); g.tips.click(); step(g, 1)
    expect(g.tips.timeScale).toBe(1)
  })
  it('a tip that would stop the world within FREEZE_GAP of another shows without stopping it', () => {
    const { g } = tipGame(3, TIP_IDS.filter((t) => t !== 'spring'))
    g._freezeAt = g.tut.clock // a lesson just held the world
    put(g, past(3, 3780), 958); step(g, 2)
    expect(g.tips.render?.id).toBe('spring')
    expect(g.tips.render.frozen).toBe(false)
    step(g, 30)
    expect(g.tips.timeScale).toBe(1)
  })
  const MET = [
    ['threshold', 5, 380, 718], ['surge', 5, 2560, 718], ['updraft', 5, 4800, 700], ['spring', 3, 3780, 958],
    ['crumble', 3, 4120, 958], ['switch', 10, 600, 318], ['phase', 7, 480, 998], ['burst', 3, 1640, 958]
  ]
  for (const [id, lv, x, y] of MET) {
    it(`${id}: arms where it is first met`, () => {
      const { g } = tipGame(lv, TIP_IDS.filter((t) => t !== id))
      put(g, past(lv, x), y); step(g, 2)
      expect(g.tips.render?.id).toBe(id)
      expect(g.tips.render.spots.length).toBeGreaterThan(0)
    })
  }
  it('the robot: no hop-in or fist tips (the sign and the steel say it); "hop out" only once the suit has got nowhere', () => {
    expect(TIP_IDS).not.toContain('mech'); expect(TIP_IDS).not.toContain('punch')
    const { g } = tipGame(2, TIP_IDS.filter((t) => t !== 'hop'))
    const m = g.world.mechs[0]
    put(g, m.x + 20, m.y + m.h - 42)
    for (let i = 0; i < 90 && !g.player.ride; i++) step(g, 1)
    expect(g.player.ride).toBe(m)
    // (one step here is 1/120 s of game time)
    for (let i = 0; i < 120 * 5; i++) step(g, 1)
    expect(g.tips.render).toBe(null) // 5 s standing still aboard: not yet
    for (let i = 0; i < 120 * 2 && !g.tips.render; i++) step(g, 1)
    expect(g.tips.render?.id).toBe('hop')
    expect(g.tips.render.coach).toBe('radial')
    expect(g.tips.timeScale).toBe(1) // never stops the world
  })
  it('a switch only the discharge reaches gets the burst tip, never "shoot the switch"', () => {
    expect(FIND.switch).toBeTruthy()
    const { g } = tipGame(1, TIP_IDS.filter((t) => t !== 'switch' && t !== 'burst'))
    const sw = g.world.switches.find((q) => q.burst)
    put(g, sw.x - 200, 678); step(g, 2)
    expect(g.tips.render?.id).toBe('burst')
  })
  it('the charged field: its tip shows the dash before it, and the shield tip names the discharge at a shielded walker', () => {
    const { g } = tipGame(1, TIP_IDS.filter((t) => t !== 'zap'))
    const z = g.world.zaps[0]
    expect(z).toBeTruthy()
    put(g, z.x - 150, z.y + z.h - 42); step(g, 2)
    expect(g.tips.render?.id).toBe('zap')
    expect(g.tips.render.coach).toBe('dash')
    const r = tipGame(1, TIP_IDS.filter((t) => t !== 'shield'))
    r.g.world.enemies = makeGame(1).world.enemies.filter((e) => e.type === 'shielded' && !e.guardian)
    const e = r.g.world.enemies[0]
    put(r.g, e.x - 250, 678); step(r.g, 2)
    expect(r.g.tips.render?.id).toBe('shield')
    expect(r.g.tips.render.coach).toBe('radial')
  })
  it('the dash tip shows also for a ball that dropped into the pit, and skips the gap after another tip', () => {
    const { g } = tipGame(1, TIP_IDS.filter((t) => t !== 'dash'))
    const gap = g.world.dashGaps[0]
    put(g, gap.x + gap.w / 2, gap.y + 120 - 42); g.player.onGround = true
    g.tips.wait = 2 // a tip just ended
    step(g, 2)
    expect(g.tips.render?.id).toBe('dash')
    expect(g.tips.render.seq).toEqual(['jump', 'jump', 'dash'])
  })
  it('the tank tip waits for a bar under 30 %, and never beside an open gate', () => {
    const { g } = tipGame(0, TIP_IDS.filter((t) => t !== 'tank'))
    g.prism_state.tanks = 1; g.world.enemies = []
    put(g, 400, 678); g.player.volt = 50; step(g, 2)
    expect(g.tips.render).toBe(null)
    g.player.volt = 20; step(g, 2)
    expect(g.tips.render?.id).toBe('tank')
    expect(g.tips.timeScale).toBe(1)
    g.useTank(); step(g, 2)
    expect(g.tips.render).toBe(null) // used: gone at once
  })
  it('there is no relay tip any more: bosses have health bars, not shields', () => { expect(TIP_IDS).not.toContain('relay') })
  it('the weapon tip stays as a pointer until the weapon is switched', () => {
    const { g } = tipGame(5, TIP_IDS.filter((t) => t !== 'weapon'))
    g.prism_state.unlockedCount = 6
    g.time = 1; put(g, 120, 718); step(g, 2)
    expect(g.tips.render?.id).toBe('weapon')
    step(g, 60 * 13)
    expect(g.tips.render?.frozen).toBe(false)
    g.cycleWeapon(); step(g, 2)
    expect(g.tips.render).toBe(null)
  })
  it('the gate tip: a sealed gate points at its guardian', () => {
    const box = { seen: TIP_IDS.filter((t) => t !== 'guardian') }
    const g = makeGame(0, 1, undefined, { tips: { load: () => box.seen, save: (r) => { box.seen = r } } })
    g.introT = 0
    const gd = g.world.enemies.find((e) => e.guardian)
    expect(gd).toBeTruthy()
    expect(g.world.exitLocked).toBe(true)
    put(g, g.world.exit.x - 250, 678); step(g, 2)
    expect(g.tips.render?.id).toBe('guardian')
    gd.alive = false
    expect(g.world.exitLocked).toBe(false)
  })
  it('skip retires every tip', () => {
    const { g, box } = tipGame(3)
    put(g, 1560, 958); step(g, 2)
    g.tips.retire()
    expect(g.tips.timeScale).toBe(1)
    expect(box.seen.length).toBe(TIP_IDS.length)
  })
})

// playtest-flaws run 2 (3 Dec 2026)
describe('run 2: tips that teach before they bite, and never point at nothing', () => {
  it('the charged field: its tip arms ~400 units out, and stops the world even right after another freeze', () => {
    const { g } = tipGame(1, TIP_IDS.filter((t) => t !== 'zap'))
    const z = g.world.zaps[0]
    g._freezeAt = g.tut.clock // something else just held the world
    put(g, z.x - 400, z.y + z.h - 42); step(g, 2)
    expect(g.tips.render?.id).toBe('zap')
    expect(g.tips.render.frozen).toBe(true)
  })
  it('its first bite is half as hard, and a bite leaves 1.2 s in which the field only throws the ball back', () => {
    const g = makeGame(1); g.introT = 0; g.tut.retire(); g.world.enemies = []
    const z = g.world.zaps[0], p = g.player
    p.reset(z.x + 4, z.y + z.h - p.h, 1); p.volt = 100; p.invuln = 0
    g._step(1 / 120)
    const first = 100 - p.volt
    expect(first).toBeGreaterThan(5); expect(first).toBeLessThan(20)
    p.reset(z.x + 4, z.y + z.h - p.h, 1); p.invuln = Math.max(p.invuln, 0); const v = p.volt
    p.invuln = 1.1; g._step(1 / 120)
    expect(p.volt).toBeCloseTo(v, 1) // inside the grace: thrown back, not bitten (only the bar's slow drain)
    expect(p.x + p.w).toBeLessThanOrEqual(z.x)
  })
  it('a tip whose foe is killed ends at once (no arrow at an empty spot)', () => {
    const r = tipGame(1, TIP_IDS.filter((t) => t !== 'shield'))
    r.g.world.enemies = makeGame(1).world.enemies.filter((e) => e.type === 'shielded' && !e.guardian)
    const e = r.g.world.enemies[0]
    r.g._freezeAt = r.g.tut.clock // (live: the world keeps running)
    put(r.g, e.x - 250, 678); step(r.g, 2)
    expect(r.g.tips.render?.id).toBe('shield')
    e.alive = false; step(r.g, 1)
    expect(r.g.tips.render).toBe(null)
  })
  it('a live pointer gives way to a tip that stops the world', () => {
    const { g } = tipGame(1, TIP_IDS.filter((t) => t !== 'zap' && t !== 'tank'))
    g.prism_state.tanks = 1; g.player.volt = 20
    const z = g.world.zaps[0]
    put(g, z.x - 1400, z.y + z.h - 42); g.player.volt = 20; step(g, 2)
    expect(g.tips.render?.id).toBe('tank') // a live pointer (never freezes)
    put(g, z.x - 300, z.y + z.h - 42); g.player.volt = 20; g.tips.wait = 0; step(g, 2)
    expect(g.tips.render?.id).toBe('zap')
  })
  it('"hop out" is never offered beside steel the fists break, and a ball that hopped out does not fall straight back in', () => {
    const { g } = tipGame(2, TIP_IDS.filter((t) => t !== 'hop'))
    const m = g.world.mechs[0], steel = g.world.breakables.find((b) => b.steel && b.alive && b.x > m.x)
    put(g, m.x + 20, m.y + m.h - 42)
    for (let i = 0; i < 90 && !g.player.ride; i++) step(g, 1)
    expect(g.player.ride).toBe(m)
    g.player.x = steel.x - 200; g.tips._rideStuck = 0
    for (let i = 0; i < 120 * 8; i++) { g.player.x = steel.x - 200; g.player.vx = 0; step(g, 1) }
    expect(g.tips.render).toBe(null)
    // hop out standing still: for a second it stays out
    g.time = 50; m.boardedAt = 0; g.keys.radial = true; g.mechLatch = { radial: false, beam: false }
    g._step(1 / 120); g.keys.radial = false
    expect(g.player.ride).toBe(null)
    for (let i = 0; i < 100; i++) g._step(1 / 120) // 0.83 s
    expect(g.player.ride).toBe(null)
  })
})

// owner, 3 Dec 2026: "nothing is teaching the player that wall jumps are possible by jumping and sticking to the wall"
describe('the wall jump is taught to anyone the first-play lesson missed', () => {
  const atBlock = (g) => { // Spark's chimney, pushed against the block's face (340 tall: past a double jump)
    g.tut.retire?.()
    put(g, SPARK_OPEN + 1500 - g.player.w - 1, 720 - g.player.h)
    g.uiMove = 1
    for (let i = 0; i < 40 && g.tips.cur?.id !== 'walljump'; i++) step(g)
  }
  it('pushing into a wall taller than a double jump shows: jump › toward the wall › jump', () => {
    const { g } = tipGame(0, TIP_IDS.filter((id) => id !== 'walljump'))
    atBlock(g)
    expect(g.tips.cur?.id).toBe('walljump')
    expect(g.tips.cur.seq).toEqual(['jump', 'right', 'jump'])
    expect(g.tips.cur.coach).toBe('jump') // it stays as a live pointer after its freeze
  })
  it('the first wall jump ends it and marks it learned for good; a player who already wall-jumped never sees it', () => {
    const { g, box } = tipGame(0, TIP_IDS.filter((id) => id !== 'walljump'))
    atBlock(g)
    expect(g.tips.cur?.id).toBe('walljump')
    g.player.justWallJumped = true; g.tips.postStep()
    expect(g.tips.cur).toBeNull()
    expect(box.seen).toContain('walljump')
    const { g: g2 } = tipGame(0, TIP_IDS.filter((id) => id !== 'walljump'))
    g2.tips.wallJumped = true
    atBlock(g2)
    expect(g2.tips.cur?.id).not.toBe('walljump')
  })
  it('a wall a double jump clears, a lintel to walk under, or standing still: no tip', () => {
    const { g } = tipGame(0, TIP_IDS.filter((id) => id !== 'walljump'))
    g.tut.retire?.()
    put(g, SPARK_OPEN + 600 - g.player.w - 1, 720 - g.player.h); g.uiMove = 1 // Spark's double-jump gate: 230 tall, and slick
    for (let i = 0; i < 40; i++) step(g)
    expect(g.tips.cur?.id).not.toBe('walljump')
    put(g, SPARK_OPEN + 1500 - g.player.w - 1, 720 - g.player.h); g.uiMove = 0 // at the block, not pushing
    for (let i = 0; i < 40; i++) step(g)
    expect(g.tips.cur?.id).not.toBe('walljump')
  })
  it('with the first-play lesson on, Spark leaves it to the lesson', () => {
    const { g } = tipGame(0, TIP_IDS.filter((id) => id !== 'walljump'))
    g.tut.on = true
    put(g, SPARK_OPEN + 1500 - g.player.w - 1, 720 - g.player.h); g.uiMove = 1
    expect(FIND.walljump(g)).toBeNull()
  })
})
