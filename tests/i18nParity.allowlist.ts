// Allowlist for `tests/i18nParity.test.ts` — values that may legitimately stay
// as in English (identical to the source, or Latin letters in a non-Latin
// locale), and so are not "untranslated".
//
// Add an entry only when the English form really IS what a native speaker
// writes in that language (a loanword, cognate, gaming abbreviation, a proper
// noun) — never to silence the test for a string not translated yet.

/** Brand and universal tokens: may stay as in English in EVERY locale. */
export const BRAND_KEYS: readonly string[] = [
  'gameName', // the product name, never translated
  'app.title', // "Volt Ball" — the product name, never translated
  'volt.hud.volt', // "Volt" — the game's resource, a brand term like "Mana" or "HP"
  // keycaps print these legends in English on keyboards of every country (a Russian or German board still says Tab / Shift): the word on the screen has to be the word on the key
  'volt.keys.tab', 'volt.keys.shift', 'volt.keys.enter', 'volt.keys.caps', 'volt.keys.backspace',
  'ok' // "OK" — universal
]

/**
 * Proper nouns that a language may write exactly as English does: the four
 * boss characters (Gunner, Storm Flutter, Bastion Flicker, The Final Flicker),
 * both as boss names and as the names of their arenas. Exempt from the
 * identical-to-English and script checks.
 */
// (the weapon names were here too until 2026-12-02: the owner wants them translated, so the parity test now holds them to it)
export const PROPER_NOUN_KEY = /^volt\.level\.(3|6|9|12)$|^volt\.boss\.\d+\.name$/

/**
 * Per locale: keys whose value is the same word in the language as in English.
 * Reviewed per language when the Volt strings landed (scripts/i18n/volt-strings.mjs):
 *   Boss     — the gamers' word in these languages
 *   Info, Menu, Pause, Home — the words these languages' UIs use
 *   hold     — Danish / Norwegian for "hold"
 *   RESPAWN  — the gaming loanword in German and Dutch
 *   Auto     — the short form of "automatic" these settings menus use (fr, sv, nb, da)
 *   Conductor (es, ca, ro) and Cascade (fr, nl) — the same word in that language
 */
export const KEEP_ENGLISH: Readonly<Record<string, readonly string[]>> = {
  az: ['volt.select.boss'],
  ca: ['ui.info', 'volt.level.2', 'options.general', 'volt.options.controls'],
  cs: ['ui.info', 'ui.menu', 'volt.select.boss', 'volt.options.actions.levels'],
  da: ['ui.info', 'ui.menu', 'ui.pause', 'volt.legend.hold', 'volt.tut.hold', 'volt.select.boss', 'volt.graphics.auto', 'volt.options.actions.levels', 'volt.say.bside'],
  de: ['ui.info', 'ui.pause', 'volt.fx.respawn', 'volt.select.boss', 'options.audio'],
  es: ['ui.info', 'volt.level.2', 'options.general', 'options.audio'],
  fr: ['ui.menu', 'ui.pause', 'volt.level.10', 'volt.select.boss', 'options.title', 'options.audio', 'volt.graphics.auto', 'volt.options.actions.levels'],
  gl: ['ui.info'],
  hr: ['ui.info'],
  id: ['ui.info', 'ui.menu', 'options.audio', 'volt.options.actions.levels'],
  it: ['ui.home', 'ui.info', 'ui.menu', 'volt.select.boss', 'options.audio', 'volt.options.actions.levels'],
  ja: ['adsBlocked.gotIt'], // "OK"
  lv: ['ui.info', 'volt.select.boss'],
  nb: ['ui.info', 'ui.pause', 'volt.legend.hold', 'volt.tut.hold', 'volt.select.boss', 'volt.graphics.auto', 'volt.say.bside'],
  nl: ['ui.info', 'ui.menu', 'volt.fx.respawn', 'volt.level.10', 'options.audio', 'volt.options.actions.levels'],
  pl: ['ui.info', 'ui.menu', 'volt.select.boss', 'volt.options.actions.levels'],
  'pt-PT': ['ui.info', 'ui.menu', 'volt.options.actions.levels'],
  pt: ['ui.info', 'ui.menu', 'volt.options.actions.levels'],
  ro: ['ui.info', 'volt.level.2', 'volt.select.boss'],
  sv: ['ui.info', 'volt.select.boss', 'volt.graphics.auto'],
  tr: ['volt.select.boss'],
  uz: ['volt.select.boss', 'options.audio'],
  vi: ['ui.menu', 'volt.options.actions.levels']
}
