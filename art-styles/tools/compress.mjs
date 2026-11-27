/**
 * painted/<style>-<sheet>.(jpg|png)  ->  web/<style>-<sheet>.webp
 * Run through the worker budget:
 *   node "$HOME/.claude/skills/worker-budget/budget.mjs" run -- node art-styles/tools/compress.mjs
 * sharp is resolved from PLAYWRIGHT_ROOT (default ../mega-droid), same as paint.mjs.
 * Pixel-art sheets (style C) are encoded near-lossless so the hard pixel edges survive.
 */
import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs'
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

let before = 0, after = 0
for (const f of readdirSync(join(art, 'painted')).filter((x) => /^[ABC]-.*\.(jpg|png)$/.test(x))) {
  const key = f.replace(/\.(jpg|png)$/, '')
  const src = join(art, 'painted', f)
  const dst = join(out, `${key}.webp`)
  const pixel = key.startsWith('C-')
  await sharp(src).webp(pixel ? { nearLossless: true, quality: 90, effort: 5 } : { quality: 90, effort: 5, smartSubsample: false }).toFile(dst)
  before += statSync(src).size
  after += statSync(dst).size
  console.log(key, (statSync(src).size / 1024).toFixed(0), 'kB ->', (statSync(dst).size / 1024).toFixed(0), 'kB')
}
console.log(`total ${(before / 1048576).toFixed(2)} MB -> ${(after / 1048576).toFixed(2)} MB`)
