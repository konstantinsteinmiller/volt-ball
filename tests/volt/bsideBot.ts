// @ts-nocheck
// Can a B-side room be finished? A best-first search over the REAL movement (player.update, world.update for lifts and shutters, the
// hazards step for crystals, updrafts and crumbling slabs): from a stand, every 0.1 s try each of left / still / right with nothing,
// a jump or a dash. A path that touches spikes, or falls into a pit, is thrown away (a pit costs the time, but a clean run is what we
// prove). Doors in `open` are taken as opened by their switches (the switches themselves are legs of their own). Foes are left out.
import { makeGame } from './bossBot'
import { updateHazards } from '@/game/volt/hazards.js'
import { aabbOverlap } from '@/game/volt/core.js'

const DT = 1 / 120
const FIELDS = ['x', 'y', 'vx', 'vy', 'facing', 'onGround', 'wallDir', 'wallGrace', 'lastWallDir', 'lastWallX', 'sliding', 'airJumps', 'coyote', 'jumpBuffer', 'dashing', 'dashTimer', 'dashCd', 'dashDir', 'dashRefreshed', 'inUpdraft']
const ACTIONS = []
for (const dir of [0, -1, 1]) for (const btn of ['', 'jump', 'dash']) ACTIONS.push([dir, btn])

/**
 * From the stand (x, feetY) to a stand on ground with its feet within 4 of `goalFeetY` and inside [x0, x1].
 * @returns {{ reached: boolean, nodes: number }}
 */
export const roomLeg = (index, { x, feetY, goalFeetY, x0, x1, open = [], crystals = true, dash = true, step = 12, max = 150000, pitY = Infinity }) => {
  const g = makeGame(index, 1), w = g.world, p = g.player
  w.enemies = []; w.strikes = []
  if (!crystals) w.crystals = []
  for (const d of w.doors) if (open.includes(d.id)) d.open = true
  g.juice = new Proxy({}, { get: () => () => {} })
  p.reset(x, feetY - p.h, 1); p.onGround = true
  const movers = w.platforms.filter((q) => q.move), crumbles = w.platforms.filter((q) => q.crumble)
  const snap = () => ({ p: Object.fromEntries(FIELDS.map((k) => [k, p[k]])), c: w.crystals.map((c) => c.t), t: w.time, m: movers.map((q) => [q.x, q.y, q.dx, q.dy]), k: crumbles.map((q) => [q.off, q.backT, q.shakeT]) })
  const load = (s) => {
    Object.assign(p, s.p); w.crystals.forEach((c, i) => { c.t = s.c[i] }); w.time = s.t
    movers.forEach((q, i) => { [q.x, q.y, q.dx, q.dy] = s.m[i] }); crumbles.forEach((q, i) => { [q.off, q.backT, q.shakeT] = s.k[i] })
    p._ground = null; p.alive = true; p.volt = 100; p.invuln = 0; p.trail = []
  }
  const key = () => [Math.round(p.x / 16), Math.round(p.y / 16), Math.sign(Math.round(p.vx / 150)), Math.round(p.vy / 220), p.airJumps, p.onGround | 0, p.dashCd > 0 | 0, p.dashing | 0,
    w.crystals.map((c) => (c.t > 0 ? 1 : 0)).join(''), Math.floor(w.time / (movers.length ? 0.4 : 0.8)) % (movers.length ? 40 : 12), crumbles.map((q) => (q.off ? 1 : q.shakeT > 0 ? 2 : 0)).join('')].join(',')
  const spiked = () => w.traps.some((t) => (t.period <= 0 || (((w.time + t.phase) % t.period) / t.period) < 0.6) && aabbOverlap(p.box, t))

  const gx = (x0 + x1) / 2
  const cost = () => Math.abs(p.cx - gx) + Math.abs(p.y + p.h - goalFeetY) * 0.5
  const heap = []
  const push = (n) => { heap.push(n); let i = heap.length - 1; while (i > 0) { const j = (i - 1) >> 1; if (heap[j].y <= heap[i].y) break; [heap[i], heap[j]] = [heap[j], heap[i]]; i = j } }
  const pop = () => {
    const top = heap[0], last = heap.pop()
    if (heap.length) { heap[0] = last; for (let i = 0; ;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l].y < heap[m].y) m = l; if (r < heap.length && heap[r].y < heap[m].y) m = r; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m } }
    return top
  }
  const seen = new Set([key()])
  push({ y: cost(), s: snap(), par: null, act: null })
  let nodes = 0, best = Infinity
  while (heap.length && nodes < max) {
    const node = pop()
    for (const [dir, btn] of ACTIONS) {
      load(node.s)
      if (btn === 'jump') p.tryJump()
      else if (btn === 'dash') { if (!dash) continue; p.tryDash() }
      let dead = false
      for (let i = 0; i < step && !dead; i++) {
        w.update(DT)
        p.update(DT, { moveDir: dir }, w)
        updateHazards(g, DT)
        dead = !p.alive || spiked() || p.y + p.h > pitY
      }
      nodes++
      if (dead) continue
      best = Math.min(best, cost())
      if (p.onGround && Math.abs(p.y + p.h - goalFeetY) <= 4 && p.x + p.w > x0 && p.x < x1) { const path = []; for (let q = { par: node, act: `${dir}${btn}`, at: [Math.round(p.x), Math.round(p.y)] }; q; q = q.par) path.push(q.act ? `${q.act}@${q.at ? q.at.join(',') : ''}` : ''); return { reached: true, nodes, path: path.reverse().slice(0, 40) } }
      const k = key()
      if (seen.has(k)) continue
      seen.add(k)
      push({ y: cost(), s: snap(), par: node, act: `${dir}${btn}`, at: [Math.round(p.x), Math.round(p.y)] })
    }
  }
  return { reached: false, nodes, best: Math.round(best), exhausted: !heap.length }
}
