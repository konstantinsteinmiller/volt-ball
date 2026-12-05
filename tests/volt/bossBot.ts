// @ts-nocheck — the bot drives engine internals the JS modules do not type
// Headless boss-fight harness: the REAL Game._step (boss AI, projectiles,
// collisions, Volt economy, deaths and arena reloads) with a scripted policy in
// place of the player's hands. Shared by the boss test and the death-heatmap sim.
import { Game } from '@/game/volt/game.js'
import { rngSeed } from '@/game/volt/core.js'
import { LEVELS, FLAT_LEVELS } from '@/game/volt/levels.js'

const noop = () => {}
// a per-game UI sink: every bridge call is a no-op unless a test assigns it
const makeUi = () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'isModalOpen' ? () => false : noop) })
const canvas = { getContext: () => null, addEventListener: noop, style: {} }

export const DT = 1 / 120

export const makeGame = (level: number, seed = 1, armor?: number, hostExtra: Record<string, unknown> = {}) => {
  rngSeed(seed)
  const g = new Game(canvas, { ui: makeUi(), t: (k) => k, isPaused: () => false, load: () => null, save: noop, onPhase: noop, editor: false, ...hostExtra })
  g.computeView = () => ({ scale: 1, camX: 0, camY: 0, w: 1000, h: 640 }) // a 16:10 landscape window
  g.loadLevel(level)
  if (armor && g.world.boss) { g.world.boss.armor = g.world.boss.maxArmor = armor; g._armorOverride = armor }
  return g
}

/**
 * Run `policy(game, st)` → { move, jump, beam } each fixed step until the stage
 * is won or `maxT` seconds pass. Returns the outcome plus every death position.
 */
/** The stage as authored, without its tower: for tests that walk the original sections by their own numbers. */
export const makeFlatGame = (level: number, seed = 1, armor?: number, hostExtra: Record<string, unknown> = {}) => {
  const keep = LEVELS[level]
  LEVELS[level] = FLAT_LEVELS![level]
  try { return makeGame(level, seed, armor, hostExtra) } finally { LEVELS[level] = keep }
}

export const fight = (g, policy, maxT = 120) => {
  const st = { t: 0, prevJump: false, deaths: [] as { x: number; y: number; t: number; armor: number }[] }
  const die = g._die.bind(g)
  g._die = () => {
    st.deaths.push({ x: Math.round(g.player.cx), y: Math.round(g.player.cy), t: +st.t.toFixed(1), armor: g.world.boss?.armor ?? 0 })
    st.reset = true
    die()
    if (g._armorOverride && g.world.boss) g.world.boss.armor = g.world.boss.maxArmor = g._armorOverride
    g.introT = 0 // the reloaded arena replays the name plate; the bot does not need to read it
  }
  g.introT = 0
  for (; st.t < maxT && g.phase === 'playing'; st.t += DT) {
    const c = policy(g, st)
    g.uiMove = c.move || 0
    g.dbgHold.beam = !!c.beam
    if (c.jump && !st.prevJump) g._jumpInput()
    st.prevJump = !!c.jump
    g._step(DT)
  }
  return { won: g.phase === 'won', t: st.t, deaths: st.deaths, armor: g.world.boss?.armor ?? 0 }
}

// ── policies ──────────────────────────────────────────────────────────────

/** Hop from one platform to the next (`steps` in order), then hold position on the last. */
export const climb = (g, st, steps) => {
  const p = g.player
  const on = (s) => p.onGround && Math.abs(p.y + p.h - s.y) < 2 && p.x + p.w > s.x && p.x < s.x + s.w
  st.k ??= 0
  if (st.reset) { st.k = 0; st.reset = false }
  const last = steps[steps.length - 1]
  // knocked off (the Max Power recoil does that): landed somewhere lower → climb again
  if (st.k >= steps.length && p.onGround && !on(last)) st.k = 0
  if (st.k >= steps.length) return null // arrived (or airborne off the perch: keep holding)
  while (st.k < steps.length && on(steps[st.k])) st.k++
  if (st.k >= steps.length) return null
  if (st.k > 0 && p.onGround && !on(steps[st.k - 1])) st.k = 0 // fell back down: start over
  const s = steps[st.k]
  // aim at the platform's nearest inner edge, not its middle: overlapping steps
  // (a ledge under the end of the next one) would otherwise pull the bot under it
  const cx = p.x + p.w / 2, tx = Math.max(s.x + 30, Math.min(s.x + s.w - 30, cx))
  const below = p.y + p.h > s.y - 2
  const under = p.x + p.w > s.x && p.x < s.x + s.w
  if (p.onGround) {
    st.dj = false
    // standing UNDER the platform: it is a ceiling, step out beside it first —
    // on the side with room for the body (a wall may hug one end)
    if (under && below) {
      const room = (side) => !g.world.solids().some((q) => q !== s && q.x < (side > 0 ? s.x + s.w + p.w + 4 : s.x) && q.x + q.w > (side > 0 ? s.x + s.w : s.x - p.w - 4) && q.y < p.y + p.h && q.y + q.h > p.y)
      const pref = cx < tx ? -1 : 1
      return { move: room(pref) ? pref : -pref }
    }
    return { move: Math.abs(tx - cx) > 70 ? Math.sign(tx - cx) : (below ? Math.sign(tx - cx) || 1 : 0), jump: below && Math.abs(tx - cx) < 150 }
  }
  const dj = !st.dj && p.vy > -40 && below; if (dj) st.dj = true
  // airborne and still below its top: keep clear of the underside; once above it, steer on
  if (below) return { move: p.x + p.w > s.x - 6 && p.x < s.x + s.w + 6 ? (cx < tx ? -1 : 1) : 0, jump: dj }
  return { move: Math.sign(tx - cx), jump: dj }
}

// L3 arena: the low left ledge, then the 280 perch under the gunner's sway
const LEFT_ROUTE = [{ x: 150, y: 500, w: 140 }, { x: 364, y: 280, w: 112 }] // (the perches 30 % shorter since 5 Dec 2026, same centres)

/** The intended play: climb to the perch, face the boss, charge to Max Power, release. */
export const perchCharger = (g, st) => {
  // a marked strike on the spot: step out of its column (the charge stays held), as a player would
  const mark = g.world.strikes.find((s) => s.once && g.player.cx > s.x - 14 && g.player.cx < s.x + s.w + 14)
  if (mark) return { move: g.player.cx < mark.x + mark.w / 2 ? -1 : 1, beam: true }
  // The charge is HELD through everything — the climb, a dodge — the way a player
  // carries a full charge into position; it is released only on the perch,
  // facing the boss, at Max Power.
  const b0 = g.world.boss, p0 = g.player
  // a dive/dash boss telegraphs a lane at YOUR height: step off the perch out of it
  if (b0 && b0.alive && (b0.state === 'wind' || b0.state === 'dive' || b0.state === 'dash') && b0.diveY != null) {
    const lane0 = b0.diveY, lane1 = b0.diveY + b0.h
    if (p0.y + p0.h > lane0 - 10 && p0.y < lane1 + 10) return { move: -1, beam: true }
  }
  const go = climb(g, st, LEFT_ROUTE)
  if (go) return { ...go, beam: true }
  const p = g.player, b = g.world.boss
  const bx = b ? b.x + b.w / 2 : 700
  const face = Math.sign(bx - p.cx) || 1
  if (p.facing !== face) return { move: face, beam: true } // one step turns the sprite
  // drift back to the perch middle (the recoil of every shot pushes you off it)
  // never the same spot twice: after each shot the stand shifts to the other end of the perch (the bosses punish camping)
  const mid = LEFT_ROUTE[1].x + LEFT_ROUTE[1].w / 2 + ((st.shots || 0) % 2 ? 48 : -48)
  const move = Math.abs(p.cx - mid) > 30 ? Math.sign(mid - p.cx) : 0
  const full = g.skills.beamCharge >= 2.5 - 0.01
  if (full && p.onGround) { st.shots = (st.shots || 0) + 1; return { move: 0, beam: false } } // release
  return { move: move === -face ? 0 : move, beam: true }
}

/** A first-timer who never climbs: stands on the floor under the boss and charges. */
export const floorCharger = (g) => {
  const p = g.player
  if (p.cx < 560) return { move: 1 }
  const full = g.skills.beamCharge >= 2.5 - 0.01
  return { move: 0, beam: !full }
}

/** The same first-timer, but facing the boss (a step turns the sprite) — for the finale, which holds either wall. */
export const floorFacer = (g) => {
  const c = floorCharger(g), p = g.player, b = g.world.boss
  if (!b || c.move) return c
  const face = Math.sign(b.x + b.w / 2 - p.cx) || 1
  return p.facing !== face ? { ...c, move: face } : c
}

/**
 * The intended floor game: charge while on the move, face the boss, release at full, then take a new stand; step out of a
 * marked strike, jump a shockwave.
 */
export const roamer = (g, st) => {
  const p = g.player, b = g.world.boss
  const jump = g.world.projectiles.some((q) => q.skin === 'shock' && Math.abs(q.x - p.cx) < 150 && Math.sign(p.cx - q.x) === Math.sign(q.vx))
  const mark = g.world.strikes.find((s) => s.once && p.cx > s.x - 20 && p.cx < s.x + s.w + 20)
  if (mark) return { move: p.cx < mark.x + mark.w / 2 ? -1 : 1, beam: true, jump }
  const stands = [460, 700, 940, 700]
  st.k ??= 0
  const tx = stands[st.k % stands.length]
  const full = g.skills.beamCharge >= 2.5 - 0.01
  if (Math.abs(p.cx - tx) > 24 && !full) return { move: Math.sign(tx - p.cx), beam: true, jump }
  const face = Math.sign((b ? b.x + b.w / 2 : 700) - p.cx) || 1
  if (p.facing !== face) return { move: face, beam: true, jump }
  if (full) { st.k++; return { move: 0, beam: false, jump } }
  return { move: 0, beam: true, jump }
}

/** A first-timer who spams short shots while running back and forth on the floor. */
export const floorSpammer = (g, st) => {
  const p = g.player
  st.dir ??= 1
  if (p.cx > 1200) st.dir = -1; else if (p.cx < 200) st.dir = 1
  return { move: st.dir, beam: (st.t % 0.6) < 0.35, jump: (st.t % 1.4) < 0.05 }
}

/**
 * The Warden's shield holds while any relay node lives. A player who reads the
 * bolts from the boss to the relays climbs level with each node, faces it and
 * fires a medium charge (~190 dmg vs 90 hp), then plays the perch fight.
 */
const RELAY_PLANS = [
  // [relay index in world.enemies order, climb route, stand-at cx, face]
  { steps: [{ x: 120, y: 500, w: 200 }], at: 290, face: -1 },
  { steps: [{ x: 1080, y: 500, w: 200 }], at: 1110, face: 1 },
  { steps: [{ x: 120, y: 500, w: 200 }, { x: 340, y: 280, w: 160 }], at: 480, face: 1 }
]
export const relayHunter = (g, st) => {
  const relays = g.world.enemies.filter((e) => e.type === 'relay')
  st.boss ??= {}
  if (!relays.some((e) => e.alive)) return perchCharger(g, st.boss)
  const p = g.player
  const i = relays.findIndex((e) => e.alive)
  if (st.relayI !== i) { st.relayI = i; st.leg = {}; st.charging = false }
  const plan = RELAY_PLANS[i]
  const go = climb(g, st.leg, plan.steps)
  if (go && !st.charging) return go
  if (!st.charging && Math.abs(p.cx - plan.at) > 12) return { move: Math.sign(plan.at - p.cx) }
  if (!st.charging && p.facing !== plan.face) return { move: plan.face }
  // a medium charge, then release
  st.charging = true
  if (g.skills.beamCharge >= 1.0) { st.charging = false; return { move: 0, beam: false } }
  return { move: 0, beam: true }
}

/**
 * A player who never climbs but READS the boss: keeps a charge held, steps out of marked columns, jumps shockwaves and
 * the charging body, and releases when the boss is low enough for a level shot (above all while it is stuck after a slam).
 */
export const floorFighter = (g, st) => {
  const p = g.player, w = g.world, b = w.boss
  if (!b) return { move: 0 }
  const bx = b.x + b.w / 2, dx = bx - p.cx, face = Math.sign(dx) || 1
  const charge = g.skills.beamCharge
  st.air = p.onGround ? 0 : (st.air || 0) + 1
  const jumpNow = () => {
    if (p.onGround) return !st.prevJump
    return st.air > 28 && p.vy > -160 && !st.prevJump // the second jump at the top
  }
  // marked columns and mines: get out
  const mark = w.strikes.find((s) => s.once && p.cx > s.x - 26 && p.cx < s.x + s.w + 26)
  const mine = (w.mines || []).find((m) => Math.abs(m.tx - p.cx) < 70)
  const danger = mark ? mark.x + mark.w / 2 : mine ? mine.tx : null
  // jump what runs at the floor: shockwaves, a rushing or diving body
  const wave = w.projectiles.some((q) => (q.skin === 'shock' || q.skin === 'cross') && Math.abs(q.x - p.cx) < 150 && Math.sign(p.cx - q.x) === Math.sign(q.vx) && Math.abs(q.y - p.cy) < 60)
  const body = (b.state === 'dive' || b.state === 'dash' || b.state === 'rush') && Math.abs(dx) < 330 && Math.sign(-dx) === Math.sign(b.diveDir) && b.y + b.h > p.y - 40
  const jump = (wave || body) && jumpNow()
  const level = b.y < p.cy - 4 && b.y + b.h > p.cy + 4
  if (level && charge >= (b.state === 'grounded' ? 0.7 : 1.4) && danger == null) {
    if (p.facing !== face) return { move: face, beam: true, jump }
    return { move: 0, beam: false, jump } // release
  }
  if (danger != null) {
    const away = p.cx < danger ? -1 : 1, move = p.cx < 90 ? 1 : p.cx > w.w - 90 ? -1 : away
    if (p.facing === move && Math.abs(p.cx - danger) < 80 && p.dashCd <= 0) p.tryDash()
    return { move, beam: true, jump }
  }
  // otherwise keep a middle distance, never in the corner
  const want = Math.abs(dx) < 220 ? -face : Math.abs(dx) > 420 ? face : 0
  const cornered = (p.cx < 120 && want < 0) || (p.cx > w.w - 120 && want > 0)
  return { move: cornered ? -want : want, beam: true, jump }
}

/** A person sees, then presses: every decision lands `lag` steps (about 0.2 s) late. */
export const delayed = (pol, lag = 26) => {
  let q = []
  return (g, st) => { if (st.reset || st.t < 0.01) q = []; q.push(pol(g, st)); return q.length > lag ? q.shift() : { move: 0, beam: true } }
}
