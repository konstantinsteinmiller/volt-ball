// Merge the Volt Ball UI strings (volt-strings.mjs) into every shipped
// locale under src/i18n/locales/, and drop the predecessor's game namespaces.
//
//   node scripts/i18n/merge-volt.mjs          write
//   node scripts/i18n/merge-volt.mjs --check  only report, exit 1 if a file would change
//
// Idempotent: an existing `volt` / `ui` block and `cancel` key are replaced.
// The parser is a small string-aware brace scanner, enough for the locale
// files' shape (single-quoted keys, double-quoted values, `{n}` placeholders
// inside values).
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { KEYS, FIXED, ALIAS, T, WEAPON } from './volt-strings.mjs'

const DIR = join(dirname(fileURLToPath(import.meta.url)), '../../src/i18n/locales')
const DROP = ['tof', 'prologue', 'volt', 'ui'] // predecessor namespaces + our own (re-inserted fresh)
const check = process.argv.includes('--check')

// ── validate the table ──
for (const [lang, row] of Object.entries(T)) {
  if (row.length !== KEYS.length) throw new Error(`${lang}: ${row.length} values for ${KEYS.length} keys`)
  const debt = row[KEYS.indexOf('hud.debt')]
  if (!debt.includes('{n}')) throw new Error(`${lang}: hud.debt lost its {n} placeholder`)
}

/** Index just past the value that starts at `i` (a `{…}` block or a "…" string). */
const skipValue = (s, i) => {
  if (s[i] === '"' || s[i] === "'") {
    const q = s[i]
    for (let j = i + 1; j < s.length; j++) { if (s[j] === '\\') j++; else if (s[j] === q) return j + 1 }
    throw new Error('unterminated string')
  }
  if (s[i] !== '{') throw new Error(`expected value at ${i}`)
  let depth = 0
  for (let j = i; j < s.length; j++) {
    const c = s[j]
    if (c === '"' || c === "'") { j = skipValue(s, j) - 1; continue }
    if (c === '/' && s[j + 1] === '/') { j = s.indexOf('\n', j); continue }
    if (c === '{') depth++
    else if (c === '}') { depth--; if (depth === 0) return j + 1 }
  }
  throw new Error('unbalanced braces')
}

/** Remove a top-level `'name': <value>,` entry (two-space indented). */
const dropEntry = (s, name) => {
  const re = new RegExp(`\\n  '${name}': `)
  const m = re.exec(s)
  if (!m) return s
  const start = m.index
  let end = skipValue(s, m.index + m[0].length)
  if (s[end] === ',') end++
  return s.slice(0, start) + s.slice(end)
}

const q = (v) => JSON.stringify(v)
const nest = (lang) => {
  const row = T[lang]
  const flat = {}
  KEYS.forEach((k, i) => { flat[k] = row[i] })
  for (const [k, v] of Object.entries(FIXED)) flat[k] = v
  ;['buster', 'mortar', 'feather', 'coil'].forEach((id, i) => { if (WEAPON[lang]) flat[`weapon.${id}`] = WEAPON[lang][i] })
  for (const [k, src] of Object.entries(ALIAS)) flat[k] = flat[src]
  const tree = {}
  for (const [k, v] of Object.entries(flat)) {
    const parts = k.split('.')
    let node = tree
    for (const p of parts.slice(0, -1)) node = node[p] ??= {}
    node[parts.at(-1)] = v
  }
  return tree
}
const render = (obj, indent) => {
  const pad = ' '.repeat(indent)
  const keys = Object.keys(obj).sort((a, b) => (/^\d+$/.test(a) && /^\d+$/.test(b) ? a - b : 0))
  return '{\n' + keys.map((k) => `${pad}  '${k}': ${typeof obj[k] === 'object' ? render(obj[k], indent + 2) : q(obj[k])}`).join(',\n') + `\n${pad}}`
}

let changed = 0
for (const file of readdirSync(DIR).filter((f) => f.endsWith('.ts'))) {
  const lang = file.replace(/\.ts$/, '')
  if (!T[lang]) throw new Error(`no Volt strings for locale ${lang}`)
  const path = join(DIR, file)
  const before = readFileSync(path, 'utf8')
  let s = before
  for (const name of DROP) s = dropEntry(s, name)
  s = dropEntry(s, 'cancel')
  const tree = nest(lang)
  const ui = tree.ui; delete tree.ui
  const cancel = tree.cancel; delete tree.cancel
  // insert right after the opening `export default {`
  const open = s.indexOf('export default {')
  if (open < 0) throw new Error(`${file}: no export default`)
  const at = open + 'export default {'.length
  s = s.slice(0, at) + `\n  'volt': ${render(tree, 2)},\n  'ui': ${render(ui, 2)},\n  'cancel': ${q(cancel)},` + s.slice(at)
  s = s.replace(/'gameName': "[^"]*"/, `'gameName': "Volt Ball"`)
  s = s.replace(/,(\s*\n\})/, '$1') // no trailing comma before the closing brace
  if (s !== before) {
    changed++
    if (!check) writeFileSync(path, s)
  }
}
console.log(`${check ? 'would change' : 'changed'} ${changed} locale file(s)`)
if (check && changed) process.exit(1)
