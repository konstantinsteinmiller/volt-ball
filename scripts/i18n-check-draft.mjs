// From the i18n-user-facing-strings skill (reference: mega-droid #116, 2026-10).
// A translator agent's gate that needs NO repo write: checks a drafted locale
// file (plain `export default { … }` object literal, comments allowed) against
// the English source, wherever the draft lives (a scratchpad).
//
//   node i18n-check-draft.mjs <en.ts> <draft.ts> <code> [--forms N] [--same]
//
// Checks: valid literal, same key shape, every {placeholder} per plural form,
// the right number of plural forms, linked "@:" refs, no bare "@" or "|" (vue-
// i18n syntax), and lists values still identical to English with --same.
//
// Plural form count: the language's WHOLE-NUMBER CLDR categories (cs → 3, lv →
// 3, ar → 6, ja/zh → 1), from Intl. Override with --forms when the project
// writes a fixed count (e.g. two identical forms for zh). Positional args are
// read by skipping flags — test every flag in the brief before fanning out
// (mega-droid's first gate read `--same` as the file path; all 7 agents hit it).
import { readFileSync } from 'node:fs'

const args = process.argv.slice(2)
const flag = (name) => args.includes(name)
const formsAt = args.indexOf('--forms')
const forced = formsAt >= 0 ? Number(args[formsAt + 1]) : null
const pos = args.filter((a, i) => !a.startsWith('--') && !(formsAt >= 0 && i === formsAt + 1))
const [enPath, draftPath, code] = pos
if (!enPath || !draftPath || !code) {
  console.error('usage: i18n-check-draft.mjs <en.ts> <draft.ts> <code> [--forms N] [--same]')
  process.exit(2)
}

const load = (p) => new Function(readFileSync(p, 'utf8').replace(/^﻿/, '').replace(/export\s+default/, 'return'))()
const flat = (o, pre = '', out = {}) => {
  for (const [k, v] of Object.entries(o)) {
    const p = pre ? `${pre}.${k}` : k
    if (v && typeof v === 'object') flat(v, p, out)
    else out[p] = v
  }
  return out
}
const wholeNumberForms = (lang) => {
  try {
    const pr = new Intl.PluralRules(lang)
    const seen = new Set()
    for (let n = 0; n <= 1000; n++) seen.add(pr.select(n))
    return seen.size
  } catch {
    return 2
  }
}
const ph = (s) => (String(s).match(/\{[a-zA-Z]+\}/g) ?? []).sort()
const COUNT = ['{n}', '{count}']

const en = flat(load(enPath))
const tr = flat(load(draftPath))
const need = forced ?? wholeNumberForms(code)
const errs = []
for (const k of Object.keys(en)) if (!(k in tr)) errs.push(`missing ${k}`)
for (const k of Object.keys(tr)) if (!(k in en)) errs.push(`extra ${k}`)
const same = []
for (const [k, a] of Object.entries(en)) {
  const b = tr[k]
  if (!(k in tr)) continue
  if (typeof b !== 'string') { errs.push(`not a string ${k}`); continue }
  if (b === a && /[a-z]{3}/i.test(a)) same.push(k)
  const want = [...new Set(ph(a))]
  if (a.includes(' | ')) {
    const forms = b.split('|')
    if (forms.length !== need) errs.push(`${k}: ${forms.length} plural forms, need ${need}`)
    for (const [i, f] of forms.entries()) {
      const got = new Set(ph(f))
      const miss = want.filter((p) => !got.has(p) && !COUNT.includes(p))
      const extra = [...got].filter((p) => !want.includes(p))
      if (miss.length || extra.length) errs.push(`${k} form ${i + 1}: missing ${miss} extra ${extra}`)
    }
  } else {
    if (b.includes('|')) errs.push(`${k}: bare | (vue-i18n reads it as a plural)`)
    if (ph(a).join() !== ph(b).join()) errs.push(`${k}: placeholders ${ph(a)} vs ${ph(b)}`)
  }
  const links = (s) => (s.match(/@:[\w.]+/g) ?? []).sort().join()
  if (links(a) !== links(b)) errs.push(`${k}: linked refs differ`)
  if (!a.includes('@') && b.includes('@')) errs.push(`${k}: bare @ (escape as {'@'})`)
}
console.log(errs.length ? errs.join('\n') : `OK: keys, placeholders and ${need}-form plurals match`)
console.log(`identical to English: ${same.length} of ${Object.keys(en).length}`)
if (flag('--same')) console.log(same.join('\n'))
process.exit(errs.length ? 1 : 0)
