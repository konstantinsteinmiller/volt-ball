// a full charge fired beside a low step: the top of the beam must fly on past it
import { launch, sleep } from './h.mjs'
const b = await launch({})
await b.ev(`__prism.tut.retire(); __prism.engine.tips.retire(); __prism.loadLevel(0); __prism.player.invuln = 999`)
await sleep(500)
await b.ev(`(() => { const w = __prism.world, p = __prism.player; p.reset(300, 640, 1); p.volt = 100; const f = w.platforms.find(q => !q.wall && q.y > 600); w.platforms.push({ x: 640, y: f.y - 70, w: 60, h: 200, wall: false }); w.enemies.forEach(e => e.alive = false); w.enemies.push({ x: 900, y: f.y - 130, w: 40, h: 40, type: 'float', x1: 900, x2: 900, baseX: 900, baseY: f.y - 130, phase: 0, hp: 10, maxHp: 10, shield: false, dir: 1, vx: 0, vy: 0, alive: true, hitFlash: 0, shootT: 0 }) })()`)
await sleep(300)
await b.ev(`__prism.hold('beam', true)`); await sleep(3000); await b.ev(`__prism.hold('beam', false)`); await sleep(60)
await b.shot('beam-rows')
console.log(await b.ev(`JSON.stringify(__prism.world.beamBlast?.rows?.map(r => Math.round(r.len)))`), JSON.stringify(b.logs.slice(0, 3)))
b.close(); process.exit(0)
