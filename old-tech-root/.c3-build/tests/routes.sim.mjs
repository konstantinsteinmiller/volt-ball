// routes.sim.mjs — headless traversal bot for the smash-hit levels 1–3.
// Drives the REAL Player + World code at the engine's fixed 120 Hz step with
// scripted inputs, and asserts every mandatory route of the four-beat stages
// is clearable — and that the gates that should block (dash pit without a dash,
// the conductor wall without power) really do block.
//   node .c3-build/tests/routes.sim.mjs        (exit 1 on any failure)
import { LEVELS } from '../run/prism/levels.js';
import { World } from '../run/prism/world.js';
import { Player } from '../run/prism/player.js';

const DT = 1 / 120;
let fails = 0;
const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`); if (!ok) fails++; };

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

// ── L1 Spark ──
{
  const r = run(0, 110, 670, (p) => ({ move: 1, jump: (p.x + p.w > 395 && p.x < 430) || (p.x + p.w > 680 && p.x < 720) }), (p) => p.onGround && p.x > 1000 && p.y < 690);
  check('L1 teach: hop the step + clear the gap', r.ok, at(r));
}
{
  const r = run(0, 1300, 678, chimney(1, 1406), (p) => p.onGround && p.y + p.h <= 381 && p.x >= 1500, 10);
  check('L1 teach: wall-jump the chimney to the block top', r.ok, at(r));
}
{
  const r = run(0, 1300, 678, (p, st) => ({ move: 1, jump: p.onGround && st.t % 0.4 < 0.05 }), (p) => p.y + p.h <= 381 && p.x >= 1500, 6);
  check('L1 chimney is NOT skippable with plain jumps', !r.ok, at(r));
}
{
  const r = run(0, 2000, 678, (p, st) => ({ move: 1, jump: p.onGround ? (p.x + p.w > 2130 && p.x < 2170) : (p.vy > 0 && !st.dj && (st.dj = true)) }), (p) => p.onGround && p.y + p.h <= 601 && p.x > 2200, 4);
  check('L1 develop: get up on the walker ledge', r.ok, at(r));
}
{
  // stairs → perch, one platform at a time with a target-seeking hop bot:
  // walk under the next step, jump, double-jump at the apex if still below
  // its top, steer onto it, stop once standing on it.
  const steps = [{ x: 2560, y: 600, w: 120 }, { x: 2700, y: 480, w: 110 }, { x: 2830, y: 380, w: 190 }];
  const r = run(0, 2480, 678, (p, st) => {
    const on = (s) => p.onGround && Math.abs(p.y + p.h - s.y) < 2 && p.x + p.w > s.x && p.x < s.x + s.w;
    while (st.k < steps.length && on(steps[st.k])) st.k++;
    const s = steps[Math.min(st.k ?? 0, steps.length - 1)];
    st.k ??= 0;
    const cx = p.x + p.w / 2, tx = s.x + s.w / 2;
    const below = p.y + p.h > s.y - 2;
    if (p.onGround) { st.dj = false; return { move: Math.abs(tx - cx) > 70 ? Math.sign(tx - cx) : (below ? Math.sign(tx - cx) || 1 : 0), jump: below && Math.abs(tx - cx) < 150 }; }
    const dj = !st.dj && p.vy > -40 && below; if (dj) st.dj = true;
    return { move: below && p.x + p.w > s.x - 4 && p.x < s.x + s.w + 4 && p.y + p.h > s.y ? 0 : Math.sign(tx - cx), jump: dj };
  }, (p, w) => p.onGround && p.y + p.h <= 381 && p.x >= 2830 && p.x < 3020, 8);
  check('L1 twist: climb the stairs to the perch', r.ok, at(r));
}
{
  const r = run(0, 2960, 338, (p) => ({ move: 1, jump: p.onGround && p.x + p.w > 3010 }), (p) => p.onGround && p.x >= 3160 && p.y + p.h <= 421, 3);
  check('L1 twist: perch → turret pillar', r.ok, at(r));
}
{
  const r = run(0, 3600, 678, (p) => ({ move: 1 }), (p) => p.x + p.w > 3721, 3);
  check('L1 test: the crystal plug blocks the corridor', !r.ok, at(r));
}
{
  const r = run(0, 3600, 678, (p) => ({ move: 1 }), (p) => p.x > 4150, 4, (w) => { w.breakables[0].alive = false; });
  check('L1 test: plug broken → exit reachable', r.ok, at(r));
}

// ── L2 Conductor ──
{
  const r = run(1, 700, 918, (p, st) => ({ move: 1, dash: p.x + p.w >= 895 && !st.d && (st.d = true) }), (p) => p.onGround && p.x > 1110 && p.y + p.h <= 1001, 3);
  check('L2 teach: DASH crosses the low-ceiling pit', r.ok, at(r));
}
{
  const r = run(1, 700, 918, (p) => ({ move: 1, jump: p.x + p.w >= 890 }), (p) => p.onGround && p.x > 1110 && p.y + p.h <= 1001, 3);
  check('L2 teach: plain jumping does NOT cross it', !r.ok, at(r));
}
{
  const r = run(1, 1110, 1040, (p, st) => ({ move: -1, jump: st.t % 0.5 < 0.05 }), (p) => p.onGround && p.y + p.h <= 961 && p.x < 900, 4);
  check('L2 teach: the dash pit is escapable (safe)', r.ok, at(r));
}
{
  const r = run(1, 1500, 958, (p, st) => ({ move: 1, jump: p.onGround && st.t % 0.4 < 0.05 }), (p) => p.x > 1740, 8);
  check('L2 develop: the tall wall blocks without power', !r.ok, at(r));
}
{
  // power the lift, ride it up, step right over the wall
  const r = run(1, 1580, 938, (p, st) => {
    const lift = st.w.platforms.find((q) => q.power === 'lift');
    if (lift.y < 420 && p._ground === lift) st.go = true;
    if (st.go) return { move: 1, jump: p._ground === lift };
    return { move: 0 };
  }, (p) => p.onGround && p.x > 1745 && p.y + p.h <= 1001, 10, (w) => { w.powered.lift = true; });
  check('L2 develop: powered lift carries you over the wall', r.ok, at(r));
}
{
  const r = run(1, 2560, 958, (p, st) => {
    const br = st.w.platforms.find((q) => q.power === 'bridge');
    if (p._ground === br) return { move: br.x > 2900 ? 1 : 0, jump: br.x > 2900 && p.x + p.w > br.x + br.w - 10 };
    return { move: 1, jump: p.x + p.w > 2635 && p.onGround && br.x < 2680 };
  }, (p) => p.onGround && p.x > 3100, 12, (w) => { w.powered.bridge = true; });
  check('L2 twist: powered bridge crosses the lethal pit', r.ok, at(r));
}
{
  const r = run(1, 3120, 958, chimney(1, 3246), (p) => p.onGround && p.y + p.h <= 621 && p.x >= 3340, 10);
  check('L2 test: wall-jump the chimney to the turret block', r.ok, at(r));
}
{
  const r = run(1, 3360, 578, (p) => ({ move: 1 }), (p) => p.x + p.w > 3600, 3, (w) => { w.enemies = []; });
  check('L2 test: block top → extraction gate', r.ok, at(r));
}

// ── L3 Gunner ──
{
  const r = run(2, 380, 238, (p, st) => {
    if (p.onGround) { st.dj = false; return { move: -1, jump: p.x < 350 }; }
    const dj = !st.dj && p.vy > -80; if (dj) st.dj = true;
    return { move: -1, jump: dj };
  }, (p) => p.onGround && p.y + p.h <= 201 && p.x < 134, 3);
  check('L3: high perch reachable from the 280 perch', r.ok, at(r));
}

console.log(fails ? `\n${fails} route check(s) FAILED` : '\nall route checks passed');
process.exit(fails ? 1 : 0);
