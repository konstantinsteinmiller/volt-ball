// Where each word of a take starts and ends: the gaps between them are the silences.
import { spawnSync } from 'node:child_process'

/** silence threshold (dB) and shortest gap (s), the usual one first; the others for takes that run words together */
const TRIES = [[-38, 0.12], [-38, 0.08], [-34, 0.1], [-30, 0.1], [-30, 0.06], [-26, 0.06], [-44, 0.12]]

const measure = (ff, file, noise, gap, words) => {
  const r = spawnSync(ff, ['-hide_banner', '-i', file, '-af', `silencedetect=noise=${noise}dB:d=${gap}`, '-f', 'null', '-'], { encoding: 'utf8' })
  const [h, m, s] = /Duration: (\d+):(\d+):([\d.]+)/.exec(r.stderr).slice(1).map(Number)
  const total = h * 3600 + m * 60 + s
  const starts = [...r.stderr.matchAll(/silence_start: ([\d.-]+)/g)].map((x) => +x[1])
  const ends = [...r.stderr.matchAll(/silence_end: ([\d.-]+)/g)].map((x) => +x[1])
  const segs = []
  let from = 0
  starts.forEach((q, i) => { if (q - from > 0.1) segs.push([from, q]); from = ends[i] ?? total })
  if (total - from > 0.1) segs.push([from, total])
  // a pause inside a word ("Go ... go") makes one cut too many: join across the shortest gap
  while (segs.length > words) {
    let i = 0
    for (let j = 1; j < segs.length - 1; j++) if (segs[j + 1][0] - segs[j][1] < segs[i + 1][0] - segs[i][1]) i = j
    segs.splice(i, 2, [segs[i][0], segs[i + 1][1]])
  }
  return { total, segs }
}

const search = (ff, file, words) => {
  let first
  for (const [noise, gap] of TRIES) {
    const c = measure(ff, file, noise, gap, words)
    if (c.segs.length === words) return c
    first ||= c
  }
  return first
}

/**
 * `{ total, segs }`; `segs` has `words` entries when any setting separates them all.
 * A voice may stop inside the first phrase ("¡A … tope!"): a very short first piece is its first syllable,
 * so one piece more is looked for and the first two are joined, or every later word would be one off.
 */
export const cuts = (ff, file, words) => {
  const c = search(ff, file, words)
  if (!c.segs[0] || c.segs[0][1] - c.segs[0][0] >= 0.34) return c
  const wider = search(ff, file, words + 1)
  if (wider.segs.length !== words + 1) return c
  wider.segs.splice(0, 2, [wider.segs[0][0], wider.segs[1][1]])
  return wider
}
