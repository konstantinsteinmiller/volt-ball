// German and Spanish auditions for the comic callouts. Raw takes are kept; a take already on disk is not bought again.
//   node tools/voice/audition-lang-gen.mjs [voice ids…]
//
// "mochi" is the picked English voice itself (a designed preview, saved to its account the first time), so one
// character can speak all three languages. The others are native cartoon voices from the ElevenLabs library.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { WORDS } from './words.mjs'
const OUT = new URL('../../reports/voices-2026-11-29/raw/', import.meta.url)
mkdirSync(OUT, { recursive: true })
const keyOf = (p) => readFileSync(`C:/Users/konst/Documents/__p/${p}/.env.voice.local`, 'utf8').match(/^ELEVENLABS_API_KEY=(.*)$/m)[1].trim().replace(/^"|"$/g, '')
const MOCHI_KEY = keyOf('battlecross'), TTS_KEY = keyOf('mega-droid')

const LIBRARY = {
  de: {
    hopsi: 'ygoBNrnmTEdu5NtDTmAY', lumi: 'zndmYEEoWWxRYyEL2ZZY', kunibert: 'eRExbYUuATnn9e2um0J1',
    axel: '0bzVcjKKcXOd30njKFbJ', knurps: '2HDQZbLZn0MJCgru92h7'
  },
  es: {
    lulu: 'CPv3Zr3CQCqE4ZzuCgBP', fruna: '2CGcaXd1E04jesxY7nfq', blackie: 'iFhPOZcajR7W3sDL39qJ',
    betty: 'iV6xDQ4wcM3ZcXDx30GB', thorthugo: 'WOY6pnQ1WCg0mrOZ54lM'
  }
}

const call = async (url, body, key) => {
  const r = await fetch('https://api.elevenlabs.io' + url, { method: 'POST', headers: { 'xi-api-key': key, 'content-type': 'application/json' }, body: JSON.stringify(body) })
  if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 300).replace(/sk_\w+/g, 'sk_***')}`)
  return r
}
const speak = async (voiceId, lang, text, key) => {
  let last
  for (const model of ['eleven_v4', 'eleven_v3']) {
    try {
      const r = await call(`/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, { text, model_id: model, language_code: lang }, key)
      return { model, audio: Buffer.from(await r.arrayBuffer()) }
    } catch (e) { last = e; if (/quota|401|402|403/.test(e.message)) break }
  }
  throw last
}

const metaFile = new URL('meta-lang.json', OUT)
const meta = existsSync(metaFile) ? JSON.parse(readFileSync(metaFile, 'utf8')) : {}
const save = () => writeFileSync(metaFile, JSON.stringify(meta, null, 1))

const mochiVoice = async () => {
  if (meta.mochiVoiceId) return meta.mochiVoiceId
  const first = JSON.parse(readFileSync(new URL('meta.json', OUT), 'utf8')).mochi
  const j = await (await call('/v1/text-to-voice', { voice_name: 'Volt Mochi', voice_description: first.description, generated_voice_id: first.previews[0].voiceId }, MOCHI_KEY)).json()
  meta.mochiVoiceId = j.voice_id; save()
  return j.voice_id
}

const only = process.argv.slice(2)
for (const lang of Object.keys(WORDS)) {
  for (const id of ['mochi', ...Object.keys(LIBRARY[lang])]) {
    const name = `${lang}-${id}`
    if (only.length && !only.includes(name)) continue
    if (existsSync(new URL(`${name}-1.mp3`, OUT))) { console.log(name, 'kept'); continue }
    try {
      const mine = id === 'mochi'
      const voiceId = mine ? await mochiVoice() : LIBRARY[lang][id]
      // one tag for Mochi (its account is nearly out of credits), one per word for the others
      const text = mine ? `[excited] ${WORDS[lang].join('\n\n')}` : WORDS[lang].map((w) => `[excited] ${w}`).join('\n\n')
      const { model, audio } = await speak(voiceId, lang, text, mine ? MOCHI_KEY : TTS_KEY)
      writeFileSync(new URL(`${name}-1.mp3`, OUT), audio)
      meta[name] = { voiceId, model, chars: text.length }; save()
      console.log(name, 'ok', model, text.length, 'chars')
    } catch (e) { console.log(name, 'FAILED', e.message) }
  }
}
