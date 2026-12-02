// run8: the features new since pass 7, each driven in the production build and photographed.
//   node features.mjs <distDir> <outDir> <profile>     profile: desktop | phone | landscape
// fly-bys (stage 1, after each boss) and the stage-6 taunt (bubble + the laugh sample), the tank helper and the auto-save,
// gentle respawns vs a later stage, the HUD progress strip, the result card, the tallest door, the finale's portrait framing.
import { serveDist, launch, waitPlayable, sleep, audioProbe } from './lib.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
const [dist, out, profile = 'desktop'] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const srv = await serveDist(dist)
const b = await launch(profile)
const { page, cdp } = b
const touch = profile !== 'desktop'
const R = { profile }
const shot = (name, clip) => page.screenshot({ path: `${out}/ft-${profile}-${name}.png`, ...(clip ? { clip } : {}) })
const ev = (k, v) => { R[k] = v; console.log(profile, k, JSON.stringify(v)) }
const load = async (i) => { await page.evaluate((i) => { const p = window.__prism; p.loadLevel(i); p.skipIntro(); p.engine.tut?.retire?.(); p.engine.tips?.retire?.() }, i); await page.waitForFunction(() => window.__prism.engine.phase === 'playing' && !window.__prism.engine.held, null, { timeout: 15000 }).catch(() => {}); await sleep(300) }
const tap = async (x, y) => { const p = [{ x, y, id: 9, radiusX: 8, radiusY: 8, force: 1 }]; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: p }); await sleep(60); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: p }) }
try {
  await page.addInitScript(audioProbe)
  await page.goto(srv.url)
  if ((await page.title()) !== 'Volt Ball') throw new Error('wrong app')
  await waitPlayable(page)
  await page.waitForFunction(() => !window.__prism.engine.heroHidden && !window.__prism.engine.held, null, { timeout: 20000 })
  const names = await page.evaluate(async () => { const p = window.__prism, out = []; return out })
  // ── fly-bys: stage 1 (play index 0) and the three after-boss stages; the taunt at index 5 ──
  for (const i of [5, 9, 12]) {
    await load(i)
    const f0 = await page.evaluate(() => { const f = window.__prism.engine.flyby; return f ? { archetype: f.archetype, taunt: f.taunt, name: window.__prism.snapshot().name } : { none: true, name: window.__prism.snapshot().name } })
    if (f0.none) { ev(`flyby${i}`, f0); continue }
    await page.evaluate(() => { window.__ptAudio.ev.length = 0 })
    const t0 = Date.now()
    if (f0.taunt) {
      await page.waitForFunction(() => { const f = window.__prism.engine.flyby; return !f || f.laughed }, null, { timeout: 20000, polling: 20 })
      await sleep(250); await shot(`taunt-${i}`)
    } else {
      await page.waitForFunction(() => { const f = window.__prism.engine.flyby; return !f || f.t > f.dur * 0.42 }, null, { timeout: 20000, polling: 20 })
      await shot(`flyby-${i}`)
    }
    await page.waitForFunction(() => !window.__prism.engine.flyby, null, { timeout: 20000 }).catch(() => {})
    const sounds = await page.evaluate(() => window.__ptAudio.ev.map((e) => e.file))
    ev(`flyby${i}`, { ...f0, secondsToShot: (Date.now() - t0) / 1000, laughPlayed: sounds.filter((s) => /laugh/.test(s)).length, sounds: [...new Set(sounds)].slice(0, 12) })
  }
  // ── the tank: helper under the chip on a gentle stage, used by key or tap; and the auto-save ──
  await load(0)
  await page.evaluate(() => { const p = window.__prism; p.engine.world.enemies = []; p.engine.flyby = null; p.engine.prism_state.tanks = 1; p.setVolt(22) })
  await sleep(500)
  const hint = await page.evaluate(() => { const h = document.querySelector('.tank-hint'); const r = h?.getBoundingClientRect(); return h ? { text: h.innerText.replace(/\s+/g, ' ').trim(), rect: [r.x, r.y, r.width, r.height].map(Math.round), visibleKey: getComputedStyle(h.querySelector('.hint-key') || h).display, paused: window.__prism.engine.held } : null })
  await shot('tank-hint')
  let calloutTap = null
  if (touch) { const r = hint?.rect; if (r) { await tap(r[0] + r[2] / 2, r[1] + r[3] / 2); await sleep(400); calloutTap = await page.evaluate(() => ({ volt: Math.round(window.__prism.player.volt), tanks: window.__prism.tanks() })) } const c = await page.evaluate(() => { const b = document.querySelector('.tank-chip').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2] }); await tap(...c) } else await page.keyboard.press('KeyT')
  await sleep(500)
  const used = await page.evaluate(() => ({ volt: Math.round(window.__prism.player.volt), tanks: window.__prism.tanks(), hint: !!document.querySelector('.tank-hint') }))
  ev('tankHelper', { hint, calloutTap, afterUse: used })
  await page.evaluate(() => { const p = window.__prism; p.engine.prism_state.tanks = 1; p.setVolt(-5); p.player.debtTimer = 0.01 })
  await sleep(400)
  ev('tankAutoSave', await page.evaluate(() => ({ alive: window.__prism.player.alive, phase: window.__prism.engine.phase, volt: Math.round(window.__prism.player.volt), tanks: window.__prism.tanks() })))
  await shot('tank-autosave')
  // ── gentle respawn on stage 1 vs the old rule on stage 4 (play index 3) ──
  const deaths = async (i, n) => {
    await load(i)
    await page.evaluate(() => { const p = window.__prism; p.engine.world.enemies = []; p.pin(p.engine.world.spawn.x + 500, p.player.y) })
    await sleep(300)
    const out = []
    for (let k = 0; k < n; k++) {
      await page.evaluate(() => window.__prism.die()); await sleep(1600)
      out.push(await page.evaluate(() => { const s = window.__prism.snapshot(); return { phase: s.phase, x: s.player.x, volt: Math.round(s.volt), downCard: !!document.querySelector('.down-card, .continue-card, [class*="down"]') } }))
    }
    return out
  }
  ev('gentleDeaths', await deaths(0, 3))
  ev('laterDeaths', await deaths(3, 2))
  // ── progress strip: stage 1, the Gunner, the stage after it, the finale ──
  const hudClip = profile === 'phone' ? { x: 0, y: 0, width: 390, height: 120 } : profile === 'landscape' ? { x: 0, y: 0, width: 420, height: 70 } : { x: 0, y: 0, width: 560, height: 110 }
  const strip = {}
  for (const i of [0, 4, 5, 14]) {
    await load(i)
    strip[i] = await page.evaluate(() => { const pips = [...document.querySelectorAll('[class*="pip"]')].filter((e) => e.getBoundingClientRect().width > 0); return { name: window.__prism.snapshot().name, pips: pips.length, classes: pips.slice(0, 8).map((e) => e.className) } })
    await shot(`strip-${i}`, hudClip)
  }
  ev('progressStrip', strip)
  // ── result card (Gap Run cleared) ──
  await load(1)
  await page.evaluate(() => window.__prism.win()); await sleep(2500)
  ev('resultCard', await page.evaluate(() => ({ text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 300), mapIcon: [...document.querySelectorAll('img')].some((i) => /ctl-levels/.test(i.src) && i.getBoundingClientRect().width > 0) })))
  await shot('result')
  // ── the tallest door in the run, hero beside it ──
  const tall = await page.evaluate(async () => { const p = window.__prism; let best = null; for (let i = 0; i < 15; i++) { p.loadLevel(i); for (const d of p.engine.world.doors) if (!d.bside && (!best || d.h > best.h)) best = { i, id: d.id, x: d.x, y: d.y, w: d.w, h: d.h, name: p.snapshot().name } } return best })
  if (tall) { await load(tall.i); await page.evaluate((d) => { const p = window.__prism; p.engine.world.enemies = []; p.pin(d.x - 140, d.y + d.h - 40) }, tall); await sleep(1500); await shot('tall-door') }
  ev('tallestDoor', tall)
  // ── the finale's framing in this viewport (portrait was cut at the right edge in pass 7) ──
  await load(14); await sleep(1800)
  ev('finaleFrame', await page.evaluate(() => { const e = window.__prism.engine, b = e.world.boss, v = e._view; const l = (b.x - v.camX) * v.scale, r = (b.x + b.w - v.camX) * v.scale; return { bossCss: [Math.round(l), Math.round(r)], vw: innerWidth, inside: l >= 0 && r <= innerWidth } }))
  await shot('finale')
  // what is under a thumb at the right edge of the stick zone (portrait: the dash button overlaps it)
  if (touch) ev('zoneOverlap', await page.evaluate(() => { const z = document.querySelector('.stick-zone').getBoundingClientRect(), d = document.querySelector('.act.is-dash').getBoundingClientRect(); const x = Math.min(z.right, d.right) - 4, y = d.top + d.height / 2; const el = document.elementFromPoint(x, y); return { zoneRight: Math.round(z.right), dashLeft: Math.round(d.left), hitAt: [Math.round(x), Math.round(y)], hit: el?.closest('.act') ? 'dash button' : el?.closest('.stick-zone') ? 'stick zone' : el?.className } }))
  R.errs = b.errs
} finally {
  writeFileSync(`${out}/features-${profile}.json`, JSON.stringify(R, null, 1))
  await b.close(); await srv.close()
}
process.exit(0)
