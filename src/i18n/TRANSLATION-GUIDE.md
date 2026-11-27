# Translation guide: Volt Ball

For anyone (person or agent) adding a language or translating new keys.

## 1. The set

The game localises for the union of the Playgama and Wavedash language lists: 39 languages. The registry is
`src/i18n/languages.ts`; a language ships once `src/i18n/locales/<code>.ts` exists and its code is in the registry.
Internal codes are file names and live in saves: `pt` is **Brazilian** Portuguese (`pt-PT` is European), `zh` is
**Simplified** Chinese (`zh-TW` is Traditional).

## 2. Workflow

1. `src/i18n/locales/en.ts` is the source. Every other file mirrors its exact key shape.
2. The Volt Ball copy is the `tof.*` block. `scripts/i18n/export-source.mjs` flattens it to
   `scripts/i18n/tof-source.json` (`{ "tof.cta.throw": "Throw", ... }`). Translate that map, from English.
3. A translation lives in `scripts/i18n/out/<code>.json`: the **same keys, same placeholders**, values in the language.
4. Gate: `node scripts/i18n/check-tof.mjs <code>` (keys, placeholders, no bare `|` or `@`, nothing empty, script present,
   lists values still identical to English). The merge `node scripts/i18n/merge-tof.mjs` writes the `tof` block into every
   locale file; `npx vitest run tests/i18nParity.test.ts` is the final gate.

### Adding keys later

**Never overwrite an earlier batch.** After a delta is merged, rename `out/<code>.delta.json` to `out/<code>.delta-<what>.json` (the merge applies every `<code>.delta*.json`, and it re-serialises each locale from `<code>.json` plus those files, so a deleted or overwritten batch silently falls back to English).

Add the key to `en.ts`, run `node --import ./scripts/art/ts-resolve.mjs scripts/i18n/export-delta.mjs` (writes `tof-delta.json`), translate it into
`scripts/i18n/out/<code>.delta.json` for every locale, gate with `node scripts/i18n/check-tof.mjs <code> --delta --same`, run
`merge-tof.mjs`, then `export-delta.mjs --accept` to fold the keys into the frozen source. Words that are genuinely the same in a
language (loanwords) go into `TOF_KEEP_ENGLISH` in `tests/i18nParity.allowlist.ts`.

## 3. The game, the audience, the tone

A casual dice-duel game set in the Egyptian afterlife (the Duat), played on phones and desktops by a broad audience.
You throw dice, keep the good ones, and each side wagers **faith** on god stones; the other side's **life stones** break.
The tone is warm, mythic and a little wry (a friendly scarab guide, gentle jokes), never scary or gory.

- Address the player informally (du / tu / ты / ty / sinä ...), as the existing locales do.
- **Short and punchy.** Labels sit on buttons and chips on a phone: about as long as the English or shorter.
- Banners such as `Victory!`, `Defeat`, `Ankh Surge!` are shouts: keep them short.

## 4. Glossary (keep consistent within a language)

| English | meaning |
|---|---|
| life stone / stone | the player's and opponent's health: each lost stone shatters |
| faith | the currency you spend to cast god stones; earned from golden faces and blessed dice |
| god stone / stone (as a card) | a carved tablet that casts a god's power: "Serqet's Sting" |
| cast / seal | pick a god stone and tier, then Seal it (secret, revealed together) |
| tier I / II / III | the power level of a cast |
| throw / keep / lock in | roll the dice; tap the dice you keep; lock them in |
| clash | the phase where attacks meet blocks (ROLL, CAST, CLASH) |
| axe / arrow | attacks. **helm** blocks an axe, **shield** blocks an arrow; **hand** steals faith |
| golden face / blessed die | pays faith / counts double |
| Ankh Surge | a comeback boost: +1 faith and a cheaper next cast |
| trial / duel | one match against an opponent; **boss** is a big one; **shrine** is an optional one |
| the Duat | the Egyptian underworld (the game map); keep the name |
| codex | the collection screen; **loadout** is your 3 stones and dice set |
| Heart of Gold | the hard mode of a duel (proper name: translate the meaning) |
| deed | an achievement |

## 5. Names

- **Game title** `Volt Ball` is never translated.
- **God and character names** (Ra, Serqet, Horus, Sobek, Babi, Tawaret, Osiris, Bast, Isis, Set, Nekhbet, Geb, Nut,
  Bes, Shu, Nephthys, Anubis, Ammit, Khenti, Mafdet, Wadjet, Kep) keep their recognisable form: use the conventional
  spelling a reader of the language knows (Greek, Chinese, Japanese, Korean, Thai, Hindi, Arabic and Cyrillic use their
  established transliterations). **Epithets** ("the Ferryman", "Lord of the Marsh", "Sting", "Vengeance") are translated
  by meaning. Possessives ("Serqet's Sting") follow the language's grammar.
- Dice set names ("Reed Dice", "Hunter's Dice") are translated by meaning.

## 6. Placeholders and syntax (vue-i18n)

- Keep every `{placeholder}` exactly as written (`{n}`, `{name}`, `{v}`, `{axe}` ...). You may move it where the grammar
  wants it.
- The English copy has **no plural branches**: counts are phrased as labels ("{n} stones", "Round {n}"). Do not add
  `a | b` branches. Rephrase around a number when case agreement would be needed.
- Case-inflecting languages (fi, hu, cs, hr, lt, lv, eo, el, az, tr, ru, uk, bg, kk, pl): never attach a case suffix to a
  `{placeholder}`; write around it.
- Never put a bare `|` (plural separator) or `@` (linked message) in text. If you need `@`, write `{'@'}`.
- Arabic only: a string that starts with a Latin word needs a leading U+200F.
- Symbols such as `×`, `✦`, `·` and `%` stay as they are.

## 7. Fonts (why some scripts look different)

The display face covers Latin-1 only. Languages whose letters it lacks (pl, tr, vi, uz, az, cs, hr, ro, hu, lv, lt, eo)
and Greek / Cyrillic / Arabic / Devanagari / Thai / CJK render the WHOLE text in a system face
(`src/i18n/localeDirection.ts`, keyed by `<html data-script>`), never a mix of two fonts inside a word.
