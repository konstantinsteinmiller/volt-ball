/**
 * ─── Render `public/audio/music/battle-theme.ogg` ───────────────────────────
 *
 * The default background track is a synth score (`battle-theme.html`, see its
 * header for the arrangement). This renders it in a PRIVATE headless Chrome
 * (the SFX chain's `withChrome`: own temp profile and debugging port), matches
 * the loudness of the track it replaced, caps the true peak, and encodes the
 * stereo Vorbis file the game loops.
 *
 *     node scripts/music/render-battle-theme.mjs           # render + encode
 *     node scripts/music/render-battle-theme.mjs --wav     # also keep the master WAV (in the temp folder)
 *
 * Needs Chrome (`CHROME=…`) and ffmpeg with libvorbis (`FFMPEG=…`; the
 * project's ffmpeg-static works). Build-time only; nothing here ships.
 */
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
if (!process.env.FFMPEG) { try { process.env.FFMPEG = require('ffmpeg-static') } catch { /* PATH ffmpeg */ } }
const { withChrome } = await import('../sfx/sfx-master.mjs')
const { FFMPEG, describe } = await import('../sfx/sfx-stats.mjs')

const HERE = dirname(fileURLToPath(import.meta.url))
const SYNTH = join(HERE, 'battle-theme.html')
const OUT = resolve(HERE, '../../public/audio/music/battle-theme.ogg')

/** The loudness of the 17 s theme this replaced (EBU R128 integrated), so the
 *  in-game music volume stays where players set it. */
const TARGET_LUFS = -17.8
const TRUE_PEAK = -1.5
const SAMPLE_RATE = 32000
/** Vorbis quality: stereo pads and a soft beat need little; ~0.75 MB for 83 s. */
const QUALITY = '1'

const ff = (args, loglevel = 'error') => {
  const r = spawnSync(FFMPEG, ['-y', '-hide_banner', '-loglevel', loglevel, ...args], { encoding: 'utf-8', maxBuffer: 1 << 26 })
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.stderr}`)
  return r.stderr
}

const wav16 = (pcm, sr, ch) => {
  const data = Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength)
  const h = Buffer.alloc(44)
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8)
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(ch, 22)
  h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * ch * 2, 28); h.writeUInt16LE(ch * 2, 32); h.writeUInt16LE(16, 34)
  h.write('data', 36); h.writeUInt32LE(data.length, 40)
  return Buffer.concat([h, data])
}

const work = mkdtempSync(join(tmpdir(), 'music-render-'))
try {
  console.log('rendering the score (two passes, keeping the second)…')
  const t0 = Date.now()
  const r = await withChrome(SYNTH, (evaluate) => evaluate(`window.renderSfx(${JSON.stringify({ sampleRate: SAMPLE_RATE })})`))
  const bytes = Buffer.from(r.pcm, 'base64')
  const pcm = new Int16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2)
  console.log(`  ${(r.frames / r.sampleRate).toFixed(2)} s stereo @ ${r.sampleRate} Hz in ${((Date.now() - t0) / 1000).toFixed(0)} s`)
  const raw = join(work, 'raw.wav')
  writeFileSync(raw, wav16(pcm, r.sampleRate, 2))

  // Loudness: two-pass linear loudnorm (a gain, not a dynamic squash), then
  // back to the render rate.
  const probe = ff(['-i', raw, '-af', `loudnorm=I=${TARGET_LUFS}:TP=${TRUE_PEAK}:LRA=11:print_format=json`, '-f', 'null', '-'], 'info')
  const m = JSON.parse(probe.slice(probe.lastIndexOf('{')))
  const master = join(work, 'master.wav')
  ff(['-i', raw, '-af', `loudnorm=I=${TARGET_LUFS}:TP=${TRUE_PEAK}:LRA=11:linear=true:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}`,
    '-ar', String(SAMPLE_RATE), '-c:a', 'pcm_s16le', master])
  ff(['-i', master, '-c:a', 'libvorbis', '-q:a', QUALITY, '-ar', String(SAMPLE_RATE), '-ac', '2',
    '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', OUT])
  // The master WAV goes to the temp folder, never next to the .ogg: anything
  // under public/ ships in every build.
  if (process.argv.includes('--wav')) {
    const keep = join(tmpdir(), 'battle-theme.master.wav')
    copyFileSync(master, keep)
    console.log(`  master WAV: ${keep}`)
  }
  const d = describe(OUT)
  console.log(`✓ ${OUT}`)
  console.log(`  ${d.duration.toFixed(2)} s · integrated ${d.integrated} LUFS · true peak ${d.truePeak} dBTP · max momentary ${d.maxMomentary}`)
} finally {
  try { rmSync(work, { recursive: true, force: true }) } catch { /* Windows lock */ }
}
