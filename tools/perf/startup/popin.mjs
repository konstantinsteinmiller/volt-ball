// every stage as the boot stage, background loading OFF: anything drawn before it arrived is a hole in the plan
import { launch, sleep } from './h.mjs'
const b = await launch({ url: 'about:blank', wait: false })
await b.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__noBgArt = true' })
await b.send('Page.navigate', { url: 'http://127.0.0.1:5931/' })
const ready = async () => { for (let i = 0; i < 150; i++) { if (await b.ev(`!!window.__prism && !document.querySelector('.splash-backdrop')`) === true) return true; await sleep(200) } return false }
await ready()
let bad = 0
for (let i = 0; i < 12; i++) {
  await b.ev(`__prism.tut.retire(); __prism.engine.tips.retire(); const s = __prism.engine.prism_state; s.currentLevel = ${i}; s.unlockedCount = 12; s.tanks = 1; __prism.engine._save()`)
  await sleep(900)
  await b.send('Page.reload', {}); await sleep(600); await ready()
  await b.ev('__art.clearMisses()')
  await b.ev(`__prism.tut.retire(); __prism.engine.tips.retire(); __prism.skipIntro(); __prism.player.invuln = 999`)
  const w = await b.ev('__prism.world.w')
  for (let k = 0; k < 8; k++) {
    await b.ev(`(() => { const W = __prism.world, x = ${(k + 0.5) / 8} * W.w; const f = W.level.platforms.filter(p => !p.wall && p.x <= x && p.x + p.w >= x).sort((a, b) => a.y - b.y)[0]; __prism.pin(x, (f ? f.y : W.h / 2) - 50); __prism.player.volt = 100 })()`)
    await sleep(220)
  }
  await b.ev(`__prism.engine.skills && __prism.hold('beam', true)`); await sleep(1200); await b.ev(`__prism.hold('beam', false)`); await sleep(500)
  const st = await b.ev('__art.status()')
  const at = await b.ev('__prism.engine.prism_state.currentLevel')
  if (st.misses.length) bad++
  console.log(`stage ${at + 1}: loaded ${st.loaded}/${st.sprites}, pop-ins: ${st.misses.join(' ') || 'none'}`)
}
console.log('stages with pop-ins', bad, JSON.stringify(b.logs.slice(0, 5)))
b.close(); process.exit(0)
