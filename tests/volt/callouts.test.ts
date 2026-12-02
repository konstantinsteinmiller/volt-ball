// @ts-nocheck
// The comic callouts: loud moments interrupt quiet ones, nothing chatters, and every kind has its words.
import { describe, expect, it } from 'vitest'
import { CALLOUTS, createCallouts, say, updateCallouts } from '@/game/volt/callouts.js'
import en from '@/i18n/locales/en'
import { makeGame } from './bossBot'

const wait = (c, s) => { for (let t = 0; t < s; t += 0.05) updateCallouts(c, 0.05) }

describe('callouts', () => {
  it('every kind has its words', () => {
    for (const k of Object.keys(CALLOUTS)) expect(typeof en.volt.say[k], k).toBe('string')
  })
  it('a loud one interrupts a quiet one, never the other way round', () => {
    const c = createCallouts()
    expect(say(c, 'yum')).toBe(true)
    expect(say(c, 'cranked')).toBe(true)
    expect(say(c, 'whee')).toBe(false)
    expect(c.cur.kind).toBe('cranked')
  })
  it('the same line is not repeated at once, and small ones keep their distance', () => {
    const c = createCallouts()
    say(c, 'yum'); wait(c, 1.3)
    expect(say(c, 'whee')).toBe(false) // too soon after another small one
    wait(c, 0.5)
    expect(say(c, 'whee')).toBe(true)
    wait(c, 2)
    expect(say(c, 'yum')).toBe(false) // still cooling down
  })
  it('it leaves by itself', () => {
    const c = createCallouts()
    say(c, 'ouch'); wait(c, 1.4)
    expect(c.cur).toBe(null)
  })
  it('entering the overcharged state shouts', () => {
    const g = makeGame(5); g.introT = 0; g.world.enemies = []
    g.player.volt = 130
    g._step(1 / 120)
    expect(g.player.over).toBe(true)
    expect(g.juice.callouts.cur?.kind).toBe('cranked')
  })
})
