#!/usr/bin/env node
// The cover comparison (roadmap #120): the four new scenarios and the cover they challenge, each with the title where it
// would sit, at full width and at the card sizes a portal shows. Writes promotion/covers/candidates/ and a contact sheet.
//   node tools/covers/compare.mjs
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const sharp = createRequire(join(process.env.SHARP_ROOT ?? resolve(root, '..', 'mega-droid'), 'package.json'))('sharp')
const out = join(root, 'promotion', 'covers', 'candidates')
mkdirSync(out, { recursive: true })
const logo = await sharp(join(root, 'public', 'images', 'brand', 'volt-logo.webp')).resize({ width: 806 }).png().toBuffer()
const lm = await sharp(logo).metadata()

// the old cover is read from the last commit, so a rerun after the new set is written still compares against it
const { execFileSync } = await import('node:child_process')
const old = execFileSync('git', ['show', `${process.env.OLD_REF ?? '88f07f9'}:art/covers/volt-ball-1920x1080.png`], { cwd: root, maxBuffer: 64e6 })

const list = [['current', old]]
for (const k of ['a', 'b', 'c', 'd']) {
  const art = await sharp(join(root, 'art-sheets', 'painted', `cover-${k}-wide.jpg`)).resize(1920, 1080, { fit: 'cover' }).sharpen({ sigma: 1.2, m1: 1.6, m2: 2.6 }).png().toBuffer()
  list.push([k, await sharp(art).composite([{ input: logo, left: 1920 - lm.width - 27, top: 1080 - lm.height - 27 }]).png().toBuffer()])
}

const rows = []
for (const [name, buf] of list) {
  await sharp(buf).resize(1280, 720).jpeg({ quality: 88 }).toFile(join(out, `${name}.jpg`))
  rows.push(await Promise.all([[480, 270], [240, 135], [120, 68]].map(async ([w, h]) => ({ w, h, buf: await sharp(buf).resize(w, h).png().toBuffer() }))))
}
const W = 480 + 240 + 120 + 40, H = rows.length * 280 + 10
await sharp({ create: { width: W, height: H, channels: 3, background: '#1b1d29' } })
  .composite(rows.flatMap((r, i) => {
    let x = 10
    return r.map((c) => { const at = { input: c.buf, left: x, top: 10 + i * 280 }; x += c.w + 10; return at })
  }))
  .jpeg({ quality: 90 }).toFile(join(out, 'cards.jpg'))
console.log(join(out, 'cards.jpg'), 'rows:', list.map((l) => l[0]).join(' '))
