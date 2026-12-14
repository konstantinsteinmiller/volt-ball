// @ts-nocheck
// The first stages after the 0.5.1 Player Fit test (2 Dec 2026: 619 players started stage 1, 6 % cleared it, 40 % of all
// sessions died of an empty bar there). Stage 1 was split in three; nothing is Max-Power-only; the first stages never restart;
// a carried tank saves a life by itself and a helper says what it does; a boss crosses the sky early in stage 1.
import { describe, expect, it } from 'vitest'
import { LEVELS, SPARK_OPEN, stretchOf } from '@/game/volt/levels.js'
import { TUNING } from '@/game/volt/tuning.js'
import { softHp } from '@/game/volt/world.js'
import { DT, makeGame } from './bossBot'
import { flybyFor, tauntsAt } from '@/game/volt/game.js'

const step = (g, secs) => { for (let t = 0; t < secs; t += DT) g._step(DT) }

describe('the split of stage 1', () => {
  it('three gentle stages, then the Gunner; the run has fourteen', () => {
    expect(LEVELS.slice(0, 4).map((l) => l.id)).toEqual([1, 14, 15, 3])
    expect(LEVELS.slice(0, 3).every((l) => l.gentle)).toBe(true)
    expect(LEVELS[3].boss).toBeTruthy()
    expect(LEVELS.slice(3).some((l) => l.gentle)).toBe(false)
    expect(LEVELS).toHaveLength(14)
  })
  it('stage 1 has a handful of foes and nothing tougher than a tap or two', () => {
    const g = makeGame(0)
    expect(g.world.w).toBeLessThan(7100) // (6060 of stage behind the 980 of its first ride: firstHour.js SPARK_RIDE; rebuilt on the jump, 14 Dec 2026)
    expect(g.world.enemies.length).toBeLessThanOrEqual(6)
    expect(Math.max(...g.world.enemies.map((e) => e.hp))).toBeLessThanOrEqual(TUNING.beamTapDmg * 2)
    expect(g.world.enemies.every((e) => ['patrol', 'tank'].includes(e.type))).toBe(true) // walkers and one tank at the gate: nothing that flies or shields
    expect(g.world.tanks.some((t) => t.id === 'p1')).toBe(true) // the tank on the path nobody can miss
  })
  it('the progress strip shows only the stretch to the next boss (a phone badge has no room for the whole run)', () => {
    expect(stretchOf(0)).toEqual({ from: 0, to: 3 }) // three stages and the Gunner
    expect(stretchOf(3)).toEqual({ from: 0, to: 3 }) // on the Gunner itself
    expect(stretchOf(4)).toEqual({ from: 4, to: 7 }) // after it: the next stretch, to the Storm Flutter
    expect(stretchOf(13)).toEqual({ from: 11, to: 13 }) // the finale
    for (let i = 0; i < LEVELS.length; i++) { const { from, to } = stretchOf(i); expect(to - from + 1).toBeLessThanOrEqual(5) }
  })
  it('the bosses still open in the same order: every fourth place, then the finale', () => {
    expect(LEVELS.map((l, i) => (l.boss ? i : -1)).filter((i) => i >= 0)).toEqual([3, 7, 10, 13])
  })
})

describe('nothing is Max-Power-only', () => {
  it('a foe or crystal wall tougher than a part charge keeps 62 % of its health; the mini-bosses keep theirs', () => {
    expect(softHp(900)).toBe(558)
    expect(softHp(400)).toBe(400)
    expect(softHp(1000, { type: 'brute' })).toBe(1000)
    expect(softHp(3000, { siege: true })).toBe(3000)
    expect(softHp(900, { steel: true })).toBe(900)
  })
  it('over the whole run, every loaded foe and wall above the line was softened', () => {
    for (let i = 0; i < LEVELS.length; i++) {
      const g = makeGame(i)
      for (const e of g.world.enemies) {
        const def = LEVELS[i].enemies.find((d) => d.x === e.baseX && d.y === e.baseY && d.type === e.type)
        if (!def?.hp || def.type === 'brute' || def.siege) continue
        const raw = Math.round(def.hp * TUNING.enemyHpScale)
        expect(e.maxHp, `${LEVELS[i].name}: ${e.type}`).toBe(raw > TUNING.softenAbove ? Math.round(raw * TUNING.softenMul) : raw)
      }
    }
  })
  it('a tap does 25 for 1.5 Volt, and damage per Volt still rises with the charge', () => {
    expect(TUNING.beamTapDmg).toBe(25)
    expect(TUNING.costBeamTap).toBe(1.5)
    const half = (TUNING.beamTapDmg + TUNING.beamChargeDmgMax) / 2 / ((TUNING.costBeamTap + TUNING.costBeamMax) / 2)
    const tap = TUNING.beamTapDmg / TUNING.costBeamTap, full = TUNING.beamMaxDmg / TUNING.costBeamMax
    expect(half).toBeGreaterThan(tap)
    expect(full).toBeGreaterThan(half)
  })
})

describe('the first stages forgive', () => {
  it('every death on a gentle stage respawns at the checkpoint: never a restart, never the continue screen', () => {
    const g = makeGame(0, 1, undefined, { canContinue: () => true })
    g.introT = 0; g.tut.retire?.()
    let loads = 0; const load = g.loadLevel.bind(g); g.loadLevel = (...a) => { loads++; return load(...a) }
    g.cp = { x: 1600, y: 300 }
    for (let k = 0; k < 4; k++) { g.player.alive = false; g._die(); expect(g.phase).toBe('playing') }
    expect(loads).toBe(0)
    expect(g.player.x).toBe(1600)
    expect(g.player.volt).toBe(TUNING.gentleVolt)
  })
  it('later stages keep the one checkpoint and the restart', () => {
    const g = makeGame(4); g.introT = 0
    let loads = 0; const load = g.loadLevel.bind(g); g.loadLevel = (...a) => { loads++; return load(...a) }
    g.player.alive = false; g._die(); g.player.alive = false; g._die()
    expect(loads).toBe(1)
  })
})

describe('the energy tank', () => {
  const drain = (g) => { g.player.volt = -5; g.player.debtTimer = 0.01; step(g, 0.05) }
  it('saves a life by itself when the bar would flatline', () => {
    const g = makeGame(0); g.introT = 0; g.tut.retire?.(); g.world.enemies = []
    g.player.reset(1100, 678, 1) // (on the floor: the arrival rides the first cable, which charges the bar)
    g.prism_state.tanks = 1
    drain(g)
    expect(g.player.alive).toBe(true)
    expect(g.player.volt).toBeGreaterThan(90)
    expect(g.prism_state.tanks).toBe(0)
  })
  it('without one, an empty bar still ends the life (from stage 2 on: stage 1 revives in place, fitTest061.test)', () => {
    const g = makeGame(1); g.introT = 0; g.tut.retire?.(); g.world.enemies = []
    g.prism_state.tanks = 0
    const die = g._die.bind(g); let died = 0; g._die = () => { died++; die() }
    drain(g)
    expect(died).toBe(1)
  })
  it('the low-Volt helper is up on a first stage with a tank carried and the bar under 30 %, and nowhere else', () => {
    const seen = (i, tanks, volt) => {
      const g = makeGame(i); g.introT = 0
      let last = null; g.ui.update = (m) => { last = m }
      g.prism_state.tanks = tanks; g.player.volt = volt; g._hud()
      return last.tankHint
    }
    expect(seen(0, 1, 20)).toBe(true)
    expect(seen(1, 1, 20)).toBe(true)
    expect(seen(0, 1, 50)).toBe(false)
    expect(seen(0, 0, 20)).toBe(false)
    expect(seen(2, 1, 20)).toBe(true)
    expect(seen(4, 1, 20)).toBe(false) // Threshold: not a gentle stage
  })
})

describe('the sky hook', () => {
  it('waits its delay, throws its bolt at the bottom of the swoop and is gone, once a session; stage 1 has none (its Storm Flutter comes down into the stage: hooks.js SNATCH)', () => {
    expect(makeGame(0).flyby).toBeNull()
    expect(makeGame(1).flyby).toBeNull()
    const at = LEVELS.findIndex((l) => l.boss) + 1
    const g = makeGame(at)
    expect(g.flyby).toBeTruthy()
    g._stepFlyby(4.9); expect(g.flyby.t).toBeLessThan(0) // still waiting
    g._stepFlyby(0.2); expect(g.flyby.t).toBeGreaterThan(0)
    g._stepFlyby(3); expect(g.flyby.struck).toBe(true) // the bolt at the bottom of its swoop
    g._stepFlyby(5); expect(g.flyby).toBeNull()
    g.loadLevel(at); expect(g.flyby).toBeNull() // once a session
  })
  it('...and on the stage after each boss, the NEXT boss crosses the sky (roadmap #11)', () => {
    const after = LEVELS.map((l, i) => (i > 0 && LEVELS[i - 1].boss ? i : -1)).filter((i) => i >= 0)
    expect(after.map(flybyFor)).toEqual(['diver', 'warden', 'overlord']) // (the finale is the last stage: nothing after it)
    expect(LEVELS.filter((l, i) => flybyFor(i)).length).toBe(3) // the three after-boss stages, nothing else
    const g = makeGame(after[1])
    expect(g.flyby.archetype).toBe('warden')
    g._stepFlyby(20); expect(g.flyby).toBeNull()
  })
  it('after the FIRST boss the Storm Flutter crosses again and mocks the hero: a bubble and one cackle (roadmap #11)', () => {
    const at = LEVELS.findIndex((l) => l.boss) + 1
    expect(LEVELS.map((l, i) => i).filter(tauntsAt)).toEqual([at]) // only there
    const g = makeGame(at)
    expect(g.flyby).toMatchObject({ archetype: 'diver', taunt: true })
    let laughs = 0; g.audio.laugh = () => { laughs++ }
    for (let t = 0; t < 12; t += 0.05) if (g.flyby) g._stepFlyby(0.05)
    expect(laughs).toBe(1)
  })
})

describe('a big shot pays two thirds up front and the last third only when it hits', () => {
  /** Hold the shot `secs` at full Volt on open ground (no wall to break), release: what it cost, and its full price. */
  const shoot = (secs, withFoe = false) => {
    const g = makeGame(3); g.introT = 0; g.tut.retire?.()
    g.player.costMul = 1 // (the listed price: stage 4's −15 % relief is fitTest061.test's)
    g.world.enemies = []; g.world.breakables = []; g.world.traps = []
    const b = g.world.boss; b.state = 'sway'; b.cool = 1e9 // (the Gunner stays up on the ceiling: it settles to vent after a fan, into the shot)
    const p = g.player
    p.facing = 1
    if (withFoe) g.world.enemies.push(g.world._foe({ x: p.x + 160, y: p.y - 10, type: 'patrol', hp: 5000 }))
    for (let t = 0; t < secs; t += DT) { p.volt = 100; g.dbgHold.beam = true; g._step(DT) }
    const price = g.skills.previewCost(p)?.amount // the full price, as the HUD shows it while charging
    p.volt = 100; g.dbgHold.beam = false; g._step(DT)
    return { cost: g.skills.lastCost, price, volt: p.volt }
  }
  const full = TUNING.costBeamMax
  it('a full charge into empty air costs two thirds', () => {
    const r = shoot(TUNING.beamMaxHold + 0.1)
    expect(r.cost).toBeCloseTo(full * TUNING.bigShotBase, 5)
    expect(r.volt).toBeCloseTo(100 - full * TUNING.bigShotBase, 0)
  })
  it('a full charge that hits a foe costs the full price, exactly as before', () => {
    const r = shoot(TUNING.beamMaxHold + 0.1, true)
    expect(r.cost).toBeCloseTo(full, 5)
    expect(r.volt).toBeCloseTo(100 - full, 0)
  })
  it('past half a charge the miss is cheaper; under half every shot pays its price', () => {
    const at = (frac) => TUNING.beamDeadzone + frac * (TUNING.beamMaxHold - TUNING.beamDeadzone)
    const big = shoot(at(0.7)), small = shoot(at(0.4))
    expect(big.cost).toBeCloseTo(big.price * TUNING.bigShotBase, 1)
    expect(small.cost).toBeCloseTo(small.price, 1)
  })
})
