// Merge scripts/i18n/out/<code>.json (+ every <code>.delta*.json) into src/i18n/locales/<code>.ts as the `tof` block. The locale module is
// loaded, its `tof` replaced (shape from en.ts, values from the translation) and the file re-serialised, so the result never depends on
// the previous formatting. A key without a translation falls back to the English text (the parity test then flags it).
//   node --import ./scripts/art/ts-resolve.mjs scripts/i18n/merge-tof.mjs [code ...]
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import en from '../../src/i18n/locales/en.ts'

const localeDir = new URL('../../src/i18n/locales/', import.meta.url)
const outDir = new URL('./out/', import.meta.url)
const codes = process.argv.slice(2).length
  ? process.argv.slice(2)
  : readdirSync(localeDir).map((f) => f.replace(/\.ts$/, '')).filter((c) => c !== 'en')

const key = (k) => (/^[A-Za-z_$][\w$]*$/.test(k) ? `'${k}'` : `'${k.replace(/'/g, "\\'")}'`)
const ser = (v, ind) =>
  typeof v === 'string'
    ? JSON.stringify(v)
    : '{\n' + Object.entries(v).map(([k, x]) => `${ind}  ${key(k)}: ${ser(x, ind + '  ')}`).join(',\n') + `\n${ind}}`

/** The English tree with each leaf replaced by its translation (or the English text when there is none). */
const translate = (shape, flat, prefix, missing) =>
  Object.fromEntries(
    Object.entries(shape).map(([k, v]) => {
      const id = `${prefix}.${k}`
      if (v && typeof v === 'object') return [k, translate(v, flat, id, missing)]
      if (typeof flat[id] !== 'string') {
        missing.push(id)
        return [k, v]
      }
      return [k, flat[id]]
    })
  )

let done = 0
for (const code of codes) {
  const outFile = new URL(`${code}.json`, outDir)
  if (!existsSync(outFile)) {
    console.log('skip (no translation):', code)
    continue
  }
  const flat = JSON.parse(readFileSync(outFile, 'utf8'))
  // every <code>.delta*.json (a batch of keys added later) is applied on top, in name order
  for (const f of readdirSync(outDir).filter((n) => n.startsWith(`${code}.delta`) && n.endsWith('.json')).sort()) Object.assign(flat, JSON.parse(readFileSync(new URL(f, outDir), 'utf8')))
  const missing = []
  const tof = translate(en.tof, flat, 'tof', missing)
  if (missing.length) console.warn(`${code}: ${missing.length} keys fall back to English`)

  const file = new URL(`${code}.ts`, localeDir)
  const text = readFileSync(file, 'utf8')
  const mod = (await import(file.href + '?x=' + Math.random())).default
  // an earlier text-splicing merge could leave stray copies inside `app`
  const app = { title: mod.app?.title ?? 'Volt Ball' }
  // keep `app` first and `tof` right after it, like en.ts
  const next = { app, tof, ...Object.fromEntries(Object.entries(mod).filter(([k]) => k !== 'app' && k !== 'tof')) }
  const head = text.slice(0, text.indexOf('export default'))
  writeFileSync(file, `${head}export default ${ser(next, '')}\n`)
  done++
}
console.log('merged', done, 'locale files')
