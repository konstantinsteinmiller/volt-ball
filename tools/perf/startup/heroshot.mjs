import { launch, sleep } from './h.mjs'
const b = await launch({ dpr: 2 })
await b.ev(`__prism.tut.retire(); __prism.engine.tips.retire(); __prism.loadLevel(0); __prism.skipIntro(); __prism.player.invuln = 999`)
await sleep(1500)
const clip = `(() => { const e = __prism.engine, v = e.computeView(), p = e.player; return { x: (p.cx - v.camX) * v.scale - 110, y: (p.cy - v.camY) * v.scale - 110, w: 220, h: 220 } })()`
const shots = [['normal', ''], ['low', '__prism.setVolt(12)'], ['over', '__prism.setVolt(140)'], ['hit', '__prism.player.hitFlash = 1; __prism.player.volt = 100']]
for (const [n, pre] of shots) {
  await b.ev(`__prism.setVolt(100); __prism.player.over = false; ${pre}`); await sleep(120)
  const c = await b.ev(clip)
  const f = await b.shot(`hero-full-${n}`)
  const { createRequire } = await import('node:module')
  const sharp = createRequire('C:/Users/konst/Documents/__p/mega-droid/package.json')('sharp')
  await sharp(f).extract({ left: Math.max(0, Math.round(c.x * 2)), top: Math.max(0, Math.round(c.y * 2)), width: 440, height: 440 }).toFile(f.replace('full-', ''))
}
console.log(JSON.stringify(b.logs.slice(0, 3))); b.close(); process.exit(0)
