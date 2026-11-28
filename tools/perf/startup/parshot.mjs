// parallax look: the same stage at several camera positions
import { launch, sleep } from './h.mjs'
const lv = +(process.argv[2] || 1)
const b = await launch({})
await b.ev(`__prism.tut.retire(); __prism.engine.tips.retire(); __prism.loadLevel(${lv - 1}); __prism.skipIntro(); __prism.player.invuln = 999`)
await sleep(2500)
for (const f of [0.15, 0.6]) {
  await b.ev(`(() => { const W = __prism.world, x = ${f} * W.w; const fl = W.level.platforms.filter(p => !p.wall && p.x <= x && p.x + p.w >= x).sort((a, c) => a.y - c.y)[0]; __prism.pin(x, (fl ? fl.y : W.h / 2) - 50) })()`)
  await sleep(1500); await b.shot(`par-${lv}-${f}`)
}
console.log(JSON.stringify(b.logs.slice(0, 3))); b.close(); process.exit(0)
