// @ts-nocheck
// Can a spark-crystal room be climbed? A search over the real movement (player.update + the hazards step): from the room's
// floor, every 0.1 s try each of left / still / right with nothing, a jump or a dash, keeping the highest states first. A path
// that touches spikes is thrown away, so a "yes" is a clean climb. Foes are left out.
import { makeGame } from './bossBot'
import { updateHazards } from '@/game/volt/hazards.js'
import { aabbOverlap } from '@/game/volt/core.js'

const DT = 1 / 120 // a decision every 0.1 s by default (`step` frames of 1/120 s: a larger one is a clumsier player)
const FIELDS = ['x', 'y', 'vx', 'vy', 'facing', 'onGround', 'wallDir', 'wallGrace', 'lastWallDir', 'lastWallX', 'sliding', 'airJumps', 'coyote', 'jumpBuffer', 'dashing', 'dashTimer', 'dashCd', 'dashDir', 'dashRefreshed', 'inUpdraft']
const ACTIONS = []
for (const dir of [0, -1, 1]) for (const btn of ['', 'jump', 'dash']) ACTIONS.push([dir, btn])

/**
 * Search level `index` from a stand at (x, floorY) for a stand on ground at or above `goalY` inside [x0, x1].
 * `crystals: false` removes them (the room must then be out of reach). Returns { reached, nodes }.
 */
export const climbable = (index, { x, floorY, goalY, x0, x1, crystals = true, dash = true, across = false, max = 60000, step = 12 }) => {
  const g = makeGame(index, 1), w = g.world, p = g.player
  w.enemies = []; w.strikes = []
  if (!crystals) w.crystals = []
  g.juice = new Proxy({}, { get: () => () => {} })
  p.reset(x, floorY - p.h, -1); p.onGround = true
  const snap = () => ({ p: Object.fromEntries(FIELDS.map((k) => [k, p[k]])), c: w.crystals.map((c) => c.t), t: w.time })
  const load = (s) => { Object.assign(p, s.p); w.crystals.forEach((c, i) => { c.t = s.c[i] }); w.time = s.t; p._ground = null; p.alive = true; p.volt = 100; p.invuln = 0; p.trail = [] }
  const key = () => [Math.round(p.x / 16), Math.round(p.y / 16), Math.sign(Math.round(p.vx / 150)), Math.round(p.vy / 220), p.airJumps, p.onGround | 0, p.dashCd > 0 | 0, p.dashing | 0, w.crystals.map((c) => (c.t > 0 ? 1 : 0)).join('')].join(',')
  const spiked = () => w.traps.some((t) => (t.period <= 0 || (((w.time + t.phase) % t.period) / t.period) < 0.6) && aabbOverlap(p.box, t))

  // best first: a heap on height
  const heap = []
  const push = (n) => { heap.push(n); let i = heap.length - 1; while (i > 0) { const j = (i - 1) >> 1; if (heap[j].y <= heap[i].y) break; [heap[i], heap[j]] = [heap[j], heap[i]]; i = j } }
  const pop = () => {
    const top = heap[0], last = heap.pop()
    if (heap.length) { heap[0] = last; for (let i = 0; ;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l].y < heap[m].y) m = l; if (r < heap.length && heap[r].y < heap[m].y) m = r; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m } }
    return top
  }
  const seen = new Set([key()])
  push({ y: across ? -p.x : p.y, s: snap() })
  let nodes = 0, best = p.y
  while (heap.length && nodes < max) {
    const node = pop()
    for (const [dir, btn] of ACTIONS) {
      load(node.s)
      if (btn === 'jump') p.tryJump()
      else if (btn === 'dash') { if (!dash) continue; p.tryDash() }
      let dead = false
      for (let i = 0; i < step && !dead; i++) {
        w.time += DT
        p.update(DT, { moveDir: dir }, w)
        updateHazards(g, DT)
        dead = !p.alive || spiked() || p.y > floorY + 40
      }
      nodes++
      if (dead) continue
      best = Math.min(best, p.y)
      if (p.onGround && p.y + p.h <= goalY + 2 && p.x + p.w > x0 && p.x < x1) return { reached: true, nodes, best: floorY - best - p.h }
      const k = key()
      if (seen.has(k)) continue
      seen.add(k)
      push({ y: across ? -p.x : p.y, s: snap() })
    }
  }
  return { reached: false, nodes, best: floorY - best - p.h, exhausted: !heap.length }
}
