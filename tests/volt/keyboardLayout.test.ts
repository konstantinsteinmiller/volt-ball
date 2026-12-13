// @ts-nocheck
// Keyboard layout + key bindings (volt/keyBindings.ts, keyLabels.ts, game.js input): keys are PHYSICAL and rebindable; what they are CALLED follows
// the detected layout (the Keyboard API, else the keys the player types, else
// the browser language), or the layout the player picked with detection off.

import { beforeEach, describe, expect, it } from 'vitest'
import {
  ACTIONS, DEFAULT_BINDINGS, actionForCode, bindKey, bindingsChanged, boundCode, codesFor, isBindable,
  primaryCode, resetBindings, __loadBindingsForTests, __resetBindingsForTests
} from '@/game/volt/keyBindings'
import {
  activeLayout, actionKeyLabel, classify, guessFromLanguage, keyboard, keyLabel, observeKey,
  setAutoLayout, setManualLayout, __resetKeyboardForTests
} from '@/game/volt/keyLabels'
import { makeGame } from './bossBot'

const press = (code: string, key: string) =>
  observeKey({ code, key, ctrlKey: false, altKey: false, metaKey: false })

beforeEach(() => {
  __resetBindingsForTests()
  __resetKeyboardForTests()
})

describe('key bindings', () => {
  it('defaults: A/D, arrows and W as alternates, every action bound', () => {
    expect(primaryCode('left')).toBe('KeyA')
    expect(codesFor('left')).toEqual(['KeyA', 'ArrowLeft'])
    expect(codesFor('jump')).toEqual(['Space', 'ArrowUp', 'KeyW'])
    for (const a of ACTIONS) expect(codesFor(a).length, a).toBeGreaterThan(0)
    expect(actionForCode('KeyJ')).toBe('beam')
    expect(actionForCode('Escape')).toBeNull()
    expect(bindingsChanged()).toBe(false)
  })

  it('a laptop without a mouse plays from the left hand: E is the shot, Shift the burst, R the dash (13 Dec 2026); J K L stay for the right hand', () => {
    expect(codesFor('beam')).toEqual(['KeyE', 'KeyJ'])
    expect(codesFor('radial')).toEqual(['ShiftLeft', 'ShiftRight', 'KeyK'])
    expect(codesFor('dash')).toEqual(['KeyR', 'KeyL'])
    expect(actionForCode('KeyE')).toBe('beam')
    expect(actionForCode('ShiftLeft')).toBe('radial'); expect(actionForCode('ShiftRight')).toBe('radial')
    expect(actionForCode('KeyR')).toBe('dash')
    // no key works two actions
    const all = ACTIONS.flatMap((a) => codesFor(a))
    expect(new Set(all).size).toBe(all.length)
    // ...and the caps say so, in this keyboard's letters
    expect(keyLabel(primaryCode('beam'))).toBe('E')
    expect(keyLabel(primaryCode('dash'))).toBe('R')
    expect(keyLabel(primaryCode('radial'))).toBe('Shift')
  })

  it("rebinding onto another action's key swaps them: nothing is left unbound", () => {
    expect(bindKey('beam', 'ShiftLeft')).toBe(true)
    expect(primaryCode('beam')).toBe('ShiftLeft')
    expect(primaryCode('radial')).toBe('KeyE')
    expect(actionForCode('ShiftLeft')).toBe('beam')
    expect(actionForCode('KeyE')).toBe('radial')
    for (const a of ACTIONS) expect(codesFor(a).length, a).toBeGreaterThan(0)
  })

  it("a save from before the keys moved keeps the player's own choice: a burst rebound to R keeps R, and the dash steps aside to L", () => {
    // (written as the old build saved it: only the action the player touched)
    __loadBindingsForTests({ radial: 'KeyR' })
    expect(primaryCode('radial')).toBe('KeyR')
    expect(primaryCode('dash')).toBe('KeyL')
    expect(actionForCode('KeyR')).toBe('radial')
    expect(actionForCode('KeyL')).toBe('dash')
    const mains = ACTIONS.map((a) => primaryCode(a))
    expect(new Set(mains).size).toBe(mains.length)
    // an old dash on E, as it was by default, was never saved: the dash is R now and E shoots
    __loadBindingsForTests({})
    expect(primaryCode('dash')).toBe('KeyR'); expect(actionForCode('KeyE')).toBe('beam')
  })

  it('a rebinding that takes an alternate removes it from its old action', () => {
    bindKey('beam', 'ArrowUp')
    expect(codesFor('jump')).toEqual(['Space', 'KeyW'])
    expect(actionForCode('ArrowUp')).toBe('beam')
  })

  it('reserved keys are refused', () => {
    for (const c of ['Escape', 'F1', 'F2', 'MetaLeft', '']) {
      expect(isBindable(c), c).toBe(false)
      expect(bindKey('jump', c)).toBe(false)
    }
    expect(primaryCode('jump')).toBe('Space')
  })

  it('the HUD asks for a DEFAULT key and gets the key as bound now', () => {
    bindKey('bolt', 'KeyG')
    expect(boundCode('KeyB')).toBe('KeyG')
    expect(boundCode('KeyJ')).toBe('KeyJ')
    expect(boundCode('MouseRight')).toBe('MouseRight')
    expect(actionKeyLabel('KeyB')).toBe('G')
  })

  it('reset puts every default back', () => {
    bindKey('left', 'KeyI')
    bindKey('jump', 'KeyC')
    expect(bindingsChanged()).toBe(true)
    resetBindings()
    for (const a of ACTIONS) expect(primaryCode(a)).toBe(DEFAULT_BINDINGS[a][0])
    expect(bindingsChanged()).toBe(false)
  })
})

describe('layout detection', () => {
  it('telltale keys classify the layout', () => {
    expect(classify('KeyW', 'z')).toBe('azerty')
    expect(classify('KeyQ', 'a')).toBe('azerty')
    expect(classify('KeyY', 'z')).toBe('qwertz')
    expect(classify('KeyZ', 'y')).toBe('qwertz')
    expect(classify('KeyZ', 'z')).toBe('qwerty')
    // W, A and Q read the same on QWERTZ: they must settle nothing.
    expect(classify('KeyW', 'w')).toBeNull()
    expect(classify('KeyA', 'a')).toBeNull()
    expect(classify('KeyE', 'e')).toBeNull()
  })

  it('a QWERTZ player walking with W keeps QWERTZ', () => {
    press('KeyY', 'z')
    press('KeyW', 'w')
    expect(keyboard.detected).toBe('qwertz')
    expect(keyLabel('KeyY')).toBe('Z')
  })

  it('a Cyrillic letter is not a label: the Latin letter on the same key is', () => {
    press('KeyE', 'у')
    expect(keyLabel('KeyE')).toBe('E')
  })

  it("Space and Enter are words in the player's language, not glyphs", () => {
    expect(keyLabel('Space', (k) => `<${k}>`)).toBe('<volt.keys.space>')
    expect(keyLabel('Space')).toBe('Space')
  })

  it('the browser language is a first guess, with its exceptions', () => {
    expect(guessFromLanguage(['fr-FR'])).toBe('azerty')
    expect(guessFromLanguage(['fr-BE'])).toBe('azerty')
    expect(guessFromLanguage(['fr-CA'])).toBe('qwerty')
    expect(guessFromLanguage(['fr-CH'])).toBe('qwertz')
    expect(guessFromLanguage(['de-DE'])).toBe('qwertz')
    expect(guessFromLanguage(['de'])).toBe('qwertz')
    expect(guessFromLanguage(['en-US'])).toBe('qwerty')
    expect(guessFromLanguage([])).toBe('qwerty')
  })

  it('an AZERTY key press relabels the keys: KeyW reads Z, KeyA reads Q', () => {
    expect(keyLabel('KeyW')).toBe('W')
    press('KeyW', 'z')
    expect(keyboard.detected).toBe('azerty')
    expect(keyLabel('KeyW')).toBe('Z')
    expect(keyLabel('KeyA')).toBe('Q')
    expect(keyLabel('KeyQ')).toBe('A')
  })

  it('typing outranks the language guess', () => {
    keyboard.detected = 'azerty'
    keyboard.source = 'language'
    press('KeyZ', 'z')
    expect(keyboard.detected).toBe('qwerty')
  })

  it('typing also overrides the layout map: the OS layout can switch after it was read', () => {
    keyboard.detected = 'qwerty'
    keyboard.source = 'map'
    press('KeyW', 'z')
    expect(keyboard.detected).toBe('azerty')
    expect(keyLabel('KeyA')).toBe('Q') // no mixed "Z A S D"
  })

  it('digits stay digits (AZERTY prints & é " unshifted)', () => {
    press('KeyW', 'z')
    expect(keyLabel('Digit1')).toBe('1')
    expect(keyLabel('Numpad2')).toBe('2')
  })

  it('auto-detect off: the picked layout names the keys, whatever was typed', () => {
    press('KeyW', 'z')
    setAutoLayout(false)
    setManualLayout('qwertz')
    expect(activeLayout.value).toBe('qwertz')
    expect(keyLabel('KeyW')).toBe('W')
    expect(keyLabel('KeyY')).toBe('Z')
    setManualLayout('qwerty')
    expect(keyLabel('KeyY')).toBe('Y')
  })
})

describe('the game follows the bindings', () => {
  const key = (type: 'keydown' | 'keyup', code: string, k = '') => window.dispatchEvent(new KeyboardEvent(type, { code, key: k, bubbles: true }))
  const withGame = (f: (g) => void) => { const g = makeGame(0); g._bindInput(); try { f(g) } finally { g._ac?.abort() } }

  it('a rebound key drives the action, and the old key no longer does', () => withGame((g) => {
    bindKey('beam', 'KeyG')
    key('keydown', 'KeyG', 'g')
    expect(g.keys.beam).toBe(true)
    key('keyup', 'KeyG')
    expect(g.keys.beam).toBe(false)
    key('keydown', 'KeyE', 'e') // E is nobody's main key now: it is not the shot any more
    expect(g.keys.beam).toBe(false)
    key('keydown', 'KeyJ', 'j') // (J, the shot's second key, still is)
    expect(g.keys.beam).toBe(true)
    key('keyup', 'KeyJ')
  }))

  it('E held is the charged shot, Shift held the burst, R the dash: each key drives its action and lets go of it', () => withGame((g) => {
    key('keydown', 'KeyE', 'e'); expect(g.keys.beam).toBe(true); expect(g.tapped.beam).toBe(true)
    key('keyup', 'KeyE'); expect(g.keys.beam).toBe(false)
    key('keydown', 'ShiftLeft', 'Shift'); expect(g.keys.radial).toBe(true)
    key('keyup', 'ShiftLeft'); expect(g.keys.radial).toBe(false)
    key('keydown', 'ShiftRight', 'Shift'); expect(g.keys.radial).toBe(true)
    key('keyup', 'ShiftRight'); expect(g.keys.radial).toBe(false)
    let dashes = 0; const was = g._dashInput.bind(g); g._dashInput = () => { dashes++; was() }
    key('keydown', 'KeyR', 'r'); key('keyup', 'KeyR')
    expect(dashes).toBe(1)
    key('keydown', 'KeyE', 'e'); key('keyup', 'KeyE') // (E was the dash: it is not any more)
    expect(dashes).toBe(1)
  }))

  it('rebound movement moves; the alternates still work until a rebinding takes them', () => withGame((g) => {
    bindKey('left', 'KeyI')
    key('keydown', 'KeyI', 'i')
    expect(g.keys.left).toBe(true)
    key('keyup', 'KeyI')
    expect(g.keys.left).toBe(false)
    key('keydown', 'ArrowLeft', '')
    expect(g.keys.left).toBe(true) // the arrow is still left's alternate
    key('keyup', 'ArrowLeft')
  }))

  it('a key press in the game teaches the layout', () => withGame(() => {
    key('keydown', 'KeyW', 'z')
    expect(keyLabel('KeyW')).toBe('Z')
  }))
})
