// print the save blob of a player on stage N (1-based), for hot.mjs's third argument
//   VB_URL=<dev server> node tools/perf/startup/seed.mjs 10
import { launch, sleep } from './h.mjs'
const n = +(process.argv[2] || 10)
const b = await launch({})
await b.ev(`__prism.tut.retire(); __prism.engine.tips.retire(); const s = __prism.engine.prism_state; s.currentLevel = ${n - 1}; s.unlockedCount = 12; s.tanks = 1; __prism.engine._save()`)
await sleep(2500)
console.log(await b.ev(`localStorage.getItem('volt_ball_state')`))
b.close(); process.exit(0)
