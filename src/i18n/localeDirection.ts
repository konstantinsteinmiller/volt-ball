// ─── Script direction + script-class application ───────────────────────────
//
// Playgama QA: "the game did not correctly display content in Arabic."
// Arabic failed on three of the four documented causes at once, and none of
// them were translation coverage (`ar.ts` is fully translated):
//
//   • **Direction.** Nothing in the app ever set `dir`, so Arabic rendered
//     left-to-right. Punctuation lands on the wrong end, and mixed
//     Arabic/number strings ("موجة 137") reorder wrongly.
//
//   • **Fonts.** The only declared face is `Russo One` (latin, latin-ext,
//     cyrillic). Arabic would fall through to a generic `sans-serif`, a
//     coin-flip per platform — tofu (□□□) on any system whose default
//     sans has no Arabic coverage. The playbook rule is to name REAL system
//     faces before any generic, and never to inline a CJK/Arabic webfont
//     (3–8 MB blows the portal budget).
//
//   • **Latin typographic idioms.** `text-transform: uppercase`,
//     `font-style: italic` and negative `letter-spacing` are meaningless or
//     destructive outside Latin. Arabic is a *cursive joined* script:
//     letter-spacing literally breaks the joins between glyphs, and
//     synthesised italic shears them. Uppercase is a no-op for Arabic but
//     still shears Han when combined with the other two. These are disabled
//     via a `script-*` class on the root rather than by editing all 51 call
//     sites (see `index.sass`).
//
// This module is the single place that knows which locale needs what. It is
// deliberately dependency-free (no Vue, no i18n import) so it can be called
// from `main.ts` before the app mounts AND from the runtime locale switch
// without creating a cycle.

import { LANGUAGE_BY_CODE, LANGUAGE_REGISTRY, bcp47For, type ScriptBucket } from './languages'

/** Locales written right-to-left: the registry's `dir`, plus `fa`/`he`/`ur`
 *  so adding one of those files can't silently regress direction handling. */
const RTL_LOCALES: ReadonlySet<string> = new Set([
  ...LANGUAGE_REGISTRY.filter((l) => l.dir === 'rtl').map((l) => l.code), 'fa', 'he', 'ur'
])

export const isRtlLocale = (code: string): boolean => RTL_LOCALES.has(code)

/** The typography bucket of a locale (unknown codes read as Latin). */
export const scriptFor = (code: string): ScriptBucket => LANGUAGE_BY_CODE[code]?.script ?? 'latin'

/**
 * Font stack per script bucket.
 *
 * `Russo One` is the game's display face (bundled through @fontsource: latin,
 * latin-ext and cyrillic subsets). It leads every stack whose letters it fully
 * covers. Where a script has NO letters in common with it (Arabic, CJK) it
 * still leads, so digits and Latin words keep the game's look while each word
 * of the script is wholly in one system face. Greek, Devanagari and Thai are
 * set wholly in a system face — leading with Russo One there would mix two
 * fonts inside one word.
 *
 * Every family named here ships with at least one major OS; `sans-serif` is
 * the last resort, never the only fallback, and no webfont is ever inlined
 * (portal size budget).
 */
const LATIN_STACK =
  `'Russo One', 'Segoe UI', Roboto, system-ui, sans-serif`

const SANS_STACK =
  `'Segoe UI', system-ui, -apple-system, Roboto, 'Noto Sans', 'Helvetica Neue', Arial, sans-serif`

const ARABIC_STACK =
  `'Russo One', 'Segoe UI', Tahoma, 'Geeza Pro', 'Noto Naskh Arabic', `
  + `'Noto Sans Arabic', 'Arabic Typesetting', system-ui, sans-serif`

const DEVANAGARI_STACK =
  `'Nirmala UI', 'Kohinoor Devanagari', 'Devanagari Sangam MN', 'Noto Sans Devanagari', Mangal, system-ui, sans-serif`

const THAI_STACK =
  `'Leelawadee UI', Thonburi, 'Noto Sans Thai', Tahoma, system-ui, sans-serif`

// Each CJK language lists ITS OWN faces first: the Han glyphs differ between
// Simplified, Traditional and Japanese, and a font of the wrong locale draws
// the wrong shapes.
const CJK_STACKS: Record<'cjk-sc' | 'cjk-tc' | 'cjk-jp' | 'cjk-kr', string> = {
  'cjk-sc': `'Russo One', 'PingFang SC', 'Microsoft YaHei', 'Hiragino Sans GB', 'Noto Sans CJK SC', 'Noto Sans SC', system-ui, sans-serif`,
  'cjk-tc': `'Russo One', 'PingFang TC', 'Microsoft JhengHei', 'Noto Sans CJK TC', 'Noto Sans TC', system-ui, sans-serif`,
  'cjk-jp': `'Russo One', 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Yu Gothic UI', 'Yu Gothic', Meiryo, `
    + `'Noto Sans CJK JP', 'Noto Sans JP', system-ui, sans-serif`,
  'cjk-kr': `'Russo One', 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans CJK KR', 'Noto Sans KR', system-ui, sans-serif`
}

/**
 * Languages whose letters the bundled Russo One does NOT fully cover, measured
 * against its cmap (fontTools over the three @fontsource woff2 subsets,
 * 2026-11-26): az ə · ro ț · vi (tone stacks, ơ ư) · eo ĉ ĝ ĥ ŝ ŭ · uz ʻ ·
 * kk ә ғ қ ң ө ұ ү һ · el (no Greek at all). Leading with Russo One there would
 * draw one word in two fonts, so the whole language goes to a system face.
 * Re-measure when the font changes.
 */
export const RUSSO_ONE_GAPS: ReadonlySet<string> = new Set(['az', 'ro', 'vi', 'eo', 'uz', 'kk', 'el'])

export const fontStackFor = (code: string): string => {
  const s = scriptFor(code)
  if (RUSSO_ONE_GAPS.has(code) && (s === 'latin-ext' || s === 'cyrillic' || s === 'greek' || s === 'latin')) return SANS_STACK
  switch (s) {
    case 'latin': return LATIN_STACK
    case 'arabic': return ARABIC_STACK
    case 'devanagari': return DEVANAGARI_STACK
    case 'thai': return THAI_STACK
    case 'cjk-sc': case 'cjk-tc': case 'cjk-jp': case 'cjk-kr': return CJK_STACKS[s]
    // Russo One covers the remaining Latin-ext and Cyrillic languages whole (gaps above), so a word never mixes faces
    case 'latin-ext': case 'cyrillic': return LATIN_STACK
    default: return SANS_STACK // greek: Russo One has no Greek, the whole word goes to a system face
  }
}

/** The `script-*` class applied to `<html>`. `index.sass` keys the
 *  uppercase / italic / letter-spacing corrections off it. */
export const scriptClassFor = (code: string): string => {
  const s = scriptFor(code)
  if (s === 'arabic') return 'script-arabic'
  if (s.startsWith('cjk')) return 'script-cjk'
  if (s === 'devanagari' || s === 'thai') return 'script-indic'
  if (s === 'latin') return 'script-latin'
  return 'script-sans'
}

const SCRIPT_CLASSES = ['script-latin', 'script-sans', 'script-arabic', 'script-cjk', 'script-indic'] as const

/**
 * Apply direction, language and script for `code` to the document.
 * Idempotent — safe to call on every locale switch.
 *
 * `lang` is the real BCP-47 tag (`zh` → `zh-Hans`, `pt` → `pt-BR`), so the
 * browser's own uppercasing (Turkish İ, Greek accents), hyphenation and font
 * matching follow the language. `data-script` names the bucket. Set on
 * `<html>` (not `<body>`) so the UA's bidi handling, form controls and
 * scrollbar placement all follow.
 */
export const applyLocaleDirection = (code: string): void => {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.setAttribute('lang', bcp47For(code))
  root.setAttribute('dir', isRtlLocale(code) ? 'rtl' : 'ltr')
  root.setAttribute('data-script', scriptFor(code))
  root.classList.remove(...SCRIPT_CLASSES)
  root.classList.add(scriptClassFor(code))
  root.style.setProperty('--app-font-stack', fontStackFor(code))
}
