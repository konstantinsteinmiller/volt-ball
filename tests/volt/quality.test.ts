// @ts-nocheck
// The reduced-effects tier: who gets it, and what never changes with it.
import { describe, expect, it } from 'vitest'
import { RES_CAPS, WEAK_PHONE_STEP, TOO_SLOW, UNDER_12, UNDER_15, canvasDpr, createSlowWatch, limitsForStep, mediumPhone, nextResStep, sparkThinning, startsLite, veryWeakPhone, weakReason } from '@/game/volt/quality.js'
import { TUNING } from '@/game/volt/tuning.js'
import { makeGame } from './bossBot'

const run = (ms, secs, watch = createSlowWatch()) => {
  for (let t = 0; t < secs * 1000; t += ms) if (watch.frame(ms / 1000)) return (t + ms) / 1000
  return null
}

describe('weak devices are known by what they report', () => {
  it('software and old or entry-level graphics', () => {
    for (const renderer of ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)', 'Microsoft Basic Render Driver', 'llvmpipe (LLVM 15)',
      'Mali-G52 MC2', 'Mali-T860', 'Adreno (TM) 505', 'PowerVR Rogue GE8320', 'ANGLE (Intel, Intel(R) HD Graphics 4000 Direct3D11)', 'ANGLE (Intel, Mesa Intel(R) UHD Graphics 600 (GLK 2), OpenGL)'])
      expect(weakReason({ renderer }), renderer).not.toBeNull()
  })
  it('current graphics are left alone', () => {
    for (const renderer of ['ANGLE (NVIDIA, NVIDIA GeForce RTX 4090 Laptop GPU Direct3D11)', 'Adreno (TM) 740', 'Mali-G710', 'Apple M2', 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics)', 'ANGLE (Intel, Intel(R) UHD Graphics 770)'])
      expect(weakReason({ renderer, webgl: 2, memory: 8, cores: 8 }), renderer).toBeNull()
  })
  it('WebGL 1 only, little memory, a basic Chromebook', () => {
    expect(weakReason({ webgl: 1 })).toBe('webgl1-only')
    expect(weakReason({ memory: 3, ua: 'Mozilla/5.0 (Linux; Android 10) Mobile' })).toBe('low-memory')
    expect(weakReason({ ua: 'Mozilla/5.0 (X11; CrOS x86_64)', renderer: 'Mali-G610', cores: 4 })).toBe('basic-chromebook') // (a Mali-G72 is a weak GPU by itself since #perf-3)
    expect(weakReason({ ua: 'Mozilla/5.0 (X11; CrOS x86_64)', renderer: 'Intel Iris Xe', cores: 4 })).toBeNull()
  })
})

describe('slow play', () => {
  // #perf-4 (0.7.5 report, action 2): the target is 30 fps — a 30 Hz phone (battery saver caps rAF there) keeps the full look
  it('60 and 30 fps keep the full look', () => {
    for (const ms of [16.7, 33.3, 35]) expect(run(ms, 20), String(ms)).toBeNull()
  })
  it('under ~28 fps drops within a few seconds', () => {
    expect(run(38, 20)).toBeLessThanOrEqual(3.5)
    expect(run(50, 20)).toBeLessThanOrEqual(3.5)
    expect(run(125, 20)).toBeLessThanOrEqual(3)
    expect(run(500, 20)).toBeLessThanOrEqual(4)
  })
  it('a hitch every second or a long tab switch does not', () => {
    const w = createSlowWatch()
    for (let i = 0; i < 1200; i++) expect(w.frame(i % 60 === 59 ? 0.4 : 1 / 60)).toBe(false)
    expect(w.frame(60)).toBe(false)
  })
})

describe('the lower resolution is only for the too slow', () => {
  it('needs under ~28 fps: 30 fps keeps the screen resolution', () => {
    expect(run(33.3, 20, createSlowWatch(TOO_SLOW))).toBeNull()
    expect(run(45, 20, createSlowWatch(TOO_SLOW))).toBeLessThanOrEqual(3.5)
  })
  it('caps at 2x and never touches a screen of 2x or less', () => {
    expect(canvasDpr(3, false)).toBe(3)
    expect(canvasDpr(3, true)).toBe(2)
    expect(canvasDpr(4, false)).toBe(3)
    for (const d of [1, 1.5, 2]) expect(canvasDpr(d, true)).toBe(d)
  })
  it('only follows reduced effects, never the Full setting', () => {
    const was = globalThis.window.location.search
    const at = (setting) => makeGame(0, 1, undefined, { quality: () => ({ setting, autoLite: true, autoLowRes: true }) }).lowRes
    expect(was).not.toContain('lite=')
    expect(at('auto')).toBe(true)
    expect(at('lite')).toBe(true)
    expect(at('full')).toBe(false)
  })
})

describe('the setting decides', () => {
  const strong = () => ({ renderer: 'Apple M2', webgl: 2 })
  const weak = () => ({ renderer: 'SwiftShader' })
  it('auto follows the device and what was learnt; full and reduced override', () => {
    expect(startsLite({ device: strong })).toBe(false)
    expect(startsLite({ device: weak })).toBe(true)
    expect(startsLite({ device: strong, autoLite: true })).toBe(true)
    expect(startsLite({ setting: 'full', device: weak })).toBe(false)
    expect(startsLite({ setting: 'lite', device: strong })).toBe(true)
    expect(startsLite({ setting: 'full', search: '?lite=1', device: strong })).toBe(true)
    expect(startsLite({ search: '?lite=0', device: weak })).toBe(false)
  })
})

describe('very weak phones start at 2x pixels and thin the sparks (#perf-2)', () => {
  const phone = 'Mozilla/5.0 (Linux; Android 11; SM-A105F) Mobile'
  const desktop = 'Mozilla/5.0 (Windows NT 10.0) Chrome/120'
  it('a phone with a known-weak GPU or little memory is very weak; a desktop with the same GPU is not', () => {
    expect(veryWeakPhone({ ua: phone, renderer: 'Mali-T720' })).toBe(true)
    expect(veryWeakPhone({ ua: phone, memory: 2 })).toBe(true)
    expect(veryWeakPhone({ ua: phone, renderer: 'Adreno (TM) 740', memory: 8, cores: 8 })).toBe(false)
    expect(veryWeakPhone({ ua: desktop, renderer: 'Mali-T720' })).toBe(false)
  })
  it('a mid-range phone thins half, a very weak one two of three, a strong phone and a desktop none', () => {
    const mid = { ua: phone, renderer: 'Adreno (TM) 619', memory: 4, cores: 8 }
    expect(mediumPhone(mid)).toBe(true)
    expect(sparkThinning(mid, false)).toBe(1)
    expect(sparkThinning({ ua: phone, renderer: 'Mali-T720' }, true)).toBe(2)
    expect(sparkThinning({ ua: desktop, memory: 16, cores: 16 }, false)).toBe(0)
    expect(sparkThinning({ ua: desktop, memory: 16, cores: 16 }, true)).toBe(1)
  })
  it('the pool keeps one spark in three at thin = 2', () => {
    const g = makeGame(0)
    const pool = g.juice.particles
    pool.thin = 2
    let kept = 0
    for (let i = 0; i < 30; i++) { const h = pool.head; pool.spawn({ x: 0, y: 0 }); if (pool.head !== h) kept++ }
    expect(kept).toBe(10)
  })
})

// #perf-3 (owner, 3 Dec 2026): a 0.7.1 playtest on a Mali-G71 phone (screen ratio 1.75) ran at 3–11 fps. Its GPU was not on the weak
// list, and the only resolution step was "a screen denser than 2x draws at 2x", which a 1.75 screen never reaches.
describe('#perf-3: the phones that still struggled', () => {
  const ua = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/154.0.0.0 Mobile Safari/537.36'
  it('Mali-G56, G57 and the first Bifrost parts (G71, G72, G76) are weak; G710 and G610 are not', () => {
    for (const renderer of ['ANGLE (ARM, Mali-G71, OpenGL ES 3.2)', 'Mali-G72 MP3', 'Mali-G76 MC4', 'Mali-G57 MC2', 'Mali-G56 MC2'])
      expect(weakReason({ renderer, ua, webgl: 2, cores: 8 }), renderer).toBe('weak-gpu')
    expect(veryWeakPhone({ renderer: 'ANGLE (ARM, Mali-G71, OpenGL ES 3.2)', ua, webgl: 2, cores: 8 })).toBe(true)
    for (const renderer of ['Mali-G710 MC10', 'Mali-G610 MC6', 'Mali-G78 MP20'])
      expect(weakReason({ renderer, ua, webgl: 2, memory: 8, cores: 8 }), renderer).toBeNull()
  })
  it('the resolution steps go down to 1x, and only ever to fewer pixels', () => {
    expect(RES_CAPS).toEqual([3, 2, 1.5, 1])
    expect([0, 1, 2, 3].map((s) => canvasDpr(1.75, s))).toEqual([1.75, 1.75, 1.5, 1])
    expect(nextResStep(0, 1.75)).toBe(2) // (2x would change nothing on a 1.75 screen)
    expect(nextResStep(2, 1.75)).toBe(3)
    expect(nextResStep(3, 1.75)).toBeNull()
    expect([nextResStep(0, 3), nextResStep(1, 3), nextResStep(2, 3)]).toEqual([1, 2, 3])
    expect(nextResStep(0, 1)).toBeNull()
  })
  it('every resolution step under ~28 fps, the minimum tier only under 25 (#perf-4)', () => {
    expect(limitsForStep(1)).toBe(TOO_SLOW)
    expect(limitsForStep(2)).toBe(UNDER_15)
    expect(run(33.3, 20, createSlowWatch(UNDER_15))).toBeNull() // 30 fps: stays
    expect(run(40, 20, createSlowWatch(UNDER_15))).not.toBeNull() // 25 fps: steps down
    expect(run(38, 20, createSlowWatch(UNDER_12))).toBeNull() // 26 fps: no minimum tier
    expect(run(45, 20, createSlowWatch(UNDER_12))).not.toBeNull()
  })
  it('a 3x phone at 20 fps reaches its last step within ~12 s of play (the funnel is decided in the first minute)', () => {
    let t = 0
    for (const limits of [undefined, TOO_SLOW, UNDER_15, UNDER_15]) t += run(50, 20, createSlowWatch(limits))
    expect(t).toBeLessThanOrEqual(12)
  })
  it('a 1.75 phone at 9 fps walks the whole ladder: reduced effects, 1.5x, 1x, the minimum tier — each remembered', () => {
    const was = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio')
    Object.defineProperty(window, 'devicePixelRatio', { configurable: true, get: () => 1.75 })
    try {
      const learnt = []
      const g = makeGame(0, 1, undefined, {
        quality: () => ({ setting: 'auto', autoLite: false }),
        onSlow: () => learnt.push('lite'), onTooSlow: (s) => learnt.push(`res${s}`), onTooSlowMin: () => learnt.push('minimal')
      })
      g.device = { renderer: 'Mali-G78', ua: '' }; g.held = null; g.phase = 'playing'; g.cssW = 800; g.cssH = 400
      g.tut.retire?.(); g.tips.retire?.(); g.flyby = null
      // (the test canvas has no 2D context: the drawing at the end of a frame throws here, after everything this checks has run)
      const tick = (at) => { try { g._tick(at) } catch { /* no canvas context in the test */ } }
      let t = 1000
      for (let i = 0; i < 400 && !TUNING.minimal; i++) { t += 110; tick(t) }
      expect(learnt).toEqual(['lite', 'res2', 'res3', 'minimal'])
      expect(g.dpr).toBe(1)
      expect(g.juice.particles.thin).toBe(3)
      // the minimum tier draws at most ~30 frames a second
      const drawn = () => g._drewAt
      tick(t + 110); const a = drawn(); tick(t + 120); expect(drawn()).toBe(a); tick(t + 140); expect(drawn()).toBe(t + 140)
      // the Full setting undoes all of it
      g.host.quality = () => ({ setting: 'full', autoLite: true, autoRes: 3, autoMinimal: true }); g.setQuality()
      expect([TUNING.lite, TUNING.minimal, g.resStep]).toEqual([false, false, 0])
      // and a device that learnt it starts there
      g.host.quality = () => ({ setting: 'auto', autoLite: true, autoRes: 3, autoMinimal: true }); g.setQuality()
      expect([TUNING.lite, TUNING.minimal, g.resStep]).toEqual([true, true, 3])
    } finally {
      TUNING.minimal = false; TUNING.lite = false
      if (was) Object.defineProperty(window, 'devicePixelRatio', was); else delete window.devicePixelRatio
    }
  })
})

// #perf-5 (owner, 4 Dec 2026): the 0.8.1 playtest's Adreno 506 phone at 1.75 ran 2-5 fps at the double-jump lesson
describe('#perf-5: a known-weak phone starts at 1x', () => {
  it('Adreno 506 at 1.75: a very weak phone, so reduced effects and one canvas pixel per CSS pixel from the first frame', () => {
    const adreno506 = { renderer: 'ANGLE (Qualcomm, Adreno (TM) 506, OpenGL ES 3.2)', ua: 'Mozilla/5.0 (Linux; Android 10; K) Mobile', cores: 8, webgl: 2 }
    expect(veryWeakPhone(adreno506)).toBe(true)
    expect(startsLite({ device: () => adreno506 })).toBe(true)
    expect(WEAK_PHONE_STEP).toBe(3)
    expect(canvasDpr(1.75, WEAK_PHONE_STEP)).toBe(1)
    expect(canvasDpr(3, WEAK_PHONE_STEP)).toBe(1)
  })
  it('the other weak phones the playtests met boot the same way (Mali-T830 among them, owner 4 Dec 2026)', () => {
    for (const renderer of ['Mali-T830', 'Mali-T830 MP2', 'Mali-G52', 'Mali-G52 MC2', 'Adreno (TM) 505', 'Adreno (TM) 308', 'PowerVR Rogue GE8320']) {
      const d = { renderer, ua: 'Mozilla/5.0 (Linux; Android 9; K) Mobile', cores: 8, webgl: 2 }
      expect(veryWeakPhone(d), renderer).toBe(true)
      expect(startsLite({ device: () => d }), renderer).toBe(true)
    }
  })
})
