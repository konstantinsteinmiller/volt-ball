// hot-path measure: bytes, requests and time until the loader clears, on a throttled net + CPU
import { launch, sleep } from './h.mjs'
const url = process.argv[2], runs = +(process.argv[3] || 2), seed = process.argv[4]
for (let k = 0; k < runs; k++) {
  const b = await launch({ url: 'about:blank', wait: false })
  await b.send('Network.enable')
  await b.send('Network.setCacheDisabled', { cacheDisabled: true })
  await b.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: 500_000, uploadThroughput: 250_000 })
  await b.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  const src = `(() => { ${seed ? `localStorage.setItem('volt_ball_state', ${JSON.stringify(seed)});` : ''} const m = window.__m = {}; const tick = () => { if (document.querySelector('.splash-backdrop')) m.seen = 1; if (m.seen && !m.playable && !document.querySelector('.splash-backdrop') && document.querySelector('.volt-canvas')) { m.playable = Math.round(performance.now()); m.res = performance.getEntriesByType('resource').filter(r => r.responseEnd > 0 && r.responseEnd <= performance.now()).map(r => [r.name.replace(location.origin, ''), r.transferSize || r.encodedBodySize, Math.round(r.responseEnd)]) } else setTimeout(tick, 50) }; setTimeout(tick, 0) })()`
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: src })
  await b.send('Page.navigate', { url })
  let m
  for (let i = 0; i < 300; i++) { await sleep(200); m = await b.ev('window.__m'); if (m?.playable) break }
  const res = m?.res || []
  const sum = (re) => res.filter((r) => re.test(r[0])).reduce((a, r) => a + r[1], 0)
  const n = (re) => res.filter((r) => re.test(r[0])).length
  console.log(`run ${k}: playable ${m?.playable} ms | before it: ${res.length} requests, ${(sum(/./) / 1024) | 0} KB | art ${n(/images\/art/)} (${(sum(/images\/art/) / 1024) | 0} KB) | sfx ${n(/audio/)} (${(sum(/audio/) / 1024) | 0} KB) | js ${(sum(/\.js/) / 1024) | 0} KB`)
  // pop-in check: anything the engine asked for and has not got, 300 ms after the loader cleared
  await sleep(300)
  console.log('   after:', await b.ev(`JSON.stringify(window.__art?.status?.() ?? null)`), JSON.stringify(b.logs.slice(0, 3)))
  b.close()
}
process.exit(0)
