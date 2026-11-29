// Cut the picked readings into the game's callout clips.
//   node tools/voice/cut.mjs de [en …]   -> public/audio/voice/<lang>/<callout>.ogg
// Name the languages: an ogg gets a new stream serial on every encode, so re-cutting an unchanged
// language rewrites every byte of it. A new language also goes into VOICE_LANGS (src/game/volt/audio.js).
//
// The voices are Mochi (English, German) and Lulu (Spanish), all "Cute" (3 semitones up, formants moving along). A whole take says every callout in
// WORDS order with a pause between them: the same chain as the audition page, then one cut per word.
// German takes the best reading of each callout from several takes and single-word reads
// (tools/voice/mochi-takes.mjs), chosen by speech-recognition read-back.
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cuts } from './cuts.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const FF = createRequire(join(root, '..', 'mega-droid', 'package.json'))('ffmpeg-static')
const RAW = join(root, 'reports', 'voices-2026-11-29', 'raw')
const SEMITONES = 3
// the takes' words, in order (the 13th, a laugh, has no callout)
const KINDS = ['cranked', 'boom', 'bye', 'oof', 'ouch', 'low', 'shiny', 'open', 'saved', 'pow', 'yum', 'whee']
const cute = (st) => [
  `rubberband=pitch=${(2 ** (st / 12)).toFixed(4)}:formant=shifted:pitchq=quality`,
  'highpass=f=120',
  'equalizer=f=3200:t=q:w=1.2:g=2'
].join(',')
const LOUD = 'loudnorm=I=-16:TP=-1.5:LRA=11'

// which reading each callout comes from: a number = that whole take, 'a' / 'b' = the word read on its own
const PICKS = {
  // Lulu does not laugh, so the take holds 12 words; its cut points come from the unpitched sound, as on the audition page
  es: { take: () => join(RAW, 'es-lulu-1.mp3'), words: 12, from: Object.fromEntries(KINDS.map((k) => [k, 1])),
    // "¡Zas!" three semitones up is heard as an English swear word: half a step lower it is not
    semitones: { pow: 2.5 },
    // her "¡Yuju!" runs into a giggle: only the word
    firstWordOnly: ['whee'] },
  en: { take: () => join(RAW, 'mochi-1.mp3'), from: Object.fromEntries(KINDS.map((k) => [k, 1])) },
  de: {
    take: (n) => (n === 1 ? join(RAW, 'de-mochi-1.mp3') : join(RAW, 'de-mochi', `take-${n}.mp3`)),
    word: (i, round) => join(RAW, 'de-mochi', `word-${String(i).padStart(2, '0')}-${round}.mp3`),
    from: { cranked: 3, boom: 3, bye: 2, oof: 1, ouch: 1, low: 5, shiny: 1, open: 5, saved: 2, pow: 'b', yum: 1, whee: 4 }
  }
}

const ff = (...args) => execFileSync(FF, ['-hide_banner', '-loglevel', 'error', '-y', ...args])
const probe = (file, filter) => spawnSync(FF, ['-hide_banner', '-i', file, '-af', filter, '-f', 'null', '-'], { encoding: 'utf8' }).stderr

/** The one word of a single-word read: everything between the silence before and after it. */
const spoken = (file) => {
  const log = probe(file, 'silencedetect=noise=-38dB:d=0.05')
  const [h, m, s] = /Duration: (\d+):(\d+):([\d.]+)/.exec(log).slice(1).map(Number)
  const total = h * 3600 + m * 60 + s
  const starts = [...log.matchAll(/silence_start: ([\d.-]+)/g)].map((x) => +x[1])
  const ends = [...log.matchAll(/silence_end: ([\d.-]+)/g)].map((x) => +x[1])
  const a = starts[0] !== undefined && starts[0] < 0.02 ? ends[0] : 0
  const last = starts.at(-1)
  const b = last !== undefined && (ends.length < starts.length || ends.at(-1) >= total - 0.03) && last > a ? last : total
  return { total, segs: [[a, b]] }
}

const langs = process.argv.slice(2)
if (!langs.length || langs.some((l) => !PICKS[l])) throw new Error(`which language? ${Object.keys(PICKS).join(' | ')}`)
const tmp = mkdtempSync(join(tmpdir(), 'volt-voice-'))
for (const lang of langs) {
  const pick = PICKS[lang]
  const out = join(root, 'public', 'audio', 'voice', lang)
  mkdirSync(out, { recursive: true })
  const takes = {}
  /** A source through the chain, with where its words are. */
  const prepared = (file, single, st) => takes[`${file}@${st}`] ||= (() => {
    const full = join(tmp, `${lang}-${Object.keys(takes).length}.wav`)
    // loudness levelling needs a few seconds to work on: a single word is only peak-levelled below
    ff('-i', file, '-af', single ? cute(st) : `${cute(st)},${LOUD}`, '-ar', '44100', '-ac', '1', full)
    let timing = full
    if (!single && pick.words) { timing = `${full}.dry.wav`; ff('-i', file, '-af', `highpass=f=120,${LOUD}`, '-ar', '44100', '-ac', '1', timing) }
    const c = single ? spoken(full) : cuts(FF, timing, pick.words ?? 13)
    if (!single && c.segs.length < KINDS.length) throw new Error(`${file}: found ${c.segs.length} words`)
    return { full, ...c }
  })()
  KINDS.forEach((kind, i) => {
    const from = pick.from[kind]
    const single = typeof from === 'string'
    const { full, total, segs } = prepared(single ? pick.word(i, from) : pick.take(from), single, pick.semitones?.[kind] ?? SEMITONES)
    const n = single ? 0 : i
    // a little air before and after, never into the neighbouring word
    const a = Math.max(n ? segs[n - 1][1] : 0, segs[n][0] - 0.03)
    const b = Math.min(n < segs.length - 1 ? segs[n + 1][0] : total, segs[n][1] + 0.08)
    const wav = join(tmp, `${lang}-${kind}.wav`)
    ff('-ss', a.toFixed(3), '-t', (b - a).toFixed(3), '-i', full, wav)
    let d = b - a
    if (pick.firstWordOnly?.includes(kind)) {
      const gap = [...probe(wav, 'silencedetect=noise=-34dB:d=0.04').matchAll(/silence_start: ([\d.-]+)/g)].map((x) => +x[1]).find((t) => t > 0.3)
      if (gap) { d = gap + 0.06; ff('-ss', a.toFixed(3), '-t', d.toFixed(3), '-i', full, wav) }
    }
    // every clip peaks alike, so no word jumps out of the mix
    const peak = Number(/max_volume: (-?[\d.]+) dB/.exec(probe(wav, 'volumedetect'))[1])
    const clip = join(out, `${kind}.ogg`)
    ff('-i', wav, '-af', `volume=${(-2 - peak).toFixed(1)}dB,afade=t=in:d=0.008,afade=t=out:st=${(d - 0.04).toFixed(3)}:d=0.04`,
      '-c:a', 'libvorbis', '-q:a', '3', '-ac', '1', clip)
    const mean = /mean_volume: (-?[\d.]+) dB/.exec(probe(clip, 'volumedetect'))[1]
    console.log(lang, kind.padEnd(8), `${d.toFixed(2)}s`, `mean ${mean} dB`)
  })
}
rmSync(tmp, { recursive: true, force: true })
