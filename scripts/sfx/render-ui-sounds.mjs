/**
 * ─── Render the Rune & Gold UI interaction sounds (roadmap #12) ─────────────
 *
 * Renders each instrument graph in `ui-sounds.html` (see the set and the
 * instrument models there), loudness-matches it, limits the true peak and writes
 * public/audio/sfx/<name>.ogg:
 *
 *     node scripts/sfx/render-ui-sounds.mjs              # the whole set
 *     node scripts/sfx/render-ui-sounds.mjs ui-tap       # just one
 *
 * Needs Chrome (`CHROME=…`) and ffmpeg with libvorbis (`FFMPEG=…`). Build-time only.
 *
 * LEVELS. Every UI call plays at one gain (`UI_SFX_GAIN` in src/use/uiSound.ts,
 * 0.05 = −26 dB), so the relative weight of each sound lives HERE, as its max
 * momentary loudness. Landing levels (target − 26 dB):
 *   tick −56 · tab −52 · card −50 · tap −50 · back −48 · select −48 · refuse −48
 *   confirm −47 · notify −47 · star −46 · open −46 · reward −42
 * against the gameplay references at their call-site gains: a merge (`level-up`
 * at 0.05) lands at −52.6, a crit at about −45, the milestone chest at −39.8. So
 * a tap sits under a merge, a window opening level with a crit, and a reward
 * just under the biggest gameplay moments — never on top of the game.
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { master, renderPcm, withChrome } from './sfx-master.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const SYNTH = join(HERE, 'ui-sounds.html')
const OUT_DIR = resolve(HERE, '../../public/audio/sfx')

const TARGETS = {
  'ui-tick': -30,
  'ui-tab': -26,
  'ui-card': -24,
  'ui-tap': -24,
  'ui-back': -22,
  'ui-select': -22,
  'ui-refuse': -22,
  'ui-confirm': -21,
  'ui-notify': -21,
  'ui-star': -20,
  'ui-open': -20,
  'ui-reward': -16
}

const asked = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const names = asked.length ? asked : Object.keys(TARGETS)
for (const n of names) if (!(n in TARGETS)) throw new Error(`unknown sound ${n}`)

const work = mkdtempSync(join(tmpdir(), 'sfx-ui-'))
const renders = await withChrome(SYNTH, async (evaluate) => {
  const out = {}
  for (const n of names) out[n] = await renderPcm(evaluate, { name: n })
  return out
})
// The loudness meter's momentary window is 400 ms: a sound shorter than that reads as SILENCE (−120 LUFS) and the mastering
// pushed tick / tab / card +90 dB into the limiter (pure distortion). Pad to 0.5 s of trailing silence so it can be measured.
const MIN_S = 0.5
const padded = (pcm, sr) => {
  const n = Math.ceil(MIN_S * sr)
  if (pcm.length >= n) return pcm
  const out = new Float32Array(n)
  out.set(pcm)
  return out
}
for (const n of names) {
  const { sampleRate } = renders[n]
  const pcm = padded(renders[n].pcm, sampleRate)
  const out = join(OUT_DIR, `${n}.ogg`)
  const r = master(pcm, sampleRate, out, work, { targetMaxMomentary: TARGETS[n] })
  console.log(`[ui-sfx] ${n.padEnd(11)} raw maxM ${String(r.raw.maxMomentary).padStart(6)} → gain ${r.gainDb.toFixed(1).padStart(5)} dB, limiter ${r.reducedMs.toFixed(1)} ms · ${JSON.stringify(r.final)}`)
}
try { rmSync(work, { recursive: true, force: true }) } catch { /* temp */ }
