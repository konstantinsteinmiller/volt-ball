// More Mochi readings in one language, until the account's credits are used up (never past them).
//   node tools/voice/mochi-takes.mjs de
//
// First whole takes (every callout in one read), then each callout on its own, then whole takes again.
// Everything is kept in reports/voices-2026-11-29/raw/<lang>-mochi/; a file already there is not bought again.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { WORDS } from './words.mjs'

const lang = process.argv[2]
if (!WORDS[lang]) throw new Error('which language? ' + Object.keys(WORDS).join(' | '))
const RAW = new URL('../../reports/voices-2026-11-29/raw/', import.meta.url)
const OUT = new URL(`${lang}-mochi/`, RAW)
mkdirSync(OUT, { recursive: true })
const KEY = readFileSync('C:/Users/konst/Documents/__p/battlecross/.env.voice.local', 'utf8').match(/^ELEVENLABS_API_KEY=(.*)$/m)[1].trim().replace(/^"|"$/g, '')
const VOICE = JSON.parse(readFileSync(new URL('meta-lang.json', RAW), 'utf8')).mochiVoiceId

const left = async () => {
  const j = await (await fetch('https://api.elevenlabs.io/v1/user/subscription', { headers: { 'xi-api-key': KEY } })).json()
  return j.character_limit - j.character_count
}

const whole = (n) => ({ name: `take-${n}`, text: `[excited] ${WORDS[lang].join('\n\n')}` })
// the callouts only (the 13th word is a laugh no callout uses)
const single = (i, round) => ({ name: `word-${String(i).padStart(2, '0')}-${round}`, text: `[excited] ${WORDS[lang][i]}` })
const queue = [
  whole(2), whole(3), whole(4),
  ...WORDS[lang].slice(0, 12).map((_, i) => single(i, 'a')),
  whole(5),
  ...WORDS[lang].slice(0, 12).map((_, i) => single(i, 'b')),
  whole(6), whole(7),
  ...[9, 10, 0, 5, 8, 6, 7, 2].flatMap((i) => [single(i, 'c'), single(i, 'd')])
]

let rate = 0.45 // credits per character, replaced by what the account really charges
for (const job of queue) {
  const file = new URL(`${job.name}.mp3`, OUT)
  if (existsSync(file)) continue
  const before = await left()
  if (before < Math.ceil(job.text.length * rate)) continue // too big for what is left; a shorter one may fit
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ text: job.text, model_id: 'eleven_v4', language_code: lang })
  })
  if (!r.ok) {
    const why = (await r.text()).slice(0, 300).replace(/sk_\w+/g, 'sk_***')
    console.log(job.name, 'FAILED', r.status, why)
    if (/quota/i.test(why)) continue // a shorter line may still fit
    break
  }
  writeFileSync(file, Buffer.from(await r.arrayBuffer()))
  const cost = Number(r.headers.get('character-cost')) || before - (await left())
  if (cost > 0) rate = Math.max(0.2, cost / job.text.length)
  console.log(job.name.padEnd(10), `${job.text.length} chars, cost ${cost}, left ${before - cost}`)
}
console.log('credits left:', await left())
