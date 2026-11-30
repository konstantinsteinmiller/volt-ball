/**
 * The full portal cover set (roadmap #120), cut from three paintings of one scenario (16:9, 2:3, 1:1):
 *
 *   node scripts/art/volt/coverSet.mjs <scenario letter> [outDir]     → promotion/covers/
 *
 * `-logo` files carry the title, always along the BOTTOM: portals put their badges over the top left, as far as the middle.
 * The three sizes the game's own tools open (art/covers/*.png, the preview video's first frame) are written too.
 */
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const sharp = createRequire(join(process.env.SHARP_ROOT ?? resolve(root, '..', 'mega-droid'), 'package.json'))('sharp')
const key = process.argv[2]
if (!key) throw new Error('which scenario? a, b, c or d')
const out = resolve(root, process.argv[3] ?? join('promotion', 'covers'))
const LOGO = join(root, 'public', 'images', 'brand', 'volt-logo.webp')

// size → which painting it is cut from, which formats, and which versions ('clean', 'logo')
const BOTH = ['clean', 'logo'], LOGO_ONLY = ['logo']
const SIZES = [
  { w: 1920, h: 1080, from: 'wide', formats: ['jpg', 'webp'], versions: BOTH },
  { w: 800, h: 800, from: 'square', formats: ['jpg', 'webp'], versions: BOTH },
  { w: 1080, h: 1920, from: 'tall', formats: ['jpg'], versions: BOTH },
  { w: 800, h: 1200, from: 'tall', formats: ['webp'], versions: BOTH },
  { w: 1360, h: 850, from: 'wide', formats: ['jpg'], versions: LOGO_ONLY },
  { w: 800, h: 450, from: 'wide', formats: ['webp'], versions: LOGO_ONLY },
  { w: 400, h: 225, from: 'wide', formats: ['jpg'], versions: LOGO_ONLY },
  { w: 512, h: 512, from: 'square', formats: ['jpg'], versions: LOGO_ONLY },
  { w: 628, h: 628, from: 'square', formats: ['jpg'], versions: LOGO_ONLY },
  { w: 512, h: 384, from: 'wide', formats: ['jpg'], versions: LOGO_ONLY },
  { w: 512, h: 340, from: 'wide', formats: ['jpg'], versions: LOGO_ONLY }
]

// Per scenario: where the logo sits (share of the width it takes, and 'left' | 'center' | 'right' along the bottom), and where
// each crop is anchored (0 = left / top, 1 = right / bottom).
const LAYOUT = {
  default: {
    logo: { wide: { width: 0.42, side: 'right' }, square: { width: 0.66, side: 'center' }, tall: { width: 0.84, side: 'center' } },
    anchor: {}
  },
  // the face sits left of centre and the bugs top right: the 4:3 crop leans left so the title clears the mouth
  c: { anchor: { '512x384': [0.3, 0.5] }, logo: { wide: { width: 0.42, side: 'right' }, square: { width: 0.66, side: 'center' }, tall: { width: 0.66, side: 'left' } } }
}
const layout = { ...LAYOUT.default, ...(LAYOUT[key] ?? {}) }

const source = async (shape) => {
  for (const ext of ['png', 'jpg', 'webp']) {
    const file = join(root, 'art-sheets', 'painted', `cover-${key}-${shape}.${ext}`)
    try {
      const m = await sharp(file).metadata()
      // a painting can come back with a thin frame or a watermark at the very edge: 1.5 % is trimmed off every side
      const dx = Math.round(m.width * 0.015), dy = Math.round(m.height * 0.015)
      return { buf: await sharp(file).extract({ left: dx, top: dy, width: m.width - 2 * dx, height: m.height - 2 * dy }).png().toBuffer(), w: m.width - 2 * dx, h: m.height - 2 * dy }
    } catch { /* next extension */ }
  }
  throw new Error(`no painting cover-${key}-${shape} in art-sheets/painted`)
}

/** Cover-fit crop of the painting at the anchor, resized to the target and sharpened for what the upscale softens. */
const cut = async (src, w, h, anchor = [0.5, 0.5]) => {
  const scale = Math.max(w / src.w, h / src.h)
  const cw = Math.round(w / scale), ch = Math.round(h / scale)
  let img = sharp(src.buf).extract({ left: Math.round((src.w - cw) * anchor[0]), top: Math.round((src.h - ch) * anchor[1]), width: cw, height: ch })
    .resize(w, h, { kernel: 'lanczos3' })
  img = scale > 1.05 ? img.sharpen({ sigma: 1.2, m1: 1.6, m2: 2.6, y2: 20, y3: 20 }) : img.sharpen({ sigma: 0.6 })
  return img.png().toBuffer()
}

const withLogo = async (art, w, h, shape) => {
  const place = layout.logo[shape]
  let logo = await sharp(LOGO).resize({ width: Math.round(w * place.width) }).png().toBuffer()
  let m = await sharp(logo).metadata()
  const maxH = Math.round(h * 0.34)
  if (m.height > maxH) { logo = await sharp(LOGO).resize({ height: maxH }).png().toBuffer(); m = await sharp(logo).metadata() }
  const pad = Math.round(Math.min(w, h) * 0.025)
  const left = place.side === 'right' ? w - m.width - pad : place.side === 'left' ? pad : Math.round((w - m.width) / 2)
  return sharp(art).composite([{ input: logo, left, top: h - m.height - pad }]).png().toBuffer()
}

const save = (buf, file) => {
  const img = sharp(buf)
  if (file.endsWith('.jpg')) return img.jpeg({ quality: 92, chromaSubsampling: '4:4:4', mozjpeg: true }).toFile(file)
  if (file.endsWith('.webp')) return img.webp({ quality: 92, smartSubsample: true }).toFile(file)
  return img.png({ compressionLevel: 9 }).toFile(file)
}

mkdirSync(out, { recursive: true })
const sources = { wide: await source('wide'), square: await source('square'), tall: await source('tall') }
let n = 0
for (const s of SIZES) {
  const art = await cut(sources[s.from], s.w, s.h, layout.anchor[`${s.w}x${s.h}`])
  for (const version of s.versions) {
    const img = version === 'logo' ? await withLogo(art, s.w, s.h, s.from) : art
    for (const f of s.formats) { await save(img, join(out, `volt-ball-${s.w}x${s.h}${version === 'logo' ? '-logo' : ''}.${f}`)); n++ }
  }
}
// the game's own copies: the listing set and the preview video's opening frame (with the title)
if (!process.argv[3]) {
  const art = join(root, 'art', 'covers')
  mkdirSync(art, { recursive: true })
  for (const [w, h, shape] of [[1920, 1080, 'wide'], [800, 800, 'square'], [800, 1200, 'tall'], [1080, 1920, 'tall']]) {
    await save(await withLogo(await cut(sources[shape], w, h, layout.anchor[`${w}x${h}`]), w, h, shape), join(art, `volt-ball-${w}x${h}.png`))
  }
}
console.log(`${n} files in ${out}`)
