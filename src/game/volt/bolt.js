// bolt.js — BOLT, the storm-dog robot (Mega Man's Rush Coil). Freed from a cage in stage 4, he comes when called (B, or his chip):
// he drops from the sky to the ground under the hero and curls into a SPRING PAD that throws you higher than any double jump, for a
// price in Volt. Near a hidden stash (`bolt: true` on a capsule or tank) he BARKS. The ledges only he can reach hold extra secrets.
import { TUNING } from './tuning.js';

export const BOLT = {
  cost: 20,        // Volt a call costs
  cooldown: 2.5,   // s before he can be called again
  spring: 1500,    // the pad's launch speed (a plain spring is 1250-1400): ~430 units of height, a double jump on top of it
  drop: 0.38,      // s he takes to fall in
  life: 5,         // s the pad waits for you
  w: 84,           // pad width
  barkRange: 560,  // how close to a stash he barks
  barkEvery: 4.5   // s between barks
};

/** The ground under (x, from y): the top of the nearest platform below, or null. */
const groundUnder = (world, x, y) => {
  let best = null;
  for (const q of world.solids()) {
    if (q.wall || q.boltPad || x < q.x + 4 || x > q.x + q.w - 4 || q.y < y - 12 || q.y > y + 700) continue;
    if (best == null || q.y < best) best = q.y;
  }
  return best;
};

/** Call him. Returns true if he came. A refusal answers (a fizz); too far from any ground, or too poor, he does not come. */
export const callBolt = (g) => {
  const p = g.player, w = g.world, b = g.bolt;
  if (!b || !b.unlocked || g.phase !== 'playing' || !p.alive || p.ride || g.extraction || p.grind) return false;
  if (b.cd > 0 || p.volt < BOLT.cost) { g.audio.fizz?.(); return false; }
  const gy = groundUnder(w, p.cx, p.y + p.h);
  if (gy == null) { g.audio.fizz?.(); return false; }
  if (w.boltPad) w.platforms = w.platforms.filter((q) => q !== w.boltPad);
  const pad = { x: p.cx - BOLT.w / 2, y: gy - 10, w: BOLT.w, h: 10, wall: false, bound: false, spring: BOLT.spring, boltPad: true, off: true, state: 'drop', t: 0 };
  w.platforms.push(pad); w.boltPad = pad;
  p.spend(p.price ? p.price(BOLT.cost) : BOLT.cost); b.cd = BOLT.cooldown;
  g.juice.say('woof'); g.audio.arrive?.();
  return true;
};

/** One fixed step: the cooldown, the pad's life (falling in, waiting, fired, gone) and the barks at hidden stashes. */
export const updateBolt = (g, dt) => {
  const b = g.bolt, w = g.world, p = g.player;
  if (!b) return;
  b.cd = Math.max(0, b.cd - dt);
  const pad = w.boltPad;
  if (pad) {
    pad.t += dt;
    if (pad.state === 'drop' && pad.t >= BOLT.drop) {
      pad.state = 'ready'; pad.t = 0; pad.off = false; // he lands: now it is solid, and springs
      const feet = p.y + p.h; // a hero standing where he lands is lifted onto the pad (it springs him at once)
      if (p.alive && p.cx > pad.x && p.cx < pad.x + pad.w && feet >= pad.y - 2 && feet <= pad.y + pad.h + 14) { p.y = pad.y - p.h; p.vy = 0; p.onGround = true; p._ground = pad; }
      g.juice.kick?.(2); g.juice.puff?.(['rig/bomb-blast'], pad.x + pad.w / 2, pad.y - 8, 70, 0.3); g.audio.spring?.();
    } else if (pad.state === 'ready' && (pad.fired || pad.t >= BOLT.life)) { pad.state = 'leave'; pad.t = 0; }
    else if (pad.state === 'leave' && pad.t >= 0.45) { w.platforms = w.platforms.filter((q) => q !== pad); w.boltPad = null; }
  }
  // barks: a hidden stash within range that is not collected yet
  b.barkT = Math.max(0, (b.barkT ?? 2) - dt);
  if (b.unlocked && b.barkT <= 0 && p.alive) {
    let near = null, nd = BOLT.barkRange;
    for (const t of w.tanks) if (t.bolt && !t.taken) { const d = Math.hypot(t.x - p.cx, t.y - p.cy); if (d < nd) { nd = d; near = t; } }
    for (const c of w.capsules) if (c.bolt && !c.taken) { const d = Math.hypot(c.x - p.cx, c.y - p.cy); if (d < nd) { nd = d; near = c; } }
    if (near) { b.barkT = BOLT.barkEvery; w.boltBark = { x: near.x, y: near.y, t: 0 }; g.juice.say('woof'); g.audio.fizz?.(); b.pulse = (b.pulse | 0) + 1; }
  }
  if (w.boltBark) { w.boltBark.t += dt; if (w.boltBark.t > 1.6) w.boltBark = null; }
};

export const BOLT_TUNING_NOTE = TUNING.maxAirJumps; // (the pad refills the double jump, like any spring)
