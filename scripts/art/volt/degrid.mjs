/**
 * Clear the cell lines a painter drew on a sheet, without touching the art:
 * only DIM-MAGENTA pixels on a line are repainted (the lines are a darker shade
 * of the key colour), so a wing tip or a fist crossing a line survives.
 *
 *   node scripts/art/volt/degrid.mjs art-sheets/painted/raw/<id>.jpg art-sheets/painted/<id>.png
 */
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const sharp = createRequire(join(process.env.SHARP_ROOT ?? resolve(root, '..', 'mega-droid'), 'package.json'))('sharp')
const [src, out] = process.argv.slice(2)
const { data, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true })
const W = info.width, H = info.height, px = (x, y) => (y * W + x) * 3
const line = (i) => { const r = data[i], g = data[i + 1], b = data[i + 2]; return r > 80 && r < 236 && b > 80 && b < 236 && g < 90 && Math.abs(r - b) < 60 }
const hits = (n, at) => { let c = 0; for (let k = 0; k < n; k++) if (line(at(k))) c++; return c / n }
const cols = [], rows = []
for (let x = 0; x < W; x++) if (hits(H, (y) => px(x, y)) > 0.25) cols.push(x)
for (let y = 0; y < H; y++) if (hits(W, (x) => px(x, y)) > 0.25) rows.push(y)
// the line plus its anti-aliased shoulders: anything magenta-ish and not full key
const shoulder = (i) => data[i + 1] < 110 && data[i] > 90 && data[i + 2] > 90 && Math.abs(data[i] - data[i + 2]) < 70 && data[i] < 252
const clear = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = px(x, y); if (shoulder(i)) { data[i] = 255; data[i + 1] = 0; data[i + 2] = 255 } }
for (const x of cols) for (let d = -3; d <= 3; d++) for (let y = 0; y < H; y++) clear(x + d, y)
for (const y of rows) for (let d = -3; d <= 3; d++) for (let x = 0; x < W; x++) clear(x, y + d)
await sharp(data, { raw: { width: W, height: H, channels: 3 } }).png().toFile(out)
console.log('line columns', cols.join(','), '| line rows', rows.join(','))
