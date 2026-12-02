// run8 load time: previous pass's build (580b9f4) vs the current tree, production builds on static servers, private headless
// Chrome (fresh profile = fresh save, empty cache), muted, alternating. node load8.mjs <oldDist> <newDist> <out.json> [--runs 6] [--slowruns 3]
// playable = debug API + game canvas + no splash; hero = the spawn hold over (hero drawn, world moving).
// Also counted: painted images (/images/) and bytes fetched before playable — the first-load set.
import { serveDist, launch, waitPlayable } from './lib.mjs'
import { writeFileSync } from 'node:fs'
const a = process.argv.slice(2); const val = (n, d) => (a.includes(`--${n}`) ? a[a.indexOf(`--${n}`) + 1] : d)
const [oldDist, newDist, OUT] = a
const runs = +val('runs', 6), slowRuns = +val('slowruns', 3)
const srv = { old: await serveDist(oldDist), new: await serveDist(newDist) }
const results = []
async function one(build, slow) {
  const b = await launch('desktop', slow ? { cpu: 4, net: 500 * 1024 } : {})
  try {
    const { page } = b
    const req = []; let playableAt = 0
    page.on('response', (r) => { const u = r.url(); if (/\/images\//.test(u)) req.push({ t: Date.now(), u: u.split('/images/')[1], len: +(r.headers()['content-length'] || 0) }) })
    const t0 = Date.now()
    await page.goto(srv[build].url, { waitUntil: 'commit' })
    await waitPlayable(page)
    playableAt = Date.now()
    await page.waitForFunction(() => !window.__prism.engine.heroHidden && !window.__prism.engine.held, null, { timeout: 60000, polling: 25 })
    const hero = Date.now() - t0
    const before = req.filter((r) => r.t <= playableAt)
    const title = await page.title()
    results.push({ build, slow, playableMs: playableAt - t0, heroMs: hero, title, imagesBeforePlayable: before.length, imageBytesBeforePlayable: before.reduce((s, r) => s + r.len, 0), errs: b.errs.slice(0, 3) })
    console.log(build, slow ? 'slow' : 'fast', 'playable', playableAt - t0, 'hero', hero, 'images', before.length, title)
  } catch (e) { console.log('FAIL', build, slow, String(e.message).slice(0, 140)); results.push({ build, slow, error: String(e.message).slice(0, 140) }) }
  finally { await b.close() }
}
for (let i = 0; i < runs; i++) for (const b of (i % 2 ? ['new', 'old'] : ['old', 'new'])) await one(b, false)
for (let i = 0; i < slowRuns; i++) for (const b of (i % 2 ? ['new', 'old'] : ['old', 'new'])) await one(b, true)
writeFileSync(OUT, JSON.stringify(results, null, 1))
await srv.old.close(); await srv.new.close()
process.exit(0)
