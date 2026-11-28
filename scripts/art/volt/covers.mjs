/**
 * CrazyGames covers: the painted key art (art-sheets/painted/cover-*) with the
 * game logo composited on top, at the three upload sizes.
 *
 *   node scripts/art/volt/covers.mjs   → art/covers/volt-ball-<W>x<H>.png
 *
 * The title never sits in the top-left corner: portal badges cover it there.
 */
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const sharp = createRequire(join(process.env.SHARP_ROOT ?? resolve(root, '..', 'mega-droid'), 'package.json'))('sharp')
const out = join(root, 'art', 'covers')
mkdirSync(out, { recursive: true })

const SHARPEN = { 'cover-wide': { sigma: 1.4, m1: 2.2, m2: 3, y2: 20, y3: 20 }, 'cover-tall': { sigma: 1, m1: 1.4, m2: 2.5 }, 'cover-square': { sigma: 0.6 } }

const COVERS = [
  { src: 'cover-wide', w: 1920, h: 1080, logo: { width: 800, left: 1090, top: 640 } },
  { src: 'cover-tall', w: 800, h: 1200, logo: { width: 460, left: 170, top: 22 } },
  // the square painting came with a cream frame: trimmed (portals reject borders)
  { src: 'cover-square', w: 800, h: 800, trim: 24, logo: { width: 440, left: 350, top: 552 } }
]

for (const c of COVERS) {
  let img = sharp(join(root, 'art-sheets', 'painted', `${c.src}.jpg`))
  if (c.trim) {
    const m = await img.metadata()
    img = img.extract({ left: c.trim, top: c.trim, width: m.width - 2 * c.trim, height: m.height - 2 * c.trim })
  }
  // the paintings come back smaller than the wide cover: sharpen the inked edges after the upscale
  const art = await img.resize(c.w, c.h, { fit: 'cover', kernel: 'lanczos3' }).sharpen(SHARPEN[c.src]).png().toBuffer()
  const logo = await sharp(join(root, 'public', 'images', 'brand', 'volt-logo.webp')).resize({ width: c.logo.width }).png().toBuffer()
  const file = join(out, `volt-ball-${c.w}x${c.h}.png`)
  await sharp(art).composite([{ input: logo, left: c.logo.left, top: c.logo.top }]).png({ compressionLevel: 9 }).toFile(file)
  console.log(file)
}
