#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════════
//  VOLT BALL: the soundtrack, composed in code
//  6 loops: 3 gameplay runs ("run") and 3 boss fights ("boss"), ~60 s each.
// ════════════════════════════════════════════════════════════════════════════
//
// Mega Man X's band, in our own tunes: a punchy drum kit, a finger-style electric bass
// that locks with the kick, muted rhythm guitars, a lead guitar or brass carrying the
// theme, string pads for the harmony, a clean electric piano/vibraphone arpeggio on top.
// Every part is written note by note here (pitches, velocities, articulation, humanised
// timing) and written out as a Standard MIDI File per song; render.mjs turns it into audio.
//
//   node compose.mjs [id ...]      → out/<id>.mid   (all six when no id is given)
//
// Loops are seamless by construction: the last bar is a dominant turnaround with a fill
// that lands on the first downbeat of bar 1, and the renderer folds every ring-out onto
// the loop head.

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out')
export const PPQ = 480

// ─── deterministic humanisation ──────────────────────────────────────────────
const mulberry32 = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

// ─── pitch helpers ───────────────────────────────────────────────────────────
const MINOR = [0, 2, 3, 5, 7, 8, 10]
const DORIAN = [0, 2, 3, 5, 7, 9, 10]
const PHRYG = [0, 1, 3, 5, 7, 8, 10]
const HARM = [0, 2, 3, 5, 7, 8, 11]
/** Scale degree token → semitones above the tonic. 1 = tonic, 8 = octave, 0 = the 7th below, '#' raises a semitone (7# = leading tone). */
const degSemi = (scale, d, sharp = 0) => { const i = d - 1, o = Math.floor(i / 7); return o * 12 + scale[((i % 7) + 7) % 7] + sharp }

// chord = [root semitone above tonic, 'm' | '' | '7' | 'm7' | 'sus']
const triad = (q) => (q === 'm' || q === 'm7' ? [0, 3, 7] : q === 'sus' ? [0, 5, 7] : [0, 4, 7])
const seventh = (q) => (q === 'm7' ? 10 : q === '7' ? 10 : null)

// ─── the six songs ───────────────────────────────────────────────────────────
// themes: A = four 2-bar phrases written as "degree/beats" tokens ('r' = rest, 7# = raised 7th);
// each phrase must add up to 8 beats. B is the contrasting section, C (boss only) the climax.
// prog: 8 bar chords per section ([semitone root, quality]).
const i = [0, 'm'], iv = [5, 'm'], v = [7, 'm'], V = [7, ''], III = [3, ''], VI = [8, ''], VII = [10, ''], II = [2, ''], bII = [1, ''], iiº = [2, 'm']
const V7 = [7, '7']

export const SONGS = [
  {
    id: 'run-1', kind: 'run', name: 'Stormrunner', note: 'driving rock run, overdriven guitar theme, trumpet answers in the bridge',
    tonic: 64, scale: MINOR, bpm: 128, form: [['intro', 2], ['A', 8], ['B', 8], ['A2', 8], ['tail', 6]],
    lead: 29, lead2: 56, comp: 27, pad: 48, arp: 11, bass: 34, drums: 'rock', seed: 11,
    prog: { A: [i, VI, III, VII, i, VI, iv, V], B: [iv, VII, III, VI, iv, i, VI, V], tail: [VI, VII, i, VI, iv, V] },
    A: ['1/.5 1/.5 3/.5 5/.5 8/1.5 7/.5 5/1 3/1 5/2', '6/.5 6/.5 8/.5 6/.5 5/1.5 3/.5 2/.5 3/.5 5/.5 3/.5 2/2', '1/.5 1/.5 3/.5 5/.5 8/1.5 7/.5 5/1 3/1 5/2', '3/.5 5/.5 8/.5 10/.5 12/1.5 10/.5 8/1 7#/1 8/2'],
    B: ['r/.5 5/.5 5/.5 6/.5 8/1 6/1 5/1.5 3/.5 5/1 6/1', '8/.75 8/.75 10/.5 9/1 8/1 6/.5 8/.5 6/.5 5/.5 3/2', 'r/.5 5/.5 5/.5 6/.5 8/1 6/1 5/1.5 3/.5 5/1 6/1', '10/.5 9/.5 8/.5 6/.5 5/1 3/1 2/.5 3/.5 5/.5 7#/.5 8/2']
  },
  {
    id: 'run-2', kind: 'run', name: 'Static Heart', note: 'brighter dorian groove, sax lead, bouncy slap-style bass',
    tonic: 69, scale: DORIAN, bpm: 136, form: [['intro', 2], ['A', 8], ['B', 8], ['A2', 8], ['tail', 8]],
    lead: 66, lead2: 29, comp: 27, pad: 50, arp: 4, bass: 33, drums: 'funk', seed: 23,
    prog: { A: [i, [5, ''], i, [5, ''], VII, VI, [7, 'm'], V7], B: [[5, ''], VII, i, [7, 'm'], [5, ''], VII, [2, 'm'], V7], tail: [i, [5, ''], VII, VI, iv, [7, 'm'], [2, 'm'], V7] },
    A: ['r/.5 5/.5 8/.5 7/.5 5/1 3/.5 5/.5 6/1 5/1 3/1', '2/.5 3/.5 5/.5 3/.5 2/1 1/.5 2/.5 3/1.5 r/.5 5/.5 5/.5', 'r/.5 5/.5 8/.5 7/.5 5/1 3/.5 5/.5 6/1 5/1 3/1', '8/.75 10/.75 8/.5 7/1 5/1 3/.5 5/.5 2/1 1/1'],
    B: ['10/1 8/.5 10/.5 12/1 10/1 8/1.5 6/.5 5/1 r/1', '9/.5 8/.5 6/.5 8/.5 9/1 8/1 6/.5 5/.5 3/1 2/1', '10/1 8/.5 10/.5 12/1 10/1 8/1.5 6/.5 5/1 r/1', '12/.5 10/.5 8/.5 6/.5 5/1 6/.5 5/.5 3/1 5/1 7#/1']
  },
  {
    id: 'run-3', kind: 'run', name: 'Rainline', note: 'steadier and more melodic, brass theme over clean guitar and strings',
    tonic: 62, scale: MINOR, bpm: 120, form: [['intro', 2], ['A', 8], ['B', 8], ['A2', 8], ['tail', 4]],
    lead: 61, lead2: 27, comp: 28, pad: 49, arp: 46, bass: 33, drums: 'half', seed: 37,
    prog: { A: [i, III, VII, VI, i, III, iv, V], B: [VI, VII, i, iv, VI, VII, V, i], tail: [VI, VII, V, V7] },
    A: ['3/1.5 5/.5 8/1 7/1 5/2 r/2', '6/1.5 5/.5 3/1 2/1 3/2 r/2', '3/1.5 5/.5 8/1 10/1 8/1 7/.5 6/.5 5/2', '6/1 5/1 3/1 2/1 1/1.5 2/.5 3/2'],
    B: ['8/1 8/.5 10/.5 12/1 10/1 8/2 r/2', '6/1 6/.5 8/.5 10/1 8/1 6/2 r/2', '8/1 8/.5 10/.5 12/1.5 14/.5 12/1 10/1 8/2', '10/1 9/1 8/1 6/1 5/1 7#/1 8/2']
  },
  {
    id: 'boss-1', kind: 'boss', name: 'Overload', note: 'relentless double-kick, distortion guitar, harmonic-minor riffs',
    tonic: 61, scale: HARM, bpm: 160, form: [['intro', 4], ['A', 8], ['B', 8], ['A2', 8], ['C', 8], ['tail', 4]],
    lead: 30, lead2: 48, comp: 30, pad: 48, arp: 11, bass: 34, drums: 'metal', seed: 41,
    prog: { A: [i, i, bII, i, VI, V, i, V7], B: [VI, V, i, i, iv, V, i, V7], C: [i, bII, i, bII, VI, VII, V, V7], tail: [VI, V, bII, V7] },
    A: ['1/.5 1/.5 1/.5 3/.5 1/.5 2/.5 1/1 r/.5 5/.5 4/1 3/1', '1/.5 1/.5 1/.5 6/.5 5/.5 4/.5 3/1 r/1 4/.5 3/.5 2/.5 1/.5', '1/.5 1/.5 1/.5 3/.5 1/.5 2/.5 1/1 5/.5 6/.5 8/1 7#/1', '5/1 6/.5 5/.5 4/1 3/1 2/.5 3/.5 4/.5 2/.5 1/2'],
    B: ['8/1 7#/1 6/1 5/1 4/1.5 3/.5 2/1 1/1', '3/.5 5/.5 8/.5 5/.5 3/.5 5/.5 8/1 7#/.5 8/.5 10/1 8/1', '8/1 7#/1 6/1 5/1 4/1.5 3/.5 2/1 1/1', '1/.5 2/.5 3/.5 4/.5 5/.5 6/.5 7#/.5 8/.5 7#/1 5/1 7#/2']
  },
  {
    id: 'boss-2', kind: 'boss', name: 'Cold Circuit', note: 'darker and heavier phrygian drive, brass stabs, a slower menace',
    tonic: 66, scale: PHRYG, bpm: 152, form: [['intro', 4], ['A', 8], ['B', 8], ['A2', 8], ['C', 8], ['tail', 2]],
    lead: 62, lead2: 30, comp: 30, pad: 48, arp: 46, bass: 33, drums: 'metal', seed: 53,
    prog: { A: [i, bII, i, bII, i, VII, VI, V], B: [iv, i, iv, i, VI, VII, bII, V], C: [i, bII, VII, VI, i, bII, V, V], tail: [VI, V] },
    A: ['1/1 1/.5 2/.5 1/1 r/1 3/.5 2/.5 1/.5 2/.5 3/1 r/1', '1/1 1/.5 2/.5 1/1 r/1 5/.5 4/.5 3/.5 2/.5 1/2', '1/1 1/.5 2/.5 1/1 r/1 3/.5 2/.5 1/.5 2/.5 3/1 5/1', '4/1 5/1 6/1 5/1 4/.5 3/.5 2/1 1/1 r/1'],
    B: ['5/1.5 4/.5 3/1 2/1 1/1.5 2/.5 3/1 r/1', '8/1 7/1 6/1 5/1 4/1 3/1 2/2', '5/1.5 4/.5 3/1 2/1 1/1.5 2/.5 3/1 5/1', '8/.5 7/.5 6/.5 5/.5 4/.5 3/.5 2/.5 1/.5 2/1 3/1 5/2']
  },
  {
    id: 'boss-3', kind: 'boss', name: 'Final Surge', note: 'fastest and most heroic, trumpet over distortion, big-chorus climax',
    tonic: 59, scale: MINOR, bpm: 168, form: [['intro', 4], ['A', 8], ['B', 8], ['A2', 8], ['C', 8], ['tail', 6]],
    lead: 56, lead2: 30, comp: 30, pad: 48, arp: 11, bass: 34, drums: 'metal', seed: 67,
    prog: { A: [i, VI, III, VII, i, VI, iv, V], B: [VI, VII, i, III, iv, VII, V, V], C: [VI, VII, i, i, VI, VII, V, V], tail: [VI, VII, V, V7, i, V] },
    A: ['1/.5 3/.5 5/.5 8/.5 7/1 5/1 6/.5 5/.5 3/1 5/1', '4/.5 6/.5 8/.5 10/.5 9/1 8/1 6/.5 5/.5 3/1 2/1', '1/.5 3/.5 5/.5 8/.5 7/1 5/1 6/.5 5/.5 3/1 5/1', '6/1 8/1 10/1 12/1 11/.5 10/.5 8/1 7#/1 8/1'],
    B: ['5/1 8/1 7/.5 6/.5 5/1 3/1 5/1 r/1', '6/1 8/1 10/.5 9/.5 8/1 6/1 8/1 r/1', '5/1 8/1 7/.5 6/.5 5/1 3/1 5/.5 6/.5 8/1', '10/1 12/1 14/1 12/1 10/1 9/1 8/2'],
    C: ['8/1 8/.5 10/.5 12/2 10/1 8/1 7#/1', '8/1 8/.5 10/.5 12/2 14/1 12/1 10/1', '15/1 14/1 12/1 10/1 8/1 10/1 12/2', '12/1 10/1 8/1 7#/1 8/4']
  }
]
// a phrase written one beat short holds its last note to the barline (hand-written melodies drift by a beat)
for (const sg of SONGS) for (const k of ['A', 'B', 'C']) if (sg[k]) sg[k] = sg[k].map((t) => {
  const toks = t.split(/\s+/), sum = toks.reduce((x, y) => x + parseFloat(y.split('/')[1]), 0)
  if (Math.abs(sum - 7) > 1e-6) return t
  const [d, l] = toks[toks.length - 1].split('/'); toks[toks.length - 1] = `${d}/${parseFloat(l) + 1}`; return toks.join(' ')
})
// a boss climax without its own theme reuses the A theme an octave up (boss-1/2 define none above)

// ─── drum patterns (16th grid per bar; 'x' hit, '.' rest, 'g' ghost) ─────────
const K = 36, S = 38, HC = 42, HO = 46, CR = 49, T1 = 50, T2 = 47, T3 = 45, RD = 51
const DR = {
  rock: { kick: 'x...x.x...x.x...', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', open: '......x.......x.' },
  funk: { kick: 'x..x..x...x.x...', snare: '....x..g....x.gx', hat: 'xxxxxxxxxxxxxxxx', open: '..............x.' },
  half: { kick: 'x.......x.x.....', snare: '........x.......', hat: 'x.x.x.x.x.x.x.x.', open: '......x.......x.' },
  metal: { kick: 'x.xxx.x.xx.xx.x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', open: '................', ride: 'x...x...x...x...' }
}

// ─── the writer ──────────────────────────────────────────────────────────────
const midiName = (p) => ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][p % 12] + (Math.floor(p / 12) - 1)

export function compose (song) {
  const rnd = mulberry32(song.seed)
  const jit = () => (rnd() + rnd() + rnd() - 1.5) / 1.5
  const bars = song.form.reduce((a, [, n]) => a + n, 0)
  const spb = 60 / song.bpm
  const tracks = {}
  const T = (name, program, channel) => (tracks[name] ??= { name, program, channel, notes: [] })
  const note = (tr, pitch, start, dur, vel, { late = 0.012, loose = true } = {}) => {
    const t = start + (loose ? jit() * late : 0)
    tr.notes.push({ p: Math.max(0, Math.min(127, Math.round(pitch))), s: Math.max(0, t), d: Math.max(0.05, dur), v: Math.max(1, Math.min(127, Math.round(vel + (loose ? jit() * 5 : 0)))) })
  }
  // sections → bar ranges
  let b0 = 0; const secs = []
  for (const [name, n] of song.form) { secs.push({ name, from: b0, n }); b0 += n }
  const secAt = (bar) => secs.find((s) => bar >= s.from && bar < s.from + s.n)
  const progFor = (sec) => {
    const P = song.prog
    const key = sec.name === 'A2' ? 'A' : sec.name === 'intro' ? 'A' : sec.name === 'C' ? (P.C ? 'C' : 'A') : sec.name
    return P[key]
  }
  const chordAtBar = (bar) => { const s = secAt(bar); const p = progFor(s); return p[(bar - s.from) % p.length] }
  const tonic = song.tonic
  const chordPcs = (c) => triad(c[1]).map((x) => tonic + c[0] + x)
  const rootOf = (c, base) => { let r = tonic + c[0]; while (r < base) r += 12; while (r >= base + 12) r -= 12; return r }

  const drums = T('Drums', 0, 9), bass = T('Bass', song.bass, 1), comp = T('Rhythm guitar', song.comp, 2), pad = T('Strings', song.pad, 3)
  const arp = T('Arpeggio', song.arp, 4), lead = T('Lead', song.lead, 5), lead2 = T('Lead 2', song.lead2, 6), stabs = T('Brass stabs', 61, 7)
  const style = DR[song.drums]
  const isBoss = song.kind === 'boss'

  for (let bar = 0; bar < bars; bar++) {
    const sec = secAt(bar), c = chordAtBar(bar), nextC = chordAtBar((bar + 1) % bars)
    const t0 = bar * 4, last = bar === bars - 1
    const energy = { intro: 0.6, A: 0.8, B: 0.75, A2: 0.95, C: 1, tail: 0.85 }[sec.name]
    const introBar = sec.name === 'intro' ? bar - sec.from : 99

    // ── drums ──
    const step = 0.25
    const fillBar = last || (bar - sec.from) % 8 === 7
    for (let g = 0; g < 16; g++) {
      const t = t0 + g * step
      if (fillBar && g >= 12) continue
      const hit = (arr, ch) => arr && arr[g] === ch
      if (introBar === 0 && sec.name === 'intro' && !isBoss && g % 4 !== 0 && !hit(style.hat, 'x')) continue
      if (style.kick[g] === 'x' && !(introBar === 0 && isBoss && g > 0)) note(drums, K, t, 0.12, 100 + energy * 14, { late: 0.006 })
      if (style.snare[g] === 'x') note(drums, S, t, 0.12, 100 + energy * 12, { late: 0.006 })
      if (style.snare[g] === 'g') note(drums, S, t, 0.08, 38, { late: 0.006 })
      if (style.ride && (sec.name === 'A2' || sec.name === 'C') && style.ride[g] === 'x') note(drums, RD, t, 0.4, 80, { late: 0.006 })
      else if (style.hat[g] === 'x') note(drums, HC, t, 0.1, g % 4 === 0 ? 86 : 62, { late: 0.006 })
      if (style.open[g] === 'x' && (sec.name !== 'intro' || introBar > 0)) note(drums, HO, t, 0.3, 74, { late: 0.006 })
    }
    if (fillBar) { // a four-tom run into the next section / the loop
      const toms = [T1, T1, T2, T3]; for (let g = 0; g < 4; g++) { note(drums, S, t0 + 3 + g * 0.25, 0.12, 80 + g * 9, { late: 0.004 }); if (g % 2 === 1) note(drums, toms[g], t0 + 3 + g * 0.25, 0.2, 100, { late: 0.004 }) }
      note(drums, K, t0 + 3, 0.12, 110, { late: 0.004 })
    }
    if (bar === sec.from && !(last)) note(drums, CR, t0, 1.5, 104, { late: 0.004 })
    if (bar === 0) note(drums, CR, t0, 1.5, 100, { late: 0.004 })

    // ── bass: roots on the kick, octave jumps, a walk into the next chord ──
    const rb = rootOf(c, 28), rn = rootOf(nextC, 28)
    const bassPat = isBoss ? [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3, 3.25, 3.5, 3.75] : song.drums === 'funk' ? [0, 0.75, 1.5, 2, 2.75, 3.25, 3.5] : song.drums === 'half' ? [0, 1.5, 2, 3, 3.5] : [0, 0.5, 1.5, 2, 2.5, 3, 3.5]
    bassPat.forEach((p, k) => {
      let pitch = rb
      if (!isBoss && k % 3 === 2) pitch = rb + 12
      if (isBoss && (k % 4 === 3)) pitch = rb + 12
      if (p >= 3.5 && !isBoss) pitch = rn > rb ? rb + 7 : rb + 10
      if (introBar === 0 && p % 1 !== 0) return
      note(bass, pitch, t0 + p, isBoss ? 0.2 : 0.4, 84 + (p % 1 === 0 ? 10 : 0) + energy * 8)
    })

    // ── rhythm guitar: palm-muted power chords on the 8ths (16ths in boss), open chords in B ──
    if (introBar > 0 || sec.name !== 'intro') {
      const r = rootOf(c, 40); const pcs = [r, r + 7, r + 12]
      if (sec.name === 'B' && !isBoss) for (const p of triad(c[1])) note(comp, rootOf([c[0] + p, ''], 52) , t0, 3.8, 62 + energy * 8, { late: 0.02 })
      else for (let g = 0; g < (isBoss ? 16 : 8); g++) {
        const p = g * (isBoss ? 0.25 : 0.5); if (fillBar && p >= 3) continue
        const accent = isBoss ? g % 4 === 0 : g % 2 === 0
        for (const x of pcs) note(comp, x, t0 + p, isBoss ? 0.18 : 0.35, accent ? 90 : 66)
      }
    }

    // ── strings: sustained chord pads, voice-led by nearest pitch ──
    { const pcs = chordPcs(c); const base = 55; const ch = pcs.map((x) => { let y = x; while (y < base) y += 12; while (y >= base + 12) y -= 12; return y }).sort((a, b) => a - b); const o7 = seventh(c[1]); if (o7 != null) ch.push(tonic + c[0] + o7 + 12)
      if (sec.name !== 'intro' || introBar > 0) for (const x of ch) note(pad, x, t0, 3.95, 54 + energy * 16, { late: 0.025 }) }

    // ── arpeggio: 16ths up the chord in the intro and the A sections ──
    if ((sec.name === 'intro' && !isBoss) || sec.name === 'A' || sec.name === 'A2' || (isBoss && sec.name === 'intro')) {
      const tones = chordPcs(c).map((x) => { let y = x; while (y < 72) y += 12; while (y >= 84) y -= 12; return y }).sort((a, b) => a - b)
      const seq = [0, 1, 2, 1, 0, 1, 2, 1]
      for (let g = 0; g < (isBoss ? 16 : 8); g++) { const p = g * (isBoss ? 0.25 : 0.5); if (fillBar && p >= 3.5) continue; note(arp, tones[seq[g % 8] % 3] + (g % 8 === 7 ? 12 : 0), t0 + p, isBoss ? 0.2 : 0.4, 54 + (g % 4 === 0 ? 10 : 0), { late: 0.006 }) }
    }

    // ── brass stabs on the off-beats of climax / second-A bars (boss and run alike) ──
    if (sec.name === 'C' || (isBoss && sec.name === 'A2') || (!isBoss && sec.name === 'A2' && (bar - sec.from) % 2 === 1)) {
      const r = rootOf(c, 52); for (const x of [r, r + (c[1] === 'm' ? 3 : 4), r + 7]) { note(stabs, x, t0 + 1.5, 0.35, 96); note(stabs, x, t0 + 3.5, 0.35, 90) }
    }
  }

  // ── melodies: the themes, written as degree/beat tokens ──
  const place = (track, phrases, fromBar, octave, vel, repeatLast) => {
    phrases.forEach((txt, k) => {
      let beat = (fromBar + k * 2) * 4; let sum = 0
      for (const tok of txt.split(/\s+/)) {
        const [d, len] = tok.split('/'); const L = parseFloat(len); sum += L
        if (d !== 'r') {
          const sharp = d.endsWith('#') ? 1 : 0; const deg = parseInt(d)
          const pitch = tonic + degSemi(song.scale === HARM || song.scale === PHRYG ? song.scale : song.scale, deg, sharp) + octave
          note(track, pitch, beat, Math.max(0.2, L * 0.94), vel + (L >= 1 ? 6 : 0), { late: 0.01 })
        }
        beat += L
      }
      if (Math.abs(sum - 8) > 1e-6) throw new Error(`${song.id}: a phrase adds up to ${sum} beats, not 8: ${txt}`)
    })
  }
  const sec = (n) => secs.find((s) => s.name === n)
  const A = sec('A'), B = sec('B'), A2 = sec('A2'), C = sec('C'), tail = sec('tail')
  const oct = song.kind === 'run' ? 12 : 12
  place(lead, song.A, A.from, oct, 96)                       // theme, lead instrument
  place(lead2, song.B, B.from, oct, 90)                      // bridge, the second voice answers
  place(lead, song.A, A2.from, oct, 104)                     // theme again, now doubled
  place(lead2, song.A, A2.from, oct + 12, 84)                // ...an octave up
  place(pad, song.A, A2.from, oct - 12, 50)                  // ...and the strings sing it low
  if (C) { place(lead, song.C || song.A, C.from, oct, 108); place(lead2, song.C || song.A, C.from, oct + 12, 90); place(lead, song.B, C.from, oct + 12, 0) }
  // tail: the theme's head, then a turnaround back to bar 1
  { const head = song.A[0].split(/\s+/).slice(0, 5).join(' '); let beat = tail.from * 4; for (const tok of head.split(/\s+/)) { const [d, len] = tok.split('/'); const L = parseFloat(len); if (d !== 'r') note(lead, tonic + degSemi(song.scale, parseInt(d), d.endsWith('#') ? 1 : 0) + oct, beat, L * 0.9, 90, { late: 0.01 }); beat += L } }

  // ── intro / tail breathing: kill rhythm guitar + stabs in bar 1 of the intro (already skipped), thin the tail ──
  // (the arrangement above already leaves the intro to drums, bass and arpeggio)

  return { song, bars, spb, tracks: Object.values(tracks).filter((t) => t.notes.length) }
}

// ─── Standard MIDI File ──────────────────────────────────────────────────────
const vlq = (n) => { const out = [n & 0x7f]; while ((n >>>= 7)) out.unshift((n & 0x7f) | 0x80); return out }
const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
const u16 = (n) => [(n >>> 8) & 255, n & 255]
const str = (s) => [...Buffer.from(s, 'latin1')]
const tick = (beat) => Math.round(beat * PPQ)
function chunk (type, bytes) { return [...str(type), ...u32(bytes.length), ...bytes] }
function trackChunk (events) {
  events.sort((a, b) => a.tick - b.tick || a.pri - b.pri)
  const out = []; let last = 0
  for (const e of events) { out.push(...vlq(e.tick - last), ...e.data); last = e.tick }
  out.push(...vlq(0), 0xff, 0x2f, 0x00)
  return chunk('MTrk', out)
}
const meta = (t, type, bytes, pri = 0) => ({ tick: t, pri, data: [0xff, type, ...vlq(bytes.length), ...bytes] })

export function toMidi (score) {
  const { song, bars } = score
  const mt = [meta(0, 0x03, str(song.name)), meta(0, 0x51, [(Math.round(60000000 / song.bpm) >> 16) & 255, (Math.round(60000000 / song.bpm) >> 8) & 255, Math.round(60000000 / song.bpm) & 255]), meta(0, 0x58, [4, 2, 24, 8]), meta(tick(bars * 4), 0x06, str('loopEnd'))]
  const chunks = [trackChunk(mt)]
  for (const tr of score.tracks) {
    const ev = [meta(0, 0x03, str(tr.name))]
    if (tr.channel !== 9) ev.push({ tick: 0, pri: 1, data: [0xc0 | tr.channel, tr.program] })
    ev.push({ tick: 0, pri: 1, data: [0xb0 | tr.channel, 7, 100] })
    for (const n of tr.notes) {
      ev.push({ tick: tick(n.s), pri: 3, data: [0x90 | tr.channel, n.p, n.v] })
      ev.push({ tick: tick(n.s + n.d), pri: 2, data: [0x80 | tr.channel, n.p, 0] })
    }
    chunks.push(trackChunk(ev))
  }
  return Buffer.from([...chunk('MThd', [...u16(1), ...u16(chunks.length), ...u16(PPQ)]), ...chunks.flat()])
}

if (process.argv[1] && process.argv[1].endsWith('compose.mjs')) {
  mkdirSync(OUT, { recursive: true })
  const want = process.argv.slice(2)
  for (const song of SONGS) {
    if (want.length && !want.includes(song.id)) continue
    const score = compose(song)
    writeFileSync(join(OUT, `${song.id}.mid`), toMidi(score))
    const secs = (song.form.reduce((a, [, n]) => a + n, 0) * 4 * 60) / song.bpm
    console.log(`${song.id.padEnd(7)} ${song.name.padEnd(13)} ${song.bpm} BPM, ${score.bars} bars = ${secs.toFixed(1)} s, ${score.tracks.length} tracks, ${score.tracks.reduce((a, t) => a + t.notes.length, 0)} notes`)
  }
}
