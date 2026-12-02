// Generate candidate sound effects with ElevenLabs Sound Effects (POST /v1/sound-generation), N distinct takes per cue.
//   node tools/sfx-pick/gen.mjs [--only charge,crack] [--takes 5] [--force]
// The key comes from ELEVENLABS_API_KEY (environment) or the first .env.voice.local found here or in a sibling project. Never printed.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CUES } from './cues.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..', '..')
const args = process.argv.slice(2)
const flag = (n) => args.includes(`--${n}`)
const val = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d)
const only = val('only', '')?.split(',').filter(Boolean)
const takes = Number(val('takes', 5))

const findKey = () => {
  if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY
  const dirs = [root, ...readdirSync(resolve(root, '..'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => join(resolve(root, '..'), d.name))]
  for (const d of dirs) {
    const f = join(d, '.env.voice.local')
    if (!existsSync(f)) continue
    const m = readFileSync(f, 'utf8').match(/^\s*ELEVENLABS_API_KEY\s*=\s*(.+?)\s*$/m)
    if (m) return m[1].replace(/^['"]|['"]$/g, '')
  }
  return ''
}
const key = findKey()
if (!key) { console.error('no ELEVENLABS_API_KEY (environment or .env.voice.local)'); process.exit(1) }
const mask = (s) => String(s).replace(/sk_[A-Za-z0-9_-]+/g, 'sk_…').slice(0, 300)

const out = join(here, 'out')
mkdirSync(out, { recursive: true })
const manifest = []
for (const cue of CUES) {
  if (only?.length && !only.includes(cue.id)) continue
  if (cue.made) { console.log(`${cue.id}: made by ${cue.made}, not prompted here`); continue }
  for (let i = 0; i < Math.min(takes, cue.prompts.length); i++) {
    const p = cue.prompts[i]
    const file = `${cue.id}-${i + 1}.mp3`
    const path = join(out, file)
    manifest.push({ cue: cue.id, take: i + 1, file, prompt: p.text, seconds: p.seconds })
    if (existsSync(path) && !flag('force')) { console.log('have', file); continue }
    const res = await fetch('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128', {
      method: 'POST',
      headers: { 'xi-api-key': key, 'content-type': 'application/json' },
      body: JSON.stringify({ text: p.text, duration_seconds: p.seconds, prompt_influence: p.influence ?? 0.6 })
    })
    if (!res.ok) {
      console.error(`FAIL ${file}: HTTP ${res.status} ${mask(await res.text())}`)
      if ([401, 402, 403, 429].includes(res.status)) process.exit(2)
      continue
    }
    writeFileSync(path, Buffer.from(await res.arrayBuffer()))
    console.log('made', file)
  }
}
writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifest, null, 2))
