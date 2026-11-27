/**
 * ─── Render the four atmospheric tracks into src/assets/music/atmos-<id>.ogg ──
 *
 *     node scripts/music/render-atmos-tracks.mjs               # all four
 *     node scripts/music/render-atmos-tracks.mjs cloister      # one
 *
 * The scores live in `atmos-tracks.html` (see its header). Same private-Chrome + ffmpeg pipeline as the battle theme. Each file is
 * levelled to the same loudness, and a loop-seam check compares the jump from the last sample back to the first with the
 * typical sample-to-sample jump, so a click at the loop point is caught here.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
if (!process.env.FFMPEG) { try { process.env.FFMPEG = require('ffmpeg-static') } catch { /* PATH ffmpeg */ } }
const { withChrome } = await import('../sfx/sfx-master.mjs')
const { FFMPEG, describe } = await import('../sfx/sfx-stats.mjs')

const HERE = dirname(fileURLToPath(import.meta.url))
const SYNTH = join(HERE, 'atmos-tracks.html')
const OUTDIR = resolve(HERE, '../../src/assets/music')
const IDS = ['cloister', 'harbor', 'crossing', 'hearth']
const ids = process.argv.slice(2).filter(a => IDS.includes(a))
const SAMPLE_RATE = 44100
const TARGET_LUFS = -19
const TRUE_PEAK = -1.5

const ff = (args, loglevel = 'error') => {
  const r = spawnSync(FFMPEG, ['-y', '-hide_banner', '-loglevel', loglevel, ...args], { encoding: 'utf-8', maxBuffer: 1 << 27 })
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

mkdirSync(OUTDIR, { recursive: true })
const work = mkdtempSync(join(tmpdir(), 'atmos-render-'))
try {
  for (const id of (ids.length ? ids : IDS)) {
    console.log(`rendering ${id} (two passes, keeping the second)…`)
    const t0 = Date.now()
    const r = await withChrome(SYNTH, (evaluate) => evaluate(`window.renderTrack(${JSON.stringify({ id, sampleRate: SAMPLE_RATE })})`))
    const bytes = Buffer.from(r.pcm, 'base64')
    const pcm = new Int16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2)
    console.log(`  ${r.name}: ${(r.frames / r.sampleRate).toFixed(2)} s in ${((Date.now() - t0) / 1000).toFixed(0)} s`)
    // loop seam: the step from the last frame to the first vs the usual step
    const n = pcm.length / 2
    let sum = 0
    for (let i = 1; i < 20000 && i < n; i++) sum += Math.abs(pcm[2 * i] - pcm[2 * (i - 1)])
    const usual = sum / 20000
    const seam = Math.abs(pcm[0] - pcm[2 * (n - 1)])
    console.log(`  loop seam jump ${seam} vs usual step ${usual.toFixed(1)} (${seam <= usual * 6 + 40 ? 'ok' : 'CHECK'})`)
    const raw = join(work, `${id}.raw.wav`)
    writeFileSync(raw, wav16(pcm, r.sampleRate, 2))
    const probe = ff(['-i', raw, '-af', `loudnorm=I=${TARGET_LUFS}:TP=${TRUE_PEAK}:LRA=11:print_format=json`, '-f', 'null', '-'], 'info')
    const m = JSON.parse(probe.slice(probe.lastIndexOf('{')))
    const master = join(work, `${id}.master.wav`)
    ff(['-i', raw, '-af', `loudnorm=I=${TARGET_LUFS}:TP=${TRUE_PEAK}:LRA=11:linear=true:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}`,
      '-ar', String(SAMPLE_RATE), '-c:a', 'pcm_s16le', master])
    const out = join(OUTDIR, `atmos-${id}.ogg`)
    ff(['-i', master, '-c:a', 'libvorbis', '-q:a', '4', '-ar', String(SAMPLE_RATE), '-ac', '2', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', out])
    const d = describe(out)
    console.log(`  ✓ ${out}\n    ${d.duration.toFixed(2)} s · ${d.integrated} LUFS · true peak ${d.truePeak} dBTP`)
  }
} finally {
  try { rmSync(work, { recursive: true, force: true }) } catch { /* Windows lock */ }
}
