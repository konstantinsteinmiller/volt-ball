// @ts-nocheck — drives engine internals
// Owner's feel notes (roadmap, 2026-11-29): any click fires, the charger rams instead of hiding under the ball, and the
// middle skyline is only dissolved where its painting is really cut off.
import { describe, expect, it } from 'vitest'
import { TUNING as T } from '@/game/volt/tuning.js'
import { cutRuns, featherRuns, hintFade } from '@/game/volt/render.js'
import { LEVELS } from '@/game/volt/levels.js'
import { DEFAULT_MUSIC_VOLUME } from '@/use/useUser'
import { DT, makeGame } from './bossBot'

/** An empty, level floor: nothing for a foe or a bolt to run into. */
const flat = () => {
  const g = makeGame(0); g.introT = 0
  g.world.enemies = []; g.world.traps = []; g.world.breakables = []
  g.world.platforms = [{ x: 0, y: 720, w: 6000, h: 200 }]
  g.player.reset(900, 678, 1)
  for (let i = 0; i < 120; i++) g._step(DT)
  return g
}
const steps = (g, n) => { for (let i = 0; i < n; i++) { g.player.volt = Math.max(g.player.volt, 90); g._step(DT) } }

describe('the shortest click fires', () => {
  it('a press and release between two steps still shoots a weak bolt', () => {
    const g = flat(), volt = g.player.volt
    g.setTouchHold('beam', true); g.setTouchHold('beam', false) // down and up before any step ran
    g._step(DT); g._step(DT)
    expect(g.world.beamBlast).toBeTruthy()
    expect(g.world.beamBlast.frac).toBe(0)
    expect(volt - g.player.volt).toBeCloseTo(T.costBeamTap, 0)
  })
  it('the same for the burst', () => {
    const g = flat()
    g.setTouchHold('radial', true); g.setTouchHold('radial', false)
    g._step(DT); g._step(DT)
    expect(g.world.radial).toBeTruthy()
    expect(g.world.radial.big).toBe(false)
  })
  it('one click is one shot', () => {
    const g = flat()
    g.setTouchHold('beam', true); g.setTouchHold('beam', false)
    steps(g, 2); g.world.beamBlast = null
    steps(g, 60)
    expect(g.world.beamBlast).toBeNull()
  })
  it('a click while the game is paused is not saved up', () => {
    const g = makeGame(0, 1, undefined, { isPaused: () => true })
    g.setTouchHold('beam', true); g.setTouchHold('beam', false)
    expect(g.tapped.beam).toBe(false)
  })
})

describe('the charger', () => {
  const setup = () => {
    const g = flat(), p = g.player
    const floor = p.y + p.h
    const e = { x: p.x + 300, y: floor - 40, w: 40, h: 40, type: 'charger', x1: p.x - 500, x2: p.x + 600, baseX: p.x + 300, baseY: floor - 40, phase: 0, hp: 50, maxHp: 50, shield: false, dir: -1, vx: 0, vy: 0, alive: true, hitFlash: 0, shootT: 0 }
    g.world.enemies = [e]
    return { g, p, e, floor }
  }
  const hover = (g, p, floor, x) => { p.x = x; p.y = floor - 260; p.vx = 0; p.vy = 0; p.onGround = false }
  it('never parks underneath a ball in the air', () => {
    const { g, p, e, floor } = setup()
    const x = p.x
    for (let i = 0; i < 360; i++) { hover(g, p, floor, x); p.volt = 100; g._step(DT) }
    expect(Math.abs(e.x + e.w / 2 - p.cx), 'it follows').toBeLessThan(150)
    expect(Math.abs(e.x + e.w / 2 - p.cx)).toBeGreaterThan(50)
  })
  it('turns with weight instead of snapping to the ball', () => {
    const { g, p, e } = setup()
    for (let i = 0; i < 90; i++) { p.invuln = 0; g._step(DT) }
    const before = e.cvx
    p.x = e.x + 200
    p.invuln = 99; g._step(DT)
    expect(Math.abs(e.cvx - before)).toBeLessThanOrEqual(T.chargerAccel * 2.4 * DT + 1e-6)
  })
  it('revs and rams through the moment the ball lands', () => {
    const { g, p, e, floor } = setup()
    const x = p.x
    for (let i = 0; i < 240; i++) { hover(g, p, floor, x); p.volt = 100; g._step(DT) }
    let revved = false, top = 0, hit = false
    p.y = floor - p.h - 2; p.vy = 200
    for (let i = 0; i < 150; i++) {
      p.volt = 100; g._step(DT)
      revved ||= e.windup > 0
      top = Math.max(top, Math.abs(e.cvx || 0))
      hit ||= p.invuln > 0
    }
    expect(revved).toBe(true)
    expect(hit).toBe(true)
    expect(top).toBeGreaterThan(T.chargerSpeed * 0.6)
  })
})

describe('the camera on a fall', () => {
  for (const [name, w, h] of [['landscape', 1280, 720], ['portrait', 390, 844]]) {
    it(`${name}: the hero never leaves the middle of the frame`, () => {
      const g = flat(), p = g.player
      delete g.computeView // the harness stubs it; here the real camera is under test
      g.cssW = w; g.cssH = h
      g.world.platforms = [{ x: 0, y: 2400, w: 6000, h: 200 }]
      g.world.h = 2600; g.world.top = -400
      p.reset(900, 100, 1)
      let lo = 1, hi = 0
      for (let i = 0; i < 480; i++) {
        p.volt = 100; g._step(DT)
        const v = g.computeView(), at = (p.cy - v.camY) / v.h
        if (v.camY < g.world.h - v.h - 1) { lo = Math.min(lo, at); hi = Math.max(hi, at) } // (the world's floor stops the camera)
      }
      expect(p.onGround).toBe(true)
      expect(hi).toBeLessThanOrEqual(0.75)
      expect(lo).toBeGreaterThanOrEqual(0.2)
    })
  }
})

describe('nothing walks into a cut', () => {
  it('no patrol crosses a tower or a robot passage, and a passage has a calm approach', () => {
    for (const l of LEVELS) {
      const cuts = [...(l.towers || []).map((t) => ({ x: t.x, calm: 0 })), ...(l.passages || []).map((p) => ({ x: p.x, calm: 320 }))]
      for (const c of cuts) for (const e of l.enemies) {
        if (e.x >= c.x || e.x2 == null) continue
        expect(e.x2 + (e.w || 40), `stage ${l.id}: ${e.type} at ${e.x} toward the cut at ${c.x}`).toBeLessThanOrEqual(c.x - c.calm)
        expect(e.x1).toBeLessThanOrEqual(e.x2)
      }
    }
  })
})

describe('a boss on a portrait phone', () => {
  for (const lv of [4, 8, 11, 14]) {
    it(`stage ${lv + 1}: hero and boss are both wholly on screen as the room opens, and from far corners`, () => {
      const g = makeGame(lv)
      delete g.computeView
      g.cssW = 390; g.cssH = 844
      const w = g.world, p = g.player, b = w.boss
      const framed = (name) => {
        let v
        for (let i = 0; i < 240; i++) { g.time += DT; v = g.computeView() }
        for (const [who, o] of [['hero', p], ['boss', b]]) {
          expect(o.x, `${name}: ${who} left edge`).toBeGreaterThanOrEqual(v.camX - 1)
          expect(o.x + o.w, `${name}: ${who} right edge`).toBeLessThanOrEqual(v.camX + v.w + 1)
        }
      }
      framed('start')
      p.x = 40; b.x = w.w - b.w - 24; framed('hero left, boss right')
      p.x = w.w - p.w - 40; b.x = 24; framed('hero right, boss left')
    })
  }
})

describe('a boss on a desktop screen', () => {
  // playtest-2: at 1280x720 the room is a little wider than the screen, and a camera on the hero cut the finale's boss (clinging to
  // the far wall) and its armour pips off at the right. The painting reaches a fifth of the box past each side.
  for (const lv of [4, 8, 11, 14]) {
    it(`stage ${lv + 1}: the painted boss stays on screen with the hero at the far wall`, () => {
      const g = makeGame(lv)
      delete g.computeView
      g.cssW = 1280; g.cssH = 720
      const w = g.world, p = g.player, b = w.boss
      for (const [hx, bx] of [[40, w.w - b.w - 80], [w.w - p.w - 40, 80]]) {
        p.x = hx; b.x = bx
        let v
        for (let i = 0; i < 240; i++) { g.time += DT; v = g.computeView() }
        expect(b.x - b.w * 0.2, 'boss painting, left').toBeGreaterThanOrEqual(v.camX - 1)
        expect(b.x + b.w * 1.2, 'boss painting, right').toBeLessThanOrEqual(v.camX + v.w + 1)
        expect(p.x, 'hero left').toBeGreaterThanOrEqual(v.camX - 1)
        expect(p.x + p.w, 'hero right').toBeLessThanOrEqual(v.camX + v.w + 1)
      }
    })
  }
})

describe('the hint in the world', () => {
  it('is gone inside the HUD band and whole below it', () => {
    expect(hintFade(40, false)).toBe(0)
    expect(hintFade(130, false)).toBe(1)
    expect(hintFade(130, true)).toBe(0)
    expect(hintFade(200, true)).toBe(1)
  })
})

describe('the middle skyline', () => {
  it('only a wide run along the top edge counts as cut off; pointed tips do not', () => {
    const a = new Uint8Array(200)
    a.fill(255, 20, 23) // a spire's tip
    a.fill(255, 80, 130) // a chimney sliced by the edge
    expect(cutRuns(a, 6)).toEqual([[80, 130]])
  })
  it('the fade eases out to the sides: no hard edge a bolt could be cut by', () => {
    const k = featherRuns([[100, 140]], 300, 40)
    expect(k[120]).toBe(1)
    expect(k[20]).toBe(0)
    for (let i = 1; i < 300; i++) expect(Math.abs(k[i] - k[i - 1]), `step at ${i}`).toBeLessThan(0.08)
  })
  it('music starts quiet', () => { expect(DEFAULT_MUSIC_VOLUME).toBe(0.07) })
})
