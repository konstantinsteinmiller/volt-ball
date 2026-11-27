/**
 * MusicLoopPlayer — a SAMPLE-ACCURATE looping music player with the slice of
 * the HTMLAudioElement interface the music code and the audio suspend registry
 * use (`play`, `pause`, `paused`, `volume`, `playbackRate`, `src`, `load`,
 * `loop`, `canplaythrough`, `removeAttribute('src')`).
 *
 * Why: an `<audio loop>` element restarts by seeking, and Chrome drops ~11 ms
 * of audio at every loop point (measured). The old 17 s theme faded out and in
 * around that seam, so nobody heard it; a track that runs continuously across
 * its loop point ticks once per loop. Here the decoded track plays from an
 * `AudioBufferSourceNode` with `loop = true` on the shared AudioContext, which
 * wraps with no gap at all.
 *
 * Everything that silences audio keeps working unchanged: the player is
 * registered with the HTMLAudio suspend registry exactly like the element it
 * replaces (`suspendAllAudio` pauses it, `resumeAllAudio` restarts it), AND it
 * sounds through the shared AudioContext, which the same gate suspends. It
 * never resumes that context itself while a suspend is held — an ad stays
 * silent even if something calls `play()` underneath it.
 *
 * Where there is no Web Audio (tests under jsdom, a very old browser) it is a
 * plain `<audio>` element underneath, so behaviour degrades to what it was.
 *
 * Note: `playbackRate` on a buffer source shifts pitch with tempo, unlike an
 * element (which preserves pitch). Nothing in this game changes the music rate.
 */
import { getAudioContext, isAudioSuspended, loadAudioBuffer } from '@/use/useAssets'

type Listener = () => void

export class MusicLoopPlayer {
  loop = true
  preload = 'auto'

  private readonly ctx: AudioContext | null
  private readonly fallback: HTMLAudioElement | null
  private readonly gain: GainNode | null = null
  private buffer: AudioBuffer | null = null
  private source: AudioBufferSourceNode | null = null
  private srcUrl = ''
  private loadToken = 0
  private vol = 1
  private rate = 1
  /** Track position (s) at `anchorCtxTime`; advances at `rate` while playing. */
  private offset = 0
  private anchorCtxTime = 0
  private isPaused = true
  private readonly listeners = new Map<string, Set<{ fn: Listener; once: boolean }>>()

  constructor() {
    this.ctx = getAudioContext()
    if (this.ctx) {
      this.gain = this.ctx.createGain()
      this.gain.gain.value = 0
      this.gain.connect(this.ctx.destination)
      this.fallback = null
    } else {
      this.fallback = new Audio()
      this.fallback.loop = true
      this.fallback.preload = 'auto'
    }
  }

  // ─── Element-like surface ────────────────────────────────────────────────

  get paused(): boolean { return this.fallback ? this.fallback.paused : this.isPaused }

  get volume(): number { return this.fallback ? this.fallback.volume : this.vol }
  set volume(v: number) {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0))
    if (this.fallback) { this.fallback.volume = clamped; return }
    this.vol = clamped
    // A short time constant: the fades step the volume every 50 ms, and a hard
    // step on a sustained pad would zipper.
    if (this.gain && this.ctx) this.gain.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.03)
  }

  get playbackRate(): number { return this.fallback ? this.fallback.playbackRate : this.rate }
  set playbackRate(r: number) {
    if (this.fallback) { this.fallback.playbackRate = r; return }
    this.offset = this.position()
    this.anchorCtxTime = this.ctx!.currentTime
    this.rate = r
    if (this.source) this.source.playbackRate.value = r
  }

  get src(): string { return this.fallback ? this.fallback.src : this.srcUrl }
  set src(url: string) {
    if (this.fallback) { this.fallback.src = url; return }
    if (url === this.srcUrl && this.buffer) return
    this.stopSource()
    this.isPaused = true
    this.srcUrl = url
    this.buffer = null
    this.offset = 0
  }

  /** Fetch + decode the current `src`; fires `canplaythrough` when ready. */
  load(): void {
    if (this.fallback) { this.fallback.load(); return }
    const url = this.srcUrl
    if (!url) return
    const token = ++this.loadToken
    void loadAudioBuffer(url).then((buf) => {
      if (token !== this.loadToken || url !== this.srcUrl || !buf) return
      this.buffer = buf
      this.emit('canplaythrough')
    })
  }

  play(): Promise<void> {
    if (this.fallback) return this.fallback.play()
    const ctx = this.ctx!
    if (!this.buffer) {
      // Not decoded yet: start as soon as it is (the element would buffer too).
      return new Promise((resolve, reject) => {
        this.addEventListener('canplaythrough', () => { this.play().then(resolve, reject) }, { once: true })
        if (this.srcUrl) this.load()
      })
    }
    const begin = (): void => {
      if (!this.isPaused) return
      this.startSource()
    }
    // Under a held suspend (ad, hidden tab, platform mute) the context stays
    // frozen: the source is armed silently and sounds when the gate releases.
    if (ctx.state === 'running' || isAudioSuspended()) {
      begin()
      return Promise.resolve()
    }
    // Context still locked by the browser's autoplay policy: try to unlock it;
    // if that needs a gesture, reject like `element.play()` does, so the
    // caller arms its first-click retry.
    return new Promise((resolve, reject) => {
      let settled = false
      const timer = setTimeout(() => { if (!settled) { settled = true; reject(new Error('autoplay locked')) } }, 300)
      ctx.resume().then(() => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        if (ctx.state === 'running') { begin(); resolve() } else reject(new Error('autoplay locked'))
      }, () => { if (!settled) { settled = true; clearTimeout(timer); reject(new Error('autoplay locked')) } })
    })
  }

  pause(): void {
    if (this.fallback) { this.fallback.pause(); return }
    if (this.isPaused) return
    this.offset = this.position()
    this.stopSource()
    this.isPaused = true
  }

  removeAttribute(name: string): void {
    if (this.fallback) { this.fallback.removeAttribute(name); return }
    if (name === 'src') { this.src = ''; this.loadToken++ }
  }

  addEventListener(type: string, fn: Listener, opts?: { once?: boolean }): void {
    if (this.fallback) { this.fallback.addEventListener(type, fn, opts); return }
    let set = this.listeners.get(type)
    if (!set) { set = new Set(); this.listeners.set(type, set) }
    set.add({ fn, once: !!opts?.once })
  }

  // ─── Internals ───────────────────────────────────────────────────────────

  private emit(type: string): void {
    const set = this.listeners.get(type)
    if (!set) return
    for (const l of [...set]) {
      if (l.once) set.delete(l)
      try { l.fn() } catch { /* a listener's own problem */ }
    }
  }

  private position(): number {
    if (!this.buffer || !this.ctx) return 0
    const dur = this.buffer.duration
    const p = this.isPaused ? this.offset : this.offset + (this.ctx.currentTime - this.anchorCtxTime) * this.rate
    return ((p % dur) + dur) % dur
  }

  private startSource(): void {
    if (!this.ctx || !this.buffer || !this.gain) return
    const s = this.ctx.createBufferSource()
    s.buffer = this.buffer
    s.loop = this.loop
    s.playbackRate.value = this.rate
    s.connect(this.gain)
    const at = Math.min(this.offset, Math.max(0, this.buffer.duration - 0.001))
    s.start(0, at)
    this.source = s
    this.anchorCtxTime = this.ctx.currentTime
    this.offset = at
    this.isPaused = false
  }

  private stopSource(): void {
    const s = this.source
    this.source = null
    if (!s) return
    try { s.stop() } catch { /* never started / already stopped */ }
    try { s.disconnect() } catch { /* already gone */ }
  }
}
