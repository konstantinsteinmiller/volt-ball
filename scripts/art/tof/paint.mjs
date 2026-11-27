#!/usr/bin/env node
/**
 * The Volt Flicker paint pass (art-generation-pipeline, adapted): reference sheets -> prompt -> Gemini -> cut -> drop-ins.
 *
 *   refs    [--only id,id]          render every reference sheet from the CODE DRAWING into art-sheets/tof/refs/
 *   prompts                         write art-sheets/tof/PROMPTS.md (one fenced, paste-ready block per sheet)
 *   paint   [--only id,id] [--limit n] [--force]
 *                                   drive gemini.google.com (the Art Desk window) over every sheet that still needs paint
 *   cut     [--only id,id]          cut the painted returns in art-sheets/tof/painted/ into public/images/** WebP drop-ins
 *   status                          which sheets are painted, which are stale (drawing re-cut since), which drop-ins ship
 *
 * Run through the loader hooks (the art:tof script does):
 *   node --import ./scripts/art/ts-resolve.mjs --import ./scripts/art/tof/node-stubs.mjs scripts/art/tof/paint.mjs <cmd>
 *
 * A painting is a snapshot of a drawing, and the drawing moves: the receipt records the reference hash each painting was made
 * from, `status` calls a painting STALE when the drawing changed since, and `paint` repaints those. Nothing is ever cut over
 * a painting made from an older reference without saying so.
 */
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, copyFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const WORK = join(ROOT, 'art-sheets', 'tof')
const REFS = join(WORK, 'refs')
const PAINTED = join(WORK, 'painted')
const DEBUG = join(WORK, 'debug')
const RECEIPT = join(PAINTED, '.receipt.json')
const PUBLIC = join(ROOT, 'public')
for (const d of [REFS, PAINTED, DEBUG]) mkdirSync(d, { recursive: true })

const args = process.argv.slice(2)
const cmd = args[0]
const flag = (name) => args.includes(`--${name}`)
const opt = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : null }
const only = opt('only')?.split(',')
const limit = Number(opt('limit') ?? 1e9)
// --no-ref: text-only prompts, nothing attached (this Gemini account often answers "I can't edit images" to an attachment)
const NO_REF = flag('no-ref')
if (NO_REF) process.env.ART_DESK_NO_REF = 'texture'

const sheetMod = await import(pathToFileURL(join(ROOT, 'src/game/artSheet.ts')).href)
const { SHEETS, promptFor, EMBLEM_GROUPS, GUTTER, PORTRAIT_SHEET_PX, GOD_SCHOOL } = sheetMod
const portraits = await import(pathToFileURL(join(ROOT, 'src/game/art/portraits.ts')).href)
const emblems = await import(pathToFileURL(join(ROOT, 'src/game/art/emblems.ts')).href)
let actOf = () => 1
try {
  const opp = await import(pathToFileURL(join(ROOT, 'src/game/story/opponents.ts')).href)
  actOf = (id) => opp.OPPONENT_BY_ID[id]?.act ?? 1
} catch (e) { console.warn('could not read the opponent table, acts default to 1:', e.message) }

const sheets = SHEETS.filter((s) => !only || only.includes(s.id) || only.includes(String(s.subject)))
const sha = (x) => createHash('sha1').update(x).digest('hex').slice(0, 16)
const readJson = (f, d) => { try { return JSON.parse(readFileSync(f, 'utf-8')) } catch { return d } }
const receipt = () => readJson(RECEIPT, {})
const saveReceipt = (r) => writeFileSync(RECEIPT, JSON.stringify(r, null, 2))
const SCHOOL_HEX = { strike: '#ff9a5c', ward: '#7fe0a0', trickery: '#c79bff', economy: '#ffd75a', judge: '#9fd2ff' }

// ─── reference sheets, from the drawing ─────────────────────────────────────

/** The SVG strings that make up one sheet's reference, row-major. Hashing these is the "reference revision". */
const textOnly = (s) => s.kind === 'scene' || s.kind === 'icons'
const drawingOf = (s) => {
  if (textOnly(s)) return [promptFor(s, false)]  // no drawing: the prompt text IS the revision
  if (s.kind === 'portrait') {
    return s.items.map((it) => portraits.portraitSvg(s.subject, it.key, actOf(s.subject)))
  }
  return s.subject.map((g) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" style="color:${SCHOOL_HEX[GOD_SCHOOL[g]]}">${emblems.EMBLEMS[g]}</svg>`)
}
// the drawing numbers its eye clip-paths from a module counter (ec1, ec2...): not part of the drawing, so not part of its hash
const refHash = (s) => sha(JSON.stringify([drawingOf(s).map((x) => x.replace(/ec\d+/g, 'ec')), s.width, s.height, GUTTER]))

const layoutHtml = (s) => {
  const svgs = drawingOf(s)
  // Inline, not <img src=data:svg>: the drawing relies on HTML's tolerance (a few paths repeat an attribute), which a standalone
  // SVG image refuses to parse.
  const box = (svg, x, y, w, h) => `<div style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">${svg}</div>`
  let boxes = ''
  if (s.kind === 'portrait') {
    const p = (PORTRAIT_SHEET_PX - GUTTER) / 2
    svgs.forEach((svg, i) => {
      const x = (i % 2) * (p + GUTTER), y = Math.floor(i / 2) * (p + GUTTER)
      boxes += box(svg, x, y, p, p)
    })
  } else {
    const cw = s.width / s.cols, ch = s.height / s.rows, e = Math.round(Math.min(cw, ch) * 0.7)
    svgs.forEach((svg, i) => {
      const x = (i % s.cols) * cw + (cw - e) / 2, y = Math.floor(i / s.cols) * ch + (ch - e) / 2
      boxes += box(svg, x, y, e, e)
    })
  }
  return `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#ff00ff}body{width:${s.width}px;height:${s.height}px;position:relative;overflow:hidden}div{position:absolute}svg{display:block;width:100%;height:100%}</style>${boxes}`
}

const chromePath = () => ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', `${process.env.LOCALAPPDATA ?? ''}/Google/Chrome/Application/chrome.exe`].find((p) => existsSync(p))

const renderRefs = async () => {
  const { chromium } = createRequire(join(ROOT, 'package.json'))('playwright-core')
  const browser = await chromium.launch({ executablePath: chromePath(), headless: true })
  try {
    for (const s of sheets) {
      if (textOnly(s)) continue
      const page = await browser.newPage({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: 1 })
      await page.setContent(layoutHtml(s), { waitUntil: 'load' })
      await page.screenshot({ path: join(REFS, `${s.id}.png`), clip: { x: 0, y: 0, width: s.width, height: s.height } })
      writeFileSync(join(REFS, `${s.id}.json`), JSON.stringify({ hash: refHash(s), width: s.width, height: s.height }))
      await page.close()
      console.log(`  ref ${s.id}  ${s.width}x${s.height}  ${refHash(s)}`)
    }
  } finally {
    await browser.close()
  }
}

// ─── prompts ─────────────────────────────────────────────────────────────────

const writePrompts = () => {
  const parts = ['# Volt Flicker: paint prompts', '', 'Generated by `scripts/art/tof/paint.mjs prompts` from `src/game/artSheet.ts`. Paste the reference image (art-sheets/tof/refs/<id>.png) and the block below into Gemini ("Create image"), save the PNG as art-sheets/tof/painted/<id>.png, then run the cut.', '']
  for (const s of SHEETS) {
    const t = s.items.map((i) => `${i.key} -> public/${i.target}`).join(' | ')
    parts.push(`## ${s.id}`, '', `Reference: \`art-sheets/tof/refs/${s.id}.png\` · return: \`art-sheets/tof/painted/${s.id}.png\` · ${t}`, '', '```text', promptFor(s), '```', '', `<details><summary>Text-only variant (no reference attached)</summary>`, '', '```text', promptFor(s, false), '```', '', '</details>', '')
  }
  writeFileSync(join(WORK, 'PROMPTS.md'), parts.join('\n'))
  console.log(`  wrote art-sheets/tof/PROMPTS.md  (${SHEETS.length} prompts)`)
}

// ─── cutting ─────────────────────────────────────────────────────────────────

const paintingFile = (s) => ['png', 'jpg', 'jpeg', 'webp'].map((e) => join(PAINTED, `${s.id}.${e}`)).find((f) => existsSync(f))

const cutSheet = (s) => {
  const file = paintingFile(s)
  if (!file) return { ok: false, why: 'no painting' }
  const specFile = join(DEBUG, `${s.id}.spec.json`)
  writeFileSync(specFile, JSON.stringify({
    painting: file, kind: s.kind, cols: s.cols, rows: s.rows, cut: s.cut, out: PUBLIC,
    targets: s.items.map((i) => i.target), aspect: s.aspect, keepAspect: s.keepAspect === true, quality: s.quality ?? 82, debug: s.kind === 'emblem' || s.kind === 'icons' ? DEBUG : null
  }))
  const r = spawnSync('python', [join(ROOT, 'scripts/art/tof/cut.py'), specFile], { encoding: 'utf-8' })
  process.stdout.write(r.stdout)
  if (r.status !== 0) { process.stdout.write(r.stderr); return { ok: false, why: (r.stdout.match(/REFUSED: (.*)/) ?? [])[1] ?? 'cut failed' } }
  const rec = receipt()
  const refFile = join(REFS, `${s.id}.json`)
  rec[s.id] = { ref: textOnly(s) ? refHash(s) : (readJson(refFile, {}).hash ?? null), painting: sha(readFileSync(file)), cutAt: new Date().toISOString() }
  saveReceipt(rec)
  return { ok: true }
}

// ─── status ──────────────────────────────────────────────────────────────────

const stateOf = (s) => {
  const rec = receipt()[s.id]
  const painting = paintingFile(s)
  const shipped = s.items.filter((i) => existsSync(join(PUBLIC, i.target))).length
  if (!painting) return shipped ? 'shipped-without-painting' : 'TO PAINT'
  if (!rec) return 'painted-not-cut'
  if (rec.ref !== refHash(s)) return 'STALE (the drawing changed since it was painted)'
  return shipped === s.items.length ? 'done' : 'cut-incomplete'
}

const status = () => {
  const rows = SHEETS.map((s) => ({ s, state: stateOf(s) }))
  const w = Math.max(...SHEETS.map((s) => s.id.length))
  let done = 0
  for (const { s, state } of rows) {
    if (state === 'done') done++
    const shipped = s.items.filter((i) => existsSync(join(PUBLIC, i.target))).length
    console.log(`${s.id.padEnd(w)}  ${String(shipped).padStart(1)}/${s.items.length} shipped  ${state}`)
  }
  console.log(`\n${done}/${SHEETS.length} sheets done. Scenes (act cards, journey map, table textures): see PAINT-STATUS section in the report.`)
}

// ─── gemini ──────────────────────────────────────────────────────────────────

const usagePath = () => join(homedir(), '.art-desk', 'usage.json')
const today = () => new Date().toISOString().slice(0, 10)
const usedToday = () => (readJson(usagePath(), {})[today()] ?? 0)
const countGeneration = () => { const u = readJson(usagePath(), {}); u[today()] = (u[today()] ?? 0) + 1; writeFileSync(usagePath(), JSON.stringify(u, null, 2)) }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const paint = async () => {
  const { loadConfig } = await import(pathToFileURL(join(ROOT, 'scripts/art/art-desk/config.mjs')).href)
  const { Gemini } = await import(pathToFileURL(join(ROOT, 'scripts/art/art-desk/gemini.mjs')).href)
  const cfg = loadConfig(ROOT)
  const log = (m, level) => console.log(`${level === 'err' ? '  ! ' : '  . '}${m}`)
  const gem = new Gemini({ root: ROOT, ...cfg.gemini, log })
  const todo = sheets.filter((s) => flag('force') || /^(TO PAINT|STALE)/.test(stateOf(s)))
  console.log(`${todo.length} sheet(s) to paint: ${todo.map((s) => s.id).join(', ')}`)
  let failures = 0, n = 0
  for (const s of todo) {
    if (n >= limit) break
    if (usedToday() >= cfg.gemini.dailyCap) { console.log(`daily cap ${cfg.gemini.dailyCap} reached`); break }
    const ref = join(REFS, `${s.id}.png`)
    if (!NO_REF && !textOnly(s) && !existsSync(ref)) { console.log(`no reference for ${s.id}: run refs first`); continue }
    let ok = false
    for (let attempt = 0; attempt <= cfg.gemini.retries && !ok; attempt++) {
      console.log(`\n[${s.id}] attempt ${attempt + 1}`)
      try {
        if (NO_REF || textOnly(s)) process.env.ART_DESK_NO_REF = 'texture'; else delete process.env.ART_DESK_NO_REF
        const { bytes } = await gem.paint({ refFile: ref, prompt: promptFor(s, !NO_REF && !textOnly(s)), timeoutMs: cfg.gemini.timeoutSeconds * 1000, onPhase: (p, quiet) => { if (!quiet) log(p) } })
        countGeneration()
        const ext = bytes[0] === 0x89 ? 'png' : bytes[0] === 0xff ? 'jpg' : 'webp'
        const raw = join(PAINTED, `${s.id}.${ext}`)
        // never paint over a previous return without keeping it
        if (existsSync(raw)) copyFileSync(raw, join(PAINTED, `${s.id}.prev-${Date.now()}.${ext}`))
        writeFileSync(raw, bytes)
        for (const e of ['png', 'jpg', 'webp']) if (e !== ext && existsSync(join(PAINTED, `${s.id}.${e}`))) { /* an older return in another format: keep, the newest by extension order wins below */ }
        const r = cutSheet(s)
        if (r.ok) { ok = true; failures = 0 } else console.log(`  cut refused: ${r.why}`)
      } catch (e) {
        if (e.counted) countGeneration()
        console.log(`  ${e.code ?? 'ERROR'}: ${String(e.message).slice(0, 300)}`)
        if (['QUOTA', 'SIGNED_OUT', 'CONSENT', 'BROWSER'].includes(e.code)) { console.log('stopping the queue: needs the owner'); return }
      }
      if (!ok) await sleep(8000)
    }
    n++
    if (!ok && ++failures >= cfg.gemini.maxConsecutiveFailures) { console.log('too many failures in a row, stopping'); return }
    if (n < Math.min(limit, todo.length)) {
      const gap = (cfg.gemini.gapSeconds + Math.random() * cfg.gemini.jitterSeconds) * 1000
      console.log(`  next in ${(gap / 1000).toFixed(0)} s`)
      await sleep(gap)
    }
  }
}

// ─── dispatch ────────────────────────────────────────────────────────────────

if (cmd === 'refs') { await renderRefs() }
else if (cmd === 'prompts') { writePrompts() }
else if (cmd === 'cut') {
  let bad = 0
  for (const s of sheets) { if (!paintingFile(s)) continue; console.log(`[${s.id}]`); if (!cutSheet(s).ok) bad++ }
  if (bad) process.exitCode = 2
}
else if (cmd === 'restamp') {
  // Declare "these paintings were made from the drawing as it is NOW" (only valid when you know the drawing has not moved).
  const rec = receipt()
  for (const s of sheets) if (rec[s.id]) rec[s.id].ref = refHash(s)
  saveReceipt(rec)
  console.log('  receipt restamped')
}
else if (cmd === 'status') { status() }
else if (cmd === 'paint') { await paint() }
else { console.log('usage: paint.mjs refs|prompts|paint|cut|status [--only ids] [--limit n] [--force]'); process.exitCode = 1 }
