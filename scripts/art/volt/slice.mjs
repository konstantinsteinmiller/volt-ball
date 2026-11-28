/**
 * Cut the Storm Ink sprites out of their painted sheets (scripts/art/volt/sheets.mjs).
 *
 *   node scripts/art/volt/slice.mjs            # every sheet
 *   node scripts/art/volt/slice.mjs hero       # one sheet
 *   node scripts/art/volt/slice.mjs --debug    # also writes art-sheets/debug/<sheet>.png (the clusters it found)
 *
 * The sheets were painted TEXT-ONLY (this account's Gemini refuses attachments), so
 * there is no reference lattice to register against. The slicer finds the drawings:
 *   1. KEY  — a pixel whose colour is strongly magenta (red and blue high, green
 *      low) is ground; the ink fringe gets a soft alpha from how magenta it is. The
 *      key also catches the darker magenta cells one painter drew behind items.
 *   2. FIND — 8-connected foreground components; fragments (sparks, debris,
 *      an orbiting ring) merge into the cluster they sit next to.
 *   3. DROP — caption blobs: short, wide clusters of near-white letters.
 *   4. NAME — each row band's biggest clusters, left to right, get the row's ids.
 * A sheet whose row yields fewer drawings than it names FAILS loudly instead of
 * shifting every later name by one.
 */
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ART_SHEETS, OUT_DIR, MAX_H } from './sheets.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const SHARP_ROOT = process.env.SHARP_ROOT ?? resolve(root, '..', 'mega-droid')
const sharp = createRequire(join(SHARP_ROOT, 'package.json'))('sharp')
sharp.concurrency(2)

const args = process.argv.slice(2)
const debug = args.includes('--debug')
const only = args.filter((a) => !a.startsWith('--'))

/** How magenta a pixel is: 0 = not at all, 1 = the ground. */
const magentaness = (r, g, b) => {
  const lo = Math.min(r, b), hi = Math.max(r, b)
  if (hi - lo > 110) return 0          // red-only or blue-only: paint (rust orange, steel blue)
  const m = lo - g                     // how far red AND blue sit above green
  if (m < 60) return 0
  return Math.min(1, (m - 60) / 70)
}

const resolveSource = (s) => (/\.(png|jpe?g|webp)$/i.test(s) ? [s] : ['png', 'jpg', 'jpeg', 'webp'].map((e) => `${s}.${e}`)).map((f) => join(root, f)).find(existsSync)

const slice = async (sheet) => {
  const src = resolveSource(sheet.source)
  if (!src) {
    if (only.includes(sheet.id)) throw new Error(`${sheet.id}: source missing (${sheet.source})`)
    console.log(`${sheet.id}: not painted yet — skipped`)
    return {}
  }
  if (sheet.mode === 'opaque') { // a backdrop plate: copied whole, width-capped, never keyed
    const kindDir = join(root, OUT_DIR, sheet.kind)
    mkdirSync(kindDir, { recursive: true })
    const img = sharp(src)
    const m = await img.metadata()
    const w = sheet.maxW || 1920, h = Math.round(m.height * (w / m.width))
    // the painting is 1376 wide and a desktop shows it at 1920: upscale ONCE here and sharpen the inked edges, so the
    // browser never has to stretch a soft image every frame
    await img.resize(w, h, { kernel: 'lanczos3' }).sharpen({ sigma: 0.9, m1: 1.2, m2: 2.4 }).webp({ quality: 78, effort: 6 }).toFile(join(kindDir, `${sheet.name}.webp`))
    console.log(`${sheet.id}: backdrop plate ${w}x${h}`)
    return { [`${sheet.kind}/${sheet.name}`]: { w, h, faces: 'front', from: sheet.id } }
  }
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const W = info.width, H = info.height
  const alpha = new Float32Array(W * H)
  for (let i = 0; i < W * H; i++) {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2]
    alpha[i] = 1 - magentaness(r, g, b)
  }
  // ── 2. components on solid foreground ──
  const label = new Int32Array(W * H).fill(-1)
  const comps = []
  const stack = new Int32Array(W * H)
  for (let s = 0; s < W * H; s++) {
    if (alpha[s] < 0.5 || label[s] >= 0) continue
    const id = comps.length
    let sp = 0; stack[sp++] = s; label[s] = id
    let n = 0, x0 = W, y0 = H, x1 = 0, y1 = 0, bright = 0
    while (sp) {
      const p = stack[--sp]
      const x = p % W, y = (p / W) | 0
      n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y
      if (data[p * 4] > 215 && data[p * 4 + 1] > 215 && data[p * 4 + 2] > 215) bright++
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue
        const q = ny * W + nx
        if (label[q] < 0 && alpha[q] >= 0.5) { label[q] = id; stack[sp++] = q }
      }
    }
    comps.push({ id, n, x0, y0, x1, y1, bright })
  }
  const minN = W * H * 0.00004
  let parts = comps.filter((c) => c.n >= minN)
  // ── 3. captions: letters, found by geometry — a small blob is a letter when at
  // least three other small blobs sit on the same text line next to it (sparks
  // and debris never line up like that). Brightness alone missed outlined text.
  // (outlined captions fuse a whole WORD into one blob, so a word-wide blob with a
  // line-mate and some white fill counts too)
  const small = (c) => (c.y1 - c.y0) < H * 0.05 && (c.x1 - c.x0) < W * 0.16
  const cy = (c) => (c.y0 + c.y1) / 2
  const white = (c) => c.bright / c.n
  const peers = (c) => parts.filter((o) => o !== c && small(o) && Math.abs(cy(o) - cy(c)) < H * 0.012 && Math.abs(o.x0 - c.x0) < W * 0.22).length
  const isLetter = (c) => small(c) && (peers(c) >= 3 || (peers(c) >= 1 && white(c) > 0.15) || white(c) > 0.4)
  const letterSet = new Set(sheet.captions === false ? [] : parts.filter(isLetter))
  const letters = [...letterSet]
  parts = parts.filter((c) => !letterSet.has(c))
  // ── grid mode: an object belongs to the cell its centre sits in ──
  if (sheet.mode === 'grid') {
    const cols = Math.max(...sheet.rows.map((r) => r.length)), rowsN = sheet.rows.length
    const cells = new Map()
    for (const c of parts) {
      const col = Math.min(cols - 1, Math.floor(((c.x0 + c.x1) / 2 / W) * cols))
      const row = Math.min(rowsN - 1, Math.floor(((c.y0 + c.y1) / 2 / H) * rowsN))
      const key = row * cols + col
      const cell = cells.get(key)
      if (!cell) cells.set(key, { ...c, members: [c.id], row, col })
      else { cell.x0 = Math.min(cell.x0, c.x0); cell.y0 = Math.min(cell.y0, c.y0); cell.x1 = Math.max(cell.x1, c.x1); cell.y1 = Math.max(cell.y1, c.y1); cell.n += c.n; cell.members.push(c.id) }
    }
    var gridOut = {}
    sheet.rows.forEach((names, r) => names.forEach((name, i) => {
      if (!name) return
      const cell = cells.get(r * cols + i)
      if (!cell) throw new Error(`${sheet.id}: no drawing found in cell row ${r + 1}, column ${i + 1} (${name})`)
      gridOut[name] = cell
    }))
  }
  // ── 2b. merge fragments into clusters (bbox proximity) ──
  const GAP = Math.round(Math.min(W, H) * 0.008)
  const clusters = parts.map((c) => ({ ...c, members: [c.id] }))
  let merged = true
  while (merged) {
    merged = false
    for (let i = 0; i < clusters.length && !merged; i++) for (let j = i + 1; j < clusters.length && !merged; j++) {
      const a = clusters[i], b = clusters[j]
      if (a.x0 - GAP <= b.x1 && b.x0 - GAP <= a.x1 && a.y0 - GAP <= b.y1 && b.y0 - GAP <= a.y1) {
        a.x0 = Math.min(a.x0, b.x0); a.y0 = Math.min(a.y0, b.y0); a.x1 = Math.max(a.x1, b.x1); a.y1 = Math.max(a.y1, b.y1)
        a.n += b.n; a.members.push(...b.members); clusters.splice(j, 1); merged = true
      }
    }
  }
  // ── 4. name by row band ──
  const out = {}
  const rows = sheet.rows.length
  const used = new Set()
  if (sheet.mode === 'grid') { Object.assign(out, gridOut); for (const c of Object.values(gridOut)) used.add(c) }
  else for (let r = 0; r < rows; r++) {
    const band0 = (r / rows) * H, band1 = ((r + 1) / rows) * H
    const inBand = clusters.filter((c) => { const cy = (c.y0 + c.y1) / 2; return cy >= band0 && cy < band1 })
    const want = sheet.rows[r].length
    const B = sheet.orderBucket || 1
    const big = inBand.sort((a, b) => b.n - a.n).slice(0, want).sort((a, b) => (Math.floor(a.x0 / B) - Math.floor(b.x0 / B)) || (a.y0 - b.y0))
    if (big.length < want) throw new Error(`${sheet.id} row ${r + 1}: found ${big.length} drawings, the manifest names ${want} — refusing to guess`)
    sheet.rows[r].forEach((name, i) => { if (name) out[name] = big[i]; used.add(big[i]) })
  }
  // ── write each sprite: only its own cluster's pixels, soft-keyed, trimmed, capped ──
  const kindDir = join(root, OUT_DIR, sheet.kind)
  mkdirSync(kindDir, { recursive: true })
  const meta = {}
  for (const [name, c] of Object.entries(out)) {
    const mem = new Set(c.members)
    const pad = 2
    const x0 = Math.max(0, c.x0 - pad), y0 = Math.max(0, c.y0 - pad), x1 = Math.min(W - 1, c.x1 + pad), y1 = Math.min(H - 1, c.y1 + pad)
    const w = x1 - x0 + 1, h = y1 - y0 + 1
    const buf = Buffer.alloc(w * h * 4)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = (y0 + y) * W + (x0 + x), o = (y * w + x) * 4
      const own = label[p] >= 0 ? mem.has(label[p]) : null
      let a = alpha[p]
      if (own === false) a = 0                                   // a neighbour's pixel
      if (own === null) {                                         // an un-labelled fringe pixel: keep it only next to our own
        let near = false
        for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1 && !near; dx++) {
          const q = (y0 + y + dy) * W + (x0 + x + dx)
          if (q >= 0 && q < W * H && label[q] >= 0 && mem.has(label[q])) near = true
        }
        if (!near) a = 0
      }
      let r = data[p * 4], g = data[p * 4 + 1], b = data[p * 4 + 2]
      if (a < 1 && a > 0) { // de-fringe: pull the magenta cast out of a semi-keyed edge pixel
        const m = Math.min(r, b) - g
        if (m > 0) { r = Math.max(0, r - m * 0.8); b = Math.max(0, b - m * 0.8) }
      }
      // anti-pink: a painter's hot-pink glow that survived the key (capsule halos,
      // the armed trap) turns warm — the art must hold no magenta or pink at all
      if (a > 0 && r > 170 && b > 110 && g < 150 && Math.min(r, b) - g > 30) b = g + (b - g) * 0.2
      buf[o] = r; buf[o + 1] = g; buf[o + 2] = b; buf[o + 3] = Math.round(a * 255)
    }
    const scale = Math.min(1, (sheet.maxH || MAX_H) / h)
    const file = join(kindDir, `${name}.webp`)
    await sharp(buf, { raw: { width: w, height: h, channels: 4 } })
      .resize(Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale)), { kernel: 'lanczos3' })
      .webp({ quality: 88, alphaQuality: 95, effort: 5 })
      .toFile(file)
    const faces = typeof sheet.faces === 'string' ? sheet.faces : (sheet.faces?.[name] ?? 'front')
    meta[`${sheet.kind}/${name}`] = { w: Math.round(w * scale), h: Math.round(h * scale), faces, from: sheet.id }
  }
  if (debug) {
    mkdirSync(join(root, 'art-sheets', 'debug'), { recursive: true })
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${clusters.map((c) => `<rect x="${c.x0}" y="${c.y0}" width="${c.x1 - c.x0}" height="${c.y1 - c.y0}" fill="none" stroke="${used.has(c) ? '#00ff00' : '#ff8800'}" stroke-width="3"/>`).join('')}${letters.map((c) => `<rect x="${c.x0}" y="${c.y0}" width="${c.x1 - c.x0}" height="${c.y1 - c.y0}" fill="none" stroke="#00ccff" stroke-width="1"/>`).join('')}</svg>`
    await sharp(src).composite([{ input: Buffer.from(svg) }]).png().toFile(join(root, 'art-sheets', 'debug', `${sheet.id}.png`))
  }
  console.log(`${sheet.id}: ${Object.keys(out).length} sprites (${clusters.length} clusters, ${letters.length} caption blobs dropped)`)
  return meta
}

const metaFile = join(root, OUT_DIR, 'art.json')
const meta = existsSync(metaFile) ? JSON.parse(readFileSync(metaFile, 'utf8')) : {}
for (const sheet of ART_SHEETS) {
  if (only.length && !only.includes(sheet.id)) continue
  Object.assign(meta, await slice(sheet))
}
mkdirSync(join(root, OUT_DIR), { recursive: true })
writeFileSync(metaFile, JSON.stringify(meta, null, 1) + '\n')
// the engine imports the same index at build time, so it knows which sprites EXIST
// and never requests one that does not (a 404 is a broken build in a portal's QA)
writeFileSync(join(root, 'src/game/volt/art-index.json'), JSON.stringify(meta, null, 1) + '\n')
console.log(`wrote ${Object.keys(meta).length} sprites → ${OUT_DIR}/art.json (+ src/game/volt/art-index.json)`)
