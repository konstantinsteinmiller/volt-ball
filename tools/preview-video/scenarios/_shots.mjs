// The shot library (roadmap #vid-3). Every shot is STAGED off camera (load the stage, put the ball at the moment, pre-roll the page
// clock) and then PLAYED on camera by the real engine; the viewer sees a hard cut. A page ticker (`window.__drive`) is the player's
// hands, and the boss fight is played by the same balance bot the tests use (tests/volt/bossBot.ts).

import * as g from './_drive.mjs'

/** Stage indices a clip may cut to: their art is pulled in during setup, so no cut waits on a download. */
export const boot = async (ctx, levels) => {
  await g.boot(ctx)
  await ctx.evaluate(() => { window.__prism.tut.retire(); window.__prism.engine.tips.retire() })
  for (const i of levels) {
    await ctx.evaluate((i) => { window.__prism.loadLevel(i); window.__prism.skipIntro() }, i)
    await ctx.wait(2200)
  }
  await ctx.evaluate(async () => {
    const bot = await import('/tests/volt/bossBot.ts')
    window.__bot = bot
    const tick = () => { try { window.__drive?.(window.__prism, window.__prism.engine) } catch (e) { console.error(e) } requestAnimationFrame(tick) }
    requestAnimationFrame(tick)
  })
}

/** Run the page clock forward without recording (the new stage settles between two captured frames). */
const preroll = (ctx, ms) => ctx.evaluate(async (ms) => {
  const dt = 1000 / 30
  for (let i = 0; i < Math.round(ms / dt); i++) { window.__vclock?.step(dt); await Promise.resolve() }
}, ms)

/** A clean slate: no driver, no held input, no camera push, then stage `i`. */
const stage = async (ctx, i) => {
  await ctx.evaluate((i) => {
    const P = window.__prism, e = P.engine
    window.__drive = null; window.__s = {}
    P.setMove(0); P.hold('beam', false); P.hold('radial', false)
    delete e.computeView
    P.loadLevel(i); P.skipIntro(); P.tut.retire(); e.tips.retire()
  }, i)
  await preroll(ctx, 300)
}

/** Push the camera in on the ball: `z` times closer, `lead` ahead of it, the ball at `at` of the height (wider screens only). */
const zoom = (ctx, z, lead = 60, at = 0.64) => ctx.evaluate(([z, lead, at]) => {
  const e = window.__prism.engine
  delete e.computeView
  const real = e.computeView.bind(e)
  const k = innerWidth < innerHeight ? 1 + (z - 1) * 0.35 : z // a phone held upright is close enough already
  e.computeView = () => {
    const v = real(), w = v.w / k, h = v.h / k, p = e.player
    const camX = Math.max(0, Math.min(e.world.w - w, p.cx + lead * p.facing - w / 2))
    const camY = Math.max(e.world.top || 0, Math.min(e.world.h - h, p.cy - h * at))
    return { scale: v.scale * k, camX, camY, w, h }
  }
}, [z, lead, at])

/** A boss arena is framed whole; this closes in on the space between the ball and the boss. */
const frameFight = (ctx, k) => ctx.evaluate((k) => {
  const e = window.__prism.engine
  delete e.computeView
  const real = e.computeView.bind(e)
  const z = innerWidth < innerHeight ? 1 : k
  let mx = null, my = null
  e.computeView = () => {
    const v = real(), w = v.w / z, h = v.h / z, p = e.player, b = e.world.boss
    const tx = b ? (p.cx + b.x + b.w / 2) / 2 : p.cx, ty = b ? (p.cy + b.y + b.h / 2) / 2 : p.cy
    mx = mx === null ? tx : mx + (tx - mx) * 0.08
    my = my === null ? ty : my + (ty - my) * 0.08
    if (z === 1) return v
    // the ball never leaves the picture, whatever the boss does
    const keep = (c, at, size, span) => Math.min(Math.max(c, at + 90 - span), at + size - 90)
    return { scale: v.scale * z, camX: Math.max(0, Math.min(e.world.w - w, keep(mx - w / 2, p.x, p.w, w))), camY: Math.max(e.world.top || 0, Math.min(e.world.h - h, keep(my - h / 2, p.y, p.h, h))), w, h }
  }
}, k)

/** Video time on the page's own clock, ms. */
const now = (ctx) => ctx.evaluate(() => performance.now())

const log = async (ctx, name) => ctx.log.info(`${name}: ${JSON.stringify(await ctx.evaluate(() => {
  const s = window.__prism.snapshot(), p = window.__prism.player
  return { lv: s.levelNum, x: Math.round(p.cx), y: Math.round(p.y), volt: Math.round(s.volt), phase: s.phase, boss: s.boss?.armor, ride: !!p.ride }
}))}`)

// ── the shots ────────────────────────────────────────────────────────────────

/** Kicking up the narrow shaft of the first tower room, wall to wall. */
export const climb = async (ctx, ms) => {
  await stage(ctx, 3)
  await ctx.evaluate(() => {
    const P = window.__prism, p = P.player, w = window.__prism.world
    w.enemies = w.enemies.filter((e) => Math.abs(e.x - 2680) > 600)
    p.x = 2660; p.y = 760 - p.h; p.vx = 0; p.vy = 0
    const s = (window.__s = { dir: 1, wait: 0, f: 0 })
    window.__drive = () => {
      p.volt = 90; p.invuln = Math.max(p.invuln, 6); s.f++
      if (s.wait > 0) s.wait--
      if (p.onGround && s.wait === 0) { P.jump(); s.wait = 8 }
      else if (p.wallDir !== 0 && s.wait === 0) { s.dir = -p.wallDir; P.jump(); s.wait = 9 }
      P.setMove(s.dir)
    }
  })
  await zoom(ctx, 1.75, 0, 0.6)
  await preroll(ctx, 250)
  await ctx.wait(ms)
  await log(ctx, 'climb')
}

/** A full charge, released into the two crystal plugs that seal the corridor. */
export const plugs = async (ctx, ms) => {
  await stage(ctx, 3)
  await ctx.evaluate(() => {
    const P = window.__prism, p = P.player, w = P.world
    const k = w.breakables.filter((q) => !q.steel && q.alive)[0]
    p.x = k.x - 330; p.y = k.y + k.h - p.h; p.vx = 0; p.vy = 0; p.facing = 1
    w.enemies = w.enemies.filter((e) => e.x < p.x - 500 || e.x > k.x + 700)
    const s = (window.__s = { t: 0 })
    window.__drive = () => {
      s.t++; p.facing = 1; p.invuln = Math.max(p.invuln, 6)
      const full = P.engine.skills.beamCharge >= 2.49
      if (s.rest > 0) { s.rest--; P.hold('beam', false); return }
      p.volt = Math.max(p.volt, 92)
      if (full) { P.hold('beam', false); s.rest = 24 } else P.hold('beam', true)
    }
  })
  await zoom(ctx, 1.65, 150)
  // most of the charge is already in when the shot opens
  await preroll(ctx, 1850)
  await ctx.wait(ms)
  await log(ctx, 'plugs')
}

/** Leaping through capsules to the secret tank high in the vault tower. */
export const pickups = async (ctx, ms) => {
  await stage(ctx, 5)
  await ctx.evaluate(() => {
    const P = window.__prism, p = P.player, w = P.world
    const t = w.tanks.filter((k) => /^t5-/.test(k.id)).sort((a, b) => a.y - b.y)[0]
    t.taken = false
    p.x = t.x - 250; p.y = t.y + 70; p.vx = 260; p.vy = -560; p.facing = 1; p.onGround = false
    p.volt = 45
    w.capsules.push({ x: t.x - 170, y: t.y - 5, w: 22, h: 22, big: false, taken: false, bob: 0 }, { x: t.x - 90, y: t.y - 30, w: 30, h: 30, big: true, taken: false, bob: 1 })
    const s = (window.__s = { t: 0 })
    window.__drive = () => { s.t++; p.invuln = Math.max(p.invuln, 6); P.setMove(1); if (s.t === 20) P.jump() }
  })
  await zoom(ctx, 1.6, 40, 0.55)
  await ctx.wait(ms)
  await log(ctx, 'pickups')
}

/** OVERPOWERED: dashing straight through the chargers in the reactor. */
export const overpowered = async (ctx, ms) => {
  await stage(ctx, 10)
  await ctx.evaluate(() => {
    const P = window.__prism, p = P.player, w = P.world
    const e = w.enemies.find((o) => o.type === 'charger' && o.y > 900 && o.y < 1100) || w.enemies.find((o) => o.type === 'charger')
    p.x = e.x - 420; p.y = e.y + e.h - p.h; p.vx = 0; p.vy = 0; p.facing = 1
    // a second one a little further along, so the rush has two to go through
    if (!w.enemies.some((o) => o !== e && o.type === 'charger' && Math.abs(o.x - e.x - 220) < 200)) w.enemies.push({ ...e, x: e.x + 230, x1: e.x1 + 230, x2: e.x2 + 230 })
    const s = (window.__s = { t: 0 })
    window.__drive = () => {
      s.t++; P.setMove(1)
      if (s.t === 1) { p.volt = 140; p.over = true; p.overKills = 0 }
      if (s.t === 8 || s.t === 34) P.dash()
    }
  })
  await zoom(ctx, 1.8, 140)
  await ctx.wait(ms)
  await log(ctx, 'overpowered')
}

/** In the ride-in robot: walk up to the steel barricade and punch through it. */
export const robot = async (ctx, ms) => {
  await stage(ctx, 3)
  await ctx.evaluate(() => {
    const P = window.__prism, p = P.player, w = P.world, m = w.mechs[0]
    w.enemies = w.enemies.filter((e) => e.x < m.x || e.x > m.x + 2400)
    p.x = m.x - 50; p.y = m.y + m.h - p.h
    window.__drive = () => { p.volt = Math.max(p.volt, 80); P.setMove(1) }
  })
  await ctx.evaluate(async () => {
    for (let i = 0; i < 90 && !window.__prism.player.ride; i++) { window.__vclock?.step(1000 / 30); await Promise.resolve() }
    const P = window.__prism, p = P.player, w = P.world
    const k = w.breakables.find((q) => q.steel && q.alive && q.x > p.x)
    p.x = k.x - p.w - 190; p.y = k.y + k.h - p.h
    const s = (window.__s = { t: 0 })
    window.__drive = () => {
      s.t++
      const near = k.alive && k.x - (p.x + p.w) < 44
      P.setMove(near ? 0 : 1); p.facing = 1
      P.hold('beam', near && s.t % 14 < 4)
    }
  })
  await zoom(ctx, 1.8, 80, 0.62)
  await preroll(ctx, 200)
  await ctx.wait(ms)
  await log(ctx, 'robot')
}

/** The flyer boss: it dives through the open sky, its chicks out; the ball jumps the dive and fires back. */
export const diver = async (ctx, ms) => {
  await stage(ctx, 6)
  await ctx.evaluate(() => {
    const P = window.__prism, p = P.player
    const st = (window.__s = { t: 0 })
    const play = window.__bot.delayed(window.__bot.floorFighter, 10)
    window.__drive = (P, e) => botStep(P, e, play, st, 70)
    p.x = 600
    function botStep(P, e, pol, st, minVolt) {
      const p = P.player
      st.t += 1 / 30; p.volt = Math.max(p.volt, minVolt); p.invuln = Math.max(p.invuln, 6)
      const c = pol(e, st)
      P.setMove(c.move || 0); P.hold('beam', !!c.beam)
      if (c.jump && !st.prevJump) P.jump()
      st.prevJump = !!c.jump
    }
  })
  await frameFight(ctx, 1.35)
  // up to the first dive
  await preroll(ctx, 1850)
  await ctx.evaluate(async () => {
    for (let i = 0; i < 600 && window.__prism.world.boss.state !== 'wind'; i++) { window.__vclock?.step(1000 / 30); await Promise.resolve() }
  })
  await ctx.wait(ms)
  await log(ctx, 'diver')
}

/**
 * The first boss from the perch, played by the balance bot. `plates` is how many it has left; below half it RAMPAGES.
 * `charged` starts with the charge held, so the first shot lands quickly.
 */
export const gunner = async (ctx, ms, { plates = 2, max = 4, killTail = false, charged = true } = {}) => {
  await stage(ctx, 2)
  await ctx.evaluate(([plates, max]) => {
    const P = window.__prism, p = P.player, b = P.world.boss
    b.maxArmor = max; b.armor = plates; b.fireT = 0.9
    P.pin(400, 238); p.facing = 1; P.setVolt(100)
    const st = (window.__s = { rest: 0 })
    window.__drive = (P, e) => {
      p.invuln = Math.max(p.invuln, 6)
      const boss = P.world.boss
      if (!boss?.alive) {
        P.setMove(0); P.hold('beam', false)
        // a won stage freezes the kill's white wash (the result card normally covers it): fade it here, there is no card
        if (e.phase !== 'playing') e.juice.flash = Math.max(0, e.juice.flash - 0.08)
        return
      }
      P.pin(400, 238); p.facing = 1; p.onGround = true
      const full = e.skills.beamCharge >= 2.49
      const inLine = boss.y < p.cy + 40 && boss.y + boss.h > p.cy - 40 && boss.x > p.x
      if (st.rest > 0) { st.rest--; P.hold('beam', false); return }
      p.volt = Math.max(p.volt, 96)
      if (full && (inLine || (st.waited = (st.waited || 0) + 1) > 150)) { P.hold('beam', false); st.rest = 10; st.waited = 0 } else P.hold('beam', true)
    }
  }, [plates, max])
  await frameFight(ctx, 1.3)
  if (charged) await preroll(ctx, 1700)
  if (!killTail) { await ctx.wait(ms); await log(ctx, 'gunner'); return }
  const t0 = await now(ctx)
  await ctx.stepUntil(() => !window.__prism.world.boss?.alive, { timeoutMs: ms - 1500, label: 'boss down' })
  await log(ctx, 'gunner down')
  await ctx.wait(Math.max(300, ms - ((await now(ctx)) - t0)))
}

/** The Storm Dynamo: the ball rolls in and is pumped full, then launches out. */
export const dynamo = async (ctx, ms) => {
  await stage(ctx, 0)
  await ctx.evaluate(() => {
    const P = window.__prism, p = P.player, w = P.world
    w.enemies = w.enemies.filter((e) => e.x < 6300)
    w.exitLocked = false
    p.x = w.exit.x - 330; p.y = w.exit.y + w.exit.h - p.h; p.vx = 0; p.vy = 0; p.facing = 1
    const s = (window.__s = { t: 0 })
    window.__drive = () => {
      s.t++; P.setMove(P.engine.extraction ? 0 : 1)
      if (P.engine.extraction?.phase === 'charge' && s.t % 4 === 0) P.engine._pump('attack')
    }
  })
  await zoom(ctx, 1.5, 120, 0.68)
  await ctx.wait(ms)
  await log(ctx, 'dynamo')
}

// ── the ways it goes wrong ───────────────────────────────────────────────────

/** One plate left, the Volt nearly gone, and the ball stays under the boss a beat too long. */
export const nearMiss = async (ctx, ms) => {
  await stage(ctx, 2)
  await ctx.evaluate(() => {
    const P = window.__prism, p = P.player, b = P.world.boss, d0 = P.engine.deathsHere | 0
    window.__retry = false
    b.maxArmor = 4; b.armor = 1; b.fireT = 0.5; b.raged = false
    p.x = 620; p.y = 640 - p.h; p.vx = 0; p.vy = 0; P.setVolt(58)
    const s = (window.__s = { t: 0 })
    window.__drive = () => {
      s.t++
      // the arena reloads on the death itself: from there on the retry is walking back in
      if ((P.engine.deathsHere | 0) > d0) { P.hold('beam', false); P.setMove(1); window.__retry = true; return }
      const face = Math.sign(b.x + b.w / 2 - p.cx) || 1
      // charges... and lets go with the boss out of line: the shot sails past
      if (s.t < 45) { P.hold('beam', true); P.setMove(0); p.facing = -face }
      else if (s.t === 45) { P.hold('beam', false) }
      else {
        p.volt = Math.min(p.volt, 12); P.hold('beam', s.t % 12 < 3); P.setMove(Math.abs(b.x + b.w / 2 - p.cx) > 40 ? face : 0)
        if (s.t % 24 === 0) P.jump()
        if (s.t > 130 && p.alive) P.die() // the take where the boss never connects still ends where the story does
      }
    }
  })
  await frameFight(ctx, 1.4)
  await preroll(ctx, 300)
  const t0 = await now(ctx)
  await ctx.stepUntil(() => window.__retry, { timeoutMs: ms - 900, label: 'the ball fizzles' })
  await log(ctx, 'near miss')
  await ctx.wait(Math.max(300, ms - ((await now(ctx)) - t0)))
}

/** The last shot spent on nothing, with chargers coming. */
export const overrun = async (ctx, ms) => {
  await stage(ctx, 10)
  await ctx.evaluate(() => {
    const P = window.__prism, p = P.player, w = P.world
    const e = w.enemies.find((o) => o.type === 'charger' && o.y > 900 && o.y < 1100) || w.enemies.find((o) => o.type === 'charger')
    p.x = e.x - 300; p.y = e.y + e.h - p.h; p.facing = 1; P.setVolt(30)
    const s = (window.__s = { t: 0 })
    window.__drive = () => {
      s.t++
      if (!p.alive) { P.setMove(0); P.hold('beam', false); return }
      p.volt = Math.min(p.volt, 18)
      P.setMove(s.t < 18 ? 0 : 1); P.hold('beam', s.t % 16 < 4)
    }
  })
  await zoom(ctx, 1.7, 120)
  await ctx.wait(ms)
  await log(ctx, 'overrun')
}
