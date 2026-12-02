// run8: one overview sheet per viewport of the 15 all-stage screenshots (downscaled, so the sheet itself is not a sharpness sample:
// the originals were probed before they were reduced). node sheet.mjs <shotsDir> <out.png> <profile> <cols>
import { launch } from './lib.mjs'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
const [dir, out, profile, cols = '5'] = process.argv.slice(2)
const files = readdirSync(dir).filter((f) => f.startsWith(`st-${profile}-`) && f.endsWith('.png')).sort()
const rows = JSON.parse(readFileSync(join(dir, `allstages-${profile}.json`), 'utf8'))
const cellW = profile === 'phone' ? 180 : profile === 'landscape' ? 380 : 380
const html = `<html><body style="margin:0;background:#14161b;font:12px system-ui;color:#ecebe6"><div style="display:grid;grid-template-columns:repeat(${cols},${cellW}px);gap:6px;padding:6px">${files.map((f, i) => `<div><img style="width:${cellW}px;display:block;border-radius:4px" src="data:image/png;base64,${readFileSync(join(dir, f)).toString('base64')}"><div>${i + 1}. ${rows[i]?.name ?? ''}</div></div>`).join('')}</div></body></html>`
const b = await launch('desktop')
try {
  await b.page.setViewportSize({ width: (cellW + 6) * +cols + 6, height: 400 })
  await b.page.setContent(html, { waitUntil: 'load' })
  await b.page.screenshot({ path: out, fullPage: true })
  console.log('wrote', out, files.length)
} finally { await b.close() }
process.exit(0)
