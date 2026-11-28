// tips.js — one-time lessons for the mechanics met AFTER the first-play coach.
//
// Same language as tutorial.js: the clock stops, the lightbox cuts out the thing,
// a drawn mark shows what it does, any input hands the clock back. One difference:
// each carries a few words (a surge wall or a relay shield cannot be shown by a
// ghost of the ball), and each stands alone — it shows the first time the player
// actually meets that thing, whatever stage that is, and never again.
//
//   beacon · spring · crumble · switch                      (stages 1–2 onwards)
//   weapon · threshold · surge · over · updraft · strike · chase   (stage 4 onwards)
//   tank (first time one is worth drinking) · relay (Warden) · wall (Overlord)
//
// Never over the coach (tutorial.js) or the boss name plate. Progress lives in the
// `volt_tips` key of the save blob (host.tips: load/save); no store = no tips (every
// harness and test is untouched). The skip button retires all of them.
//
// This file decides; TutorialLayer.vue draws `render` (world coordinates).

export const TIP_IDS = ['beacon', 'spring', 'crumble', 'switch', 'weapon', 'threshold', 'surge', 'over', 'updraft', 'strike', 'chase', 'tank', 'relay', 'wall'];
/** Tips whose answer is a HUD chip or a button: they stay as a live pointer until used. */
const COACH = { weapon: 'weapon', tank: 'tank', switch: 'beam' };

const near = (p, x0, x1, reach) => p.cx > x0 - reach && p.cx < x1 + reach;
const ball = (p) => ({ x: p.cx, y: p.cy, r: 70 });

/**
 * What each tip looks for. Returns null (not here) or { spots, marks, tag? } in world
 * units. marks: { k: 'arc'|'arrow'|'check'|'cross', x, y, x2?, y2?, lift? }
 */
export const FIND = {
  beacon: (g) => {
    const p = g.player, t = g.world.grids.find((q) => !q.on && Math.abs(q.x - p.cx) < 330 && Math.abs(q.y - (p.y + p.h)) < 200);
    return t && { spots: [{ x: t.x, y: t.y - 78, r: 110 }, ball(p)], marks: [{ k: 'arc', x: t.x + 190, y: t.y - 30, x2: t.x + 30, y2: t.y - 100, lift: 130 }, { k: 'check', x: t.x, y: t.y - 185 }] };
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
  relay: (g) => {
    const b = g.world.boss;
    if (!b || !b.shielded || g.introT > 0) return null;
    const relays = g.world.enemies.filter((e) => e.type === 'relay' && e.alive);
    return { spots: relays.map((e) => ({ x: e.x + e.w / 2, y: e.y + e.h / 2, r: 62 })), marks: [{ k: 'cross', x: b.x + b.w / 2, y: b.y + b.h / 2 }, ...relays.map((e) => ({ k: 'check', x: e.x + e.w / 2, y: e.y - 34 }))] };
  },
  wall: (g) => {
    const b = g.world.boss;
    if (!b || !b.alive || b.archetype !== 'overlord' || g.introT > 0 || b.state !== 'cling' || (b.x > 80 && b.x + b.w < g.world.w - 80)) return null;
    const x = b.x + b.w / 2, y = b.y + b.h / 2;
    return { spots: [{ x, y, r: Math.max(b.w, b.h) * 0.7 }, ball(g.player)], marks: [{ k: 'check', x, y: b.y - 50 }] };
  }
};

const MIN = 0.7, MAX = 3.2, LIVE_MAX = 7, GAP = 2.5;

export class Tips {
  /** @param {any} g the Game · @param {{ load: () => any, save: (r: string[]) => void } | undefined} store */
  constructor(g, store) {
    this.g = g; this.store = store;
    this.seen = new Set((store?.load?.() || []).filter((x) => TIP_IDS.includes(x)));
    this.cur = null; this.timeScale = 1; this.wait = 0; this._pm = 0; this._pb = false;
    this._q = [];
  }

  get on() { return !!this.store && this.seen.size < TIP_IDS.length; }
  /** What the overlay draws, or null. */
  get render() { return this.cur; }

  _save() { this.store?.save?.([...this.seen]); }
  _ui() { this.g.ui.tip?.(this.cur ? { id: this.cur.id, frozen: this.cur.frozen } : null); }

  onLevel() { this._end(); this.wait = 0.6; }
  press(kind) { if (this.cur) this._q.push(kind); }
  /** The skip button: no more tips, ever. */
  retire() { for (const id of TIP_IDS) this.seen.add(id); this._end(); this._save(); }
  /** Options → replay tutorial. */
  replay() { this.seen.clear(); this._end(); this._save(); }

  _end() { const had = this.cur; this.cur = null; this.timeScale = 1; if (had) { this.wait = GAP; this._ui(); } }

  _show(id, found) {
    this.seen.add(id); this._save(); // shown = learned: a reload mid-tip never repeats it
    this.cur = { id, t: 0, frozen: true, coach: COACH[id] || null, spots: found.spots, marks: found.marks, tag: found.tag || null };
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
    const md = g._moveDir(), beam = !!(K.beam || M.beam || U.beam || P.beam || D.beam);
    const edges = this._q.splice(0);
    if (md !== 0 && md !== this._pm) edges.push('move');
    if (beam && !this._pb) edges.push('beam');
    this._pm = md; this._pb = beam;
    if (!c) return;
    c.t += dt;
    if (c.frozen) {
      if (edges.length) c.act = true; // a press before the minimum is kept, not lost
      if ((c.t >= MIN && c.act) || c.t > MAX) {
        this.g.audio.tutRelease?.();
        if (!c.coach) { this._end(); return; }
        c.frozen = false; c.t = 0; this.timeScale = 1; this._ui(); // the pointer stays until it is used
      }
      return;
    }
    const used = (c.id === 'weapon' && !g.arsenal.isBuster) || (c.id === 'tank' && g.player.volt >= 99) || (c.id === 'switch' && edges.includes('beam'));
    if (used || c.t > LIVE_MAX) this._end();
  }
}
