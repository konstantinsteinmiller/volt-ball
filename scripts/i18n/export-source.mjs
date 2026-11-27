// Export the English `tof.*` strings as one flat JSON map: the translators' source (scripts/i18n/tof-source.json).
// usage: node --import ./scripts/art/ts-resolve.mjs scripts/i18n/export-source.mjs
import { writeFileSync } from 'node:fs'
import en from '../../src/i18n/locales/en.ts'

const out = {}
const walk = (o, p) => {
  for (const [k, v] of Object.entries(o)) {
    const key = p ? `${p}.${k}` : k
    if (v && typeof v === 'object') walk(v, key)
    else out[key] = v
  }
}
walk(en.tof, 'tof')
writeFileSync(new URL('./tof-source.json', import.meta.url), JSON.stringify(out, null, 1) + '\n')
console.log(Object.keys(out).length, 'strings,', Object.values(out).join('').length, 'chars')
