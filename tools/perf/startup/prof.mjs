import { launch, sleep } from './h.mjs'
const b = await launch({ url: 'about:blank', wait: false })
await b.send('Emulation.setCPUThrottlingRate', { rate: 4 })
await b.send('Profiler.enable'); await b.send('Profiler.setSamplingInterval', { interval: 500 }); await b.send('Profiler.start')
await b.send('Page.navigate', { url: process.argv[2] })
for (let i = 0; i < 150; i++) { await sleep(200); if (await b.ev(`!!document.querySelector('.volt-canvas') && !document.querySelector('.splash-backdrop')`) === true) break }
const { result: { profile } } = await b.send('Profiler.stop')
const byId = new Map(profile.nodes.map((n) => [n.id, n]))
const self = new Map()
for (let i = 0; i < profile.samples.length; i++) { const n = byId.get(profile.samples[i]); const f = n.callFrame; const k = `${f.functionName || '(anon)'} ${f.url.split('/').pop().replace(/-[\w-]{8}\./, '.')}:${f.lineNumber}:${f.columnNumber}`; self.set(k, (self.get(k) || 0) + (profile.timeDeltas[i] || 0)) }
console.log([...self].sort((a, b) => b[1] - a[1]).slice(0, 28).map(([k, v]) => `${(v / 1000) | 0} ms  ${k}`).join('\n'))
b.close(); process.exit(0)
