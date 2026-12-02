// @ts-nocheck
// run8 (playtest pass 8, not part of the suite): can the three new gentle stages be crossed end to end, and how fast?
//   npx vitest run --config reports/pt-2026-11-28/run8/scripts/vitest.bot.config.ts clear
// A best-first search over the REAL movement (player.update, world.update for lifts, crumbles and shutters, updateHazards for
// crystals and updrafts) — tests/volt/bsideBot.ts's method — chained leg by leg from the spawn to the exit door, on the stage as
// the game loads it (towers, robot yard and foe passages cut in). What it does NOT play: foes are removed, every door is open,
// every breakable (crystal plug, steel barricade, generator) is gone and every lift is powered — those are the combat and the
// robot, priced separately below from the stage's own foe list and TUNING. So the time is the fastest possible traversal.
import { it } from 'vitest'
import { writeFileSync } from 'node:fs'
import { makeGame } from '../../../../tests/volt/bossBot'
import { updateHazards } from '@/game/volt/hazards.js'
import { aabbOverlap } from '@/game/volt/core.js'
import { TUNING } from '@/game/volt/tuning.js'
import { LEVELS } from '@/game/volt/levels.js'

const DT = 1 / 120
const FIELDS = ['_ground', 'x', 'y', 'vx', 'vy', 'facing', 'onGround', 'wallDir', 'sliding', 'airJumps', 'coyote', 'jumpBuffer', 'dashing', 'dashTimer', 'dashCd', 'dashDir', 'dashRefreshed', 'inUpdraft']
const ACTIONS = []
for (const dir of [1, 0, -1]) for (const btn of ['', 'jump', 'dash']) ACTIONS.push([dir, btn])

function crossStage(index, { step = 12, legW = 500, maxNodes = 600000, via = [] } = {}) {
  const g = makeGame(index, 1), w = g.world, p = g.player
  const foes = w.enemies.map((e) => ({ type: e.type, x: Math.round(e.x), hp: e.maxHp ?? e.hp, guardian: !!e.guardian, shielded: e.type === 'shielded' }))
  const walls = (w.breakables || []).map((b) => ({ x: Math.round(b.x), hp: b.hp, steel: !!b.steel, machine: !!b.machine }))
  const capsules = (w.capsules || []).length, exit = w.exit
  w.enemies = []; w.strikes = []; w.breakables = []
  for (const d of w.doors) d.open = true
  for (const q of w.platforms) if (q.power) w.powered[q.power] = true
  g.juice = new Proxy({}, { get: () => () => {} })
  const movers = w.platforms.filter((q) => q.move), crumbles = w.platforms.filter((q) => q.crumble)
  const snap = () => ({ p: Object.fromEntries(FIELDS.map((k) => [k, p[k]])), c: (w.crystals || []).map((c) => c.t), t: w.time, m: movers.map((q) => [q.x, q.y, q.dx, q.dy, q._pt]), k: crumbles.map((q) => [q.off, q.backT, q.shakeT]) })
  const load = (s) => {
    Object.assign(p, s.p); (w.crystals || []).forEach((c, i) => { c.t = s.c[i] }); w.time = s.t
    movers.forEach((q, i) => { [q.x, q.y, q.dx, q.dy, q._pt] = s.m[i] }); crumbles.forEach((q, i) => { [q.off, q.backT, q.shakeT] = s.k[i] })
    p.alive = true; p.volt = 100; p.invuln = 0; p.trail = [] // (_ground is restored with the rest: a rider keeps its lift)
  }
  const key = () => [Math.round(p.x / 16), Math.round(p.y / 16), Math.sign(Math.round(p.vx / 150)), Math.round(p.vy / 220), p.airJumps, p.onGround | 0, p.dashCd > 0 | 0, p.dashing | 0,
    (w.crystals || []).map((c) => (c.t > 0 ? 1 : 0)).join(''), Math.floor(w.time / (movers.length ? 0.4 : 0.8)) % (movers.length ? 40 : 12), crumbles.map((q) => (q.off ? 1 : q.shakeT > 0 ? 2 : 0)).join('')].join(',')
  const spiked = () => w.traps.some((t) => (t.period <= 0 || (((w.time + t.phase) % t.period) / t.period) < 0.6) && aabbOverlap(p.box, t))
  const atExit = () => p.x + p.w > exit.x && p.x < exit.x + exit.w && p.y + p.h > exit.y && p.y < exit.y + exit.h
  /** one leg: from the current state to standing at x >= target (or in the exit door on the last leg) */
  // a target is an x to pass standing, or a stand { x0, x1, feet } to reach (a ledge high in a tower, a deck, a bridge)
  const leg = (target, last) => {
    const box = typeof target === 'object'
    const goal = () => (last ? atExit() : box ? p.onGround && p.x + p.w > target.x0 && p.x < target.x1 && p.y + p.h <= target.feet + 4 : p.onGround && p.x >= target)
    const cost = () => box ? Math.abs(p.cx - (target.x0 + target.x1) / 2) + Math.max(0, p.y + p.h - target.feet) * 1.5 : Math.max(0, target - p.x) + (last ? Math.abs(p.y + p.h - (exit.y + exit.h)) * 0.5 : 0)
    const heap = []
    const push = (n) => { heap.push(n); let i = heap.length - 1; while (i > 0) { const j = (i - 1) >> 1; if (heap[j].y <= heap[i].y) break; [heap[i], heap[j]] = [heap[j], heap[i]]; i = j } }
    const pop = () => { const top = heap[0], lastN = heap.pop(); if (heap.length) { heap[0] = lastN; for (let i = 0; ;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l].y < heap[m].y) m = l; if (r < heap.length && heap[r].y < heap[m].y) m = r; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m } } return top }
    const s0 = snap(); const seen = new Set([key()])
    push({ y: cost(), s: s0, n: 0, par: null })
    let nodes = 0, best = Infinity, pits = 0
    while (heap.length && nodes < maxNodes) {
      const node = pop()
      for (const [dir, btn] of ACTIONS) {
        load(node.s)
        if (btn === 'jump') p.tryJump(); else if (btn === 'dash') p.tryDash()
        let dead = false, hit = false
        for (let i = 0; i < step && !dead; i++) {
          w.update(DT); p.update(DT, { moveDir: dir }, w); updateHazards(g, DT)
          dead = !p.alive || spiked() || p.y > w.h + 50
          if (!dead && goal()) { hit = true; break }
        }
        nodes++
        if (dead) { pits++; continue }
        best = Math.min(best, cost())
        if (hit) return { ok: true, actions: node.n + 1, nodes, state: snap() }
        const k = key(); if (seen.has(k)) continue; seen.add(k)
        push({ y: cost() + (node.n + 1) * 2, s: snap(), n: node.n + 1 })
      }
    }
    load(s0)
    return { ok: false, nodes, best: Math.round(best), exhausted: !heap.length }
  }
  p.reset(w.spawn.x, w.spawn.y, 1); p.onGround = false
  for (let i = 0; i < 240; i++) { w.update(DT); p.update(DT, { moveDir: 0 }, w) } // settle on the floor
  const legs = []
  let secs = 0, nodes = 0, ok = true, from = Math.round(p.x)
  const targets = []
  for (let x = Math.ceil((p.x + legW) / legW) * legW; x < exit.x; x += legW) { for (const v of via) if (v.before === x) targets.push(v); targets.push(x) }
  targets.push(exit.x)
  for (let li = 0; li < targets.length; li++) {
    const last = li === targets.length - 1
    if (targets[li].warp) { const v = targets[li].warp; p.reset(v.x, v.feet - p.h, 1); p.vx = p.vy = 0; p._ground = null; for (let k = 0; k < 30; k++) { w.update(DT); p.update(DT, { moveDir: 0 }, w) } secs += v.secs; legs.push({ to: 'lift ride (not searched): ' + v.why, ok: true, secs: v.secs, at: [Math.round(p.x), Math.round(p.y + p.h)], onGround: p.onGround }); continue }
    const r = leg(targets[li], last)
    nodes += r.nodes
    if (!r.ok) { ok = false; legs.push({ to: typeof targets[li] === 'object' ? JSON.stringify(targets[li]) : targets[li], ok: false, nodes: r.nodes, stuckAt: [Math.round(p.x), Math.round(p.y)], best: r.best, exhausted: r.exhausted }); break }
    load(r.state); secs += r.actions * step * DT
    legs.push({ to: typeof targets[li] === 'object' ? 'stand ' + targets[li].x0 + '..' + targets[li].x1 + '@' + targets[li].feet : targets[li], ok: true, secs: +(r.actions * step * DT).toFixed(1), nodes: r.nodes, at: [Math.round(p.x), Math.round(p.y + p.h)] })
  }
  return { name: w.level.name, id: w.level.id, width: w.w, exitX: exit.x, from, ok, traverseSecs: +secs.toFixed(1), nodes, legs, foes, walls, capsules }
}

// stands the search is pointed at on the way (read off the loaded platforms): the generator yard's tower ledges, the robot yard's deck and the bridge
const VIA = { 2: [{ before: 3000, x0: 2740, x1: 2870, feet: 70 }, { before: 3000, x0: 2770, x1: 2880, feet: -100 }, { before: 5000, warp: { x: 4790, feet: 160, secs: 4.5, why: 'lift m1 to the deck (tests/volt/mech.test.ts: a rider reaches the ledge at 560 up; 6 s round trip, so ~3 s up plus a wait)' } }, { before: 6000, warp: { x: 5940, feet: -260, secs: 4.5, why: 'lift m2 to the bridge (mech.test.ts: a rider reaches the ledge at 980 up)' } }] }
it('run8: cross the three new stages', () => {
  const out = []
  for (const i of (process.env.PT_STAGES || '0,1,2').split(',').map(Number)) {
    const t0 = Date.now()
    const r = crossStage(i, { via: VIA[i] || [] })
    r.cpuSecs = Math.round((Date.now() - t0) / 1000)
    // the fight on the way, priced from TUNING: Volt to kill every foe with taps (tap damage / cost), and the guardian
    const T = TUNING
    r.combat = { foes: r.foes.length, hpTotal: r.foes.reduce((s, f) => s + (f.hp || 0), 0), tapsToKillAll: r.foes.reduce((s, f) => s + Math.ceil((f.hp || 0) / T.beamTapDmg), 0), voltIfAllTaps: +(r.foes.reduce((s, f) => s + Math.ceil((f.hp || 0) / T.beamTapDmg), 0) * T.costBeamTap).toFixed(1), tap: [T.beamTapDmg, T.costBeamTap], full: [T.beamMaxDmg, T.costBeamMax], part: [T.beamChargeDmgMax], capsuleVolt: T.capsuleVolt ?? T.capsuleSmall ?? null, par: null }
    console.log(JSON.stringify({ ...r, legs: r.legs.map((l) => `${l.to}:${l.ok ? l.secs + 's' : 'STUCK ' + JSON.stringify(l)}`) }))
    out.push(r)
  }
  writeFileSync('reports/pt-2026-11-28/run8/stage-clear.json', JSON.stringify(out, null, 1))
}, 3_600_000)
