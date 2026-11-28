// Objective checks on out/<id>-master.wav: the loop seam, the clipping/peak, and how much of the energy is up in the harsh band.
import { readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { SONGS } from './compose.mjs'
import * as D from './dsp.mjs'
const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out')
const rows = []
for (const s of SONGS) {
  const b = readFileSync(join(OUT, `${s.id}-master.wav`))
  const dataAt = b.indexOf('data') + 8, n = (b.length - dataAt) / 6
  const L = new Float32Array(n), R = new Float32Array(n)
  for (let i = 0; i < n; i++) { for (const [arr, o] of [[L, 0], [R, 3]]) { const p = dataAt + i * 6 + o; let v = b[p] | (b[p + 1] << 8) | (b[p + 2] << 16); if (v & 0x800000) v -= 0x1000000; arr[i] = v / 0x800000 } }
  // seam: the jump from the last sample to the first, against the typical step over the final 20 ms
  let typ = 0; for (let i = n - 880; i < n - 1; i++) typ += Math.abs(L[i + 1] - L[i]); typ /= 879
  const jump = Math.max(Math.abs(L[0] - L[n - 1]), Math.abs(R[0] - R[n - 1]))
  // level continuity across the seam: RMS of 100 ms either side
  const rms = (a, from, len) => { let e = 0; for (let i = from; i < from + len; i++) e += a[i] * a[i]; return Math.sqrt(e / len) }
  const before = rms(L, n - 4410, 4410), after = rms(L, 0, 4410)
  // harsh band share: energy above 6 kHz vs total (high-passed copy)
  const hp = Float32Array.from(L); for (const sp of D.butter4('hp', 6000)) D.biquadCircular(sp, 44100, hp)
  let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]))
  rows.push({ id: s.id, seamJumpVsTypical: +(jump / (typ + 1e-9)).toFixed(2), levelBefore: +(20 * Math.log10(before)).toFixed(1), levelAfter: +(20 * Math.log10(after)).toFixed(1), above6kHzDb: +(20 * Math.log10(rms(hp, 0, n) / rms(L, 0, n))).toFixed(1), peakDbFS: +(20 * Math.log10(pk)).toFixed(2) })
}
console.table(rows); writeFileSync(join(OUT, 'analysis.json'), JSON.stringify(rows, null, 1))
