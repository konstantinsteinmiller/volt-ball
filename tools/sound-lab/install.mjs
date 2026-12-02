// Install the picked takes as game sounds: tools/sound-lab/picks.json → public/audio/sfx/<cue>.ogg
// Trims leading silence, evens loudness (EBU R128, one pass), fades the tail, encodes Ogg Vorbis.
//   node tools/sound-lab/install.mjs [--only cue,cue]
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '..', '..')
const ffmpeg = createRequire(join(root, 'package.json'))('ffmpeg-static')
const { picks } = JSON.parse(readFileSync(join(here, 'picks.json'), 'utf8'))
const out = join(root, 'public', 'audio', 'sfx'); mkdirSync(out, { recursive: true })
// loops keep their ends (no fade); everything is mono (positional mixing is the game's job)
const LOOPS = new Set(['wallslide'])
let total = 0
// --only a,b: install just those cues (an Ogg encode gets a new stream serial every time: re-encoding an unchanged pick
// rewrites every byte of it, so a full run floods the commit)
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null
for (const [cue, take] of Object.entries(picks)) {
  if (take === 'none' || (only && !only.includes(cue))) continue
  const src = join(here, 'out', `${cue}-${take}.mp3`), dst = join(out, `${cue}.ogg`)
  const af = ['silenceremove=start_periods=1:start_threshold=-45dB', 'loudnorm=I=-16:TP=-1.5:LRA=11', LOOPS.has(cue) ? null : 'areverse,afade=t=in:d=0.04,areverse'].filter(Boolean).join(',')
  execFileSync(ffmpeg, ['-loglevel', 'error', '-y', '-i', src, '-af', af, '-ac', '1', '-ar', '44100', '-c:a', 'libvorbis', '-q:a', '4', dst])
  const kb = statSync(dst).size / 1024; total += kb
  console.log(`${cue.padEnd(14)} take ${take}  ${kb.toFixed(1)} kB`)
}
console.log(`total ${total.toFixed(0)} kB`)
