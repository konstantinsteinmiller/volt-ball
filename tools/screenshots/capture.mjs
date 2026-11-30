#!/usr/bin/env node
// Store screenshots (roadmap #Screen-1): five real moments, staged through the dev debug handle and captured from the
// running game. One keeps the HUD (the start of stage 1); the four action shots show the game canvas alone.
//   pnpm dev --port 5931        (in another terminal)
//   node tools/screenshots/capture.mjs [url] [--only 3,5]
// Writes promotion/screenshots/*.png at 1920x1080, drawn at that size (never upscaled).
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..', '..')
const out = join(root, 'promotion', 'screenshots')
const args = process.argv.slice(2)
const url = args.find((a) => a.startsWith('http')) || 'http://127.0.0.1:5931/'
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',').map(Number) : null
mkdirSync(out, { recursive: true })

const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--mute-audio', '--use-angle=d3d11'] })
const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, locale: 'en-US' })).newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e.message)))
await page.goto(url + '?lite=0')
if (!(await page.title()).includes('Volt Ball')) throw new Error('that port serves another app: ' + (await page.title()))
await page.waitForFunction(() => !!window.__prism && !document.querySelector('.splash-backdrop') && !document.querySelector('#static-splash:not(.hidden)'), null, { timeout: 60_000 })
const wait = (ms) => page.waitForTimeout(ms)
const run = (js, arg) => page.evaluate(js, arg)
await wait(1500)
await run(() => { window.__prism.tut.retire(); window.__prism.engine.tips.retire() })

/** Stage `i` fresh, its art in, no boss name plate in the way. */
const load = async (i) => {
  await run((n) => { window.__prism.loadLevel(n); window.__prism.skipIntro() }, i)
  await wait(2600)
}
/** Everything but the game canvas off the page: the action shots carry no HUD. */
const bare = (on) => run((v) => {
  let s = document.getElementById('shot-bare')
  if (!s) { s = document.createElement('style'); s.id = 'shot-bare'; document.head.appendChild(s) }
  s.textContent = v ? 'body * { visibility: hidden !important } canvas.volt-canvas { visibility: visible !important }' : ''
}, on)
const hold = () => run(() => { clearInterval(window.__hold); window.__hold = setInterval(() => { const p = window.__prism.player; p.volt = 92; p.over = false; p.invuln = 99; p.hitFlash = 0 }, 30) })
const release = () => run(() => clearInterval(window.__hold))
/** The screen flashes and the ball's blink are for motion: a still carries neither. */
const calm = () => run(() => { const e = window.__prism.engine; e.juice.flash = 0; e.player.hitFlash = 0; if (e.player.invuln > 0) e.player.invuln = 99 })
const shot = async (name) => { await calm(); await wait(90); await calm(); await wait(30); await page.screenshot({ path: join(out, name + '.png') }); console.log('wrote', name) }
/** Move the camera in on the hero (`z` times closer), `at` = where the hero sits in the height. null undoes it. */
const zoom = (z, lead = 0, at = 0.66) => run(([k, dx, fy]) => {
  const e = window.__prism.engine
  if (!k) { delete e.computeView; return }
  delete e.computeView
  const real = e.computeView.bind(e)
  e.computeView = () => {
    const v = real(), w = v.w / k, h = v.h / k, p = e.player
    const camX = Math.max(0, Math.min(e.world.w - w, p.cx + dx * p.facing - w / 2))
    const camY = Math.max(e.world.top || 0, Math.min(e.world.h - h, p.cy - h * fy))
    return { scale: v.scale * k, camX, camY, w, h }
  }
}, [z, lead, at])
/** Stop the world on this very frame, so the picture is the moment that was waited for. */
const freeze = () => run(() => { const e = window.__prism.engine; e.held = 'sim' })
const thaw = () => run(() => { window.__prism.engine.held = null })

const SHOTS = {
  // 1 · the HUD, stage 1, before the player moves
  1: async () => {
    await load(0); await wait(900)
    await shot('1-start-with-hud')
  },
  // 2 · the robot punching through a steel barricade (stage 4's ridge)
  2: async () => {
    await load(3)
    await run(() => { const w = window.__prism.world, p = window.__prism.player, m = w.mechs[0]; w.enemies = w.enemies.filter((e) => e.x < m.x || e.x > m.x + 1600); p.x = m.x - 60; p.y = m.y + m.h - p.h })
    await run(() => window.__prism.setMove(1))
    await page.waitForFunction(() => !!window.__prism.player.ride, null, { timeout: 5000 })
    await run(() => window.__prism.setMove(0)); await hold()
    await run(() => { const w = window.__prism.world, p = window.__prism.player, k = w.breakables.find((q) => q.steel && q.alive && q.x > p.x); p.x = k.x - p.w - 26; p.y = k.y + k.h - p.h; p.facing = 1 })
    await wait(2200)
    // the first punch dents the steel; hold the second at full stretch
    await run(() => window.__prism.hold('beam', true)); await wait(130); await run(() => window.__prism.hold('beam', false)); await wait(700)
    await run(() => { const p = window.__prism.player, m = p.ride; window.__pin = setInterval(() => { m.arm = 0; m.punch = 0.3 * 0.68; m.punchHit = true }, 1); window.__prism.engine.juice.switchSpark(p.x + p.w + 40, p.y + p.h * 0.45) })
    await zoom(1.55, 90, 0.62); await wait(250)
    await bare(true); await shot('2-robot-punch')
    await run(() => clearInterval(window.__pin)); await release(); await zoom(null)
  },
  // 3 · Storm Flicker diving through the open sky, its chicks in the air
  3: async () => {
    await load(6); await hold()
    // (no overcharge here: an OVERPOWERED ball breaks the chicks on touch, and the picture wants them)
    await run(() => { const p = window.__prism.player; window.__prism.world.level.noOvercharge = true; p.x = 620 })
    // wait for helpers, then for a dive that is mid-arena
    await page.waitForFunction(() => window.__prism.world.enemies.some((e) => e.type === 'chick' && e.alive), null, { timeout: 20_000 })
    await page.waitForFunction(() => { const b = window.__prism.world.boss; return b.state === 'dive' && b.x > 420 && b.x < 760 && window.__prism.world.enemies.some((e) => e.type === 'chick' && e.alive) }, null, { timeout: 90_000, polling: 'raf' })
    // the ball is ahead of the dive, a beat from jumping it, with the helpers in the air around it
    await run(() => {
      const w = window.__prism.world, p = window.__prism.player, b = w.boss
      p.x = b.diveDir > 0 ? b.x + b.w + 230 : b.x - 260; p.y = 680 - p.h - 150; p.vx = 0; p.vy = -200; p.facing = -b.diveDir; p.onGround = false
      const chicks = w.enemies.filter((e) => e.type === 'chick' && e.alive)
      const spots = [[p.x + 110 * b.diveDir, p.y - 70], [p.x - 150 * b.diveDir, p.y - 150], [p.x + 20, p.y - 170]]
      chicks.slice(0, 3).forEach((c, i) => { c.x = spots[i][0]; c.y = spots[i][1] })
    })
    await freeze(); await wait(150)
    await bare(true); await shot('3-boss-dive')
    await thaw(); await release()
  },
  // 4 · high in the vault tower: the drop below, capsules and the secret tank around the ball
  4: async () => {
    await load(5); await hold()
    const spot = await run(() => {
      const w = window.__prism.world, p = window.__prism.player
      const t = w.tanks.filter((k) => /^t5-/.test(k.id)).sort((a, b) => a.y - b.y)[0]
      t.taken = false
      p.x = t.x - 150; p.y = t.y - 10; p.vx = 0; p.vy = 0
      // two refills hang beside the secret, as the summit's own do
      w.capsules.push({ x: t.x - 230, y: t.y + 40, w: 30, h: 30, big: true, taken: false, bob: 0 }, { x: t.x + 90, y: t.y + 10, w: 22, h: 22, big: false, taken: false, bob: 2 })
      return { x: t.x, y: t.y }
    })
    await wait(1800)
    // a double jump toward the tank, caught at the top
    await run((s) => { const p = window.__prism.player; p.x = s.x - 140; p.y = s.y + 20; p.vy = -420; p.facing = 1; p.onGround = false }, spot)
    await zoom(0.82, 40, 0.3); await wait(260); await freeze(); await wait(150)
    await bare(true); await shot('4-tower-climb')
    await thaw(); await release(); await zoom(null)
  },
  // 5 · OVERPOWERED in the reactor, rushing through two foes
  5: async () => {
    await load(10); await hold()
    await run(() => {
      const w = window.__prism.world, p = window.__prism.player
      const e = w.enemies.find((o) => o.type === 'charger' && o.y > 900 && o.y < 1100) || w.enemies.find((o) => o.type === 'charger')
      window.__foe = e
      p.x = e.x - 330; p.y = e.y + e.h - p.h; p.vx = 0; p.vy = 0
    })
    await wait(1800)
    await release() // the overcharge must be left alone
    await zoom(1.45, 120, 0.64)
    await run(() => { const p = window.__prism.player; p.volt = 140; p.over = true; p.overKills = 0; p.facing = 1; window.__prism.setMove(1) })
    await wait(160)
    await run(() => window.__prism.dash())
    await wait(240); await freeze(); await wait(420) // past the burst, which has had a moment to open
    await bare(true); await shot('5-overpowered')
    await run(() => window.__prism.setMove(0)); await thaw(); await release(); await zoom(null)
  }
}

for (const [n, take] of Object.entries(SHOTS)) {
  if (only && !only.includes(Number(n))) continue
  await bare(false)
  await take()
}
console.log('errors', errors.slice(0, 5))
await browser.close()
