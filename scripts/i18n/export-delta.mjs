// Export the English `tof.*` strings that are NOT in the frozen translation source yet (keys added later) to
// scripts/i18n/tof-delta.json, and roll them into tof-source.json once translated (--accept).
//   node --import ./scripts/art/ts-resolve.mjs scripts/i18n/export-delta.mjs [--accept]
import { readFileSync, writeFileSync } from 'node:fs'
import en from '../../src/i18n/locales/en.ts'

const walk = (o, p, out = {}) => {
  for (const [k, v] of Object.entries(o)) {
    const key = p ? `${p}.${k}` : k
    if (v && typeof v === 'object') walk(v, key, out)
    else out[key] = v
  }
  return out
}
const now = walk(en.tof, 'tof')
const srcUrl = new URL('./tof-source.json', import.meta.url)
const src = JSON.parse(readFileSync(srcUrl, 'utf8'))
const delta = Object.fromEntries(Object.entries(now).filter(([k]) => !(k in src)))
if (process.argv.includes('--accept')) {
  writeFileSync(srcUrl, JSON.stringify({ ...src, ...delta }, null, 1) + '\n')
  console.log('accepted', Object.keys(delta).length, 'keys into tof-source.json')
} else {
  writeFileSync(new URL('./tof-delta.json', import.meta.url), JSON.stringify(delta, null, 1) + '\n')
  console.log(Object.keys(delta).length, 'delta strings')
}
