// The Storm Flutter's mocking laugh (roadmap #11): its candidate takes for the sound lab, from ElevenLabs.
//   node tools/sound-lab/flutter-laugh.mjs <dir with the raw takes>
//
// Unlike the other cues (Sound Effects prompts, gen.mjs), the best laughs came from a DESIGNED VOICE: the "Storm Flutter (Volt
// Ball)" voice in the ElevenLabs account (text-to-voice design, eleven_ttv_v3: an evil, cocky cartoon villain bird, high, nasal,
// squawky, raspy) laughing through eleven_v3 audio tags ([evil laugh], [cackles], [mocking laughter]). Two Sound Effects takes
// are kept beside them for comparison. Each raw take gets the same robot edge here, so the lab page compares finished sounds:
//   the dry voice, a band-limited copy ring-modulated at 95 Hz mixed under it at half level (a metallic buzz, not a vocoder —
//   texture under a voice is kept subtle), a light flanger (the tin can), gentle compression, at most 3.4 s with a soft tail.
// install.mjs then trims the lead silence, evens the loudness and encodes the picked one to public/audio/sfx/flutter-laugh.ogg.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '..', '..')
const ffmpeg = createRequire(join(root, 'package.json'))('ffmpeg-static')
const src = process.argv[2]
if (!src) { console.error('usage: node tools/sound-lab/flutter-laugh.mjs <dir with the raw takes>'); process.exit(1) }

/** take number → raw file (the order the lab page shows them in) */
export const TAKES = [
  ['v3-b-1', 'voice: [mischievously] Heh heh heh... [cackles] HA HA HAAA!'],
  ['v3-c-1', 'voice: [mocking laughter] Hehehehe! Ha ha ha ha ha!'],
  ['v3-c-2', 'voice: [mocking laughter] HA HA HA HA HA HA!'],
  ['sfx-b', 'sound effect: small robot bird villain, fast squawking cackle'],
  ['sfx-a', 'sound effect: evil cartoon villain bird cackling, metallic vocoder edge']
]
const ROBOT = [
  '[0:a]aresample=44100,highpass=f=150,asplit=2[d][r]',
  "[r]bandpass=f=1400:width_type=o:w=2,aeval='val(0)*sin(2*PI*95*t)':c=same,volume=0.5[rm]",
  "[d][rm]amix=inputs=2:weights='1 0.5':normalize=0,flanger=delay=1.2:depth=1.2:speed=0.5:width=55,acompressor=threshold=-18dB:ratio=3:attack=5:release=80" +
    ',atrim=0:3.4,afade=t=out:st=3.1:d=0.3[out]'
].join(';')
mkdirSync(join(here, 'out'), { recursive: true })
TAKES.forEach(([raw, what], i) => {
  const inF = join(src, `${raw}.mp3`)
  if (!existsSync(inF)) { console.log(`missing ${raw}`); return }
  const outF = join(here, 'out', `flutter-laugh-${i + 1}.mp3`)
  execFileSync(ffmpeg, ['-loglevel', 'error', '-y', '-i', inF, '-filter_complex', ROBOT, '-map', '[out]', '-ac', '1', '-c:a', 'libmp3lame', '-q:a', '2', outF])
  console.log(`flutter-laugh-${i + 1}  ← ${raw}  (${what})`)
})
