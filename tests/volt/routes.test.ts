// @ts-nocheck — bot callbacks poke engine internals the JS modules do not type
// Traversal bot for the four-beat stages 1–3 (smash-hit plan D). Drives the REAL
// Player + World code at the engine's fixed 120 Hz step with scripted inputs and
// asserts every mandatory route is clearable — and that the gates that must
// block (the dash pit without a dash, the conductor wall without power, the
// crystal plug) really do block. Ported from the prototype's routes.sim.mjs.
import { describe, expect, it } from 'vitest'
import { FLAT_LEVELS as LEVELS, SPARK_OPEN as SO } from '@/game/volt/levels.js';
import { World } from '@/game/volt/world.js';
import { Player } from '@/game/volt/player.js';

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
  // ── L1 Spark ──
  // roadmap #12: the opening (x 0..SO) is plain hops over one unbroken floor — no double jump, no pit, no wall
  it('L1 opening: plain single jumps carry the ball from the spawn to the old run-in, up onto the block and both high slabs', () => {
    const on = new Set()
    const r = run(0, 110, 670, (p) => {
      if (p.onGround && p.y + p.h < 700) on.add(p.y + p.h < 600 ? 'slab2' : p.y + p.h < 640 ? 'slab1' : 'block')
      // one jump just short of each: the block, the first slab, then from the first slab up to the second
      const jump = p.onGround && ((p.x > 120 && p.x < 170) || (p.x > 355 && p.x < 385 && p.y + p.h < 700) || (p.x > 640 && p.x < 670 && p.y + p.h < 620))
      return { move: 1, jump }
    }, (p) => p.x > SO + 40, 10, (w) => { w.enemies = []; });
    expect(r.ok, at(r)).toBe(true)
    expect([...on].sort()).toEqual(['block', 'slab1', 'slab2'])
  })
  it('L1 opening: a ball that never jumps is stopped by the low block only (nothing to fall into, nothing that hurts)', () => {
    const r = run(0, 110, 670, () => ({ move: 1 }), (p) => p.x + p.w > 302, 3, (w) => { w.enemies = []; });
    expect(r.ok).toBe(false)
    expect(r.why).toBe('timeout')
  })
  it('L1 opening: a ball walking off any slab lands on the floor and walks on', () => {
    for (const [x, y] of [[570, 570], [800, 538], [1020, 588]]) {
      const r = run(0, x, y, () => ({ move: 1 }), (p) => p.onGround && p.y + p.h >= 719 && p.x > x + 60, 4, (w) => { w.enemies = []; });
      expect(r.ok, at(r)).toBe(true)
    }
  })
  it('L1 teach: hop the step + clear the gap', () => {
    const r = run(0, SO + 110, 670, (p, st) => {
      if (p.onGround) st.dj = false
      // the gate (a 230-tall slick block at 600): jump, and jump AGAIN at the top
      const gate = p.x + p.w > SO + 540 && p.x + p.w < SO + 600
      const second = !p.onGround && p.vy > -60 && p.y + p.h > 492 && p.x < SO + 700 && !st.dj
      if (second) st.dj = true
      return { move: 1, jump: (p.x + p.w > SO + 395 && p.x < SO + 430) || (p.x + p.w > SO + 700 && p.x < SO + 730 && p.y + p.h > 700) || (p.onGround && gate) || second }
    }, (p) => p.onGround && p.x > SO + 1000 && p.y < 690, 12, (w) => { w.enemies = []; });
    expect(r.ok, at(r)).toBe(true)
  })
  // (0.8.6 fit test: 46 players stopped at the 230-tall gate that asked for a double jump; owner, 5 Dec 2026: "lower it, so everyone
  // can pass" — the double jump is found, not taught)
  it('L1 gate: plain single jumps clear it', () => {
    const r = run(0, SO + 300, 678, (p, st) => ({ move: 1, jump: p.onGround && st.t % 0.4 < 0.05 && !(st.dj = false) }), (p) => p.x > SO + 720, 6, (w) => { w.enemies = []; })
    expect(r.ok, at(r)).toBe(true)
  })
  it('L1 teach: wall-jump the chimney to the block top', () => {
    const r = run(0, SO + 1300, 678, chimney(1, SO + 1406), (p) => p.onGround && p.y + p.h <= 381 && p.x >= SO + 1500, 10);
    expect(r.ok, at(r)).toBe(true)
  })
  it('L1 chimney is NOT skippable with plain jumps', () => {
    const r = run(0, SO + 1300, 678, (p, st) => ({ move: 1, jump: p.onGround && st.t % 0.4 < 0.05 }), (p) => p.y + p.h <= 381 && p.x >= SO + 1500, 6);
    expect(!r.ok, at(r)).toBe(true)
  })
  it('L1 (since the split): block top → down onto the gate floor → the exit', () => {
    const r = run(0, SO + 1600, 338, (p) => ({ move: 1 }), (p) => p.onGround && p.x + p.w > SO + 2560, 5, (w) => { w.enemies = []; });
    expect(r.ok, at(r)).toBe(true)
  })
  it('L1→stage 3 develop: get up on the walker ledge', () => {
    const r = run(2, 480, 678, (p, st) => ({ move: 1, jump: p.onGround ? (p.x + p.w > 610 && p.x < 650) : (p.vy > 0 && !st.dj && (st.dj = true)) }), (p) => p.onGround && p.y + p.h <= 601 && p.x > 680, 4);
    expect(r.ok, at(r)).toBe(true)
  })
  it('L1→stage 3 twist: climb the stairs to the perch', () => {
    // stairs → perch, one platform at a time with a target-seeking hop bot:
    // walk under the next step, jump, double-jump at the apex if still below
    // its top, steer onto it, stop once standing on it.
    const steps = [{ x: 1040, y: 600, w: 120 }, { x: 1180, y: 480, w: 110 }, { x: 1310, y: 380, w: 190 }];
    const r = run(2, 960, 678, (p, st) => {
      const on = (s) => p.onGround && Math.abs(p.y + p.h - s.y) < 2 && p.x + p.w > s.x && p.x < s.x + s.w;
      while (st.k < steps.length && on(steps[st.k])) st.k++;
      const s = steps[Math.min(st.k ?? 0, steps.length - 1)];
      st.k ??= 0;
      const cx = p.x + p.w / 2, tx = s.x + s.w / 2;
      const below = p.y + p.h > s.y - 2;
      if (p.onGround) { st.dj = false; return { move: Math.abs(tx - cx) > 70 ? Math.sign(tx - cx) : (below ? Math.sign(tx - cx) || 1 : 0), jump: below && Math.abs(tx - cx) < 150 }; }
      const dj = !st.dj && p.vy > -40 && below; if (dj) st.dj = true;
      return { move: below && p.x + p.w > s.x - 4 && p.x < s.x + s.w + 4 && p.y + p.h > s.y ? 0 : Math.sign(tx - cx), jump: dj };
    }, (p, w) => p.onGround && p.y + p.h <= 381 && p.x >= 1310 && p.x < 1500, 8);
    expect(r.ok, at(r)).toBe(true)
  })
  it('L1→stage 3 twist: perch → turret pillar', () => {
    const r = run(2, 1440, 338, (p) => ({ move: 1, jump: p.onGround && p.x + p.w > 1490 }), (p) => p.onGround && p.x >= 1640 && p.y + p.h <= 421, 3);
    expect(r.ok, at(r)).toBe(true)
  })
  it('L1→stage 3 test: the crystal plug blocks the corridor', () => {
    const r = run(2, 2080, 678, (p) => ({ move: 1 }), (p) => p.x + p.w > 2201, 3);
    expect(!r.ok, at(r)).toBe(true)
  })
  it('L1→stage 3 test: plug broken → exit reachable', () => {
    const r = run(2, 2080, 678, (p) => ({ move: 1 }), (p) => p.x > 2630, 4, (w) => { w.breakables[0].alive = false; });
    expect(r.ok, at(r)).toBe(true)
  })

  // ── L2 Conductor ──
  it('L2 teach: DASH crosses the low-ceiling pit', () => {
    const r = run(3, 700, 918, (p, st) => ({ move: 1, dash: p.x + p.w >= 895 && !st.d && (st.d = true) }), (p) => p.onGround && p.x > 1110 && p.y + p.h <= 1001, 3);
    expect(r.ok, at(r)).toBe(true)
  })
  it('L2 teach: plain jumping does NOT cross it', () => {
    const r = run(3, 700, 918, (p) => ({ move: 1, jump: p.x + p.w >= 890 }), (p) => p.onGround && p.x > 1110 && p.y + p.h <= 1001, 3);
    expect(!r.ok, at(r)).toBe(true)
  })
  it('L2 teach: the dash pit is escapable (safe)', () => {
    const r = run(3, 1110, 1040, (p, st) => ({ move: -1, jump: st.t % 0.5 < 0.05 }), (p) => p.onGround && p.y + p.h <= 961 && p.x < 900, 4);
    expect(r.ok, at(r)).toBe(true)
  })
  it('L2 develop: the tall wall blocks without power', () => {
    const r = run(3, 1500, 958, (p, st) => ({ move: 1, jump: p.onGround && st.t % 0.4 < 0.05 }), (p) => p.x > 1740, 8);
    expect(!r.ok, at(r)).toBe(true)
  })
  it('L2 develop: powered lift carries you over the wall', () => {
    // power the lift, ride it up, step right over the wall
    const r = run(3, 1580, 938, (p, st) => {
      const lift = st.w.platforms.find((q) => q.power === 'lift');
      if (lift.y < 420 && p._ground === lift) st.go = true;
      if (st.go) return { move: 1, jump: p._ground === lift };
      return { move: 0 };
    }, (p) => p.onGround && p.x > 1745 && p.y + p.h <= 1001, 10, (w) => { w.powered.lift = true; });
    expect(r.ok, at(r)).toBe(true)
  })
  it('L2 twist: powered bridge crosses the lethal pit', () => {
    const r = run(3, 2560, 958, (p, st) => {
      const br = st.w.platforms.find((q) => q.power === 'bridge');
      if (p._ground === br) return { move: br.x > 2900 ? 1 : 0, jump: br.x > 2900 && p.x + p.w > br.x + br.w - 10 };
      return { move: 1, jump: p.x + p.w > 2635 && p.onGround && br.x < 2680 };
    }, (p) => p.onGround && p.x > 3100, 12, (w) => { w.powered.bridge = true; });
    expect(r.ok, at(r)).toBe(true)
  })
  it('L2 test: wall-jump the chimney to the turret block', () => {
    const r = run(3, 3120, 958, chimney(1, 3246), (p) => p.onGround && p.y + p.h <= 621 && p.x >= 3340, 10);
    expect(r.ok, at(r)).toBe(true)
  })
  it('L2 test: block top → down onto the act III floor', () => {
    const r = run(3, 3360, 578, (p) => ({ move: 1 }), (p) => p.onGround && p.x > 3700 && p.y + p.h <= 1001, 4, (w) => { w.enemies = []; });
    expect(r.ok, at(r)).toBe(true)
  })

  // ── L3 Gunner ──
  it('L3: high perch reachable from the 280 perch', () => {
    const r = run(4, 380, 238, (p, st) => {
      if (p.onGround) { st.dj = false; return { move: -1, jump: p.x < 350 }; }
      const dj = !st.dj && p.vy > -80; if (dj) st.dj = true;
      return { move: -1, jump: dj };
    }, (p) => p.onGround && p.y + p.h <= 201 && p.x < 134, 3);
    expect(r.ok, at(r)).toBe(true)
  })
})
