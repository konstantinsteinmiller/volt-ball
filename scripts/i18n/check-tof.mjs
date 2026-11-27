// The translators' gate for one language: scripts/i18n/out/<code>.json against scripts/i18n/tof-source.json.
//   node scripts/i18n/check-tof.mjs <code> [--same]
// Checks: same key set, every {placeholder} identical, no bare "|" or "@" (vue-i18n syntax), nothing empty, the language's
// script is present (non-Latin), and with --same lists the values still identical to English.
import { readFileSync, existsSync } from 'node:fs'

const delta = process.argv.includes('--delta')
const code = process.argv[2]
if (!code) {
  console.error('usage: check-tof.mjs <code> [--same]')
  process.exit(2)
}
const dir = new URL('.', import.meta.url)
const src = JSON.parse(readFileSync(new URL(delta ? 'tof-delta.json' : 'tof-source.json', dir), 'utf8'))
const file = new URL(`out/${code}${delta ? '.delta' : ''}.json`, dir)
if (!existsSync(file)) {
  console.error('missing', file.pathname)
  process.exit(1)
}
const out = JSON.parse(readFileSync(file, 'utf8'))

const LITERAL = /\{\s*'(?:[^'\\]|\\.)*'\s*\}/g
const strip = (s) => s.replace(LITERAL, '')
const ph = (s) => [...strip(s).matchAll(/\{\s*([A-Za-z0-9_]+)\s*\}/g)].map((m) => m[1]).sort().join(',')

const SCRIPT = {
  el: /\p{Script=Greek}/u, ru: /\p{Script=Cyrillic}/u, uk: /\p{Script=Cyrillic}/u, bg: /\p{Script=Cyrillic}/u, kk: /\p{Script=Cyrillic}/u,
  ar: /\p{Script=Arabic}/u, hi: /\p{Script=Devanagari}/u, th: /\p{Script=Thai}/u, ja: /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u,
  ko: /[\p{Script=Hangul}\p{Script=Han}]/u, zh: /\p{Script=Han}/u, 'zh-TW': /\p{Script=Han}/u
}

const errors = []
for (const k of Object.keys(src)) if (!(k in out)) errors.push(`missing key ${k}`)
for (const k of Object.keys(out)) if (!(k in src)) errors.push(`extra key ${k}`)
let same = 0
const sameList = []
for (const [k, en] of Object.entries(src)) {
  const v = out[k]
  if (v === undefined) continue
  if (typeof v !== 'string' || !v.trim()) {
    errors.push(`empty or non-string ${k}`)
    continue
  }
  if (ph(en) !== ph(v)) errors.push(`placeholders differ in ${k}: ${ph(en)} vs ${ph(v)}`)
  const s = strip(v)
  if (/\|/.test(s)) errors.push(`bare "|" in ${k}`)
  if (/@/.test(s)) errors.push(`bare "@" in ${k}`)
  if (v === en && /\p{L}/u.test(strip(en).replace(/\{[^}]*\}/g, ''))) {
    same++
    sameList.push(k)
  }
}
const re = SCRIPT[code]
if (re && !delta) {
  const withScript = Object.values(out).filter((v) => re.test(v)).length
  if (withScript < Object.keys(src).length * 0.8) errors.push(`only ${withScript} values contain the ${code} script`)
}
if (process.argv.includes('--same')) console.log(`identical to English (${same}):`, sameList.join(', '))
if (errors.length) {
  console.error(errors.slice(0, 40).join('\n'))
  console.error(`${errors.length} problem(s)`)
  process.exit(1)
}
console.log(`${code}: OK (${Object.keys(out).length} keys, ${same} identical to English)`)
