// @ts-nocheck
// The reduced-effects tier: who gets it, and what never changes with it.
import { describe, expect, it } from 'vitest'
import { TOO_SLOW, canvasDpr, createSlowWatch, mediumPhone, sparkThinning, startsLite, veryWeakPhone, weakReason } from '@/game/volt/quality.js'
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
    expect(weakReason({ ua: 'Mozilla/5.0 (X11; CrOS x86_64)', renderer: 'Mali-G72', cores: 4 })).toBe('basic-chromebook')
    expect(weakReason({ ua: 'Mozilla/5.0 (X11; CrOS x86_64)', renderer: 'Intel Iris Xe', cores: 4 })).toBeNull()
  })
})

describe('slow play', () => {
  it('60, 30 and 26 fps keep the full look', () => {
    for (const ms of [16.7, 33.3, 38]) expect(run(ms, 20), String(ms)).toBeNull()
  })
  it('under 25 fps drops within a few seconds', () => {
    expect(run(50, 20)).toBeLessThanOrEqual(5)
    expect(run(125, 20)).toBeLessThanOrEqual(4.5)
    expect(run(500, 20)).toBeLessThanOrEqual(6)
  })
  it('a hitch every second or a long tab switch does not', () => {
    const w = createSlowWatch()
    for (let i = 0; i < 1200; i++) expect(w.frame(i % 60 === 59 ? 0.4 : 1 / 60)).toBe(false)
    expect(w.frame(60)).toBe(false)
  })
})

describe('the lower resolution is only for the too slow', () => {
  it('needs under 20 fps: 22 fps keeps the screen resolution', () => {
    expect(run(45, 20, createSlowWatch(TOO_SLOW))).toBeNull()
    expect(run(60, 20, createSlowWatch(TOO_SLOW))).toBeLessThanOrEqual(5)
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
