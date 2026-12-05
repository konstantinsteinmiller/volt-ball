// @ts-nocheck — drives engine internals
// The climbs: each is enclosed, taller than the screen, entered on foot, and its locks can be opened from where you stand.
// (That every spot can be climbed out of is checked by the stage explorer, tools/perf/startup/stage-explorer.test.ts.txt.)
import { describe, expect, it } from 'vitest'
import { makeGame } from './bossBot'
import { LEVELS, FLAT_LEVELS } from '@/game/volt/levels.js'
import { TOWER_W } from '@/game/volt/towers.js'
import { TUNING as T } from '@/game/volt/tuning.js'

const DT = 1 / 120
const towered = LEVELS.map((l, i) => [i, l]).filter(([, l]) => l.towers)

describe('the climbs', () => {
  it('the generator yard (id 15, the old stage 1 climb), stages 2, 4, 5, 7, 8, 10 and 11 have one; 5 climbs higher than 2, 8 than 5', () => {
    expect(towered.map(([, l]) => l.id)).toEqual([15, 2, 4, 5, 7, 8, 10, 11])
    const h = (id) => LEVELS.find((l) => l.id === id).towers[0].lip
    expect(h(2)).toBeGreaterThan(1100) // (three rooms since 0.8.6: "the five-room tower stops the best players")
    expect(h(5)).toBeGreaterThan(h(2) + 500)
    expect(h(8)).toBeGreaterThan(h(5) + 500)
  })
  it('each cut keeps the stage whole: only the width grows, by the tower (and a robot passage)', () => {
    for (const [i, l] of towered) {
      const side = (l.bsides || []).reduce((a, b) => a + (b.x1 - b.x0 + 60), 0) // the B-side room is appended to the right
      const grown = TOWER_W + (l.passages || []).reduce((a, p) => a + p.w, 0) + side
      expect(l.w, `stage ${i + 1}`).toBe(FLAT_LEVELS[i].w + grown)
      expect(l.exit.x).toBe(FLAT_LEVELS[i].exit.x + grown - side)
      expect(l.top).toBeLessThan(l.towers[0].floorY - l.towers[0].lip)
    }
  })
  it('walking and jumping along the ground never gets past: the far wall has to be climbed (but where a tower has its way round)', () => {
    for (const [i, l] of towered) {
      const g = makeGame(i), t = l.towers[0]
      g.introT = 0; g.world.enemies = []; g.tut?.retire?.(); g.tips?.retire?.()
      g.player.reset(t.x + 60, t.floorY - 42, 1)
      g._moveDir = () => 1
      for (let s = 0; s < 6; s += DT) { if (g.player.onGround) g._jumpInput(); g._step(DT); g.player.volt = 100 }
      if (t.bypass) expect(g.player.x, `stage ${i + 1}: out through its way round`).toBeGreaterThan(t.x + 800)
      else expect(g.player.x, `stage ${i + 1}`).toBeLessThan(t.x + 760)
    }
  })
  // owner, 5 Dec 2026: "make the tower climb optional (for the B-side gate), an escape route reachable with one jump"
  it('the generator yard climb has a way round one jump reaches; no other tower has one; the climb itself still stands', () => {
    expect(towered.filter(([, l]) => l.towers[0].bypass).map(([, l]) => l.id)).toEqual([15])
    const [i, l] = towered.find(([, q]) => q.id === 15), t = l.towers[0]
    // a single jump, never a second: still out
    const g = makeGame(i); g.introT = 0; g.world.enemies = []; g.tut?.retire?.(); g.tips?.retire?.()
    g.player.reset(t.x + 60, t.floorY - 42, 1); g._moveDir = () => 1
    let jumps = 0
    for (let s = 0; s < 6; s += DT) { if (g.player.onGround && jumps < 1 && g.player.x > t.x + 640) { g._jumpInput(); jumps++ } else if (g.player.onGround) jumps = 0; g._step(DT); g.player.volt = 100 }
    expect(g.player.x).toBeGreaterThan(t.x + 800)
    expect(g.player.y + g.player.h).toBeGreaterThan(t.floorY - t.lip * 0.5) // down out of the chute, back on the route
    // the opening is lower than the summit's lip by far, and the tower's top room is still there (the climb is for the B-side door)
    const opening = l.platforms.filter((p) => p.x >= t.x + 760 && p.x < t.x + 800 && p.wall)
    expect(opening.length).toBe(2)
    expect(l.warps.some((w) => w.x > t.x && w.x < t.x + t.w)).toBe(true)
  })
  it('every switch box in a tower is within a tap-burst of a place to stand, and a shot-only switch ignores the burst', () => {
    for (const [i, l] of towered) {
      const t = l.towers[0], inside = (o) => o.x > t.x && o.x < t.x + t.w
      for (const sw of l.switches.filter((s) => inside(s) && s.burst)) {
        const spots = l.platforms.filter((p) => inside(p) && !p.wall).map((p) => {
          const x = Math.max(p.x + 17, Math.min(p.x + p.w - 17, sw.x))
          return Math.hypot(x - sw.x, p.y - 21 - sw.y)
        })
        expect(Math.min(...spots), `stage ${i + 1} switch at ${sw.x},${sw.y}`).toBeLessThanOrEqual(T.radialTapRadius + 20)
      }
      for (const sw of l.switches.filter((s) => s.shotOnly)) {
        const g = makeGame(i); g.introT = 0
        const q = g.world.switches.find((s) => s.shotOnly)
        g.player.reset(q.x + 20, q.y, 1); g.player.volt = 100
        g.dbgHold.radial = true; for (let s = 0; s < 1.7; s += DT) g._step(DT)
        g.dbgHold.radial = false; for (let s = 0; s < 1; s += DT) g._step(DT)
        expect(q.on, `stage ${i + 1}`).toBe(false)
        expect(sw).toBeTruthy()
      }
    }
  })
  it('the camera follows up into a tower', () => {
    const g = makeGame(3), t = LEVELS[3].towers[0]
    delete g.computeView
    g.cssW = 1280; g.cssH = 720; g.introT = 0; g._cam = null
    g.player.reset(t.x + 400, t.floorY - t.lip, 1)
    expect(g.computeView().camY).toBeLessThan(-400)
  })
})
