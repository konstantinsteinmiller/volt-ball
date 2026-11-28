// boot a built bundle: does the loader clear, does play start, anything missing or thrown?
import { launch, sleep } from './h.mjs'
const b = await launch({ url: 'about:blank', wait: false })
await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const m = window.__m = {}; const tick = () => { if (document.querySelector('.splash-backdrop')) m.seen = 1; if (!m.fade && document.querySelector('.splash-backdrop--out')) { m.fade = Math.round(performance.now()); window.__art?.clearMisses?.() } if (m.seen && !m.gone && !document.querySelector('.splash-backdrop')) m.gone = Math.round(performance.now()); if (!m.gone) setTimeout(tick, 30) }; setTimeout(tick, 0) })()` })
await b.send('Page.navigate', { url: process.argv[2] })
let m; for (let i = 0; i < 150; i++) { await sleep(200); m = await b.ev('window.__m'); if (m?.gone) break }
await sleep(2500)
console.log(JSON.stringify({ gone: m?.gone, art: await b.ev('window.__art?.status?.() ?? null'), held: await b.ev('window.__prism?.engine?.held ?? "n/a"'), time: await b.ev('window.__prism?.engine?.time ?? -1'), bootArtRequested: await b.ev(`performance.getEntriesByType('resource').some(r => /bootArt/.test(r.name))`), canvas: await b.ev(`!!document.querySelector('.volt-canvas')`) }))
console.log('errors', JSON.stringify(b.logs.slice(0, 6)))
await b.shot('smoke-' + (process.argv[3] || 'x'))
b.close(); process.exit(0)
