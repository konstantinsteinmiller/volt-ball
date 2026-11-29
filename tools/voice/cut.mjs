// Cut the picked audition take into the game's callout clips.
//   node tools/voice/cut.mjs            -> public/audio/voice/en/<callout>.ogg
// (then add the language to VOICE_LANGS in src/game/volt/audio.js)
//
// The pick: Mochi, take 1, "Cute" (3 semitones up, formants moving along). The take says every callout
// in WORDS order with a pause between them; the same chain as the audition page, then one cut per word.
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cuts } from './cuts.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const FF = createRequire(join(root, '..', 'mega-droid', 'package.json'))('ffmpeg-static')
const TAKE = join(root, 'reports', 'voices-2026-11-29', 'raw', 'mochi-1.mp3')
const SEMITONES = 3
// the take's words, in order (the 13th, a laugh, has no callout)
const KINDS = ['cranked', 'boom', 'bye', 'oof', 'ouch', 'low', 'shiny', 'open', 'saved', 'pow', 'yum', 'whee', null]
const CHAIN = [
  `rubberband=pitch=${(2 ** (SEMITONES / 12)).toFixed(4)}:formant=shifted:pitchq=quality`,
  'highpass=f=120',
  'equalizer=f=3200:t=q:w=1.2:g=2',
  'loudnorm=I=-16:TP=-1.5:LRA=11'
].join(',')

const ff = (...args) => execFileSync(FF, ['-hide_banner', '-loglevel', 'error', '-y', ...args])
const probe = (file, filter) => spawnSync(FF, ['-hide_banner', '-i', file, '-af', filter, '-f', 'null', '-'], { encoding: 'utf8' }).stderr

const tmp = mkdtempSync(join(tmpdir(), 'volt-voice-'))
const full = join(tmp, 'full.wav')
ff('-i', TAKE, '-af', CHAIN, '-ar', '44100', '-ac', '1', full)

const { total, segs } = cuts(FF, full, KINDS.length)
if (segs.length !== KINDS.length) throw new Error(`expected ${KINDS.length} words, found ${segs.length}`)

const out = join(root, 'public', 'audio', 'voice', 'en')
mkdirSync(out, { recursive: true })
KINDS.forEach((kind, i) => {
  if (!kind) return
  // a little air before and after, never into the neighbouring word
  const a = Math.max(i ? segs[i - 1][1] : 0, segs[i][0] - 0.03)
  const b = Math.min(i < segs.length - 1 ? segs[i + 1][0] : total, segs[i][1] + 0.08)
  const wav = join(tmp, `${kind}.wav`)
  ff('-ss', a.toFixed(3), '-t', (b - a).toFixed(3), '-i', full, wav)
  // every clip peaks alike, so no word jumps out of the mix
  const peak = Number(/max_volume: (-?[\d.]+) dB/.exec(probe(wav, 'volumedetect'))[1])
  const d = b - a
  ff('-i', wav, '-af', `volume=${(-2 - peak).toFixed(1)}dB,afade=t=in:d=0.008,afade=t=out:st=${(d - 0.04).toFixed(3)}:d=0.04`,
    '-c:a', 'libvorbis', '-q:a', '3', '-ac', '1', join(out, `${kind}.ogg`))
  console.log(kind.padEnd(8), `${d.toFixed(2)}s`)
})
rmSync(tmp, { recursive: true, force: true })
