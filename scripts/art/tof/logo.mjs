#!/usr/bin/env node
/**
 * Volt Flicker logo (#Logo-1): two painted concepts, magenta-keyed, text-only prompts (this Gemini account refuses attachments).
 *
 *   paint [--only a,b] [--force]    drive the Art Desk's Gemini window (one generation per version); skips what already exists
 *   prompts                         write the prompts to art-sheets/logo/tof/PROMPTS.md
 *   status
 *
 * Then: python scripts/art/tof/logo-cut.py   (key out the magenta, spell-check by eye, compose, export, flat fallback)
 * Run: node scripts/art/tof/logo.mjs <cmd>
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const WORK = join(ROOT, 'art-sheets', 'logo', 'tof')
const PAINTED = join(WORK, 'painted')
mkdirSync(PAINTED, { recursive: true })

const args = process.argv.slice(2)
const cmd = args[0]
const flag = (n) => args.includes(`--${n}`)
const opt = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null }
const only = opt('only')?.split(',')

const STYLE = `STYLE: a hand-painted logo for a casual mobile/web dice-duel game set in ancient Egypt, in the SAME look as the game's own UI art: chunky, glossy, warm, readable at a glance. Thick warm dark-brown outlines, soft top-left lighting, a glossy gold with cream highlights, deep lapis blue, bright turquoise and ivory cream. Egyptian monumental feel (flared stone capitals, carved-and-inlaid gold and lapis), but every letter must stay big, clear and instantly readable by a ten-year-old: NO illegible fantasy script, NO hieroglyph strings, NO tiny ornament noise. The title is exactly the words VOLT FLICKER and nothing else: spell it letter by letter T-R-I-A-L-S, O-F, F-A-I-T-H. No tagline, no other text, no numbers, no watermark.`
const BG = `BACKGROUND: one flat pure magenta (#FF00FF) colour everywhere outside the logo, NO gradient, NO glow, NO shadow, NO floor, NO texture on the magenta, and NO magenta or pink inside the logo itself. Leave a generous empty magenta margin all around the logo. The logo is centred. Flat front view, no perspective, no rotation.`

export const VERSIONS = {
  a: {
    name: 'A: stacked stone-and-gold lockup',
    prompt: `${STYLE}

VERSION A, THE STACKED LOCKUP, in three lines, centred:
TOP: a compact winged sun disc: a golden disc with a small dark-red ankh in its centre and a fan of blue-and-gold wing feathers spreading to both sides (wings low and wide, they must not touch the words).
LINE 1, the largest: TRIALS in huge carved golden-sandstone capitals with flared slab serifs and sharp triangular terminals, each letter with a thick dark-brown outline, a cream top-light bevel and a deep lapis-blue inlay line running inside the letter face.
LINE 2, small: the word OF inside a turquoise diamond (lozenge) with a gold edge, centred between the two big words.
LINE 3, as large as line 1: FAITH in the same carved golden capitals, but with the letter faces in lapis blue with a gold bevel, so the two big words are a gold/blue pair.
Behind all three lines sits a dark lapis-blue rounded cartouche plate with a braided gold rope border, a little wider than the words, giving the logo a solid silhouette that reads on any background.
${BG}`
  },
  b: {
    name: 'B: horizontal die-emblem banner',
    prompt: `${STYLE}

VERSION B, THE HORIZONTAL EMBLEM BANNER, one wide lockup, centred:
LEFT: a round emblem: a gold ring with a small row of lapis jewels, and in front of it one ivory-cream stone die tilted three-quarter view. The die has NO PIPS AT ALL: its three visible faces carry three DIFFERENT painted game symbols, a red double-bladed AXE on the front face, a blue knight HELM on the top face and a teal-and-gold round SHIELD on the right face, each clean and dark-outlined. A golden ankh stands behind the die, rising above it.
RIGHT: a papyrus-cream banner with gold rope ends and thin gold edges, slightly curled at both ends. On the banner, two lines of letters in a bold carved-stone Egyptian capital style with flared serifs: TRIALS OF on the small top line, FAITH on the large bottom line twice the height. The letters are deep lapis blue with a thick dark-brown outline and a gold bevel highlight, and the word FAITH has a small golden sun disc as the dot-less crown above the I.
The emblem and the banner overlap slightly so it is ONE logo.
${BG}`
  }
}

const readJson = (f, d) => { try { return JSON.parse(readFileSync(f, 'utf-8')) } catch { return d } }
const masterFile = (id) => ['png', 'jpg', 'webp'].map((e) => join(PAINTED, `${id}.${e}`)).find(existsSync)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const usagePath = () => join(homedir(), '.art-desk', 'usage.json')
const today = () => new Date().toISOString().slice(0, 10)
const usedToday = () => (readJson(usagePath(), {})[today()] ?? 0)
const countGeneration = () => { const u = readJson(usagePath(), {}); u[today()] = (u[today()] ?? 0) + 1; writeFileSync(usagePath(), JSON.stringify(u, null, 2)) }

const prompts = () => {
  const parts = ['# Volt Flicker: logo prompts (#Logo-1)', '', 'Text-only. Generated by `scripts/art/tof/logo.mjs prompts`.', '']
  for (const [id, v] of Object.entries(VERSIONS)) parts.push(`## ${id}: ${v.name}`, '', '```text', v.prompt, '```', '')
  writeFileSync(join(WORK, 'PROMPTS.md'), parts.join('\n'))
  console.log('wrote art-sheets/logo/tof/PROMPTS.md')
}

const paint = async () => {
  const { loadConfig } = await import(pathToFileURL(join(ROOT, 'scripts/art/art-desk/config.mjs')).href)
  const { Gemini } = await import(pathToFileURL(join(ROOT, 'scripts/art/art-desk/gemini.mjs')).href)
  const cfg = loadConfig(ROOT)
  const log = (m, level) => console.log(`${level === 'err' ? '  ! ' : '  . '}${m}`)
  const gem = new Gemini({ root: ROOT, ...cfg.gemini, log })
  const weLaunched = !(await gem.livePort())
  const todo = Object.keys(VERSIONS).filter((id) => (!only || only.includes(id)) && (flag('force') || !masterFile(id)))
  console.log(`${todo.length} logo(s) to paint: ${todo.join(', ')}`)
  const ref = join(ROOT, 'public/images/brand/tof-logo.png')
  process.env.ART_DESK_NO_REF = 'texture'
  try {
    for (const id of todo) {
      if (usedToday() >= cfg.gemini.dailyCap) { console.log(`daily cap ${cfg.gemini.dailyCap} reached`); break }
      try {
        console.log(`\n[${id}] painting`)
        const { bytes } = await gem.paint({ refFile: ref, prompt: VERSIONS[id].prompt, timeoutMs: cfg.gemini.timeoutSeconds * 1000, onPhase: (p, quiet) => { if (!quiet) log(p) } })
        countGeneration()
        const ext = bytes[0] === 0x89 ? 'png' : bytes[0] === 0xff ? 'jpg' : 'webp'
        const old = masterFile(id)
        if (old) copyFileSync(old, join(PAINTED, `${id}.prev-${Date.now()}.${old.split('.').pop()}`))
        writeFileSync(join(PAINTED, `${id}.${ext}`), bytes)
        console.log(`  saved ${id}.${ext}`)
      } catch (e) {
        if (e.counted) countGeneration()
        console.log(`  ${e.code ?? 'ERROR'}: ${String(e.message).slice(0, 300)}`)
        if (['QUOTA', 'SIGNED_OUT', 'CONSENT', 'BROWSER'].includes(e.code)) { console.log('stopping: needs the owner'); return }
      }
      await sleep((cfg.gemini.gapSeconds + Math.random() * cfg.gemini.jitterSeconds) * 1000)
    }
  } finally {
    if (weLaunched && !flag('keep-window')) await gem.closeWindow().catch(() => {})
  }
}

const status = () => { for (const id of Object.keys(VERSIONS)) console.log(id.padEnd(3), masterFile(id) ? 'PAINTED' : 'TO PAINT', VERSIONS[id].name) }

if (cmd === 'prompts') prompts()
else if (cmd === 'paint') await paint()
else if (cmd === 'status') status()
else { console.log('usage: logo.mjs paint|prompts|status [--only a,b] [--force] [--keep-window]'); process.exitCode = 1 }
