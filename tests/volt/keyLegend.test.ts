// @ts-nocheck
// THE KEY LEGEND (KeyLegend.vue, legendRule.ts). Owner, 13 Dec 2026: "nothing tells the player how to move — the WASD helpers with
// button highlight on press, and hide the helpers after the player pressed all buttons twice"; and for a laptop without a mouse
// the shot's and the burst's keys (E, Shift) stand beside the mouse button that does the same.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import { nextTick } from 'vue'
import en from '@/i18n/locales/en'
import KeyLegend from '@/components/volt/KeyLegend.vue'
import { screens } from '@/game/volt/host'
import { LEVELS } from '@/game/volt/levels.js'
import { LEGEND_KEYS, countPresses, entryDone, legendDone, pressesNeeded } from '@/game/volt/legendRule'
import { bindKey, __resetBindingsForTests } from '@/game/volt/keyBindings'
import { setAutoLayout, setManualLayout, __resetKeyboardForTests } from '@/game/volt/keyLabels'

const i18n = createI18n({ legacy: false, locale: 'en', messages: { en } })
const OFF = { left: false, right: false, jump: false, down: false, dash: false, beam: false, radial: false }
const show = (legend) => { screens.legend = legend; Object.assign(screens.active, OFF); return mount(KeyLegend, { global: { plugins: [i18n] }, attachTo: document.body }) }
/** One press of a key: down for a frame, then up. */
const press = async (...keys) => {
  for (const k of keys) { screens.active[k] = true; await nextTick(); screens.active[k] = false; await nextTick() }
}

beforeEach(() => { __resetBindingsForTests(); __resetKeyboardForTests(); vi.useRealTimers() })

describe('when the key legend leaves', () => {
  it("stage 1's legend waits for every key in it to be pressed twice; a later stage's for one press of each", () => {
    const spark = LEVELS[0].legend
    expect(spark).toEqual(['move', 'jump', 'beam'])
    expect(pressesNeeded(spark)).toBe(2)
    expect(pressesNeeded(LEVELS[1].legend)).toBe(1)
    // the cluster waits for left, right and the jump; S is drawn and lights, and is never waited for (on foot it does nothing)
    expect(LEGEND_KEYS.move).toEqual(['left', 'right', 'jump'])
    const c = {}
    const tap = (k) => { countPresses(c, OFF, { ...OFF, [k]: true }) }
    for (const k of ['left', 'right', 'jump', 'beam']) tap(k)
    expect(legendDone(spark, c)).toBe(false) // (once each is not enough)
    for (const k of ['left', 'right', 'jump']) tap(k)
    expect(entryDone('move', c, 2)).toBe(true); expect(entryDone('beam', c, 2)).toBe(false)
    expect(legendDone(spark, c)).toBe(false) // (the shot is still one short)
    tap('beam')
    expect(legendDone(spark, c)).toBe(true)
  })

  it('a press is a key going DOWN: holding one counts once, however long', () => {
    const c = {}
    countPresses(c, OFF, { ...OFF, right: true })
    for (let i = 0; i < 50; i++) countPresses(c, { ...OFF, right: true }, { ...OFF, right: true })
    expect(c.right).toBe(1)
    countPresses(c, { ...OFF, right: true }, OFF)
    countPresses(c, OFF, { ...OFF, right: true })
    expect(c.right).toBe(2)
  })
})

describe('the legend on screen', () => {
  it('stage 1 opens with the W A S D cluster: four caps laid out as on the keyboard, each lit while its key is down', async () => {
    const w = show(['move', 'jump', 'beam'])
    const caps = w.findAll('.wasd .cap')
    expect(caps.map((c) => c.text())).toEqual(['W', 'A', 'S', 'D'])
    expect(w.find('.wasd .is-w').exists() && w.find('.wasd .is-a').exists() && w.find('.wasd .is-s').exists() && w.find('.wasd .is-d').exists()).toBe(true)
    // the key that walks on glows until it has been pressed once
    expect(w.find('.wasd .is-d').classes()).toContain('is-go')
    expect(w.findAll('.wasd .is-go')).toHaveLength(1)
    for (const [k, cls] of [['jump', 'is-w'], ['left', 'is-a'], ['down', 'is-s'], ['right', 'is-d']]) {
      expect(w.find(`.wasd .${cls}`).classes()).not.toContain('is-on')
      screens.active[k] = true; await nextTick()
      expect(w.find(`.wasd .${cls}`).classes(), k).toContain('is-on')
      screens.active[k] = false; await nextTick()
      expect(w.find(`.wasd .${cls}`).classes(), k).not.toContain('is-on')
    }
    expect(w.findAll('.wasd .is-go')).toHaveLength(0) // (it has been pressed: the glow is gone)
    w.unmount()
  })

  it('the caps carry this keyboard’s letters and the player’s own keys: Z Q S D on AZERTY, a rebound key at once', async () => {
    setAutoLayout(false); setManualLayout('azerty')
    const w = show(['move', 'jump', 'beam'])
    expect(w.findAll('.wasd .cap').map((c) => c.text())).toEqual(['Z', 'Q', 'S', 'D'])
    setManualLayout('qwerty'); bindKey('left', 'KeyF'); await nextTick()
    expect(w.findAll('.wasd .cap').map((c) => c.text())).toEqual(['W', 'F', 'S', 'D'])
    w.unmount()
  })

  it('it stays until every key was pressed twice, then slides away (S is not waited for)', async () => {
    vi.useFakeTimers()
    const w = show(['move', 'jump', 'beam'])
    const gone = () => w.find('.key-legend').classes().includes('is-hidden')
    await press('left', 'right', 'jump', 'beam')
    vi.advanceTimersByTime(5000); await nextTick()
    expect(gone()).toBe(false) // once each: it stays
    expect(w.findAll('.entry.is-used')).toHaveLength(0)
    await press('left', 'right', 'jump')
    vi.advanceTimersByTime(5000); await nextTick()
    expect(gone()).toBe(false) // the shot is one short
    expect(w.findAll('.entry.is-used')).toHaveLength(2) // (the cluster and the jump are done: their labels turn green)
    await press('beam')
    vi.advanceTimersByTime(1000); await nextTick()
    expect(gone()).toBe(false) // (a moment, so the last press is seen to count)
    vi.advanceTimersByTime(1500); await nextTick()
    expect(gone()).toBe(true)
    w.unmount()
  })

  it('the shot shows E and the burst Shift, each beside the mouse button that does the same (no "LMB" / "RMB" letters)', async () => {
    const w = show(['radial', 'beam'])
    const rows = w.findAll('.entry')
    expect(rows[0].find('.cap').text()).toBe('Shift')
    expect(rows[1].find('.cap').text()).toBe('E')
    for (const r of rows) expect(r.find('.mouse, .is-mouse').exists()).toBe(true)
    expect(w.text()).not.toMatch(/LMB|RMB/)
    // a later stage's legend still leaves after one press of each
    vi.useFakeTimers()
    await press('radial', 'beam')
    vi.advanceTimersByTime(2500); await nextTick()
    expect(w.find('.key-legend').classes()).toContain('is-hidden')
    w.unmount()
  })

  it('the dash shows R', () => {
    const w = show(['dash', 'beam'])
    expect(w.findAll('.entry')[0].find('.cap').text()).toBe('R')
    w.unmount()
  })
})
