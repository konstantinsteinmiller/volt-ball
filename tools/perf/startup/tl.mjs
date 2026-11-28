import { launch, sleep } from './h.mjs'
const b = await launch({ url: 'about:blank', wait: false })
await b.send('Network.enable'); await b.send('Network.setCacheDisabled', { cacheDisabled: true })
await b.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: 500_000, uploadThroughput: 250_000 })
await b.send('Emulation.setCPUThrottlingRate', { rate: 4 })
await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const m = window.__m = { long: [] }; new PerformanceObserver((l) => { for (const e of l.getEntries()) m.long.push([Math.round(e.startTime), Math.round(e.duration)]) }).observe({ type: 'longtask', buffered: true }); const t = () => Math.round(performance.now()); const tick = () => { if (!m.vue && document.querySelector('.splash-backdrop')) m.vue = t(); if (!m.canvas && document.querySelector('.volt-canvas')) m.canvas = t(); if (!m.fade && document.querySelector('.splash-backdrop--out')) { m.fade = t(); window.__art?.clearMisses?.() } if (m.vue && !m.gone && !document.querySelector('.splash-backdrop')) m.gone = t(); if (!m.gone) setTimeout(tick, 30) }; setTimeout(tick, 0) })()` })
await b.send('Page.navigate', { url: process.argv[2] })
let m; for (let i = 0; i < 200; i++) { await sleep(200); m = await b.ev('window.__m'); if (m?.gone) break }
await sleep(4000)
const res = await b.ev(`performance.getEntriesByType('resource').map(r => [r.name.replace(location.origin, '').replace(/-[\w-]{8}\./, '.'), Math.round(r.startTime), Math.round(r.responseEnd), (r.encodedBodySize / 1024) | 0])`)
console.log('marks', JSON.stringify({ vue: m.vue, canvas: m.canvas, fade: m.fade, gone: m.gone }))
console.log('long tasks', JSON.stringify(m.long))
const group = (re) => { const g = res.filter((r) => re.test(r[0])); return g.length ? `${g.length} files, ${g.reduce((a, r) => a + r[3], 0)} KB, start ${Math.min(...g.map((r) => r[1]))}, end ${Math.max(...g.map((r) => r[2]))}` : '-' }
for (const [n, re] of [['js', /\.js/], ['css', /\.css/], ['art', /images\/art\/(?!bg)/], ['bg', /art\/bg/], ['sfx', /audio\/sfx/], ['fonts', /woff/], ['other', /^(?!.*(\.js|\.css|images\/art|audio|woff))/]]) console.log(n.padEnd(6), group(re))
console.log(res.filter((r) => /\.js/.test(r[0])).map((r) => `${r[0]} ${r[1]}-${r[2]} ${r[3]}k`).join(' | '))
console.log('pop-ins after loader', JSON.stringify((await b.ev('__art.status()'))?.misses))
await b.shot('tl'); b.close(); process.exit(0)
