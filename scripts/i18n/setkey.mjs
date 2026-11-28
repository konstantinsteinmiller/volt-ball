// Replace one existing key's value in every language row of volt-strings.mjs (keeps formatting).
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
const [file, key, json] = process.argv.slice(2)
const vals = JSON.parse(readFileSync(json, 'utf8'))
const m = await import(pathToFileURL(resolve(file)).href)
const i = m.KEYS.indexOf(key)
if (i < 0) throw new Error('no key ' + key)
let s = readFileSync(file, 'utf8')
const BS = String.fromCharCode(92)
const quoted = (v) => ["'" + v.split(BS).join(BS + BS).split("'").join(BS + "'") + "'", '"' + v.split(BS).join(BS + BS).split('"').join(BS + '"') + '"']
let n = 0
for (const [lang, row] of Object.entries(m.T)) {
  const next = vals[lang]
  if (next == null) throw new Error('missing ' + lang)
  const at = s.search(new RegExp("\n  '?" + lang + "'?: \\[", ''))
  if (at < 0) throw new Error('no row ' + lang)
  const old = quoted(row[i]).find((q) => s.indexOf(q, at) >= 0)
  if (!old) throw new Error('old value not found for ' + lang)
  const p = s.indexOf(old, at)
  s = s.slice(0, p) + quoted(next)[0] + s.slice(p + old.length)
  n++
}
writeFileSync(file, s)
console.log('replaced', n)
