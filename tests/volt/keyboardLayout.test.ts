// @ts-nocheck
// Keyboard layout + key bindings (volt/keyBindings.ts, keyLabels.ts, game.js input): keys are PHYSICAL and rebindable; what they are CALLED follows
// the detected layout (the Keyboard API, else the keys the player types, else
// the browser language), or the layout the player picked with detection off.

import { beforeEach, describe, expect, it } from 'vitest'
import {
  ACTIONS, DEFAULT_BINDINGS, actionForCode, bindKey, bindingsChanged, boundCode, codesFor, isBindable,
  primaryCode, resetBindings, __resetBindingsForTests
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
    expect(codesFor('dash')).toEqual(['KeyE', 'KeyL', 'ShiftLeft', 'ShiftRight'])
    for (const a of ACTIONS) expect(codesFor(a).length, a).toBeGreaterThan(0)
    expect(actionForCode('KeyJ')).toBe('beam')
    expect(actionForCode('Escape')).toBeNull()
    expect(bindingsChanged()).toBe(false)
  })

  it("rebinding onto another action's key swaps them: nothing is left unbound", () => {
    expect(bindKey('beam', 'KeyK')).toBe(true)
    expect(primaryCode('beam')).toBe('KeyK')
    expect(primaryCode('radial')).toBe('KeyJ')
    expect(actionForCode('KeyK')).toBe('beam')
    expect(actionForCode('KeyJ')).toBe('radial')
    for (const a of ACTIONS) expect(codesFor(a).length, a).toBeGreaterThan(0)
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
    key('keydown', 'KeyJ', 'j') // J is nobody's main key now: it is not the shot any more
    expect(g.keys.beam).toBe(false)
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
