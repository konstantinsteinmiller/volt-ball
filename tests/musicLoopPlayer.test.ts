// The background music plays through MusicLoopPlayer: a looping
// AudioBufferSourceNode on the shared AudioContext, because an <audio loop>
// element drops ~11 ms at every loop point. These pin the parts the ad/mute
// guarantees depend on, against a fake AudioContext (jsdom has none):
//   • it loops the decoded buffer sample-accurately (source.loop = true),
//   • it never resumes the shared context while an audio suspend is held,
//   • the suspend registry pauses and restarts it like the element it replaced,
//   • pause/play keeps the track position.

import { beforeEach, describe, expect, it, vi } from 'vitest'

class FakeParam {
  value = 0
  setTargetAtTime(v: number) { this.value = v }
}
class FakeNode { connect() {} disconnect() {} }
class FakeGain extends FakeNode { gain = new FakeParam() }
const started: FakeSource[] = []
class FakeSource extends FakeNode {
  buffer: unknown = null
  loop = false
  playbackRate = new FakeParam()
  startedAt: number | null = null
  stopped = false
  start(_when: number, offset: number) { this.startedAt = offset; started.push(this) }
  stop() { this.stopped = true }
  addEventListener() {}
}
class FakeCtx {
  state: 'running' | 'suspended' = 'suspended'
  currentTime = 0
  destination = new FakeNode()
  resumeCalls = 0
  createGain() { return new FakeGain() }
  createBufferSource() { return new FakeSource() }
  async resume() { this.resumeCalls++; this.state = 'running' }
  async suspend() { this.state = 'suspended' }
  async decodeAudioData() { return { duration: 80, sampleRate: 48000 } }
}

let ctx: FakeCtx
const load = async () => {
  vi.resetModules()
  started.length = 0
  ctx = new FakeCtx()
  ;(window as any).AudioContext = function () { return ctx }
  globalThis.fetch = vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) })) as any
  const assets = await import('@/use/useAssets')
  const { MusicLoopPlayer } = await import('@/use/musicLoopPlayer')
  const p = new MusicLoopPlayer()
  p.src = '/audio/music/battle-theme.ogg'
  await new Promise<void>((r) => { p.addEventListener('canplaythrough', () => r(), { once: true }); p.load() })
  return { assets, p }
}

beforeEach(() => {
  delete (window as any).AudioContext
})

describe('MusicLoopPlayer', () => {
  it('plays the decoded track as a looping buffer source', async () => {
    const { p } = await load()
    ctx.state = 'running'
    await p.play()
    expect(p.paused).toBe(false)
    expect(started).toHaveLength(1)
    expect(started[0]!.loop).toBe(true)
    expect(started[0]!.startedAt).toBe(0)
  })

  it('never resumes the shared context while an audio suspend is held', async () => {
    const { assets, p } = await load()
    assets.suspendAllAudio()
    ctx.state = 'suspended'
    await p.play()
    expect(ctx.resumeCalls).toBe(0)
    expect(ctx.state).toBe('suspended')
    assets.resumeAllAudio()
  })

  it('is paused and restarted by the suspend registry, keeping its place', async () => {
    const { assets, p } = await load()
    ctx.state = 'running'
    assets.registerHtmlAudio(p as unknown as HTMLAudioElement)
    await p.play()
    ctx.currentTime = 12.5
    assets.suspendAllAudio()
    expect(p.paused).toBe(true)
    expect(started[0]!.stopped).toBe(true)
    assets.resumeAllAudio()
    await Promise.resolve()
    expect(p.paused).toBe(false)
    expect(started).toHaveLength(2)
    expect(started[1]!.startedAt).toBeCloseTo(12.5, 3)
  })

  it('rejects play() while the browser still locks autoplay, so the caller arms a tap retry', async () => {
    const { p } = await load()
    ctx.resume = async () => { ctx.resumeCalls++ } // stays suspended: needs a gesture
    await expect(p.play()).rejects.toThrow(/autoplay/)
    expect(p.paused).toBe(true)
  })

  it('volume drives its gain', async () => {
    const { p } = await load()
    p.volume = 0.4
    expect(p.volume).toBeCloseTo(0.4)
    expect((p as any).gain.gain.value).toBeCloseTo(0.4)
  })
})
