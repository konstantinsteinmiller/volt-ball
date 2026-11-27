import type { ENUM } from '@/types'
import { LANGUAGE_CODES, LANGUAGE_REGISTRY } from '@/i18n/languages'

export const DIFFICULTY = {
  EASY: 'easy',
  MEDIUM: 'medium',
  HARD: 'hard'
} as const

export type Difficulties = (typeof DIFFICULTY)[keyof typeof DIFFICULTY]

// Languages the game ships — the registry in `src/i18n/languages.ts` (the
// Playgama + Wavedash portal set, 39). Each code MUST have a matching
// `src/i18n/locales/<code>.ts` (pinned by tests/i18nParity.test.ts); the Vite
// glob in `i18n/index.ts` makes each one its own lazy chunk, so a language
// only downloads when a player switches to it. English is the fallback.
export const LANGUAGES: Array<string> = [...LANGUAGE_CODES]

// Native name (autonym) for each language, shown in the picker so every option
// is legible regardless of the active UI language — the standard for language
// switchers, and it avoids translating 39 language names into 39 languages.
export const LANGUAGE_AUTONYMS: Record<string, string> = Object.fromEntries(
  LANGUAGE_REGISTRY.map((l) => [l.code, l.native])
)
