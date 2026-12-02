// run8: the first 30 s of a fresh save, real input (keyboard on desktop, CDP touch on phones; the stick flicks to jump).
//   node first30.mjs <distDir> <outDir> <profile>      profile: desktop | phone | landscape
// Scripted "player": waits for the hero, watches the fly-by, then holds right; on a jump lesson it jumps (twice: the lesson is
// the double jump), and from then on jumps whenever it stops moving. Screenshots at the moments that matter, state every 0.5 s.
import { serveDist, launch, waitPlayable, sleep } from './lib.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
const [dist, out, profile = 'desktop'] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const srv = await serveDist(dist)
const b = await launch(profile)
const { page, cdp } = b
const touch = profile !== 'desktop'
const log = { profile, events: [], states: [], shots: [] }
const ev = (what, extra = {}) => { const e = { t: +((Date.now() - T0) / 1000).toFixed(2), what, ...extra }; log.events.push(e); console.log(profile, e.t, what, JSON.stringify(extra)) }
const shot = async (name) => { const f = `${out}/f30-${profile}-${name}.png`; await page.screenshot({ path: f }); log.shots.push(f); ev('shot ' + name) }
const st = () => page.evaluate(() => { const p = window.__prism, e = p.engine, s = p.snapshot(); return { x: s.player.x, y: s.player.y, vy: s.player.vy, onGround: s.player.onGround, volt: s.volt, phase: s.phase, level: s.level, lesson: e.tut?.render?.lesson ?? null, lphase: e.tut?.render?.phase ?? null, coach: e.tut?.render?.coach ?? null, flyby: e.flyby ? +e.flyby.t.toFixed(2) : null, held: e.held, hidden: e.heroHidden, time: s.time, stickCoaching: document.querySelector('.stick')?.dataset.coaching ?? null, stickUp: document.querySelector('.stick')?.classList.contains('is-up') ?? null } })
// touch stick: one finger, planted at C
let C = null, reach = 40
const tp = (x, y) => [{ x, y, id: 1, radiusX: 8, radiusY: 8, force: 1 }]
const stick = async (dx, dy, type = 'touchMove') => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: tp(C.x + dx * reach, C.y + dy * reach) })
let T0 = Date.now()
try {
  await page.goto(srv.url)
  if ((await page.title()) !== 'Volt Ball') throw new Error('wrong app')
  await waitPlayable(page); ev('playable')
  await shot('00-playable')
  await page.waitForFunction(() => !window.__prism.engine.heroHidden && !window.__prism.engine.held, null, { timeout: 20000, polling: 25 }); ev('hero shown')
  await sleep(600); await shot('01-hero')
  if (touch) {
    const r = await page.evaluate(() => { const s = document.querySelector('.stick').getBoundingClientRect(), z = document.querySelector('.stick-zone').getBoundingClientRect(); return { s: [s.x, s.y, s.width, s.height], z: [z.x, z.y, z.width, z.height] } })
    C = { x: r.s[0] + r.s[2] / 2, y: r.s[1] + r.s[3] / 2 }; reach = (r.s[2] / 2) * 0.62
    ev('stick', { C, reach, zone: r.z })
  }
  // the fly-by: idle until it strikes (5 s of play, then 45 % of a 4.4 s crossing)
  await page.waitForFunction(() => { const f = window.__prism.engine.flyby; return !f || f.t > 4.4 * 0.42 }, null, { timeout: 20000, polling: 25 })
  await shot('02-flyby')
  // hold right
  if (touch) { await stick(0, 0, 'touchStart'); await sleep(40); await stick(1, 0) } else await page.keyboard.down('ArrowRight')
  ev('hold right')
  let lastX = -1, still = 0, lessonsSeen = new Set(), jumps = 0
  const jump = async () => {
    jumps++
    if (touch) { await stick(0.5, -0.86); await sleep(140); await stick(1, 0); await sleep(130); await stick(0.5, -0.86); await sleep(200); await stick(1, 0) }
    else { await page.keyboard.down('Space'); await sleep(140); await page.keyboard.up('Space'); await sleep(130); await page.keyboard.down('Space'); await sleep(200); await page.keyboard.up('Space') }
  }
  const tEnd = Date.now() + 26000
  let shotLesson = false, shot15 = false
  while (Date.now() < tEnd) {
    const s = await st(); log.states.push({ t: +((Date.now() - T0) / 1000).toFixed(2), ...s })
    if (s.lesson && !lessonsSeen.has(s.lesson)) { lessonsSeen.add(s.lesson); ev('lesson ' + s.lesson, { phase: s.lphase, coach: s.coach, stickCoaching: s.stickCoaching, x: s.x }) }
    if (s.lesson && s.lphase === 'freeze' && !shotLesson) { await sleep(700); await shot('03-lesson-' + s.lesson); shotLesson = true; const s2 = await st(); ev('before input', { lesson: s2.lesson, lphase: s2.lphase }); await jump(); await sleep(150); const s3 = await st(); ev('after jump input', { lesson: s3.lesson, lphase: s3.lphase, onGround: s3.onGround, vy: s3.vy }) ; continue }
    if (s.lesson && s.lphase === 'freeze') { await jump(); continue }
    if (Math.abs(s.x - lastX) < 2 && s.onGround && !s.held) { still++; if (still >= 2) { await jump(); still = 0 } } else still = 0
    lastX = s.x
    if (!shot15 && Date.now() - T0 > 15000) { await shot('04-15s'); shot15 = true }
    await sleep(500)
  }
  await shot('05-30s')
  const s = await st(); ev('end', { x: s.x, level: s.level, volt: s.volt, jumps, lessons: [...lessonsSeen] })
  log.errs = b.errs
} finally {
  writeFileSync(`${out}/first30-${profile}.json`, JSON.stringify(log, null, 1))
  await b.close(); await srv.close()
}
process.exit(0)
