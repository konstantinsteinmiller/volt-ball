import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

/**
 * A dynamic `import('@/…')` in an OBFUSCATED file ships broken: the obfuscator's stringArray pass moves the specifier literal into its string
 * table before Rollup resolves the `@/` alias, so the browser meets the bare `@/utils/pokiPlugin` at runtime and throws "TypeError: Failed to
 * resolve module specifier". The game keeps running, so nothing local notices: P4D's Errors page did (388 game loads on 2026-11-08, "estimated
 * impact 58%"), from GolfScene.vue's funnel call. Every file with such an import has to be on the obfuscator's `exclude` list (vite.config.ts);
 * the Poki deploy gate (tools/poki-deploy/lib/gates.mjs, "no unresolved `@/` module specifier") checks the built chunks as the second line.
 */

const root = resolve(__dirname, '../..')
const config = readFileSync(join(root, 'vite.config.ts'), 'utf8')

/** The regex literals inside the obfuscator plugin's `exclude: [ … ]` array. */
const excludePatterns = (): RegExp[] => {
  const start = config.indexOf('exclude: [', config.indexOf('obfuscator'))
  const end = config.indexOf('],', start)
  expect(start, 'the obfuscator exclude list was not found in vite.config.ts').toBeGreaterThan(0)
  return config
    .slice(start + 'exclude: ['.length, end)
    .split('\n')
    .map(l => l.trim())
    .filter(l => l.startsWith('/') && !l.startsWith('//') && /\/[a-z]*,?$/.test(l))
    .map(l => {
      const m = /^\/(.*)\/([a-z]*),?$/.exec(l)!
      return new RegExp(m[1]!, m[2])
    })
}

const walk = (dir: string, out: string[] = []): string[] => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) { if (name !== 'merge-golf-army') walk(p, out) }
    else if (/\.(ts|vue)$/.test(name) && !/\.(stub|d)\.ts$/.test(name)) out.push(p)
  }
  return out
}

/** A dynamic import whose specifier is a string literal (a template or a variable is not rewritten the same way and is not what broke). */
const LITERAL_IMPORT = /\bimport\(\s*(['"`])(@\/[^'"`$]+)\1\s*\)/g

// The obfuscator was taken out of every build (2026-11-29). The check wakes up again if it ever returns.
const obfuscated = config.includes('javascriptObfuscator(')

describe.skipIf(!obfuscated)('dynamic imports of the @/ alias survive the obfuscator', () => {
  const patterns = obfuscated ? excludePatterns() : []

  it('the exclude list is read (sanity)', () => {
    expect(patterns.length).toBeGreaterThan(10)
    expect(patterns.some(p => p.test('src/main.ts'))).toBe(true)
  })

  it('every source file that dynamically imports an @/ specifier is on the obfuscator exclude list', () => {
    const offenders: string[] = []
    for (const file of walk(join(root, 'src'))) {
      const text = readFileSync(file, 'utf8')
      // ignore comments: a specifier named in prose is not an import
      const code = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
      // a DEV-only import (`if (import.meta.env.DEV) void import('@/dev/…')`) is folded away in a production build and never ships
      const hits = code.split('\n').filter(l => !l.includes('import.meta.env.DEV')).flatMap(l => [...l.matchAll(LITERAL_IMPORT)].map(m => m[2]!))
      if (!hits.length) continue
      const rel = relative(root, file).replace(/\\/g, '/')
      if (!patterns.some(p => p.test(rel))) offenders.push(`${rel} → ${[...new Set(hits)].join(', ')}`)
    }
    expect(offenders, `these files would ship a bare "@/…" specifier from an obfuscated build; move the import into a small file and add it to the obfuscator exclude list:\n${offenders.join('\n')}`).toEqual([])
  })

  it('the funnel reporter is a leaf of its own that is excluded', () => {
    expect(patterns.some(p => p.test('src/utils/pokiFunnel.ts'))).toBe(true)
  })
})
