// Append one key to KEYS and a value to every language row of volt-strings.mjs (keeps formatting).
import { readFileSync, writeFileSync } from 'node:fs'
const [file, key, json] = process.argv.slice(2)
const vals = JSON.parse(readFileSync(json, 'utf8'))
let s = readFileSync(file, 'utf8')
const ki = s.indexOf('export const KEYS = [')
const kend = s.indexOf('\n]', ki)
s = s.slice(0, kend) + `,\n  '${key}'` + s.slice(kend)
const ti = s.indexOf('export const T = {')
const re = /\n  ('?[a-zA-Z-]+'?): \[/g
re.lastIndex = ti
const parts = []
let m
while ((m = re.exec(s))) parts.push({ lang: m[1].replace(/'/g, ''), open: m.index + m[0].length })
const BS = String.fromCharCode(92)
let out = s.slice(0, ti), last = ti
for (const p of parts) {
  let j = p.open, depth = 1
  while (depth) {
    const c = s[j]
    if (c === "'" || c === '"' || c === '`') { j++; while (s[j] !== c) { if (s[j] === BS) j++; j++ } }
    else if (c === '[') depth++
    else if (c === ']') depth--
    j++
  }
  const close = j - 1
  const v = vals[p.lang]
  if (v == null) throw new Error('missing ' + p.lang)
  out += s.slice(last, close).replace(/\s*$/, '') + ", '" + v.split("'").join(BS + "'") + "'\n  "
  last = close
}
out += s.slice(last)
writeFileSync(file, out)
console.log('rows', parts.length)
