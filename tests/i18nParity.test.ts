// i18n parity — the translators' gate (i18n-user-facing-strings skill).
//
// For every locale in the registry (`src/i18n/languages.ts`), against en.ts:
//
//   • the file exists, and every file is a registry language;
//   • the same key set — nothing missing, nothing extra;
//   • the same `{placeholders}`, no empty or non-string values;
//   • no stray vue-i18n syntax: an unescaped `|` is a PLURAL SEPARATOR and a
//     bare `@` starts a LINKED MESSAGE — both silently break the string (the
//     English copy has no plural branches, so no locale may add one);
//   • nothing left in English (identical to the source) unless it is a proper
//     noun or allowlisted in `tests/i18nParity.allowlist.ts`;
//   • non-Latin locales actually contain their script (catches English that
//     was lightly edited rather than translated);
//   • Arabic: a sentence that starts with a Latin word leads with U+200F.
//
// One locale:  npx vitest run tests/i18nParity.test.ts -t "\[cs\]"

import { readdirSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { LANGUAGE_BY_CODE, LANGUAGE_REGISTRY } from '@/i18n/languages'
import { LANGUAGES } from '@/utils/enums'
import { BRAND_KEYS, KEEP_ENGLISH, PROPER_NOUN_KEY } from './i18nParity.allowlist'

type Tree = Record<string, unknown>

const LOCALE_DIR = path.resolve(__dirname, '..', 'src', 'i18n', 'locales')
const localeModules = import.meta.glob<Tree>('../src/i18n/locales/*.ts', { eager: true, import: 'default' })
const LOCALES: Record<string, Tree> = Object.fromEntries(
  Object.entries(localeModules).map(([p, mod]) => [path.basename(p, '.ts'), mod])
)

const flatten = (tree: unknown, prefix = '', out: Record<string, unknown> = {}): Record<string, unknown> => {
  if (tree && typeof tree === 'object' && !Array.isArray(tree)) {
    for (const [k, v] of Object.entries(tree as Tree)) flatten(v, prefix ? `${prefix}.${k}` : k, out)
  } else {
    out[prefix] = tree
  }
  return out
}

/** Literal escapes like {'@'} / {'|'} — text, not syntax. */
const LITERAL = /\{\s*'(?:[^'\\]|\\.)*'\s*\}/g
const stripLiterals = (s: string): string => s.replace(LITERAL, '')
const placeholders = (s: string): string[] =>
  [...stripLiterals(s).matchAll(/\{\s*([A-Za-z0-9_]+)\s*\}/g)].map((m) => m[1]!).sort()
/** No translatable letters (numbers, symbols, placeholders only). */
const isNeutral = (s: string): boolean => !/\p{L}/u.test(stripLiterals(s).replace(/\{\s*[A-Za-z0-9_]+\s*\}/g, ''))

const SCRIPT_RE: Record<string, RegExp> = {
  greek: /\p{Script=Greek}/u,
  cyrillic: /\p{Script=Cyrillic}/u,
  arabic: /\p{Script=Arabic}/u,
  devanagari: /\p{Script=Devanagari}/u,
  thai: /\p{Script=Thai}/u,
  'cjk-sc': /\p{Script=Han}/u,
  'cjk-tc': /\p{Script=Han}/u,
  'cjk-jp': /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u,
  'cjk-kr': /[\p{Script=Hangul}\p{Script=Han}]/u
}

const RTL_MARKS = /^[‏؜⁧‫]/
const firstStrong = (s: string): 'L' | 'R' | null => {
  for (const ch of stripLiterals(s).replace(/\{\s*[A-Za-z0-9_]+\s*\}/g, '')) {
    if (/[‏؜⁧‫]/.test(ch)) return 'R'
    if (/[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(ch)) return 'R'
    if (/\p{L}/u.test(ch)) return 'L'
  }
  return null
}

const en = flatten(LOCALES.en)

const problemsFor = (code: string): string[] => {
  const info = LANGUAGE_BY_CODE[code]!
  const loc = flatten(LOCALES[code])
  const keep = new Set([...BRAND_KEYS, ...(KEEP_ENGLISH[code] ?? [])])
  const scriptRe = SCRIPT_RE[info.script]
  const out: string[] = []
  for (const [key, enVal] of Object.entries(en)) {
    if (!(key in loc)) { out.push(`${key}: missing`); continue }
    const val = loc[key]
    if (typeof val !== 'string') { out.push(`${key}: not a string`); continue }
    if (!val.trim()) { out.push(`${key}: empty`); continue }
    if (typeof enVal !== 'string') continue
    if (placeholders(val).join() !== placeholders(enVal).join()) {
      out.push(`${key}: placeholders {${placeholders(val)}} ≠ en {${placeholders(enVal)}}`)
    }
    if (stripLiterals(val).includes('|')) out.push(`${key}: unescaped '|' (plural separator)`)
    if (stripLiterals(val).includes('@')) out.push(`${key}: bare '@' (linked message) — write {'@'}`)
    const exempt = keep.has(key) || PROPER_NOUN_KEY.test(key)
    if (!exempt && val === enVal && !isNeutral(val)) out.push(`${key}: identical to English ("${val}")`)
    if (scriptRe && !exempt && !isNeutral(val) && !scriptRe.test(val)) out.push(`${key}: no ${info.script} characters ("${val}")`)
    if (info.dir === 'rtl' && /\p{Script=Arabic}/u.test(val) && firstStrong(val) === 'L' && !RTL_MARKS.test(val)) {
      out.push(`${key}: Arabic sentence starts with a Latin word — prefix U+200F`)
    }
  }
  for (const key of Object.keys(loc)) if (!(key in en)) out.push(`${key}: extra key (not in en)`)
  return out
}

describe('i18n registry ↔ locale files', () => {
  it('ships every registry language (the Playgama + Wavedash set, 39)', () => {
    expect(LANGUAGES).toHaveLength(39)
    const onDisk = readdirSync(LOCALE_DIR).filter((f) => f.endsWith('.ts')).map((f) => f.slice(0, -3)).sort()
    expect(onDisk).toEqual([...LANGUAGES].sort())
  })

  it('every locale file is a registry language, codes unique', () => {
    expect(Object.keys(LOCALES).filter((c) => !LANGUAGE_BY_CODE[c])).toEqual([])
    const codes = LANGUAGE_REGISTRY.map((l) => l.code)
    expect(new Set(codes).size).toBe(codes.length)
  })

  it('English has no empty, non-string or plural-branch values', () => {
    const bad = Object.entries(en).filter(([, v]) => typeof v !== 'string' || !v.trim() || stripLiterals(v).includes('|'))
    expect(bad.map(([k]) => k)).toEqual([])
  })
})

for (const code of LANGUAGES.filter((c) => c !== 'en')) {
  const info = LANGUAGE_BY_CODE[code]!
  describe(`[${code}] ${info.english}`, () => {
    it('matches en.ts: keys, placeholders, syntax, translated, own script', () => {
      const problems = problemsFor(code)
      expect(problems, `\n[${code}]\n  ${problems.join('\n  ')}\n`).toEqual([])
    })
  })
}
