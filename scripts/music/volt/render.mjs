#!/usr/bin/env node
// Render out/<id>.mid → a mastered, seamlessly looping OGG (out/<id>.ogg).
//
//   SoundFont stems   every MIDI track on its own spessasynth_core processor (MuseScore_General.sf2,
//                     hermite interpolation, its built-in effects OFF) for loop + 4 s
//   Loop fold         each stem's post-loop ring-out is summed onto its head, so every release that
//                     crosses the loop point is already there: nothing is cut, nothing clicks
//   Mix               per-stem high-pass / EQ / seating, levels from each stem's measured active loudness
//   Space             a generated early-reflection IR and a short hall IR, applied as CIRCULAR
//                     convolutions (the tail of the last bar rings into the first)
//   Master            clean low end, a soft de-harshing dip, glue compressor, true-peak limiter at
//                     -1.5 dBTP and -15 LUFS, every stateful stage warmed on the loop's own end
//
//   node render.mjs [id ...] [--no-encode]

import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { BasicMIDI, SoundBankLoader, SpessaSynthProcessor, InterpolationTypes } from 'spessasynth_core'
import * as D from './dsp.mjs'
import { SONGS } from './compose.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const OUT = join(HERE, 'out')
const SF2 = join(HERE, '.cache', 'MuseScore_General.sf2')
const SR = 44100
const TAIL_S = 4
const args = process.argv.slice(2)
const wanted = args.filter((a) => !a.startsWith('--'))
const noEncode = args.includes('--no-encode')
const t0 = Date.now()
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...a)

// target = level (dB) relative to the lead over each stem's ACTIVE span; pan/width/depth seat it on a stage
const MIX = {
  Drums: { target: -3.5, pan: 0, width: 0.7, depth: 0.12, hpf: 38, eq: [{ type: 'peak', f: 350, q: 1.1, g: -2 }, { type: 'highshelf', f: 6500, g: -3.5 }, { type: 'peak', f: 9500, q: 0.8, g: -2 }] },
  Bass: { target: -4.5, pan: 0, width: 0.1, depth: 0.05, hpf: 32, eq: [{ type: 'peak', f: 220, q: 0.9, g: -2 }, { type: 'peak', f: 900, q: 1, g: 1.5 }], noRoom: false },
  'Rhythm guitar': { target: -10, pan: -0.55, width: 0.5, depth: 0.2, hpf: 80, eq: [{ type: 'peak', f: 3200, q: 1, g: -3 }, { type: 'highshelf', f: 6000, g: -3 }] },
  Strings: { target: -9.5, pan: 0, width: 1, depth: 0.55, hpf: 160, eq: [{ type: 'peak', f: 2800, q: 1, g: -2 }, { type: 'highshelf', f: 8000, g: -1 }] },
  Arpeggio: { target: -12, pan: 0.4, width: 0.6, depth: 0.35, hpf: 250, eq: [{ type: 'highshelf', f: 7000, g: -2 }] },
  Lead: { target: 0, pan: 0, width: 0.25, depth: 0.15, hpf: 120, eq: [{ type: 'peak', f: 3000, q: 1, g: -2 }, { type: 'highshelf', f: 7500, g: -2 }] },
  'Lead 2': { target: -2.5, pan: 0.18, width: 0.4, depth: 0.3, hpf: 140, eq: [{ type: 'peak', f: 3000, q: 1, g: -2.5 }, { type: 'highshelf', f: 7500, g: -2 }] },
  'Brass stabs': { target: -8, pan: -0.2, width: 0.5, depth: 0.4, hpf: 140, eq: [{ type: 'peak', f: 3000, q: 1.2, g: -3 }] }
}
const ROOM = { erWetDb: -10, hallWetDb: -12, erSend: [0.2, 0.5], hallSend: [0.15, 0.55], hallHpf: 220, hallLpf: 8500 }
const MASTER = {
  hpf: 30,
  eq: [{ type: 'peak', f: 300, q: 0.9, g: -1.5 }, { type: 'peak', f: 5200, q: 0.8, g: -1.2 }, { type: 'lp', f: 15500, q: 0.7 }],
  comp: { threshDb: -20, ratio: 2.2, kneeDb: 8, attackMs: 30, releaseMs: 220 },
  sat: { drive: 1.2, mix: 0.1 },
  targetLufs: -15,
  ceilingDbTP: -1.5
}

let bank = null
const loadBank = () => { if (bank) return bank; const b = readFileSync(SF2); bank = SoundBankLoader.fromArrayBuffer(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); return bank }

async function renderSf (events, total) {
  const synth = new SpessaSynthProcessor(SR, { effectsEnabled: false, maxBufferSize: 128, eventsEnabled: false })
  synth.soundBankManager.addSoundBank(loadBank(), 'main')
  await synth.processorInitialized
  synth.setSystemParameter('interpolationType', InterpolationTypes.hermite)
  synth.setSystemParameter('voiceCap', 600)
  synth.setSystemParameter('autoAllocateVoices', true)
  const outL = new Float32Array(total); const outR = new Float32Array(total)
  let ei = 0; let pos = 0; let preset = null
  while (pos < total) {
    while (ei < events.length && events[ei].s <= pos) {
      const { st, d } = events[ei++]; const ch = st & 0x0f
      switch (st & 0xf0) {
        case 0x90: d[1] > 0 ? synth.noteOn(ch, d[0], d[1]) : synth.noteOff(ch, d[0]); break
        case 0x80: synth.noteOff(ch, d[0]); break
        case 0xb0: synth.controllerChange(ch, d[0], d[1]); break
        case 0xc0: synth.programChange(ch, d[0]); preset = synth.midiChannels[ch].preset?.name; break
      }
    }
    const next = ei < events.length ? events[ei].s : total
    const n = Math.max(1, Math.min(128, next - pos, total - pos))
    synth.process(outL, outR, pos, n)
    pos += n
  }
  return { L: outL, R: outR, preset }
}

const activeLevel = (Lc, Rc) => {
  const w = Math.round(0.1 * SR); const lv = []
  for (let s = 0; s + w <= Lc.length; s += w) { let e = 0; for (let i = s; i < s + w; i++) e += Lc[i] * Lc[i] + Rc[i] * Rc[i]; lv.push(e / (2 * w)) }
  const mx = Math.max(...lv); const act = lv.filter((v) => v > mx * 1e-3)
  return 10 * Math.log10(act.reduce((a, b) => a + b, 0) / act.length + 1e-15)
}

async function renderSong (song) {
  const mid = readFileSync(join(OUT, `${song.id}.mid`))
  const midi = BasicMIDI.fromArrayBuffer(mid.buffer.slice(mid.byteOffset, mid.byteOffset + mid.byteLength), `${song.id}.mid`)
  const PPQ = midi.timeDivision
  const bpm = midi.tempoChanges.find((t) => t.ticks === 0 && t.tempo !== 120)?.tempo ?? midi.tempoChanges[midi.tempoChanges.length - 1].tempo
  const spb = 60 / bpm
  const tickToSample = (t) => Math.round(((t / PPQ) * spb) * SR)
  let loopEndTick = null
  for (const tr of midi.tracks) for (const e of tr.events) if (e.statusByte === 0x06 && new TextDecoder().decode(e.data) === 'loopEnd') loopEndTick = e.ticks
  const L = tickToSample(loopEndTick); const TOTAL = L + TAIL_S * SR
  log(`${song.id}: ${bpm} BPM, loop ${(L / SR).toFixed(3)} s`)
  const tracks = midi.tracks.map((tr) => ({ name: tr.name, events: tr.events.filter((e) => e.statusByte >= 0x80 && e.statusByte < 0xf0).map((e) => ({ s: tickToSample(e.ticks), st: e.statusByte, d: Array.from(e.data) })) })).filter((t) => t.events.some((e) => (e.st & 0xf0) === 0x90))

  const dry = [new Float32Array(L), new Float32Array(L)]; const erBus = [new Float32Array(L), new Float32Array(L)]; const hallBus = [new Float32Array(L), new Float32Array(L)]
  const report = []
  for (const tr of tracks) {
    const mx = MIX[tr.name]; if (!mx) throw new Error(`no MIX entry for ${tr.name}`)
    const r = await renderSf(tr.events, TOTAL)
    const fl = new Float32Array(L); const fr = new Float32Array(L)
    fl.set(r.L.subarray(0, L)); fr.set(r.R.subarray(0, L))
    for (let i = L; i < TOTAL; i++) { fl[(i - L) % L] += r.L[i]; fr[(i - L) % L] += r.R[i] }
    const chain = [...D.butter4('hp', mx.hpf), ...(mx.lpf ? D.butter4('lp', mx.lpf) : []), ...(mx.eq || [])]
    if (mx.depth > 0) chain.push({ type: 'highshelf', f: 5000, g: -3 * mx.depth })
    for (const spec of chain) for (const ch of [fl, fr]) D.biquadCircular(spec, SR, ch)
    D.place(fl, fr, { pan: mx.pan, width: mx.width }, SR)
    const level = activeLevel(fl, fr)
    const gain = D.dbToGain(mx.target - level - 18)
    const dryG = gain * (1 - 0.25 * mx.depth)
    const erG = gain * (ROOM.erSend[0] + ROOM.erSend[1] * mx.depth); const hallG = gain * (ROOM.hallSend[0] + ROOM.hallSend[1] * mx.depth)
    for (let c = 0; c < 2; c++) { const x = c ? fr : fl; for (let i = 0; i < L; i++) { const v = x[i]; dry[c][i] += v * dryG; erBus[c][i] += v * erG; hallBus[c][i] += v * hallG } }
    report.push({ stem: tr.name, preset: r.preset, activeDb: +level.toFixed(1) })
  }
  const erIR = D.earlyReflectionsIR(SR); const hallIR = D.hallIR(SR, { rt: [1.9, 1.7, 1.0, 0.55], lenS: 2.6, preDelayMs: 18 })
  for (const ch of hallBus) for (const sp of [...D.butter4('hp', ROOM.hallHpf), { type: 'lp', f: ROOM.hallLpf, q: 0.7 }]) D.biquadCircular(sp, SR, ch)
  const er = [D.convolveCircular(erBus[0], erIR[0]), D.convolveCircular(erBus[1], erIR[1])]
  const hall = [D.convolveCircular(hallBus[0], hallIR[0]), D.convolveCircular(hallBus[1], hallIR[1])]
  const erW = D.dbToGain(ROOM.erWetDb); const hallW = D.dbToGain(ROOM.hallWetDb)
  const mix = [new Float32Array(L), new Float32Array(L)]
  for (let c = 0; c < 2; c++) for (let i = 0; i < L; i++) mix[c][i] = dry[c][i] + er[c][i] * erW + hall[c][i] * hallW

  const [ML, MR] = mix
  for (const spec of [...D.butter4('hp', MASTER.hpf), ...MASTER.eq]) for (const ch of [ML, MR]) D.biquadCircular(spec, SR, ch)
  let lu = D.loudness(ML, MR, SR).integrated
  let g = D.dbToGain(-18 - lu); for (let i = 0; i < L; i++) { ML[i] *= g; MR[i] *= g }
  D.compress(ML, MR, SR, MASTER.comp)
  D.saturate(ML, MR, MASTER.sat)
  let pre = 0; let fL = null; let fR = null; let meas = null; let lim = null
  for (let it = 0; it < 6; it++) {
    lu = D.loudness(ML, MR, SR).integrated
    const gn = D.dbToGain(MASTER.targetLufs - lu + pre)
    fL = new Float32Array(L); fR = new Float32Array(L); for (let i = 0; i < L; i++) { fL[i] = ML[i] * gn; fR[i] = MR[i] * gn }
    lim = D.limitTruePeak(fL, fR, SR, { ceilingDb: MASTER.ceilingDbTP, lookMs: 2, releaseMs: 110 })
    meas = D.loudness(fL, fR, SR)
    const err = MASTER.targetLufs - meas.integrated
    if (Math.abs(err) < 0.05) break
    pre += err
  }
  const wav = join(OUT, `${song.id}-master.wav`)
  D.writeWav24(wav, fL, fR, SR)
  const stats = { id: song.id, name: song.name, bpm, seconds: +(L / SR).toFixed(3), samples: L, lufs: +meas.integrated.toFixed(2), lra: +meas.lra.toFixed(2), limiterMaxDb: +lim.maxReductionDb.toFixed(2), stems: report }
  log(`${song.id}: ${stats.lufs} LUFS, LRA ${stats.lra}, limiter ${stats.limiterMaxDb} dB`)
  if (!noEncode) {
    const ffmpeg = createRequire(join(HERE, '..', '..', '..', 'package.json'))('ffmpeg-static')
    const ogg = join(OUT, `${song.id}.ogg`)
    execFileSync(ffmpeg, ['-y', '-hide_banner', '-loglevel', 'error', '-i', wav, '-c:a', 'libvorbis', '-q:a', process.env.VORBIS_Q || '4', '-metadata', `title=${song.name}`, '-metadata', 'artist=Volt Ball', '-metadata', 'LOOPSTART=0', '-metadata', `LOOPLENGTH=${L}`, ogg])
    stats.oggBytes = statSync(ogg).size
    log(`${song.id}: OGG ${(stats.oggBytes / 1e6).toFixed(2)} MB`)
  }
  writeFileSync(join(OUT, `${song.id}.stats.json`), JSON.stringify(stats, null, 1))
}

mkdirSync(OUT, { recursive: true })
for (const song of SONGS) if (!wanted.length || wanted.includes(song.id)) await renderSong(song)
