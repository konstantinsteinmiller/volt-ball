// @ts-nocheck
// The callout voice: every callout has its clip, and it is only heard when it may be.
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { Audio2, VOICE_LANGS } from '@/game/volt/audio.js'
import { CALLOUTS } from '@/game/volt/callouts.js'
import { makeGame } from './bossBot'

/** An Audio2 with every clip "decoded" and a context that notes what started and stopped. */
const rig = () => {
  const log = []
  const node = (name) => ({ connect: (to) => to, gain: { value: 1, setTargetAtTime: () => {} }, start: () => log.push(`start ${name()}`), stop: () => log.push(`stop ${name()}`) })
  const a = new Audio2()
  a.ctx = {
    currentTime: 0, state: 'running', suspend: () => {}, resume: () => {},
    createGain: () => node(() => 'gain'),
    createBufferSource: () => { const n = node(() => n.buffer); return n }
  }
  a.sfx = { gain: { value: 1 } }
  a._voice = { en: Object.fromEntries(Object.keys(CALLOUTS).filter((c) => !CALLOUTS[c].silent).map((k) => [k, k])) }
  a.setVoiceLang('en-US')
  return { a, log }
}

describe('callout voice', () => {
  it('every callout has a clip in every voiced language', () => {
    for (const l of VOICE_LANGS) for (const k of Object.keys(CALLOUTS).filter((c) => !CALLOUTS[c].silent)) expect(existsSync(resolve('public/audio/voice', l, `${k}.ogg`)), `${l}/${k}`).toBe(true)
  })
  it('speaks one word at a time', () => {
    const { a, log } = rig()
    a.voice('yum'); a.voice('cranked')
    expect(log).toEqual(['start yum', 'stop yum', 'start cranked'])
  })
  it('stays silent in another language, when muted and under an ad', () => {
    for (const hush of [(a) => a.setVoiceLang('ja'), (a) => a.setVolume(0), (a) => a.setGated(true)]) {
      const { a, log } = rig()
      hush(a); a.voice('boom')
      expect(log).toEqual([])
    }
  })
  it('a German game speaks German', () => {
    const { a, log } = rig()
    a._voice.de = { boom: 'bumm' }
    a.setVoiceLang('de-DE'); a.voice('boom')
    expect(log).toEqual(['start bumm'])
  })
  it('a Spanish game speaks Spanish', () => {
    const { a, log } = rig()
    a._voice.es = { boom: 'bum' }
    a.setVoiceLang('es-ES'); a.voice('boom')
    expect(log).toEqual(['start bum'])
  })
  it('an ad cuts the word off', () => {
    const { a, log } = rig()
    a.voice('saved'); a.setGated(true)
    expect(log).toEqual(['start saved', 'stop saved'])
  })
  it('the game speaks a callout when it takes the stage, and only then', () => {
    const g = makeGame(0), heard = []
    g.audio.voice = (k) => heard.push(k)
    g.juice.onSay = (k) => g.audio.voice(k)
    g.juice.say('yum'); g.juice.say('yum')
    expect(heard).toEqual(['yum'])
  })
})
