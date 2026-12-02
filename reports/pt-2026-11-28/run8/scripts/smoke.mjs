import { serveDist, launch, waitPlayable, sleep } from './lib.mjs'
const S = 'C:/Users/konst/AppData/Local/Temp/claude/cf52bb9cee2150a1/69de19d4-83e4-4d28-ad03-940418b113e9/scratchpad'
const srv = await serveDist(S + '/new-dist')
const b = await launch(process.argv[2] || 'landscape')
try {
  const t0 = Date.now()
  await b.page.goto(srv.url)
  console.log('title', await b.page.title())
  await waitPlayable(b.page); console.log('playable', Date.now() - t0)
  await sleep(4000)
  console.log(JSON.stringify(await b.page.evaluate(() => ({ snap: window.__prism.snapshot(), held: window.__prism.engine.held, hidden: window.__prism.engine.heroHidden, flyby: window.__prism.engine.flyby, text: document.body.innerText.slice(0, 600), zone: document.querySelector('.stick-zone')?.getBoundingClientRect(), stick: document.querySelector('.stick')?.getBoundingClientRect(), acts: [...document.querySelectorAll('.act')].map((e) => [e.className, JSON.stringify(e.getBoundingClientRect())]) }))))
  await b.page.screenshot({ path: S + '/smoke.png' })
  console.log(b.errs.slice(0, 5))
} finally { await b.close(); await srv.close() }
