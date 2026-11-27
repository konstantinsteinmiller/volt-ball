/**
 * Side-by-side comparison crops: the same sheet region for A, B and C.
 *   node art-styles/tools/crops.mjs      (run through the worker budget)
 * Reads painted/<style>-<sheet>.(jpg|png), writes web/cmp-<name>-<style>.webp.
 */
import { existsSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const art = resolve(here, '..')
const root = process.env.PLAYWRIGHT_ROOT ?? resolve(art, '..', '..', 'mega-droid')
const sharp = createRequire(join(root, 'package.json'))('sharp')
sharp.concurrency(2)
const out = join(art, 'web')
mkdirSync(out, { recursive: true })

// [name, sheet, x0, y0, x1, y1] as fractions of the sheet
const CROPS = [
  ['cmp-player', 'player', 0, 0, 1, 0.47],
  ['cmp-enemy', 'enemies', 0, 0, 1, 0.5],
  ['cmp-boss', 'bosses-a', 0, 0, 0.5, 0.5],
  ['cmp-tiles', 'tiles', 0, 0, 1, 0.34]
]
const found = (key) => ['png', 'jpg'].map((e) => join(art, 'painted', `${key}.${e}`)).find(existsSync)

for (const k of ['A', 'B', 'C']) {
  for (const [name, sheet, x0, y0, x1, y1] of CROPS) {
    const src = found(`${k}-${sheet}`)
    if (!src) { console.log('skip', k, name); continue }
    const meta = await sharp(src).metadata()
    const left = Math.round(meta.width * x0), top = Math.round(meta.height * y0)
    const width = Math.round(meta.width * (x1 - x0)), height = Math.round(meta.height * (y1 - y0))
    const pixel = k === 'C'
    await sharp(src).extract({ left, top, width, height })
      .webp(pixel ? { nearLossless: true, quality: 90, effort: 5 } : { quality: 90, effort: 5 })
      .toFile(join(out, `${name}-${k}.webp`))
    console.log(`${name}-${k}`, width, 'x', height)
  }
  // the cover is its own comparison row
  const cov = found(`${k}-cover`)
  if (cov) {
    await sharp(cov).webp(k === 'C' ? { nearLossless: true, quality: 90, effort: 5 } : { quality: 90, effort: 5 }).toFile(join(out, `cmp-cover-${k}.webp`))
    console.log(`cmp-cover-${k}`)
  }
}
