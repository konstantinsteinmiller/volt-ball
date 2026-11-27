// SUPERSEDED (2026-11-27): the shipped logo and icons are now PAINTED (Art Desk job `logo-a`,
// cut by scripts/art/volt/slice.mjs, fitted to 768x400; icons = the logo's hero ball on an inked
// slate tile). This script would overwrite them with the old code-drawn brand: run it only with
// --force.
if (!process.argv.includes('--force')) { console.error('render-brand: superseded by the painted logo; pass --force to overwrite it'); process.exit(1) }
// Render the Volt Ball brand (volt-brand.html) to the files the shell ships:
//   public/images/brand/volt-logo.webp      768×400 (splash + loading screen; drawn at ≤ 384 css px → 2× sharp)
//   public/images/brand/icon-512.png / icon-192.png   (manifest + favicon)
// System Chrome over CDP, transparent background for the logo.
//   node scripts/art/brand/render-brand.mjs
import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '../../..')
const OUT = join(ROOT, 'public/images/brand')
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'

const port = 20000 + Math.floor(Math.random() * 20000)
const profile = mkdtempSync(join(tmpdir(), 'volt-brand-'))
const chrome = spawn(CHROME, [`--remote-debugging-port=${port}`, '--headless=new', `--user-data-dir=${profile}`, '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
try {
  let list
  for (let i = 0; i < 60 && !list?.length; i++) { try { list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json() } catch { /* booting */ } await sleep(150) }
  const ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl)
  await new Promise((r) => { ws.onopen = r })
  let id = 0
  const pend = new Map()
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id) } }
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })
  await send('Page.enable')
  await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } })

  const shoot = async (mode, w, h, scale, format) => {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile: false })
    await send('Page.navigate', { url: pathToFileURL(join(HERE, 'volt-brand.html')).href + `?mode=${mode}` })
    for (let i = 0; i < 40; i++) {
      const r = await send('Runtime.evaluate', { expression: 'document.body && document.body.dataset.ready', returnByValue: true })
      if (r.result?.result?.value === '1') break
      await sleep(100)
    }
    await sleep(150)
    const shot = await send('Page.captureScreenshot', { format, quality: format === 'webp' ? 92 : undefined, clip: { x: 0, y: 0, width: w, height: h, scale: 1 } })
    return Buffer.from(shot.result.data, 'base64')
  }
  writeFileSync(join(OUT, 'volt-logo.webp'), await shoot('logo', 768, 400, 1, 'webp'))
  writeFileSync(join(OUT, 'icon-512.png'), await shoot('icon', 512, 512, 1, 'png'))
  writeFileSync(join(OUT, 'icon-192.png'), await shoot('icon', 512, 512, 0.375, 'png'))
  ws.close()
  console.log('brand → public/images/brand/{volt-logo.webp, icon-512.png, icon-192.png}')
} finally {
  chrome.kill()
  spawn('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' })
  setTimeout(() => { try { rmSync(profile, { recursive: true, force: true }) } catch { /* chrome still holding it */ } }, 800)
}
