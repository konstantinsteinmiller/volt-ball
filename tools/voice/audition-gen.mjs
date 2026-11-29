// Six voice auditions for the comic callouts. Raw takes are kept; a take already on disk is not bought again.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
const OUT = new URL('../../reports/voices-2026-11-29/raw/', import.meta.url)
mkdirSync(OUT, { recursive: true })
const keyOf = (p) => readFileSync(`C:/Users/konst/Documents/__p/${p}/.env.voice.local`, 'utf8').match(/^ELEVENLABS_API_KEY=(.*)$/m)[1].trim().replace(/^"|"$/g, '')
// voice design needs the voice_generation permission, which only one of the two keys has
const DESIGN_KEY = keyOf('battlecross'), TTS_KEY = keyOf('mega-droid')
// every callout, in the order of CALLOUTS, so any take can later be cut into the twelve game clips
export const WORDS = ['Cranked!', 'Boom!', 'See ya!', 'Oof!', 'Ouch!', 'Low juice...', 'Shiny!', 'Go go!', 'Saved!', 'Kapow!', 'Yum!', 'Whee!', 'Hee hee!']
const TEXT = WORDS.join('\n\n')
const BASE = 'An adult voice actor performing a non-human cartoon mascot in a video game, shouting short playful exclamations with pauses between them. American English, studio quality, close and clean.'
const DESIGNS = {
  sprout: `A cheerful cartoon lightning-spark creature: high, squeaky, bubbly and bright, full of wonder. ${BASE}`,
  pip: `A sweet anime-style mascot sidekick: high pitched, chirpy, energetic, with a smile in every word. ${BASE}`,
  mochi: `A soft, round, cuddly cartoon critter: high, gentle, airy and warm, a little dreamy, never harsh. ${BASE}`,
  zippy: `A hyper cartoon robot pet: high, bright, cheeky and bouncy, mischievous and lovable, fast and crisp. ${BASE}`
}
const LIBRARY = { jessica: 'cgSgspJ2msm6clMCkdW9', freddie: 'U0W3edavfdI8ibPeeteQ' }
const call = async (url, body, key = TTS_KEY) => {
  const r = await fetch('https://api.elevenlabs.io' + url, { method: 'POST', headers: { 'xi-api-key': key, 'content-type': 'application/json' }, body: JSON.stringify(body) })
  if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 300).replace(/sk_\w+/g, 'sk_***')}`)
  return r
}
const only = process.argv.slice(2)
const meta = existsSync(new URL('meta.json', OUT)) ? JSON.parse(readFileSync(new URL('meta.json', OUT))) : {}
for (const id of [...Object.keys(DESIGNS), ...Object.keys(LIBRARY)]) {
  if (only.length && !only.includes(id)) continue
  if (meta[id]) { console.log(id, 'kept'); continue }
  try {
    if (DESIGNS[id]) {
      const j = await (await call('/v1/text-to-voice/design?output_format=mp3_44100_128', { voice_description: DESIGNS[id], model_id: 'eleven_ttv_v3', text: TEXT }, DESIGN_KEY)).json()
      j.previews.forEach((p, i) => writeFileSync(new URL(`${id}-${i + 1}.mp3`, OUT), Buffer.from(p.audio_base_64, 'base64')))
      meta[id] = { kind: 'designed', description: DESIGNS[id], previews: j.previews.map((p) => ({ voiceId: p.generated_voice_id, secs: p.duration_secs })) }
    } else {
      let r, model = 'eleven_v4'
      const text = WORDS.map((w) => `[excited] ${w}`).join('\n\n')
      try { r = await call(`/v1/text-to-speech/${LIBRARY[id]}?output_format=mp3_44100_128`, { text, model_id: model }) } catch (e) { console.log(id, model, e.message); model = 'eleven_v3'; r = await call(`/v1/text-to-speech/${LIBRARY[id]}?output_format=mp3_44100_128`, { text, model_id: model }) }
      writeFileSync(new URL(`${id}-1.mp3`, OUT), Buffer.from(await r.arrayBuffer()))
      meta[id] = { kind: 'library', voiceId: LIBRARY[id], model }
    }
    writeFileSync(new URL('meta.json', OUT), JSON.stringify(meta, null, 1))
    console.log(id, 'ok')
  } catch (e) { console.log(id, 'FAILED', e.message) }
}
