/**
 * The language registry — every language the game ships, with what the
 * runtime needs to know about it, and the ONE mapper every portal and the
 * browser hand their language tag to.
 *
 * The set is the union of the two portal pick-lists we localise for
 * (i18n-user-facing-strings skill, PORTAL-LOCALE-SET.md):
 *
 *   • Playgama developer cabinet, `supportedLanguages` (23):
 *     EN TR RU DE FR ES HI JA IT PT_PT PT_BR AR ID UA TH PL UZ AZ NL KK VI KO ZH
 *   • Wavedash Developer Portal → Metadata → Languages (35)
 *
 * Union = 39 languages. Each needs `src/i18n/locales/<code>.ts`; a test pins
 * registry ⟷ files.
 *
 * Internal codes are file names AND the value stored in players' saves, so the
 * legacy ones stay as they are: `pt` is BRAZILIAN Portuguese (`pt-PT` sits
 * beside it), `zh` is SIMPLIFIED Chinese (`zh-TW` is Traditional), `ja`, `ko`.
 *
 * This module is in the entry chunk (detection runs before the first paint),
 * so it holds metadata only — never message text.
 */

/** Typography bucket → `<html data-script>` + the font stack in
 *  `localeDirection.ts`. `latin` = fully covered by the `Angry` display face
 *  (Latin-1, measured against its cmap); `latin-ext` needs letters it lacks
 *  (ł ğ ő ə ơ ș č …), so that text is set in a system face as a whole. */
export type ScriptBucket =
  | 'latin' | 'latin-ext' | 'greek' | 'cyrillic' | 'arabic' | 'devanagari' | 'thai'
  | 'cjk-sc' | 'cjk-tc' | 'cjk-jp' | 'cjk-kr'

export type Portal = 'playgama' | 'wavedash'

export interface LanguageInfo {
  /** Internal code — the locale file name and the value stored in saves. */
  code: string
  /** Real BCP-47 tag for `<html lang>`, Intl APIs and screen readers. */
  bcp47: string
  /** English name (docs, QA). */
  english: string
  /** Autonym — what the language picker shows. */
  native: string
  script: ScriptBucket
  dir: 'ltr' | 'rtl'
  /** Which portal pick-lists name this language (for the store forms). */
  portals: readonly Portal[]
}

const PW: readonly Portal[] = ['playgama', 'wavedash']
const P: readonly Portal[] = ['playgama']
const W: readonly Portal[] = ['wavedash']

export const LANGUAGE_REGISTRY: readonly LanguageInfo[] = [
  // ── Latin, covered by the display face ──────────────────────────────────
  { code: 'en', bcp47: 'en', english: 'English', native: 'English', script: 'latin', dir: 'ltr', portals: PW },
  { code: 'de', bcp47: 'de', english: 'German', native: 'Deutsch', script: 'latin', dir: 'ltr', portals: PW },
  { code: 'es', bcp47: 'es', english: 'Spanish', native: 'Español', script: 'latin', dir: 'ltr', portals: PW },
  { code: 'fr', bcp47: 'fr', english: 'French', native: 'Français', script: 'latin', dir: 'ltr', portals: PW },
  { code: 'it', bcp47: 'it', english: 'Italian', native: 'Italiano', script: 'latin', dir: 'ltr', portals: PW },
  { code: 'pt', bcp47: 'pt-BR', english: 'Portuguese (Brazil)', native: 'Português (Brasil)', script: 'latin', dir: 'ltr', portals: PW },
  { code: 'pt-PT', bcp47: 'pt-PT', english: 'Portuguese (Portugal)', native: 'Português (Portugal)', script: 'latin', dir: 'ltr', portals: PW },
  { code: 'nl', bcp47: 'nl', english: 'Dutch', native: 'Nederlands', script: 'latin', dir: 'ltr', portals: PW },
  { code: 'id', bcp47: 'id', english: 'Indonesian', native: 'Bahasa Indonesia', script: 'latin', dir: 'ltr', portals: PW },
  { code: 'sv', bcp47: 'sv', english: 'Swedish', native: 'Svenska', script: 'latin', dir: 'ltr', portals: W },
  { code: 'nb', bcp47: 'nb', english: 'Norwegian (Bokmål)', native: 'Norsk bokmål', script: 'latin', dir: 'ltr', portals: W },
  { code: 'da', bcp47: 'da', english: 'Danish', native: 'Dansk', script: 'latin', dir: 'ltr', portals: W },
  { code: 'fi', bcp47: 'fi', english: 'Finnish', native: 'Suomi', script: 'latin', dir: 'ltr', portals: W },
  { code: 'ca', bcp47: 'ca', english: 'Catalan', native: 'Català', script: 'latin', dir: 'ltr', portals: W },
  { code: 'gl', bcp47: 'gl', english: 'Galician', native: 'Galego', script: 'latin', dir: 'ltr', portals: W },
  // ── Latin with letters the display face lacks ───────────────────────────
  { code: 'pl', bcp47: 'pl', english: 'Polish', native: 'Polski', script: 'latin-ext', dir: 'ltr', portals: PW },
  { code: 'tr', bcp47: 'tr', english: 'Turkish', native: 'Türkçe', script: 'latin-ext', dir: 'ltr', portals: PW },
  { code: 'vi', bcp47: 'vi', english: 'Vietnamese', native: 'Tiếng Việt', script: 'latin-ext', dir: 'ltr', portals: PW },
  { code: 'az', bcp47: 'az', english: 'Azerbaijani', native: 'Azərbaycanca', script: 'latin-ext', dir: 'ltr', portals: P },
  { code: 'uz', bcp47: 'uz', english: 'Uzbek', native: 'Oʻzbekcha', script: 'latin-ext', dir: 'ltr', portals: P },
  { code: 'cs', bcp47: 'cs', english: 'Czech', native: 'Čeština', script: 'latin-ext', dir: 'ltr', portals: W },
  { code: 'hr', bcp47: 'hr', english: 'Croatian', native: 'Hrvatski', script: 'latin-ext', dir: 'ltr', portals: W },
  { code: 'ro', bcp47: 'ro', english: 'Romanian', native: 'Română', script: 'latin-ext', dir: 'ltr', portals: W },
  { code: 'hu', bcp47: 'hu', english: 'Hungarian', native: 'Magyar', script: 'latin-ext', dir: 'ltr', portals: W },
  { code: 'lv', bcp47: 'lv', english: 'Latvian', native: 'Latviešu', script: 'latin-ext', dir: 'ltr', portals: W },
  { code: 'lt', bcp47: 'lt', english: 'Lithuanian', native: 'Lietuvių', script: 'latin-ext', dir: 'ltr', portals: W },
  { code: 'eo', bcp47: 'eo', english: 'Esperanto', native: 'Esperanto', script: 'latin-ext', dir: 'ltr', portals: W },
  // ── Greek / Cyrillic ────────────────────────────────────────────────────
  { code: 'el', bcp47: 'el', english: 'Greek', native: 'Ελληνικά', script: 'greek', dir: 'ltr', portals: W },
  { code: 'ru', bcp47: 'ru', english: 'Russian', native: 'Русский', script: 'cyrillic', dir: 'ltr', portals: PW },
  { code: 'uk', bcp47: 'uk', english: 'Ukrainian', native: 'Українська', script: 'cyrillic', dir: 'ltr', portals: PW },
  { code: 'bg', bcp47: 'bg', english: 'Bulgarian', native: 'Български', script: 'cyrillic', dir: 'ltr', portals: W },
  { code: 'kk', bcp47: 'kk', english: 'Kazakh', native: 'Қазақша', script: 'cyrillic', dir: 'ltr', portals: P },
  // ── Complex scripts ─────────────────────────────────────────────────────
  { code: 'ar', bcp47: 'ar', english: 'Arabic', native: 'العربية', script: 'arabic', dir: 'rtl', portals: PW },
  { code: 'hi', bcp47: 'hi', english: 'Hindi', native: 'हिन्दी', script: 'devanagari', dir: 'ltr', portals: P },
  { code: 'th', bcp47: 'th', english: 'Thai', native: 'ไทย', script: 'thai', dir: 'ltr', portals: PW },
  // ── CJK ─────────────────────────────────────────────────────────────────
  { code: 'ja', bcp47: 'ja', english: 'Japanese', native: '日本語', script: 'cjk-jp', dir: 'ltr', portals: PW },
  { code: 'ko', bcp47: 'ko', english: 'Korean', native: '한국어', script: 'cjk-kr', dir: 'ltr', portals: PW },
  { code: 'zh', bcp47: 'zh-Hans', english: 'Chinese (Simplified)', native: '简体中文', script: 'cjk-sc', dir: 'ltr', portals: PW },
  { code: 'zh-TW', bcp47: 'zh-Hant', english: 'Chinese (Traditional)', native: '繁體中文', script: 'cjk-tc', dir: 'ltr', portals: W }
]

export const LANGUAGE_BY_CODE: Readonly<Record<string, LanguageInfo>> = Object.fromEntries(
  LANGUAGE_REGISTRY.map((l) => [l.code, l])
)

/** Every shipped internal code, registry order (English first). */
export const LANGUAGE_CODES: readonly string[] = LANGUAGE_REGISTRY.map((l) => l.code)

/** `<html lang>` for an internal code (`zh` → `zh-Hans`, `pt` → `pt-BR`). */
export const bcp47For = (code: string): string => LANGUAGE_BY_CODE[code]?.bcp47 ?? code

/**
 * Non-canonical base subtags portals and old runtimes hand us → the ISO 639-1
 * subtag: ISO 639-2/3 three-letter codes, country codes used as language codes
 * (Playgama's own enum says `UA` for Ukrainian), Java/Android legacy codes
 * (`in` = Indonesian). Only country codes that are NOT themselves ISO 639-1
 * language codes — `se` (Sami), `tw` (Twi), `br` (Breton) are real languages.
 */
const BASE_ALIASES: Readonly<Record<string, string>> = {
  ua: 'uk', kz: 'kk', gr: 'el', cz: 'cs', dk: 'da', vn: 'vi', cn: 'zh', jp: 'ja', kr: 'ko',
  no: 'nb', nn: 'nb', nob: 'nb', nor: 'nb', nno: 'nb',
  in: 'id',
  eng: 'en', deu: 'de', ger: 'de', spa: 'es', fra: 'fr', fre: 'fr', ita: 'it', por: 'pt', nld: 'nl', dut: 'nl',
  ind: 'id', swe: 'sv', dan: 'da', fin: 'fi', cat: 'ca', glg: 'gl', pol: 'pl', tur: 'tr', vie: 'vi', aze: 'az',
  uzb: 'uz', ces: 'cs', cze: 'cs', hrv: 'hr', ron: 'ro', rum: 'ro', mol: 'ro', mo: 'ro', hun: 'hu', lav: 'lv',
  lit: 'lt', epo: 'eo', ell: 'el', gre: 'el', rus: 'ru', ukr: 'uk', bul: 'bg', kaz: 'kk', ara: 'ar', hin: 'hi',
  tha: 'th', jpn: 'ja', kor: 'ko', zho: 'zh', chi: 'zh', cmn: 'zh', yue: 'zh-tw'
}

/** Regions whose Portuguese follows the European norm. */
const PT_EUROPEAN_REGIONS = new Set(['pt', 'ao', 'mz', 'cv', 'gw', 'st', 'tl', 'mo', 'gq', 'lu', 'ch', 'ad', 'fr'])
/** Regions that write Traditional Chinese. */
const ZH_TRADITIONAL_REGIONS = new Set(['tw', 'hk', 'mo'])

/**
 * Ordered candidate internal codes for a raw tag — best match first, then the
 * nearest sibling that still beats the English fallback (a Traditional reader
 * prefers Simplified to English; a European-Portuguese reader prefers
 * Brazilian to English). The WHOLE tag is read: cutting it to its base subtag
 * first would make `pt-PT` and `zh-TW` undetectable.
 */
export const localeCandidates = (raw: string | null | undefined): string[] => {
  if (typeof raw !== 'string') return []
  const tag = raw.trim().replace(/_/g, '-').toLowerCase()
  if (!tag) return []
  const parts = tag.split('-').filter(Boolean)
  if (parts.length === 0) return []
  // An alias may itself carry a region (`yue` → `zh-tw`).
  const aliased = (BASE_ALIASES[parts[0]!] ?? parts[0]!).split('-')
  const base = aliased[0]!
  const sub = [...aliased.slice(1), ...parts.slice(1)]
  if (base === 'zh') {
    // A script subtag wins over the region: zh-Hans-HK is Simplified.
    const traditional = sub.includes('hant') || (!sub.includes('hans') && sub.some((s) => ZH_TRADITIONAL_REGIONS.has(s)))
    return traditional ? ['zh-TW', 'zh'] : ['zh', 'zh-TW']
  }
  if (base === 'pt') {
    const european = sub.some((s) => PT_EUROPEAN_REGIONS.has(s))
    return european ? ['pt-PT', 'pt'] : ['pt', 'pt-PT']
  }
  return LANGUAGE_BY_CODE[base] ? [base] : []
}

/**
 * Raw portal / browser tag → a shipped internal code, or `null`.
 *
 * `null` (never a bare unshipped code) is load-bearing: every consumer treats a
 * non-null answer as "safe to apply", so a language we do not ship can never
 * knock the player out of their own choice.
 */
export const toShippedLocale = (
  raw: string | null | undefined,
  shipped: readonly string[] = LANGUAGE_CODES
): string | null => {
  for (const code of localeCandidates(raw)) {
    if (shipped.includes(code)) return code
  }
  return null
}

/** First shipped code among a browser's preference list (`navigator.languages`). */
export const firstShippedLocale = (tags: readonly (string | null | undefined)[]): string | null => {
  for (const t of tags) {
    const code = toShippedLocale(t)
    if (code) return code
  }
  return null
}

// ─── Picker order ─────────────────────────────────────────────────────────────

const SCRIPT_ORDER: readonly ScriptBucket[] = [
  'latin', 'latin-ext', 'greek', 'cyrillic', 'arabic', 'devanagari', 'thai', 'cjk-jp', 'cjk-kr', 'cjk-sc', 'cjk-tc'
]
const scriptRank = (s: ScriptBucket): number => (s === 'latin-ext' ? 0 : SCRIPT_ORDER.indexOf(s))

/**
 * Display order for the language picker: Latin-script autonyms alphabetically
 * (diacritics ignored, so Čeština sits with C), then Greek, Cyrillic, Arabic,
 * Devanagari, Thai, then CJK — how players scan a long list: by the name of
 * their own language.
 */
export const pickerOrder = (codes: readonly string[]): LanguageInfo[] => {
  const collator = new Intl.Collator('en', { sensitivity: 'base' })
  return codes
    .map((c) => LANGUAGE_BY_CODE[c])
    .filter((l): l is LanguageInfo => !!l)
    .sort((a, b) => scriptRank(a.script) - scriptRank(b.script) || collator.compare(a.native, b.native))
}
