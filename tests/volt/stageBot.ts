// @ts-nocheck — the bot drives engine internals the JS modules do not type
// A STAGE-CLEARING BOT for the stages before the first boss (firstHour.js): the REAL Game._step with a rule-based player in place
// of the hands. It knows every control (run, jump, double jump, dash, the shot and its charge, the burst) and nothing about the
// stage: it reads what is in front of the ball, as a player does.
//
//   • a solid ahead it can top: jump, and jump again in the air;
//   • the floor ends: jump at the lip (dash under a low roof), a second jump at the top of the first, a dash when both are spent;
//   • a charged field: dash through it;
//   • a foe or a crystal in the shot's lane: tap; an armored one, or a guardian at rest: hold the full charge;
//   • red bugs near the ball, or a door whose switch only a burst reaches: the burst;
//   • the robot: walk into it, hold the shot to swing.
//
// `skill` thins it out to the player a fit test is lost on: 'novice' never dashes, never double jumps and never bursts — the stage
// must let that player through as well (its fuses, pads and second ways are the test).
import { DT } from './bossBot'

const overlapY = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0)

export const makeBot = (skill: 'player' | 'novice' = 'player') => {
  const S: any = { tapT: 0, tapGap: 0, burstT: 0, chargeT: 0, airT: 0, lastJump: -9, t: 0, best: 0, bestT: 0, stalls: [] as { x: number; t: number; s: number }[], log: [] as string[] }
  const can = { dash: skill === 'player', double: skill === 'player', burst: skill === 'player', charge: true }

  const step = (g) => {
    const p = g.player, w = g.world
    const c = { move: 1, jump: false, dash: false, beam: false, radial: false }
    S.t += DT
    if (!p.alive) return c
    const feet = p.y + p.h, front = p.x + p.w
    const solids = w.platforms.filter((s) => !s.off && !(s.minVolt && p.volt < s.minVolt))
    const doors = w.doors.filter((d) => !d.open)
    const blocks = [...solids, ...doors, ...w.breakables.filter((b) => b.alive)]
    const groundAt = (x, from, depth) => solids.some((s) => !s.wall && x >= s.x && x <= s.x + s.w && s.y >= from - 6 && s.y <= from + depth)
    const wallAhead = (reach) => blocks.find((s) => s.x >= front - 4 && s.x - front < reach && overlapY(p.y, feet - 3, s.y, s.y + s.h) > 4)
    const roofOver = (reach) => solids.some((s) => s.x < front + reach && s.x + s.w > p.x && s.y + s.h <= p.y + 2 && s.y + s.h > p.y - 70)

    // progress book-keeping: a stall is 6 s without getting 40 units past the best place so far
    if (p.cx > S.best + 40) { if (S.t - S.bestT > 6) S.stalls.push({ x: Math.round(S.best), t: +S.bestT.toFixed(1), s: +(S.t - S.bestT).toFixed(1) }); S.best = p.cx; S.bestT = S.t }

    // ── the robot ──
    if (p.ride) {
      // its fists: whatever breaks (steel, a generator, a crystal) or lives within their reach
      const hit = w.breakables.find((b) => b.alive && b.x - front < 100 && b.x + b.w > p.x && overlapY(p.y, feet, b.y, b.y + b.h) > 0)
        || w.enemies.find((e) => e.alive && e.x - front < 100 && e.x + e.w > p.x && overlapY(p.y, feet, e.y, e.y + e.h) > 0)
      c.beam = !!hit
      const wall = wallAhead(8)
      if (wall && !(wall.hp != null) && p.onGround && feet - wall.y < (can.double ? 370 : 185)) c.jump = true
      else if (can.double && wall && !(wall.hp != null) && !p.onGround && p.vy > 0 && p.airJumps > 0 && feet > wall.y) c.jump = true
      return c
    }

    // ── the Storm Flutter: tap it while it rests, keep out of its lane otherwise ──
    const bird = w.enemies.find((e) => e.alive && e.type === 'flutter' && e.state !== 'wait' && e.state !== 'flee' && e.state !== 'beaten')
    if (bird) {
      const bx = bird.x + bird.w / 2, d = bx - p.cx
      if (bird.state === 'rest' || (bird.state === 'glide' && Math.abs(bird.y + bird.h - bird.floor) < 30)) {
        c.move = Math.abs(d) > 300 ? Math.sign(d) : 0
        if (p.facing !== Math.sign(d) && c.move === 0) c.move = Math.sign(d)
        if (Math.abs(d) < 520 && p.onGround) tap(c)
      } else if (bird.lane && Math.abs(bird.lane.x - p.cx) < 110) {
        c.move = p.cx - bird.ax0 > bird.ax1 - p.cx ? -1 : 1
        if (can.dash && p.dashCd <= 0 && bird.state === 'dive') c.dash = true
      } else if (bird.strike && Math.abs(bird.strike.x - p.cx) < 90) c.move = bird.strike.x > p.cx ? -1 : 1
      else c.move = 0
      if (p.x < bird.ax0 + 60) c.move = 1
      return shots(c)
    }

    // ── red bugs on the ball (or asleep within the burst's reach), a burst door ──
    if (can.burst) {
      const bug = w.enemies.find((e) => e.alive && e.type === 'swarm' && !e.drop && Math.hypot(e.x + e.w / 2 - p.cx, e.y + e.h / 2 - p.cy) < 135)
      const door = doors.find((d) => d.x - front < 70 && d.x + d.w > p.x && w.switches.some((s) => s.burst && !s.on && s.door === d.id && Math.hypot(s.x - p.cx, s.y - p.cy) < 145))
      if ((bug || door) && S.burstT <= 0) S.burstT = 0.3
    }
    if (S.burstT > 0) { S.burstT -= DT; c.radial = S.burstT > 0.2 }

    // ── something in the shot's lane: a foe, a crystal ──
    const lane = (o) => o.x + o.w > front && o.x - front < 430 && overlapY(p.y + 6, feet - 6, o.y, o.y + o.h) > 0
    const clear = (o) => !solids.some((s) => s.x < o.x && s.x + s.w > front && overlapY(p.y + 10, feet - 10, s.y, s.y + s.h) > 0 && s.h > 30)
    const foe = w.enemies.find((e) => e.alive && !e.drop && e.type !== 'swarm' && lane(e) && clear(e))
    const plug = w.breakables.find((b) => b.alive && !b.steel && lane(b) && b.x - front < 260)
    if (foe && foe.maxHp >= 300 && can.charge) { // armored: stand off and hold the full charge
      if (foe.x - front < 330) c.move = 0
      if (S.chargeT <= 0 && S.tapGap <= 0) S.chargeT = 2.7
    } else if (foe || plug) tap(c)
    shots(c)
    // a foe right in front, on the ground: wait for the shot to land instead of walking into it
    if (foe && foe.x - front < 70 && foe.maxHp < 300 && p.onGround) c.move = 0

    // ── a charged field: dash through ──
    const field = (w.zaps || []).find((z) => z.x - front > -6 && z.x - front < 46 && overlapY(p.y, feet, z.y, z.y + z.h) > 0)
    if (field) { if (can.dash) { if (p.onGround && p.dashCd <= 0) c.dash = true } else if (z_wait(S, field)) c.move = 0 }

    // ── the ground ──
    if (p.grind) return c // on a cable: it carries the ball
    if (p.onGround) {
      S.airT = 0; S.usedDash = false
      const wall = wallAhead(8)
      const reach = can.double ? 290 : 140
      // a ledge ahead to step up on (a slab the ball would otherwise walk under), when the way along the floor is shut
      const shut = blocks.find((s) => s.x >= front - 4 && s.x - front < 420 && overlapY(p.y, feet - 3, s.y, s.y + s.h) > 4 && feet - s.y > 140)
      const slab = shut && solids.find((s) => !s.wall && s.x - front > 10 && s.x - front < 90 && feet - s.y > 20 && feet - s.y < 140 && s.x < shut.x)
      if (wall && !(wall.hp != null && !wall.steel)) {
        if (feet - wall.y < reach) c.jump = true
      } else if (slab) { c.jump = true
      } else if (!groundAt(front + 14, feet, 30) && !groundAt(p.x + p.w / 2 + 6, feet, 30)) {
        // the floor ends: is there somewhere to land within a jump, or is it a drop to walk off?
        const drop = groundAt(front + 60, feet, 140) && !groundAt(front + 260, feet, 20)
        if (roofOver(120)) { if (can.dash && p.dashCd <= 0) c.dash = true }
        else if (!drop) c.jump = true
      }
    } else {
      S.airT += DT
      const wall = wallAhead(10)
      const falling = p.vy > 40
      const landing = groundAt(p.cx + 40, feet, 260) || groundAt(p.cx + 110, feet, 320)
      const rail = (w.rails || []).some((r) => p.cx > r.x0 - 30 && p.cx < r.x1 && Math.abs(feet - (r.y0 + ((r.y1 - r.y0) * (p.cx - r.x0)) / (r.x1 - r.x0))) < 160)
      if (can.double && p.airJumps > 0 && ((wall && falling && feet > wall.y) || (falling && !landing && !rail && feet > 0))) c.jump = true
      else if (can.dash && !S.usedDash && p.airJumps === 0 && falling && !landing && !rail && p.dashCd <= 0 && S.t - S.lastJump > 0.12) { c.dash = true; S.usedDash = true }
      // a spark crystal within reach: it gives both back, go for it
    }
    if (c.jump) { if (S.t - S.lastJump < 0.1) c.jump = false; else S.lastJump = S.t }
    return c
  }

  const tap = (c) => { if (S.tapT <= 0 && S.tapGap <= 0 && S.chargeT <= 0) { S.tapT = 0.05; S.tapGap = 0.22 } }
  /** The shot button's clocks: a tap is a short press, a charge a long hold. */
  const shots = (c) => {
    if (S.chargeT > 0) { S.chargeT -= DT; c.beam = S.chargeT > 0.05; if (S.chargeT <= 0) S.tapGap = 0.4 }
    if (S.tapT > 0) { S.tapT -= DT; c.beam = true }
    if (S.tapGap > 0) S.tapGap -= DT
    return c
  }
  const z_wait = (s, z) => true // (a novice stands at a field: its fuse is the way through)

  return { step, S, can }
}

/** Play stage `g` (a Game from makeGame) with `bot` until it is won or `maxT` seconds pass. */
export const play = (g, bot, maxT = 300, onStep?: (g, t: number) => void) => {
  let prevJump = false, deaths = 0
  const die = g._die.bind(g)
  g._die = () => { deaths++; die(); g.introT = 0 }
  g.introT = 0
  let t = 0
  for (; t < maxT && g.phase === 'playing'; t += DT) {
    const c = bot.step(g)
    g.uiMove = c.move || 0
    g.dbgHold.beam = !!c.beam
    g.dbgHold.radial = !!c.radial
    if (c.jump && !prevJump) g._jumpInput()
    prevJump = !!c.jump
    if (c.dash) g._dashInput()
    g._step(DT)
    onStep?.(g, t)
  }
  return { won: g.phase === 'won', t: +t.toFixed(1), deaths, x: Math.round(g.player.cx), stalls: bot.S.stalls, volt: Math.round(g.player.volt) }
}
