// run8: the touch stick's flick-jump with REAL touch input (CDP Input.dispatchTouchEvent), one or two fingers.
//   node touch.mjs <distDir> <outDir> <profile>     profile: landscape | phone
import { serveDist, launch, waitPlayable, sleep } from './lib.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
const [dist, out, profile = 'landscape'] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const srv = await serveDist(dist)
const b = await launch(profile)
const { page, cdp } = b
const R = { profile, cases: {} }
const pt = (id, x, y) => ({ x, y, id, radiusX: 8, radiusY: 8, force: 1 })
const touches = new Map()
const send = async (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...touches.values()] })
const down = async (id, x, y) => { const had = touches.size; touches.set(id, pt(id, x, y)); await send(had ? 'touchMove' : 'touchStart') }
const move = async (id, x, y) => { touches.set(id, pt(id, x, y)); await send('touchMove') }
// CDP: a touchEnd lists the points RELEASED (measured in touchrel.mjs); the others stay down
const up = async (id) => { const p = touches.get(id); touches.delete(id); if (p) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [p] }) }
const P = () => page.evaluate(() => { const e = window.__prism.engine, p = e.player, st = document.querySelector('.stick'); return { x: +p.x.toFixed(1), y: +p.y.toFixed(1), vy: Math.round(p.vy), onGround: p.onGround, airJumps: p.airJumps, volt: +p.volt.toFixed(2), up: st?.classList.contains('is-up'), held: st?.classList.contains('is-held'), near: st?.classList.contains('is-near'), lastCost: e.skills?.lastCost ?? null, shots: e.world.projectiles.filter((q) => q.from === 'player').length, blast: !!e.world.beamBlast, beamOn: document.querySelector('.act.is-beam')?.classList.contains('is-on') } })
// sample the hero every frame in the page for `ms`: the apex (lowest y) and whether it left the ground
const watch = (ms) => page.evaluate((ms) => new Promise((ok) => { const p = window.__prism.engine.player, y0 = p.y; let minY = p.y, air = false, rises = 0, lastVy = p.vy; const t0 = performance.now(); const f = () => { minY = Math.min(minY, p.y); if (!p.onGround) air = true; if (p.vy < -50 && lastVy >= -50) rises++; lastVy = p.vy; if (performance.now() - t0 < ms) requestAnimationFrame(f); else ok({ height: Math.round(y0 - minY), air, rises }) }; requestAnimationFrame(f) }), ms)
const reset = async () => { for (const id of [...touches.keys()]) await up(id); await page.evaluate(() => { const p = window.__prism; p.pin(300, 678 - 40); p.setVolt(100); p.engine.player.vx = 0 }); await sleep(700) }
try {
  await page.goto(srv.url)
  if ((await page.title()) !== 'Volt Ball') throw new Error('wrong app')
  await waitPlayable(page)
  await page.waitForFunction(() => !window.__prism.engine.heroHidden && !window.__prism.engine.held, null, { timeout: 20000 })
  await page.evaluate(() => { const p = window.__prism; p.engine.tut?.retire?.(); p.skipIntro(); p.engine.world.enemies = []; p.engine.flyby = null })
  const geo = await page.evaluate(() => { const r = (s) => { const b = document.querySelector(s)?.getBoundingClientRect(); return b ? [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)] : null }; return { zone: r('.stick-zone'), stick: r('.stick'), beam: r('.act.is-beam'), burst: r('.act.is-burst'), dash: r('.act.is-dash'), vw: innerWidth, vh: innerHeight } })
  R.geo = geo
  const C = { x: geo.stick[0] + geo.stick[2] / 2, y: geo.stick[1] + geo.stick[3] / 2 }, reach = (geo.stick[2] / 2) * 0.62
  R.reach = reach
  const at = (dx, dy) => [C.x + dx * reach, C.y + dy * reach]
  await reset()
  // a: flick up and HOLD 700 ms
  await down(1, ...at(0, 0)); await sleep(30)
  let w = watch(1100); await move(1, ...at(0, -0.4)); await move(1, ...at(0, -0.9)); const sA = await P(); await sleep(700); await move(1, ...at(0, 0)); await up(1)
  R.cases.flickHold = { ...(await w), upLit: sA.up }
  await reset()
  // b: flick up and straight back (a tap of the stick, ~70 ms)
  await down(1, ...at(0, 0)); await sleep(30)
  w = watch(1100); await move(1, ...at(0, -0.9)); await sleep(70); await move(1, ...at(0, 0)); await up(1)
  R.cases.flickTap = await w
  await reset()
  // c: double jump: up, back under the re-arm line, up again
  await down(1, ...at(0, 0)); await sleep(30)
  w = watch(1400); await move(1, ...at(0, -0.9)); await sleep(220); await move(1, ...at(0, -0.1)); await sleep(90); await move(1, ...at(0, -0.9)); await sleep(450); await move(1, ...at(0, 0)); await up(1)
  R.cases.double = await w
  await reset()
  // c2: held between the lines (0.45): no chatter, no second jump
  await down(1, ...at(0, 0)); await sleep(30)
  w = watch(1400); await move(1, ...at(0, -0.9)); await sleep(220); await move(1, ...at(0, -0.45)); await sleep(90); await move(1, ...at(0, -0.9)); await sleep(450); await move(1, ...at(0, 0)); await up(1)
  R.cases.noRearm = await w
  await reset()
  // d: pushes along the floor that drift up: 63 deg and 61 deg off vertical must not jump; 30 deg must (run + jump)
  for (const [name, dx, dy] of [['run63', 1, -0.5], ['run61', 0.87, -0.48], ['diag30', 0.5, -0.87]]) {
    const len = Math.hypot(dx, dy); await down(1, ...at(0, 0)); await sleep(30)
    w = watch(700); await move(1, ...at(dx / len, dy / len)); await sleep(500); await move(1, ...at(0, 0)); await up(1)
    R.cases[name] = { ...(await w), x: (await P()).x }
    await reset()
  }
  // e: a thumb that LANDS near the top of the zone (the base is planted lower, inside the zone): does it jump at once?
  for (const [name, x, y] of [['landTop', C.x, geo.zone[1] + 14], ['landTopMid', C.x, geo.zone[1] + 40], ['landLeftEdge', 6, C.y], ['landCentre', geo.zone[0] + geo.zone[2] * 0.5, geo.zone[1] + geo.zone[3] * 0.6]]) {
    const x0 = (await P()).x
    w = watch(600); await down(1, x, y); await sleep(450); const s = await P(); await up(1)
    R.cases[name] = { ...(await w), dx: Math.round(s.x - x0), at: [Math.round(x), Math.round(y)] }
    await reset()
  }
  // f: TWO fingers: right thumb holds the beam (charge), left thumb flicks up to jump, the beam is released mid-air
  const beamC = [geo.beam[0] + geo.beam[2] / 2, geo.beam[1] + geo.beam[3] / 2]
  const v0 = (await P()).volt
  await down(2, ...beamC); await sleep(900)
  const sCharging = await P()
  await down(1, ...at(0, 0)); await sleep(30)
  await move(1, ...at(0, -0.9)); await sleep(260)
  const sAir = await P()
  await page.screenshot({ path: `${out}/touch-${profile}-jump-charge.png` })
  await up(2) // release the shot mid-air, the stick still up
  await sleep(60)
  const sRel = await P()
  await page.screenshot({ path: `${out}/touch-${profile}-release-midair.png` })
  await sleep(200); const sAfter = await P()
  await move(1, ...at(0, 0)); await up(1)
  R.cases.twoFinger = { voltBefore: v0, charging: { beamOn: sCharging.beamOn, volt: sCharging.volt }, inAir: { onGround: sAir.onGround, up: sAir.up, beamOn: sAir.beamOn, y: sAir.y }, afterRelease: { onGround: sRel.onGround, lastCost: sRel.lastCost, blast: sRel.blast, shots: sRel.shots, volt: sRel.volt, beamOn: sRel.beamOn }, later: { volt: sAfter.volt, blast: sAfter.blast } }
  await reset()
  // g: the stick steps aside: pin the hero onto the stick's spot, read its class
  R.cases.fade = await page.evaluate(async (C) => { const p = window.__prism, e = p.engine, v = e._view; p.pin(v.camX + C.x / v.scale - 20, e.player.y); await new Promise((r) => setTimeout(r, 400)); const st = document.querySelector('.stick'); return { near: st.classList.contains('is-near'), opacity: getComputedStyle(st).opacity } }, C)
  await page.screenshot({ path: `${out}/touch-${profile}-stick-near.png` })
  R.errs = b.errs
  console.log(JSON.stringify(R, null, 1))
} finally {
  writeFileSync(`${out}/touch-${profile}.json`, JSON.stringify(R, null, 1))
  await b.close(); await srv.close()
}
process.exit(0)
