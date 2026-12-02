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

import { MIN_FREEZE, countClick } from './tutorial.js';
import { railY } from './rails.js';

export const TIP_IDS = ['airship', 'fly', 'mech', 'punch', 'swarm', 'bomber', 'mole', 'mirror', 'jelly', 'runner', 'snail', 'spider', 'mimic', 'wheel', 'beacon', 'spring', 'crumble', 'switch', 'weapon', 'threshold', 'surge', 'over', 'crystal', 'dash', 'charge', 'rail', 'bolt', 'updraft', 'strike', 'chase', 'tank', 'wall', 'phase', 'burst', 'burst2', 'guardian'];
/** Tips whose answer is a HUD chip or a button: they stay as a live pointer until used. */
const COACH = { charge: 'beam', dash: 'dash', punch: 'beam', weapon: 'weapon', tank: 'tank', switch: 'beam', phase: 'dash', burst: 'radial', burst2: 'radial' };

const burstTip = (g, second) => {
  const t = g.tips, p = g.player;
  if (second && !(t.seen.has('burst') && g.prism_state.currentLevel !== t.burstLevel)) return null; // the reminder waits for another stage
  const s = g.world.switches.find((q) => q.burst && !q.on && Math.abs(q.x - p.cx) < 330 && Math.abs(q.y - p.cy) < 240);
  if (!s) return null;
  return { spots: [ball(p), { x: s.x, y: s.y, r: 64 }], marks: [{ k: 'wave', x: p.cx, y: p.cy, x2: s.x, y2: s.y }, { k: 'check', x: s.x, y: s.y - 58 }] };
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
  return { spots: [{ x, y, r: 84 }, ball(p)], marks: mark(p, e, x, y) };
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
    return { spots: [{ x: e.x + e.w / 2, y: e.y + e.h / 2, r: 90 }, ball(p)], marks: [{ k: 'arrow', x: p.cx, y: p.cy, x2: e.x + e.w / 2, y2: e.y + e.h / 2 }] };
  },
  // a bomber overhead: a girder is a roof
  bomber: (g) => {
    const p = g.player, e = g.world.enemies.find((o) => o.type === 'bomber' && o.alive && Math.abs(o.x - p.cx) < 330);
    if (!e || !p.onGround) return null;
    return { spots: [{ x: e.x + e.w / 2, y: e.y + e.h / 2, r: 80 }, ball(p)], marks: [{ k: 'arrow', x: e.x + e.w / 2, y: e.y + e.h + 20, x2: e.x + e.w / 2, y2: e.y + e.h + 150 }] };
  },
  // an empty robot: hop in
  mech: (g) => {
    const p = g.player, m = p.onGround && g.world.mechs?.find((q) => q.state === 'parked' && !p.ride && q.x - p.cx > 40 && q.x - p.cx < 300 && Math.abs(q.y + q.h - (p.y + p.h)) < 90);
    if (!m) return null;
    const x = m.x + m.w / 2;
    return { spots: [{ x, y: m.y + m.h / 2, r: 100 }, ball(p)], marks: [{ k: 'arc', x: p.cx, y: p.cy, x2: x, y2: m.y + 30, lift: 150 }, { k: 'check', x, y: m.y - 46 }] };
  },
  // aboard: the shot button is the fist
  punch: (g) => {
    const p = g.player;
    if (!p.ride || !p.onGround) return null; // never freeze it in mid-air: the camera is still catching up
    return { spots: [{ x: p.cx, y: p.cy, r: 130 }], marks: [{ k: 'arrow', x: p.cx + p.facing * 50, y: p.cy, x2: p.cx + p.facing * 200, y2: p.cy }] };
  },
  beacon: (g) => {
    const p = g.player, t = g.world.grids.find((q) => !q.on && Math.abs(q.x - p.cx) < 330 && Math.abs(q.y - (p.y + p.h)) < 200);
    return t && { spots: [{ x: t.x, y: t.y - 78, r: 110 }, ball(p)], marks: [{ k: 'arc', x: t.x + 190, y: t.y - 30, x2: t.x + 30, y2: t.y - 100, lift: 130 }, { k: 'check', x: t.x, y: t.y - 185 }] };
  },
  // an armored turret in reach: taps wear it down slowly, a FULL charge cracks it at once (its health is past what a part charge
  // deals, even softened: 900 → 558 since the 0.5.1 fit test)
  charge: (g) => {
    const p = g.player, e = p.onGround && g.world.enemies.find((o) => o.type === 'shooter' && o.alive && !o.child && o.maxHp >= 500 && Math.abs(o.x + o.w / 2 - p.cx) < 520 && Math.abs(o.y + o.h / 2 - p.cy) < 220);
    if (!e) return null;
    const x = e.x + e.w / 2, y = e.y + e.h / 2;
    return { spots: [ball(p), { x, y, r: 84 }], marks: [{ k: 'arrow', x: p.cx + 40 * Math.sign(x - p.cx), y: p.cy - 30, x2: x - 60 * Math.sign(x - p.cx), y2: y }] };
  },
  // Bolt has just joined: how to call him
  bolt: (g) => (g.boltJoin != null && g.time - g.boltJoin < 4 && g.player.alive ? { spots: [ball(g.player)], marks: [] } : null),
  // a storm cable ahead: land on it from above and it carries you (rails.js)
  rail: (g) => {
    const p = g.player, r = !p.grind && g.world.rails?.find((q) => p.cx > q.x0 - 420 && p.cx < q.x0 + 40 && Math.abs(p.cy - railY(q, q.x0)) < 460);
    if (!r) return null;
    const x = r.x0 + 70, y = railY(r, x);
    return { spots: [ball(p), { x, y, r: 110 }], marks: [{ k: 'arc', x: p.cx, y: p.cy, x2: x, y2: y - 14, lift: 150 }] };
  },
  // a gap wider than the jumps carry (the gap run, mechPassages.js): jump, jump again, dash
  dash: (g) => {
    const p = g.player, gap = p.onGround && g.world.dashGaps?.find((q) => q.x - p.cx > 24 && q.x - p.cx < 300 && Math.abs(q.y - (p.y + p.h)) < 12);
    if (!gap) return null;
    return { spots: [ball(p), { x: gap.x + gap.w / 2, y: gap.y + 30, r: Math.min(240, gap.w * 0.45) }], marks: [{ k: 'arc', x: p.cx, y: p.cy, x2: gap.x + gap.w + 60, y2: gap.y - gap.up - 40, lift: 170 }] };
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
  switch: (g) => {
    const p = g.player, s = g.world.switches.find((q) => !q.on && Math.abs(q.x - p.cx) < 340 && Math.abs(q.y - p.cy) < 220);
    if (!s) return null;
    const d = g.world.doors.find((q) => q.id === s.door);
    const marks = [{ k: 'arrow', x: p.cx, y: p.cy, x2: s.x, y2: s.y }];
    if (d) marks.push({ k: 'arc', x: s.x, y: s.y, x2: d.x + d.w / 2, y2: d.y + d.h / 2, lift: 70 });
    return { spots: [{ x: s.x, y: s.y, r: 60 }, ball(p)], marks };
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
  tank: (g) => ((g.prism_state.tanks | 0) > 0 && g.player.volt < 60 ? { spots: [ball(g.player)], marks: [] } : null),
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
    const e = g.world.exit, p = g.player, gd = g.world.enemies.find((o) => o.guardian && o.alive);
    if (!e || !gd || !g.world.exitLocked || Math.abs(e.x - p.cx) > 560 || Math.abs(e.y - p.cy) > 300) return null;
    return { spots: [{ x: e.x + e.w / 2, y: e.y + e.h / 2, r: 90 }, { x: gd.x + gd.w / 2, y: gd.y + gd.h / 2, r: Math.max(gd.w, gd.h) * 0.9 }, ball(p)], marks: [{ k: 'arrow', x: p.cx, y: p.cy - 50, x2: gd.x + gd.w / 2, y2: gd.y - 20 }] };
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
    this._q = [];
  }

  get on() { return !!this.store && this.seen.size < TIP_IDS.length; }
  /** What the overlay draws, or null. */
  get render() { return this.cur; }

  _save() { this.store?.save?.([...this.seen]); }
  _ui() { this.g.ui.tip?.(this.cur ? { id: this.cur.id, frozen: this.cur.frozen } : null); }

  onLevel() { this._end(); this.wait = 0.6; }
  press(kind) { if (this.cur) this._q.push(kind); }
  click() { const c = this.cur; if (c && c.frozen && countClick(c)) c.skip = true; }
  /** The skip button: no more tips, ever. */
  retire() { for (const id of TIP_IDS) this.seen.add(id); this._end(); this._save(); }
  /** Options → replay tutorial. */
  replay() { this.seen.clear(); this._end(); this._save(); }

  _end() { const had = this.cur; this.cur = null; this.timeScale = 1; if (had) { this.wait = GAP; this._ui(); } }

  _show(id, found) {
    this.seen.add(id); this._save(); // shown = learned: a reload mid-tip never repeats it
    if (id === 'burst') this.burstLevel = this.g.prism_state.currentLevel;
    this.cur = { id, t: 0, cd: MIN, frozen: true, coach: COACH[id] || null, spots: found.spots, marks: found.marks, tag: found.tag || null };
    this.timeScale = 0; this._q.length = 0;
    this.g.audio.tutFreeze?.();
    this._ui();
  }

  /** After every fixed step: the first unseen thing the player has just reached. */
  postStep() {
    const g = this.g, p = g.player;
    if (!this.on || this.cur || this.wait > 0 || !p.alive || g.phase !== 'playing' || g.introT > 0 || g.tut.cur) return;
    for (const id of TIP_IDS) {
      if (this.seen.has(id)) continue;
      const found = FIND[id](g);
      if (found) { this._show(id, found); return; }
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
    if (!c) return;
    c.t += dt;
    if (c.frozen) {
      if (edges.length && c.t >= MIN) c.act = true; // only presses after the countdown count
      c.cd = Math.max(0, MIN - c.t);
      if ((c.t >= MIN && c.act) || c.skip || c.t > MAX) {
        this.g.audio.tutRelease?.();
        if (!c.coach) { this._end(); return; }
        c.frozen = false; c.cd = 0; c.t = 0; this.timeScale = 1; this._ui(); // the pointer stays until it is used
      }
      return;
    }
    const used = (c.id === 'weapon' && !g.arsenal.isBuster) || (c.id === 'tank' && g.player.volt >= 99) || ((c.id === 'switch' || c.id === 'punch') && edges.includes('beam')) || (c.id === 'phase' && edges.includes('dash')) || ((c.id === 'burst' || c.id === 'burst2') && edges.includes('radial'));
    if (used || c.t > LIVE_MAX) this._end();
  }
}
