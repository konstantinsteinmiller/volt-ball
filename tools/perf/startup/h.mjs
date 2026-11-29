// shared CDP harness: private headless Chrome on a throwaway profile
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

export const OUT = join(tmpdir(), 'volt-shots')
export const URL_ = process.env.VB_URL || 'http://127.0.0.1:5931/'
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export async function launch({ w = 1280, h = 720, dpr = 1, url = URL_, lang = 'en', wait = true } = {}) {
  mkdirSync(OUT, { recursive: true })
  const port = 20000 + Math.floor(Math.random() * 20000)
  const ud = mkdtempSync(join(tmpdir(), 'vbchrome-'))
  const ch = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [`--remote-debugging-port=${port}`, '--headless=new', '--mute-audio', `--user-data-dir=${ud}`, `--window-size=${w},${h}`, `--lang=${lang}`, '--autoplay-policy=no-user-gesture-required', ...(process.env.VB_CHROME ? [process.env.VB_CHROME] : []), 'about:blank'], { stdio: 'ignore' })
  let list
  for (let i = 0; i < 60; i++) { try { list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); if (list.some((t) => t.type === 'page')) break } catch {} await sleep(200) }
  const ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl)
  await new Promise((r) => { ws.onopen = r })
  let id = 0
  const pend = new Map(), logs = []
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data)
    if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id) }
    if (d.method === 'Runtime.exceptionThrown') logs.push('EXC ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text))
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') logs.push('ERR ' + d.params.args.map((a) => a.value || a.description).join(' '))
  }
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })) })
  const ev = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (r.result?.exceptionDetails) return 'EXC:' + r.result.exceptionDetails.exception?.description
    return r.result?.result?.value
  }
  const shot = async (name) => { const d = await send('Page.captureScreenshot', { format: 'png' }); const f = join(OUT, name + '.png'); writeFileSync(f, Buffer.from(d.result.data, 'base64')); return f }
  await send('Page.enable'); await send('Runtime.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: dpr > 1 })
  if (dpr > 1) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  await send('Page.navigate', { url })
  if (wait) {
    for (let i = 0; i < 100; i++) { if (await ev('!!window.__prism')) break; await sleep(250) }
    await sleep(2500)
  }
  const close = () => { ws.close(); spawnSync('taskkill', ['/PID', String(ch.pid), '/T', '/F'], { stdio: 'ignore' }) }
  return { ev, shot, send, logs, close }
}
