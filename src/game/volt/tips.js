// tips.js — one-time lessons for the mechanics met AFTER the first-play coach.
//
// Same language as tutorial.js: the clock stops, the lightbox cuts out the thing,
// a drawn mark shows what it does, any input hands the clock back. One difference:
// each carries a few words (a surge wall cannot be shown by a
// ghost of the ball), and each stands alone — it shows the first time the player
// actually meets that thing, whatever stage that is, and never again.
//
//   beacon · spring · crumble · switch                      (stages 1–2 onwards)
//   weapon · threshold · surge · over · updraft · strike · chase   (stage 4 onwards)
//   tank (first time one is worth drinking) · wall (Overlord)
//
// Never over the coach (tutorial.js) or the boss name plate. Progress lives in the
// `volt_tips` key of the save blob (host.tips: load/save); no store = no tips (every
// harness and test is untouched). The skip button retires all of them.
//
// This file decides; TutorialLayer.vue draws `render` (world coordinates).

import { MIN_FREEZE, RAMP, FREEZE_GAP, rampScale, countClick, recordGhost } from './tutorial.js';
import { railY } from './rails.js';

// (no 'mech' / 'punch' tips: the painted sign at every suit and the steel it faces already say both — owner, 3 Dec 2026)
export const TIP_IDS = ['walljump', 'airship', 'fly', 'hop', 'swarm', 'bomber', 'mole', 'mirror', 'jelly', 'runner', 'snail', 'spider', 'mimic', 'wheel', 'beacon', 'spring', 'crumble', 'zap', 'shield', 'switch', 'weapon', 'threshold', 'surge', 'over', 'crystal', 'dash', 'charge', 'rail', 'bolt', 'updraft', 'strike', 'chase', 'tank', 'wall', 'phase', 'burst', 'burst2', 'guardian'];
/** Tips whose answer is a HUD chip or a button: they stay as a live pointer until used. */
/** The control a tip points at (a touch button flashes while it is up: TouchControls). */
export const tipCoach = (id) => (id ? COACH[id] || null : null);
const COACH = { walljump: 'jump', swarm: 'radial', zap: 'dash', charge: 'beam', dash: 'dash', weapon: 'weapon', tank: 'tank', switch: 'beam', phase: 'dash', burst: 'radial', burst2: 'radial', shield: 'radial', hop: 'radial', guardian: 'beam' };
/**
 * Tips that never stop the world (playtest-flaws, 3 Dec 2026: four freezes stacked at Spark's first fight). A tank is a chip to
 * tap, a beacon is walked past: a pointer and a few words are enough, and the run goes on. (The guardian left this set after the
 * 0.8.6 fit test: 279 of 300 players stood at Spark's sealed gate with its guardian alive. Its tip now slows the world like any
 * other — still not inside FREEZE_GAP — and points at the shot.)
 */
export const NO_FREEZE = new Set(['tank', 'beacon', 'hop']);
/**
 * WORDLESS ON THE FIRST STAGES (owner, 12 Dec 2026: help should come from the signposts, "very unintrusive and helpful wordless
 * helpers", not from text; the bot playtest counted thirteen text cards before the first boss). On a `liveTips` stage these tips
 * are a pointer, a ghost or a lit input and nothing to read: each has a signpost standing in the stage (the dash before every
 * field and gap, the burst at the nest and the doors, the charge before the armored turret) or shows itself (a cable, a spring,
 * a beacon, a crystal, a fan). Later stages, which have no such posts, keep the words.
 */
export const WORDLESS = new Set(['rail', 'spring', 'beacon', 'zap', 'dash', 'crystal', 'updraft', 'swarm', 'burst', 'burst2', 'charge']);
/** A live pointer whose thing is no longer there (the gap crossed, the swarm gone) ends after this long on a `liveTips` stage. */
const LOST_AFTER = 1.2;
/** A live charged-field tip (its dash ghost on a loop) stays up until the ball is past the field or this far from it. */
const ZAP_FAR = 900;
/** In a boss arena only the boss's own tip may show in the first seconds: the fight's opening is the armor lesson's. */
const BOSS_QUIET = 20, BOSS_TIPS = new Set(['wall']);
/** Seconds riding the robot without getting anywhere before "hop out" is offered. */
const RIDE_STUCK = 6;
/** How far ahead of a charged field its tip arms. */
const ZAP_REACH = 430;
/** A wall at least this tall over the floor (world units) needs a wall jump: a jump and a double jump reach ~298. */
const WALL_TALL = 300;
/** Tips that stop the world even inside FREEZE_GAP: the stage's own lesson, met with the ball running at it. */
const ALWAYS_FREEZE = new Set(['zap']);

const burstTip = (g, second) => {
  const t = g.tips, p = g.player;
  if (second && !(t.seen.has('burst') && g.prism_state.currentLevel !== t.burstLevel)) return null; // the reminder waits for another stage
  const s = g.world.switches.find((q) => q.burst && !q.on && Math.abs(q.x - p.cx) < 330 && Math.abs(q.y - p.cy) < 240);
  if (!s) return null;
  return { spots: [ball(p), { x: s.x, y: s.y, r: 64 }], marks: [{ k: 'wave', x: p.cx, y: p.cy, x2: s.x, y2: s.y }, { k: 'check', x: s.x, y: s.y - 58 }], subject: s };
};
/** Something the suit's fists answer within reach: steel (a barricade, a generator), a switch, a live foe. */
const punchable = (g) => {
  const p = g.player, w = g.world, dx = (x) => Math.abs(x - p.cx) < 520, dy = (y) => y > p.y - 320 && y < p.y + p.h + 80;
  return w.breakables.some((b) => b.alive && dx(b.x + b.w / 2) && dy(b.y + b.h / 2)) || w.switches.some((s) => !s.on && dx(s.x) && dy(s.y))
    || w.enemies.some((e) => e.alive && dx(e.x + e.w / 2) && dy(e.y + e.h / 2));
};
const near = (p, x0, x1, reach) => p.cx > x0 - reach && p.cx < x1 + reach;
const ball = (p) => ({ x: p.cx, y: p.cy, r: 70 });

/**
 * What each tip looks for. Returns null (not here) or { spots, marks, tag? } in world
 * units. marks: { k: 'arc'|'arrow'|'check'|'cross', x, y, x2?, y2?, lift? }
 */
/** The first of a new kind seen close: the clock stops on it, with what answers it. */
const newFoe = (type, mark, reach = 300) => (g) => {
  const p = g.player;
  const e = p.onGround && g.world.enemies.find((o) => o.type === type && o.alive && Math.abs(o.x + o.w / 2 - p.cx) < reach && Math.abs(o.y + o.h / 2 - p.cy) < 190);
  if (!e) return null;
  const x = e.x + e.w / 2, y = e.y + e.h / 2;
  return { spots: [{ x, y, r: 84 }, ball(p)], marks: mark(p, e, x, y), subject: e };
};
const aim = (p, e, x, y) => [{ k: 'arrow', x: p.cx, y: p.cy, x2: x, y2: y }];
const away = (p, e, x) => [{ k: 'arrow', x: p.cx, y: p.cy, x2: p.cx - Math.sign(x - p.cx) * 150, y2: p.cy }];
const over = (p, e, x, y) => [{ k: 'arc', x: p.cx, y: p.cy, x2: x + Math.sign(x - p.cx) * 90, y2: y, lift: 170 }];

export const FIND = {
  // the parked skimmer: hop in
  airship: (g) => {
    const p = g.player, f = g.world.flight;
    if (!f || f.stage !== 'parked' || !p.onGround || f.ship.x - p.cx > 320 || f.ship.x < p.cx) return null;
    return { spots: [{ x: f.ship.x + 46, y: f.ship.y + 20, r: 100 }, ball(p)], marks: [{ k: 'arc', x: p.cx, y: p.cy, x2: f.ship.x + 46, y2: f.ship.y - 10, lift: 130 }] };
  },
  // aboard: hold jump to climb
  fly: (g) => {
    const p = g.player, f = g.world.flight;
    if (!f || f.stage !== 'cruise' || f.t < 0.2) return null;
    return { spots: [{ x: p.cx, y: p.cy, r: 110 }], marks: [{ k: 'arrow', x: p.cx, y: p.cy - 50, x2: p.cx, y2: p.cy - 190 }] };
  },
  mole: newFoe('mole', away),
  mirror: newFoe('mirror', over),
  jelly: newFoe('jelly', aim, 330),
  runner: newFoe('runner', aim, 380),
  snail: newFoe('snail', over),
  spider: newFoe('spider', aim, 360),
  // the mimic is only named once it has shown itself
  mimic: (g) => (g.world.enemies.some((o) => o.type === 'mimic' && o.state === 'awake') ? newFoe('mimic', aim, 260)(g) : null),
  wheel: newFoe('wheel', over),
  // a swarm has woken: it will not stop until it is shot
  swarm: (g) => {
    const p = g.player, e = g.world.enemies.find((o) => o.type === 'swarm' && o.alive && o.awake && Math.abs(o.x - p.cx) < 360 && Math.abs(o.y - p.cy) < 220);
    if (!e || !p.onGround) return null;
    return { spots: [{ x: e.x + e.w / 2, y: e.y + e.h / 2, r: 90 }, ball(p)], marks: [{ k: 'arrow', x: p.cx, y: p.cy, x2: e.x + e.w / 2, y2: e.y + e.h / 2 }], subject: e };
  },
  // a bomber overhead: a girder is a roof
  bomber: (g) => {
    const p = g.player, e = g.world.enemies.find((o) => o.type === 'bomber' && o.alive && Math.abs(o.x - p.cx) < 330);
    if (!e || !p.onGround) return null;
    return { spots: [{ x: e.x + e.w / 2, y: e.y + e.h / 2, r: 80 }, ball(p)], marks: [{ k: 'arrow', x: e.x + e.w / 2, y: e.y + e.h + 20, x2: e.x + e.w / 2, y2: e.y + e.h + 150 }], subject: e };
  },
  // aboard, and the suit has got nowhere for a while (a dock, a wall it cannot pass): hop out and go on foot
  // (never beside steel its fists break — a barricade, a generator: run 2 found it offered at Generator Yard's dead lift, where
  // the suit had to punch the generator, and a ball that hopped out was stuck for good)
  hop: (g) => (g.player.ride && g.player.onGround && g.tips._rideStuck > RIDE_STUCK && !punchable(g) ? { spots: [{ x: g.player.cx, y: g.player.cy, r: 120 }], marks: [{ k: 'arc', x: g.player.cx, y: g.player.cy - 40, x2: g.player.cx - g.player.facing * 120, y2: g.player.cy, lift: 120 }] } : null),
  // a charged field ahead (the dash lesson, mechPassages.js zap): only a dash crosses it
  zap: (g) => {
    // (from ~420 units, and from the crag before it: run 2 found it armed 20–260 units out, so a running ball was already inside
    // during the tip's own slow-down)
    const p = g.player, z = p.onGround && g.world.zaps?.find((q) => q.x - (p.x + p.w) > 20 && q.x - (p.x + p.w) < ZAP_REACH && Math.abs(q.y + q.h - (p.y + p.h)) < 130);
    if (!z) return null;
    // roadmap #12: no big arrow over the field (it covered too much of the screen) — a GHOST of the ball runs up and dashes
    // through the whole field, on a loop (the real Player physics, recorded once when the tip opens)
    const ghost = () => recordGhost(g.world, { x: p.x, y: p.y, onGround: true, facing: 1 },
      (q, st) => ({ move: 1, dash: q.x + q.w >= z.x - 14 && !st.d && (st.d = true) }), (q) => q.x > z.x + z.w + 30, 3);
    return { seq: ['dash'], spots: [ball(p), { x: z.x + z.w / 2, y: z.y + z.h / 2, r: Math.max(z.w, z.h) * 0.62 }], marks: [], ghost, field: z };
  },
  // the first SHIELDED foe in reach: the discharge pops its shield, a shot finishes it (Gap Run's walkers needed it before the
  // discharge had ever been taught — playtest-flaws)
  shield: (g) => {
    const p = g.player, e = p.onGround && g.world.enemies.find((o) => o.type === 'shielded' && o.alive && o.shield && Math.abs(o.x + o.w / 2 - p.cx) < 380 && Math.abs(o.y + o.h / 2 - p.cy) < 200);
    if (!e) return null;
    const x = e.x + e.w / 2, y = e.y + e.h / 2;
    return { spots: [{ x, y, r: 80 }, ball(p)], marks: [{ k: 'wave', x: p.cx, y: p.cy, x2: x, y2: y }], subject: e };
  },
  beacon: (g) => {
    const p = g.player, t = g.world.grids.find((q) => !q.on && Math.abs(q.x - p.cx) < 330 && Math.abs(q.y - (p.y + p.h)) < 200);
    return t && { spots: [{ x: t.x, y: t.y - 78, r: 110 }, ball(p)], marks: [{ k: 'arc', x: t.x + 190, y: t.y - 30, x2: t.x + 30, y2: t.y - 100, lift: 130 }, { k: 'check', x: t.x, y: t.y - 185 }], subject: t };
  },
  // an armored turret in reach: taps wear it down slowly, a FULL charge cracks it at once (its health is past what a part charge
  // deals, even softened: 900 → 558 since the 0.5.1 fit test)
  charge: (g) => {
    const p = g.player, e = p.onGround && g.world.enemies.find((o) => o.type === 'shooter' && o.alive && !o.child && o.maxHp >= 500 && Math.abs(o.x + o.w / 2 - p.cx) < 520 && Math.abs(o.y + o.h / 2 - p.cy) < 220);
    if (!e) return null;
    const x = e.x + e.w / 2, y = e.y + e.h / 2;
    return { spots: [ball(p), { x, y, r: 84 }], marks: [{ k: 'arrow', x: p.cx + 40 * Math.sign(x - p.cx), y: p.cy - 30, x2: x - 60 * Math.sign(x - p.cx), y2: y }], subject: e };
  },
  // Bolt has just joined: how to call him
  bolt: (g) => (g.boltJoin != null && g.time - g.boltJoin < 4 && g.player.alive ? { spots: [ball(g.player)], marks: [] } : null),
  // a storm cable ahead: land on it from above and it carries you (rails.js)
  rail: (g) => {
    // (`tipX`: where a cable that starts out of reach is first caught. `walkOn`: the ground runs onto it — Spark's first, off the
    // cliff the ball arrives on — so there is nothing to point at: the ride itself is the lesson)
    const p = g.player, at = (q) => q.tipX ?? q.x0, r = !p.grind && g.world.rails?.find((q) => !q.walkOn && p.cx > at(q) - 420 && p.cx < at(q) + 40 && Math.abs(p.cy - railY(q, at(q))) < 460);
    if (!r) return null;
    const x = at(r) + 70, y = railY(r, x);
    return { spots: [ball(p), { x, y, r: 110 }], marks: [{ k: 'arc', x: p.cx, y: p.cy, x2: x, y2: y - 14, lift: 150 }] };
  },
  // a gap wider than the jumps carry (the gap run, mechPassages.js): jump, jump again, dash. Also once the ball has dropped INTO
  // the pit (the pits do not kill: a jump-spammer fell in and walked out, and the lesson never showed — playtest-flaws): then
  // the arc is drawn from the lip it should have left from.
  dash: (g) => {
    const p = g.player, feet = p.y + p.h;
    const lip = p.onGround && g.world.dashGaps?.find((q) => q.x - p.cx > 24 && q.x - p.cx < 300 && Math.abs(q.y - feet) < 12);
    const pit = !lip && g.world.dashGaps?.find((q) => p.cx > q.x && p.cx < q.x + q.w && feet > q.y + 30);
    const gap = lip || pit;
    if (!gap) return null;
    const x0 = lip ? p.cx : gap.x - 20, y0 = lip ? p.cy : gap.y - 24;
    return { seq: ['jump', 'jump', 'dash'], spots: [ball(p), { x: gap.x + gap.w / 2, y: gap.y + 30, r: Math.min(240, gap.w * 0.45) }], marks: [{ k: 'arc', x: x0, y: y0, x2: gap.x + gap.w + 60, y2: gap.y - gap.up - 40, lift: 170 }] };
  },
  // the first spark crystal in reach: touch it, jump again
  crystal: (g) => {
    const p = g.player, c = p.onGround && g.world.crystals?.find((q) => !(q.t > 0) && Math.abs(q.x - p.cx) < 300 && p.cy - q.y > 40 && p.cy - q.y < 320);
    if (!c) return null;
    return { spots: [{ x: c.x, y: c.y, r: 70 }, ball(p)], marks: [{ k: 'arc', x: p.cx, y: p.cy, x2: c.x, y2: c.y, lift: 90 }, { k: 'arrow', x: c.x, y: c.y - 34, x2: c.x, y2: c.y - 130 }] };
  },
  spring: (g) => {
    const p = g.player, s = g.world.platforms.find((q) => q.spring && near(p, q.x, q.x + q.w, 260) && Math.abs(q.y - (p.y + p.h)) < 70);
    if (!s) return null;
    const x = s.x + s.w / 2;
    return { spots: [{ x, y: s.y - 30, r: 90 }, ball(p)], marks: [{ k: 'arc', x, y: s.y - 60, x2: x + 170, y2: s.y - 190, lift: 150 }] };
  },
  crumble: (g) => {
    const p = g.player, s = g.world.platforms.find((q) => q.crumble && !q.off && near(p, q.x, q.x + q.w, 220) && Math.abs(q.y - (p.y + p.h)) < 130);
    if (!s) return null;
    const x = s.x + s.w / 2;
    return { spots: [{ x, y: s.y + 10, r: Math.max(90, s.w * 0.65) }, ball(p)], marks: [{ k: 'arrow', x: x - 34, y: s.y + 34, x2: x - 34, y2: s.y + 120 }, { k: 'arrow', x: x + 34, y: s.y + 34, x2: x + 34, y2: s.y + 120 }] };
  },
  // (a switch only the discharge reaches is the burst tip's: playtest-flaws found 'SHOOT THE SWITCH' on Gap Run's vault and
  // Conductor's lift switch, so the discharge was never learned before the walkers that need it)
  switch: (g) => {
    const p = g.player, s = g.world.switches.find((q) => !q.on && !q.burst && Math.abs(q.x - p.cx) < 340 && Math.abs(q.y - p.cy) < 220);
    if (!s) return null;
    const d = g.world.doors.find((q) => q.id === s.door);
    const marks = [{ k: 'arrow', x: p.cx, y: p.cy, x2: s.x, y2: s.y }];
    if (d) marks.push({ k: 'arc', x: s.x, y: s.y, x2: d.x + d.w / 2, y2: d.y + d.h / 2, lift: 70 });
    return { spots: [{ x: s.x, y: s.y, r: 60 }, ball(p)], marks, subject: s };
  },
  weapon: (g) => (g.weaponCount() > 1 && g.time > 0.8 && g.arsenal.isBuster ? { spots: [ball(g.player)], marks: [] } : null),
  threshold: (g) => {
    const p = g.player, s = g.world.platforms.find((q) => q.minVolt && q.w >= q.h && near(p, q.x, q.x + q.w, 230) && Math.abs(q.y - (p.y + p.h)) < 140);
    if (!s) return null;
    const x = s.x + Math.min(s.w / 2, 140);
    return { spots: [{ x, y: s.y + 8, r: 130 }, ball(p)], marks: [{ k: 'check', x, y: s.y - 48 }], tag: { x, y: s.y + 44, text: `${s.minVolt}%` } };
  },
  surge: (g) => {
    const p = g.player, s = g.world.platforms.find((q) => q.minVolt && q.h > q.w && near(p, q.x, q.x + q.w, 300) && p.cy > q.y - 60 && p.cy < q.y + q.h + 60);
    if (!s) return null;
    const x = s.x + s.w / 2, y = p.cy;
    return { spots: [{ x, y: y - 40, r: 140 }, ball(p)], marks: [{ k: 'arrow', x: x - 110, y, x2: x + 120, y2: y }], tag: { x, y: y - 120, text: `< ${s.minVolt}%` } };
  },
  over: (g) => {
    const p = g.player;
    return p.over ? { spots: [{ x: p.cx, y: p.cy, r: 110 }], marks: [{ k: 'arrow', x: p.cx + 60 * p.facing, y: p.cy, x2: p.cx + 230 * p.facing, y2: p.cy }] } : null;
  },
  updraft: (g) => {
    const p = g.player, u = g.world.updrafts.find((q) => near(p, q.x, q.x + q.w, 190) && p.cy > q.y && p.cy < q.y + q.h);
    if (!u) return null;
    const x = u.x + u.w / 2;
    return { spots: [{ x, y: p.cy - 90, r: 160 }, ball(p)], marks: [{ k: 'arrow', x, y: p.cy + 30, x2: x, y2: p.cy - 190 }] };
  },
  strike: (g) => {
    const p = g.player, w = g.world;
    const s = w.strikes.find((q) => q.groundY != null && Math.abs(q.x + q.w / 2 - p.cx) < 480);
    if (!s) return null;
    const x = s.x + s.w / 2, marks = [{ k: 'cross', x, y: s.groundY - 40 }];
    // under a girder is safe: show the shelter when this column has one
    const roof = w.platforms.find((q) => !q.wall && q.h <= 30 && q.x < s.x + s.w && q.x + q.w > s.x && q.y >= s.groundY - 1 && q.y < s.groundY + 40);
    if (roof) marks.push({ k: 'check', x: roof.x + roof.w / 2, y: roof.y + 80 });
    return { spots: [{ x, y: s.groundY - 80, r: 150 }, ball(p)], marks };
  },
  chase: (g) => {
    const p = g.player, c = g.world.chase;
    return c && c.on && !c.done ? { spots: [{ x: p.cx, y: p.cy, r: 120 }, { x: Math.max(c.x, p.cx - 420), y: p.cy, r: 140 }], marks: [{ k: 'arrow', x: p.cx + 60, y: p.cy, x2: p.cx + 260, y2: p.cy }] } : null;
  },
  // when a tank is worth it: under 30 % (not at 49–57 %, playtest-flaws), and not a few steps from an open gate
  tank: (g) => {
    const p = g.player, e = g.world.exit;
    if ((g.prism_state.tanks | 0) <= 0 || p.volt >= 30 || (e && !g.world.exitLocked && Math.abs(e.x + e.w / 2 - p.cx) < 420)) return null;
    return { spots: [ball(p)], marks: [] };
  },
  // a thin phase-wall: any dash passes straight through it
  phase: (g) => {
    const p = g.player;
    if (!p.onGround) return null;
    const b = g.world.blockers.find((q) => q.phase && Math.abs(q.x + q.w / 2 - p.cx) < 330 && Math.abs(q.x + q.w / 2 - p.cx) > 70 && Math.abs(q.y - (p.y + p.h)) < 140);
    if (!b) return null;
    const dir = Math.sign(b.x + b.w / 2 - p.cx) || 1;
    return { spots: [ball(p), { x: b.x + b.w / 2, y: b.y + b.h / 2, r: Math.max(b.w, b.h) * 0.95 }], marks: [{ k: 'arrow', x: p.cx + dir * 30, y: p.cy, x2: b.x + b.w / 2 + dir * (b.w / 2 + 120), y2: p.cy }] };
  },
  // a switch that only a burst can reach: the wave goes THROUGH the wall (the first time, then once more in a later stage)
  burst: (g) => burstTip(g, false),
  burst2: (g) => burstTip(g, true),
  // the gate is sealed: its guardian is the way through
  guardian: (g) => {
    // (not the Storm Flutter's fight: a slowed world and an arrow at a bird in flight; it has its own hint over its rests)
    const e = g.world.exit, p = g.player, gd = g.world.enemies.find((o) => o.guardian && o.alive && o.type !== 'flutter');
    if (!e || !gd || !g.world.exitLocked || Math.abs(e.x - p.cx) > 560 || Math.abs(e.y - p.cy) > 300) return null;
    return { spots: [{ x: e.x + e.w / 2, y: e.y + e.h / 2, r: 90 }, { x: gd.x + gd.w / 2, y: gd.y + gd.h / 2, r: Math.max(gd.w, gd.h) * 0.9 }, ball(p)], marks: [{ k: 'arrow', x: p.cx, y: p.cy - 50, x2: gd.x + gd.w / 2, y2: gd.y - 20 }], subject: gd, seq: ['beam'] };
  },
  // THE WALL JUMP, for anyone the first-play lesson did not reach (owner, 3 Dec 2026: "nothing teaches that wall jumps are possible by
  // jumping and sticking to the wall with the controls"): on the ground, pushing into a wall taller than a double jump reaches and
  // stopped by it, and never wall-jumped yet. Shows the three inputs: jump › toward the wall › jump. Ends at the first wall jump.
  walljump: (g) => {
    const p = g.player, w = g.world;
    if (p.ride || !p.onGround || w.flight || w.boss || g.tips.wallJumped) return null;
    // (no stage before the first boss has a wall that needs it: the one place a wall jump pays there, Generator Yard's side shaft,
    // has its own live coach — tutorial.js — and a lone tall wall, like the valley's near side on Spark, cannot be climbed by it)
    if (w.level?.liveTips || g.tut.cur?.id === 'walljump') return null;
    const dir = Math.sign(g._moveDir?.() || 0);
    if (!dir || Math.abs(p.vx) > 20) return null; // pushing at it, and it holds the ball back
    const feet = p.y + p.h;
    for (const s of w.platforms) {
      if (s.bound || s.off || s.phase || s.move || s.slick) continue; // (a slick face gives no wall to cling to)
      const gap = dir > 0 ? s.x - (p.x + p.w) : p.x - (s.x + s.w);
      // the stone under a steel barricade's opening stands on the slab (set 5 in from its faces), not on the floor (mechPassages.js)
      const hole = s.gateHole && s.y + s.h >= feet - 200;
      if (gap < (hole ? -8 : -2) || gap > 12) continue; // right against it
      if (!hole && (s.y > feet - 20 || s.y + s.h < feet - 8)) continue; // it stands on this floor, not a lintel to walk under
      if (feet - s.y < WALL_TALL) continue; // a double jump clears it
      const fx = dir > 0 ? s.x : s.x + s.w;
      return {
        seq: ['jump', dir > 0 ? 'right' : 'left', 'jump'],
        spots: [ball(p), hole ? { x: s.x + s.w / 2, y: s.y - 50, r: 110 } : { x: fx, y: feet - Math.min(260, (feet - s.y) / 2), r: 150 }],
        marks: [] // (the lit wall and the three inputs say it: a drawn arc read as a slash, not a path)
      };
    }
    return null;
  },
  wall: (g) => {
    const b = g.world.boss;
    if (!b || !b.alive || b.archetype !== 'overlord' || g.introT > 0 || b.state !== 'cling' || (b.x > 80 && b.x + b.w < g.world.w - 80)) return null;
    const x = b.x + b.w / 2, y = b.y + b.h / 2;
    return { spots: [{ x, y, r: Math.max(b.w, b.h) * 0.7 }, ball(g.player)], marks: [{ k: 'check', x, y: b.y - 50 }] };
  }
};

const MIN = MIN_FREEZE, MAX = 12, LIVE_MAX = 7, GAP = 2.5; // MIN: a stray press cannot dismiss a tip (three clicks in a row can)

export class Tips {
  /** @param {any} g the Game · @param {{ load: () => any, save: (r: string[]) => void } | undefined} store */
  constructor(g, store) {
    this.g = g; this.store = store;
    this.seen = new Set((store?.load?.() || []).filter((x) => TIP_IDS.includes(x)));
    this.cur = null; this.timeScale = 1; this.wait = 0; this._pm = 0; this._pb = false; this._pr = false; this.burstLevel = -1;
    this.wallJumped = this.seen.has('walljump'); // (a wall jump done once, ever: nothing more to teach)
    this.rode = this.seen.has('rail'); // (and a cable ridden once)
    this._q = [];
  }

  get on() { return !!this.store && this.seen.size < TIP_IDS.length; }
  /** What the overlay draws, or null. */
  get render() { return this.cur; }

  _save() { this.store?.save?.([...this.seen]); }
  /** Does tip `id` carry its words here? */
  words(id) { return !(this.g.world.level?.liveTips && WORDLESS.has(id)); }
  _ui() { this.g.ui.tip?.(this.cur ? { id: this.cur.id, frozen: this.cur.frozen, words: this.words(this.cur.id) } : null); }

  onLevel() { this._end(); this.wait = 0.6; }
  press(kind) { if (this.cur) this._q.push(kind); }
  click() { const c = this.cur; if (c && c.frozen && countClick(c)) c.skip = true; }
  /** The skip button: no more tips, ever. */
  retire() { this.retired = true; for (const id of TIP_IDS) this.seen.add(id); this._end(); this._save(); }
  /** Options → replay tutorial. */
  replay() { this.seen.clear(); this._end(); this._save(); }

  _end() { const had = this.cur; this.cur = null; this.timeScale = 1; if (had) { this.wait = GAP; this._ui(); } }

  _show(id, found) {
    this.seen.add(id); this._save(); // shown = learned: a reload mid-tip never repeats it
    this.g.an?.tip(id); // (analytics: tip / zap / S02)
    if (id === 'burst') this.burstLevel = this.g.prism_state.currentLevel;
    // a tip stops the world only when it needs to and nothing else did lately (FREEZE_GAP); it slows in over RAMP, its words
    // and marks up from the first frame of the slow-down
    const frozen = this._freezes(id);
    const min = MIN + RAMP;
    this.cur = { id, t: 0, cd: frozen ? min : 0, cdMax: min, min, frozen, live: !frozen, coach: COACH[id] || null, spots: found.spots, marks: found.marks, tag: found.tag || null, seq: found.seq || null, subject: found.subject || null, ghost: null, field: found.field || null };
    if (found.ghost) { const r = found.ghost(); if (r && r.frames.length) this.cur.ghost = { frames: r.frames, dt: r.dt }; }
    this.timeScale = 1; this._q.length = 0; // (frame() eases a frozen tip's clock down over RAMP)
    if (frozen) this.g.audio.tutFreeze?.();
    this._ui();
  }

  /**
   * THE FIELD'S GHOST, AGAIN (owner, 5 Dec 2026: "show a ghost of the player dashing through the charged field"): back at a field
   * not crossed yet, the charged-field tip comes back as a live pointer — the ghost dashing through on a loop, the dash input lit —
   * without stopping the world, without a second analytics event, until the ball is through.
   */
  _again(found) {
    this.cur = { id: 'zap', t: 0, cd: 0, cdMax: 0, min: 0, frozen: false, live: true, again: true, coach: COACH.zap, spots: found.spots, marks: found.marks, tag: null, seq: found.seq || null, subject: null, ghost: null, field: found.field || null };
    const r = found.ghost?.(); if (r && r.frames.length) this.cur.ghost = { frames: r.frames, dt: r.dt };
    this._ui();
  }

  /** Would tip `id` stop the world now? (On a stage with `liveTips` — the three before the first boss, firstHour.js — only the
   *  gate's guardian does: every other tip there is a live pointer, the world running, beside the stage's own post signs.) */
  _freezes(id) {
    if (this.g.world.level?.liveTips && id !== 'guardian') return false;
    return !NO_FREEZE.has(id) && (ALWAYS_FREEZE.has(id) || !(this.g.sinceFreeze?.() < FREEZE_GAP));
  }

  /** Does the live pointer `cur` give way to tip `id`? To one that stops the world; and on a `liveTips` stage, where none does, a
   *  background pointer (the tank, a beacon, "hop out": NO_FREEZE) gives way to any lesson's tip — or a low bar with a tank
   *  carried would keep the field's ghost, the bugs' burst and the turret's charge off the screen for the whole stage. */
  _outranks(id, cur) {
    if (this._freezes(id)) return true;
    return !!this.g.world.level?.liveTips && NO_FREEZE.has(cur.id) && !NO_FREEZE.has(id);
  }

  /** After every fixed step: the first unseen thing the player has just reached. */
  postStep() {
    const g = this.g, p = g.player;
    // riding without getting anywhere (the hop tip's trigger)
    if (p.ride && Math.abs(p.cx - (this._rideX ?? p.cx)) < 60) this._rideStuck = (this._rideStuck || 0) + 1 / 120;
    else { this._rideX = p.cx; this._rideStuck = 0; }
    // the first wall jump ever: the wall-jump tip is learned (never shown), or it ends if it is on screen
    if (p.justWallJumped && !this.wallJumped) {
      this.wallJumped = true;
      if (!this.seen.has('walljump')) { this.seen.add('walljump'); this._save(); }
      if (this.cur?.id === 'walljump') { if (this.cur.frozen) g.audio.tutRelease?.(); this._end(); return; }
    }
    // the first cable ridden, ever: the cable tip is learned by doing (owner, 12 Dec 2026: "instead of using a lightbox … force the
    // player to use the first slide by walking onto it, so he learns"), never shown, or it ends if it is on screen
    if (p.grind && !this.rode) {
      this.rode = true;
      if (this.store && !this.seen.has('rail')) { this.seen.add('rail'); this._save(); }
      if (this.cur?.id === 'rail') { if (this.cur.frozen) g.audio.tutRelease?.(); this._end(); return; }
    }
    // a charged field the ball is past is crossed (its ghost is not offered again on this attempt)
    for (const z of g.world.zaps || []) if (!z.crossed && p.x > z.x + z.w && Math.abs(z.y + z.h - (p.y + p.h)) < 160) z.crossed = true;
    const c = this.cur;
    // the field's live pointer ends once the ball is through it, or has walked far off
    if (c && c.id === 'zap' && !c.frozen && c.field && (c.field.crossed || Math.abs(c.field.x - p.cx) > ZAP_FAR)) { this._end(); this.wait = 0.4; return; }
    // while the world slows in, and while a tip is a live pointer, its marks follow what they point at
    if (c && (c.t < RAMP || !c.frozen)) {
      const f = FIND[c.id]?.(g);
      if (f) { c.spots = f.spots; c.marks = f.marks; c.tag = f.tag || c.tag; c.lost = 0; }
      // ...and on the first stages a pointer at nothing goes ("Dash to close the gap" stood 8–23 s, long after the gap)
      else if (!c.frozen && !c.again && g.world.level?.liveTips && FIND[c.id] && (c.lost = (c.lost || 0) + 1 / 120) > LOST_AFTER) { this._end(); this.wait = 0.4; return; }
    }
    // what it points at is gone (the foe killed, the switch or beacon lit): no arrow at an empty spot (owner, 3 Dec 2026)
    if (c && c.subject && (c.subject.alive === false || c.subject.on === true)) { if (c.frozen) g.audio.tutRelease?.(); this._end(); this.wait = 0.4; return; }
    // a live pointer holds the one tip slot, but gives way to a tip that stops the world (run 2: the beacon tip held it ~9.5 s,
    // and the vault's discharge tip and the first walker's shield tip were never shown)
    const yielding = c && !c.frozen;
    // the charged-field ghost, again, at a field the ball has not crossed (the tip was seen on an earlier visit or attempt; this
    // runs after every tip was seen too, but not once the player skipped them)
    if (!this.cur && this.store && !this.retired && this.seen.has('zap') && this.wait <= 0 && p.alive && g.phase === 'playing' && !(g.introT > 0) && !g.tut.cur) {
      const f = FIND.zap(g); if (f && !f.field.crossed) { this._again(f); return; }
    }
    if (!this.on || (this.cur && !yielding) || !p.alive || g.phase !== 'playing' || g.introT > 0 || g.tut.cur) return;
    const bossQuiet = g.world.boss && g.time < BOSS_QUIET;
    for (const id of TIP_IDS) {
      if (this.seen.has(id)) continue;
      // the dash tip skips the gap between tips: a beacon tip at the stage start used to eat its only chance (playtest-flaws)
      if (this.wait > 0 && id !== 'dash' && !yielding) continue;
      if (bossQuiet && !BOSS_TIPS.has(id)) continue;
      if (yielding && !this._outranks(id, c)) continue;
      const found = FIND[id](g);
      if (found) { if (yielding) this._end(); this._show(id, found); return; }
    }
  }

  /** Every rendered frame, REAL time. */
  frame(dt) {
    if (this.wait > 0) this.wait -= dt;
    const c = this.cur, g = this.g;
    // input edges from every device
    const K = g.keys, M = g.mouse, U = g.uiHold, P = g.pad, D = g.dbgHold;
    const md = g._moveDir(), beam = !!(K.beam || M.beam || U.beam || P.beam || D.beam), radial = !!(K.radial || M.radial || U.radial || P.radial || D.radial);
    const edges = this._q.splice(0);
    if (md !== 0 && md !== this._pm) edges.push('move');
    if (beam && !this._pb) edges.push('beam');
    if (radial && !this._pr) edges.push('radial');
    this._pm = md; this._pb = beam; this._pr = radial;
    if (!c) { this.timeScale = 1; return; }
    c.t += dt;
    // (the charged field's tip is not "used" by a dash press: a dash too early lands in the field — it ends once the ball is
    // through, postStep; a frozen one still hands the world back on the press)
    const used = (c.id === 'weapon' && !g.arsenal.isBuster) || (c.id === 'tank' && g.player.volt >= 99) || ((c.id === 'switch' || c.id === 'guardian') && edges.includes('beam')) || ((c.id === 'phase' || c.id === 'dash' || (c.id === 'zap' && c.frozen)) && edges.includes('dash')) || ((c.id === 'burst' || c.id === 'burst2' || c.id === 'shield' || c.id === 'hop') && edges.includes('radial'));
    if (c.frozen) {
      // only presses after the countdown count; a tip that only says something also ends on a HELD direction (a held key is
      // what a player does while reading — playtest-flaws: the guardian tip sat 11.7 s under a held arrow)
      if ((edges.length || (md !== 0 && !c.coach)) && c.t >= c.min) c.act = true;
      c.cd = Math.max(0, c.min - c.t);
      this.timeScale = rampScale(c.t);
      // its answer, done while the world was still slowing in or after, ends it at once (the tank tip used to hold 12 s more)
      if (used && c.t >= RAMP * 0.5) { this.g.audio.tutRelease?.(); this._end(); return; }
      if ((c.t >= c.min && c.act) || c.skip || c.t > MAX + RAMP) {
        this.g.audio.tutRelease?.();
        if (!c.coach) { this._end(); return; }
        c.frozen = false; c.cd = 0; c.t = 0; this.timeScale = 1; this._ui(); // the pointer stays until it is used
      }
      return;
    }
    this.timeScale = 1;
    if (c.id === 'zap' && c.field) return; // (the field's ghost loops until the ball is through: postStep)
    if (used || c.t > LIVE_MAX + (c.live && c.coach ? 3 : 0)) this._end();
  }
}
