// @ts-nocheck — bot callbacks poke engine internals the JS modules do not type
// Traversal bot for the three four-beat stages before the Gunner (firstHour.js). Drives the REAL
// Player + World code at the engine's fixed 120 Hz step with scripted inputs and
// asserts every mandatory route is clearable, that what must block really does
// (a crystal plug, the yard door, a ledge one jump does not top), and that no
// pit or pocket holds a ball that only knows the plain jump. Whole-stage clears
// by a bot with every control, and by one with none but the jump and the shot:
// firstHour.test.ts.
import { describe, expect, it } from 'vitest'
import { FLAT_LEVELS as LEVELS, SPARK_OPEN as SO, sparkX as X } from '@/game/volt/levels.js';
import { World } from '@/game/volt/world.js';
import { Player } from '@/game/volt/player.js';
import { SPARK as S, GAP as G, YARD as Y } from '@/game/volt/firstHour.js';

const DT = 1 / 120;

// bot(state) → { move, jump, dash } per step; done(p, w) → true ends early (success)
const run = (lvl, x, y, bot, done, maxT = 12, prep) => {
  const w = new World(); w.load(LEVELS[lvl]);
  const p = new Player(); p.reset(x, y, 1);
  if (prep) prep(w, p);
  const st = { t: 0, prevJump: false, w };
  for (; st.t < maxT; st.t += DT) {
    const c = bot(p, st, w);
    if (c.jump && !st.prevJump) p.tryJump();
    st.prevJump = !!c.jump;
    if (c.dash) p.tryDash();
    // same order as game._step: the player moves (riding last frame's platform
    // delta), THEN the world advances movers
    p.update(DT, { moveDir: c.move || 0 }, w);
    w.update(DT);
    p.volt = 100;
    if (!p.alive) return { ok: false, p, why: 'died' };
    if (done(p, w)) return { ok: true, p, t: st.t };
  }
  return { ok: false, p, why: 'timeout' };
};
const at = (r) => `x=${r.p.x.toFixed(0)} y=${r.p.y.toFixed(0)} ${r.ok ? 't=' + r.t.toFixed(2) + 's' : r.why}`;

// chimney climber: stand in the channel, then wall-jump back and forth
const chimney = (side0 = 1, enterX = -Infinity) => (p, st) => {
  if (p.x < enterX && p.onGround) return { move: side0 };
  if (p.onGround) return { move: side0, jump: st.t % 0.3 < 0.05 && st.t > 0.2 };
  if (p.wallDir !== 0) return { move: -p.wallDir, jump: !st.prevJump };
  return { move: p.vx > 0 ? 1 : -1, jump: false };
};

describe('stages 1–3: every route clears, every gate holds', () => {
  // ── L1 Spark (rebuilt on the jump, 14 Dec 2026: level-design-philosophy.md) ──
  // (Spark's numbers below are the world's: firstHour.js SPARK. The ride off the cliff the ball arrives on is walked in
  // firstHour.test.ts — this bot has no cables)
  /** A ball that holds right and jumps where a player would: at a lip, and at a step in its way that one jump tops. */
  const lipHop = (p, st, w) => {
    const feet = p.y + p.h, front = p.x + p.w
    const ground = w.platforms.some((q) => !q.off && !q.wall && front + 14 >= q.x && front + 14 <= q.x + q.w && Math.abs(q.y - feet) < 4)
    const step = w.platforms.some((q) => !q.off && q.x >= front - 2 && q.x - front < 16 && q.y < feet - 4 && feet - q.y < 140)
    return { move: 1, jump: p.onGround && (!ground || step) }
  }
  const hops = (p, st) => ({ move: 1, jump: p.onGround && st.t % 0.4 < 0.05 }) // plain single jumps, nothing else
  const twoJumps = (p, st) => {
    if (p.onGround) { st.dj = false; return { move: 1, jump: st.t % 0.4 < 0.05 } }
    const dj = !st.dj && p.vy > -60; if (dj) st.dj = true
    return { move: 1, jump: dj }
  }
  it('L1 opening: plain single jumps carry the ball from where the ride sets it down over the block, up the steps to the lookout, over the dip to the run-in', () => {
    const on = new Set()
    const r = run(0, X(110), 670, (p, st, w) => {
      if (p.onGround) { const f = Math.round(720 - p.y - p.h); if (f > 0) on.add(f) }
      return lipHop(p, st, w)
    }, (p) => p.x > SO + 40, 10, (w) => { w.enemies = []; });
    expect(r.ok, at(r)).toBe(true)
    for (const v of [...S.stairs.map(([, h]) => h), S.dipFar]) expect([...on], `stood ${v} up`).toContain(v)
  })
  it('L1 opening: a ball that never jumps is stopped by the low block only (nothing to fall into, nothing that hurts)', () => {
    const r = run(0, X(110), 670, () => ({ move: 1 }), (p) => p.x + p.w > S.block + 2, 3, (w) => { w.enemies = []; });
    expect(r.ok).toBe(false)
    expect(r.why).toBe('timeout')
  })
  it("L1 opening: a ball that falls into the dip lands on its floor, unhurt, and one plain jump takes it out by the far side", () => {
    const r = run(0, S.dip[0] + 40, 720 - 42, hops, (p) => p.onGround && p.x > S.dip[1] && p.y + p.h <= 720 - S.dipFar + 1, 4, (w) => { w.enemies = []; });
    expect(r.ok, at(r)).toBe(true)
  })
  it('L1 develop: plain lip jumps carry the ball over the first real pit, up to the crystal', () => {
    const r = run(0, SO + 20, 678, lipHop, (p) => p.onGround && p.x > S.pit1[1] + 100 && p.y + p.h === 720, 6, (w) => { w.enemies = []; });
    expect(r.ok, at(r)).toBe(true)
  })
  it('L1 develop: the first pit has no floor — a ball that walks into it is gone (a gentle stage puts it back: firstHour.test)', () => {
    const r = run(0, S.pit1[0] - 120, 678, () => ({ move: 1 }), () => false, 4, (w) => { w.enemies = []; });
    expect(r.why).toBe('died')
  })
  it('L1 develop: the crystal plugs the corridor until it is shot (or the storm takes it: fitTest tests)', () => {
    const shut = run(0, S.plug - 100, 678, hops, (p) => p.x + p.w > S.plug + 62, 3, (w) => { w.enemies = []; });
    expect(!shut.ok, at(shut)).toBe(true)
    const open = run(0, S.plug - 100, 678, (p) => ({ move: 1 }), (p) => p.x > S.plug + 200, 3, (w) => { w.enemies = []; w.breakables.find((q) => q.x === S.plug).alive = false; });
    expect(open.ok, at(open)).toBe(true)
  })
  it('L1 develop: lip jumps cross the pit, the stepping stone and the pit after it', () => {
    let stone = false
    const r = run(0, S.stone[0] - 150, 678, (p, st, w) => {
      if (p.onGround && p.x + p.w > S.stone[1] && p.x < S.stone[2] && p.y + p.h === 720 - S.stoneV) stone = true
      return lipHop(p, st, w)
    }, (p) => p.onGround && p.x > S.stone[3] + 20 && p.y + p.h === 720, 5, (w) => { w.enemies = []; });
    expect(r.ok, at(r)).toBe(true)
    expect(stone).toBe(true)
  })
  it('L1 the double jump: one jump does not top the ledge, two do', () => {
    const top = (p) => p.onGround && p.y + p.h <= 720 - S.ledgeV + 1 && p.x >= S.ledge
    const one = run(0, S.stone[3] + 10, 678, hops, top, 5, (w) => { w.enemies = []; })
    expect(!one.ok, at(one)).toBe(true)
    const two = run(0, S.stone[3] + 10, 678, twoJumps, top, 5, (w) => { w.enemies = []; })
    expect(two.ok, at(two)).toBe(true)
  })
  it('L1 twist: every gap over the abyss is one plain jump, and no stone is far from where a held-right jump comes down', () => {
    const edges = [[S.ledgeEnd, S.ledgeV], ...S.stones.map(([u, v]) => [u + S.stoneW, v])]
    const lands = [...S.stones, [S.far, S.farV]]
    for (let i = 0; i < lands.length; i++) {
      const gap = lands[i][0] - edges[i][0]
      expect(gap, `gap ${i}`).toBeLessThanOrEqual(130)
      expect(gap + (i < S.stones.length ? S.stoneW : 300), `stone ${i} catches a 244 jump`).toBeGreaterThan(260)
      expect(lands[i][1] - edges[i][1], `step ${i}`).toBeLessThanOrEqual(40)
    }
  })
  it('L1 conclusion: lip jumps hop the two pillars to the gate floor', () => {
    const on = new Set()
    const r = run(0, S.far + 120, 720 - S.farV - 42, (p, st, w) => {
      for (const [i, [u, v]] of S.pillars.entries()) if (p.onGround && p.x + p.w > u && p.x < u + S.pillarW && p.y + p.h === 720 - v) on.add(i)
      return lipHop(p, st, w)
    }, (p) => p.onGround && p.x > S.gateFloor + 20 && p.y + p.h === 720, 6, (w) => { w.enemies = []; })
    expect(r.ok, at(r)).toBe(true)
    expect([...on].sort()).toEqual([0, 1])
  })
  it('L1 conclusion: the exit is reached on foot once the guardian is down', () => {
    const r = run(0, S.gateFloor + 40, 678, (p) => ({ move: 1 }), (p, w) => p.x + p.w > w.level.exit.x + 20, 5, (w) => { for (const e of w.enemies) e.alive = false; });
    expect(r.ok, at(r)).toBe(true)
  })

  // ── L2 Gap Run (the dash; its gap: dashgap.test, its fields, fan and crystals: fitTest086 / fitTest092) ──
  it('L2 develop: the DASH crosses the pit under the low roof', () => {
    const r = run(1, G.pit[0] - 200, 678, (p, st) => ({ move: 1, dash: p.x + p.w >= G.pit[0] - 4 && !st.d && (st.d = true) }), (p) => p.onGround && p.x > G.pit[1], 3, (w) => { w.enemies = []; });
    expect(r.ok, at(r)).toBe(true)
  })
  it('L2 develop: jumping does not cross it (the roof is too low for any jump) — the ball lands in the pit, unhurt, and one plain jump leaves it by the far side', () => {
    let fell = false
    const r = run(1, G.pit[0] - 200, 678, (p, st) => {
      if (p.onGround && p.y + p.h > 780) fell = true
      return { move: 1, jump: fell ? p.onGround && st.t % 0.4 < 0.05 : p.x + p.w >= G.pit[0] - 10 }
    }, (p) => p.onGround && p.x > G.pit[1] + 20, 6, (w) => { w.enemies = []; });
    expect(fell).toBe(true)
    expect(r.ok, at(r)).toBe(true)
  })
  it('L2 twist: a ball that walks into the canyon lands unhurt on the low road, jumps its chasm and walks to the foot of the bluff (the fan lifts it from there)', () => {
    const r = run(1, G.canyon[0] - 80, 678, (p, st, w) => (p.y + p.h > 760 ? lipHop(p, st, w) : { move: 1 }), (p) => p.onGround && p.y + p.h === 850 && p.x + p.w >= G.canyon[1] - 2, 6, (w) => { w.enemies = []; });
    expect(r.ok, at(r)).toBe(true)
  })
  it('L2 twist: walking off the bluff lands on the stage floor, and lip jumps take the ball over the last pit into the bird\'s yard', () => {
    const r = run(1, G.canyon[1] + 60, 720 - G.bluffV - 42, (p, st, w) => (p.y + p.h >= 719 ? lipHop(p, st, w) : { move: 1 }), (p) => p.onGround && p.y + p.h === 720 && p.x > G.yard, 8, (w) => { w.enemies = []; });
    expect(r.ok, at(r)).toBe(true)
  })

  // ── L3 Generator Yard (the burst and the robot; the robot's own run: mech.test) ──
  it('L3 develop: a plain jump goes over the shed (its doors shut the way through until the burst)', () => {
    const through = run(2, Y.bunker - 130, 678, (p) => ({ move: 1 }), (p) => p.x > Y.bunker + 40, 3, (w) => { w.enemies = []; });
    expect(!through.ok, at(through)).toBe(true)
    const over = run(2, Y.bunker - 130, 678, hops, (p) => p.onGround && p.x > Y.bunker + 320 && p.y + p.h === 720, 6, (w) => { w.enemies = []; });
    expect(over.ok, at(over)).toBe(true)
  })
  it('L3 develop: the yard door holds from floor to sky; its switch thrown, the way is open', () => {
    const shut = run(2, Y.door - 300, 678, twoJumps, (p) => p.x > Y.door + 60, 5, (w) => { w.enemies = []; });
    expect(!shut.ok, at(shut)).toBe(true)
    const open = run(2, Y.door - 300, 678, (p) => ({ move: 1 }), (p) => p.x > Y.door + 60, 5, (w) => { w.enemies = []; w.triggerSwitch(w.switches.find((q) => q.door === 'yard')); });
    expect(open.ok, at(open)).toBe(true)
  })
  it('L3 twist, on foot: the gun deck is two jumps up, not one', () => {
    const prep = (w) => { w.enemies = []; w.breakables = []; w.blockers = []; w.doors = []; }
    const top = (p) => p.onGround && p.y + p.h <= 720 - Y.deckV + 1 && p.x >= Y.deck
    const one = run(2, Y.deck - 200, 678, hops, top, 5, prep)
    expect(!one.ok, at(one)).toBe(true)
    const two = run(2, Y.deck - 200, 678, twoJumps, top, 5, prep)
    expect(two.ok, at(two)).toBe(true)
  })
  it('L3 conclusion: wall kicks climb the side shaft to its ledge; walking on under it is free', () => {
    const [x0, x1] = Y.chimney, top = 720 - Y.chimneyTop
    // jump up into the channel pushing right, then kick off each wall in turn; over the wall's top, hold right onto the ledge
    const r = run(2, x0 + 26, 678, (p, st) => {
      if (p.y + p.h < top - 26) return { move: 1 }
      if (p.onGround) return { move: 1, jump: st.t % 0.3 < 0.05 }
      if (p.wallDir !== 0) return { move: -p.wallDir, jump: !st.prevJump }
      return { move: p.vx > 0 ? 1 : -1 }
    }, (p) => p.onGround && p.y + p.h <= top + 1 && p.x > x1 + 20, 10, (w) => { w.enemies = []; });
    expect(r.ok, at(r)).toBe(true)
    const under = run(2, x0 - 200, 678, (p) => ({ move: 1 }), (p) => p.x > x1 + 200, 3, (w) => { w.enemies = []; });
    expect(under.ok, at(under)).toBe(true)
  })
  it('L3 conclusion: the last crystal plugs the way; shot, and the turret down, the exit is reached on foot', () => {
    const shut = run(2, 6860, 678, hops, (p) => p.x > 7040, 3, (w) => { w.enemies = []; });
    expect(!shut.ok, at(shut)).toBe(true)
    const open = run(2, 6860, 678, (p) => ({ move: 1 }), (p, w) => p.x + p.w > w.level.exit.x + 20, 5, (w) => { for (const e of w.enemies) e.alive = false; for (const q of w.breakables) q.alive = false; });
    expect(open.ok, at(open)).toBe(true)
  })

  // ── L3 Gunner ──
  it('the Gunner: high perch reachable from the 280 perch', () => {
    const r = run(3, 380, 238, (p, st) => {
      if (p.onGround) { st.dj = false; return { move: -1, jump: p.x < 350 }; }
      const dj = !st.dj && p.vy > -80; if (dj) st.dj = true;
      return { move: -1, jump: dj };
    }, (p) => p.onGround && p.y + p.h <= 201 && p.x < 134, 3);
    expect(r.ok, at(r)).toBe(true)
  })
})
