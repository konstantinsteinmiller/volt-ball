/**
 * MusicDeck: the background-music element the game drives (`useMusic` in useSound.ts), now able to play either ONE looping track
 * (the old behaviour: `MusicLoopPlayer`) or the ATMOSPHERIC PLAYLIST: the atmospheric tracks one after another, each played twice,
 * cross-faded into the next so a change is never abrupt, the whole list looping forever.
 *
 * `src = 'playlist:atmos'` selects the playlist; any other value is a single looping file. The element-like surface (play, pause,
 * paused, volume, src, load, addEventListener ...) is the one `MusicLoopPlayer` has, so the ad / hidden-tab / mute guards, the fade-in
 * and the suspend registry keep working unchanged.
 *
 * Playlist engine, in short:
 *   - every track is a seamless loop (rendered that way), so a track simply loops until its cross-fade starts;
 *   - the NEXT track is fetched and decoded while the machine is idle (requestIdleCallback), one music decode at a time, and only
 *     the playing and the next track stay decoded (the rest is released);
 *   - the cross-fade is scheduled on the audio clock (sample accurate, equal power): the next source starts at gain 0 exactly when
 *     the fade begins, the old one stops when it ends. If the next track is not decoded in time the current one just plays on;
 *   - pausing (ad, hidden tab, mute) cuts the sources and remembers the position; playing resumes there.
 */
import { getAudioContext, isAudioSuspended, loadAudioBuffer, resourceCache } from '@/use/useAssets'
import { MusicLoopPlayer } from '@/use/musicLoopPlayer'
import { ATMOS_URLS, FIRST_ATMOS_URL } from '@/use/atmosTracks'
import { getState, setState, flushPersist } from '@/use/useGameState'
import { FIRST_MUSIC_DONE_KEY } from '@/keys'

type Listener = () => void

export const PLAYLIST_PREFIX = 'playlist:'
/** How many times a track plays before the cross-fade to the next one starts (each is a seamless ~1 minute loop). */
export const LOOPS_PER_TRACK = 2
/** Cross-fade length in seconds. */
export const CROSSFADE_S = 6

/** Equal-power fade curves (out, in) for `setValueCurveAtTime`. */
export const fadeCurves = (n = 96): { out: Float32Array; inn: Float32Array } => {
  const out = new Float32Array(n), inn = new Float32Array(n)
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * Math.PI / 2; out[i] = Math.cos(x); inn[i] = Math.sin(x) }
  return { out, inn }
}
/** Seconds from "track started at `elapsed`" until its cross-fade must begin. */
export const secondsUntilFade = (duration: number, elapsed: number, loops = LOOPS_PER_TRACK, fade = CROSSFADE_S): number =>
  Math.max(0.25, duration * loops - fade - elapsed)
export const nextIndex = (i: number, n: number): number => (i + 1) % n

interface Voice { src: AudioBufferSourceNode; gain: GainNode; buf: AudioBuffer }

export class PlaylistEngine {
  private readonly ctx: AudioContext | null
  private readonly master: GainNode | null = null
  private readonly urls: string[]
  private index: number
  private voice: Voice | null = null
  private startedAt = 0 // ctx time at which `voice` was at `startOffset` of the track timeline
  private startOffset = 0
  private fadeAt = 0 // ctx time the next cross-fade begins (0 = none scheduled)
  private fadeTimer = 0
  private fading: { voice: Voice; until: number } | null = null
  isPaused = true
  private vol = 1
  private musicLoading = false
  private readonly listeners = new Set<Listener>()

  private readonly loops: number
  private readonly fadeS: number

  /** Decides the opening track (an index) the first time the playlist is used, or null for a random one. Lazy, so a cloud save has landed. */
  private firstPick: (() => number | null) | null
  private readonly onFirstStart: (() => void) | null
  private started = false

  constructor(urls: string[], opts: { loops?: number; fade?: number; first?: () => number | null; onFirstStart?: () => void } = {}) {
    this.loops = opts.loops ?? LOOPS_PER_TRACK
    this.fadeS = opts.fade ?? CROSSFADE_S
    this.urls = urls
    this.firstPick = opts.first ?? null
    this.onFirstStart = opts.onFirstStart ?? null
    this.index = Math.floor(Math.random() * Math.max(1, urls.length))
    this.ctx = getAudioContext()
    if (this.ctx) { this.master = this.ctx.createGain(); this.master.gain.value = 0; this.master.connect(this.ctx.destination) }
  }

  /** Test hook: where the engine is. */
  debug(): { index: number; paused: boolean; fading: boolean; decoded: number } {
    return { index: this.index, paused: this.isPaused, fading: !!this.fading, decoded: this.urls.filter(u => resourceCache.audioBuffers.has(u)).length }
  }
  /** Test hook: a node that taps the mix (an analyser can read it). */
  tap(node: AudioNode): void { this.master?.connect(node) }

  get volume(): number { return this.vol }
  set volume(v: number) {
    this.vol = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0))
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.vol, this.ctx.currentTime, 0.03)
  }

  onReady(fn: Listener): void { this.listeners.add(fn) }

  /** Applies the opening-track rule once, before anything is decoded or played. */
  private resolveFirst(): void {
    const pick = this.firstPick
    if (!pick) return
    this.firstPick = null
    if (this.started || this.voice) return
    const i = pick()
    if (i !== null && i >= 0 && i < this.urls.length) this.index = i
  }

  /** Decode the current track; calls the ready listeners when it is. */
  load(): void {
    this.resolveFirst()
    const url = this.urls[this.index]
    if (!url) return
    void loadAudioBuffer(url).then((buf) => { if (buf) this.listeners.forEach(fn => fn()) })
  }

  play(): Promise<void> {
    this.resolveFirst()
    const ctx = this.ctx
    if (!ctx || !this.master) return Promise.reject(new Error('no audio'))
    const buf = resourceCache.audioBuffers.get(this.urls[this.index]!)
    if (!buf) {
      return new Promise((resolve, reject) => {
        void loadAudioBuffer(this.urls[this.index]!).then((b) => { if (b) this.play().then(resolve, reject); else reject(new Error('track failed')) })
      })
    }
    const begin = (): void => { if (this.isPaused) this.start(buf) }
    if (ctx.state === 'running' || isAudioSuspended()) { begin(); return Promise.resolve() }
    return new Promise((resolve, reject) => {
      let settled = false
      const timer = setTimeout(() => { if (!settled) { settled = true; reject(new Error('autoplay locked')) } }, 300)
      ctx.resume().then(() => {
        if (settled) return
        settled = true; clearTimeout(timer)
        if (ctx.state === 'running') { begin(); resolve() } else reject(new Error('autoplay locked'))
      }, () => { if (!settled) { settled = true; clearTimeout(timer); reject(new Error('autoplay locked')) } })
    })
  }

  pause(): void {
    if (this.isPaused || !this.ctx) return
    window.clearInterval(this.fadeTimer)
    // a pause inside a cross-fade keeps the track that is taking over
    const now = this.ctx.currentTime
    if (this.fading && now < this.fading.until) { this.startOffset = 0; this.startedAt = now; this.killVoice(this.voice); this.voice = this.fading.voice }
    else this.startOffset = this.startOffset + (now - this.startedAt)
    this.fading = null
    this.killVoice(this.voice)
    this.voice = null
    this.isPaused = true
  }

  stop(): void { this.pause(); this.startOffset = 0 }

  // ─── internals ─────────────────────────────────────────────────────────────

  private killVoice(v: Voice | null): void {
    if (!v) return
    try { v.src.stop() } catch { /* never started */ }
    try { v.src.disconnect(); v.gain.disconnect() } catch { /* already gone */ }
  }

  private makeVoice(buf: AudioBuffer, gainValue: number): Voice {
    const ctx = this.ctx!
    const gain = ctx.createGain()
    gain.gain.value = gainValue
    gain.connect(this.master!)
    const src = ctx.createBufferSource()
    src.buffer = buf; src.loop = true
    src.connect(gain)
    return { src, gain, buf }
  }

  private start(buf: AudioBuffer): void {
    const ctx = this.ctx!
    const v = this.makeVoice(buf, 1)
    const at = this.startOffset % buf.duration
    v.src.start(0, at)
    this.voice = v
    this.startedAt = ctx.currentTime
    this.startOffset = at
    this.isPaused = false
    if (!this.started) { this.started = true; try { this.onFirstStart?.() } catch { /* a flag that cannot be saved must not stop the music */ } }
    this.scheduleFade(buf.duration)
    this.preloadNext()
  }

  /** Check twice a second whether the cross-fade is due; the audio start itself is then placed sample-accurately. */
  private scheduleFade(duration: number): void {
    const ctx = this.ctx!
    window.clearInterval(this.fadeTimer)
    this.fadeAt = this.startedAt + secondsUntilFade(duration, this.startOffset, this.loops, this.fadeS)
    this.fadeTimer = window.setInterval(() => {
      if (this.isPaused || ctx.currentTime < this.fadeAt - 0.6) return
      const nextUrl = this.urls[nextIndex(this.index, this.urls.length)]!
      const nextBuf = resourceCache.audioBuffers.get(nextUrl)
      if (!nextBuf) { this.fadeAt = ctx.currentTime + 2; this.preloadNext(); return } // not decoded yet: keep playing, ask again
      window.clearInterval(this.fadeTimer)
      this.crossfade(nextBuf, Math.max(ctx.currentTime + 0.05, this.fadeAt))
    }, 400)
  }

  private crossfade(nextBuf: AudioBuffer, when: number): void {
    const ctx = this.ctx!
    const out = this.voice!
    const inn = this.makeVoice(nextBuf, 0)
    const { out: cOut, inn: cIn } = fadeCurves()
    out.gain.gain.cancelScheduledValues(when)
    out.gain.gain.setValueAtTime(1, when)
    out.gain.gain.setValueCurveAtTime(cOut, when, this.fadeS)
    inn.gain.gain.setValueAtTime(0, when)
    inn.gain.gain.setValueCurveAtTime(cIn, when, this.fadeS)
    inn.src.start(when, 0)
    out.src.stop(when + this.fadeS + 0.05)
    this.fading = { voice: inn, until: when + this.fadeS }
    const finish = (): void => {
      if (this.isPaused || !this.fading || this.fading.voice !== inn) return
      this.killVoice(out)
      this.voice = inn
      this.fading = null
      this.index = nextIndex(this.index, this.urls.length)
      this.startedAt = when
      this.startOffset = 0
      this.scheduleFade(nextBuf.duration)
      this.releaseOld()
      this.preloadNext()
    }
    // finish bookkeeping once the fade has fully passed on the audio clock
    const poll = window.setInterval(() => {
      if (this.isPaused) { window.clearInterval(poll); return }
      if (ctx.currentTime >= when + this.fadeS + 0.1) { window.clearInterval(poll); finish() }
    }, 300)
  }

  /** Decode the next track when the machine is idle; one music decode at a time. */
  private preloadNext(): void {
    if (this.musicLoading || this.urls.length < 2) return
    const url = this.urls[nextIndex(this.index, this.urls.length)]!
    if (resourceCache.audioBuffers.has(url)) return
    const run = (): void => {
      if (this.musicLoading) return
      this.musicLoading = true
      void loadAudioBuffer(url).finally(() => { this.musicLoading = false })
    }
    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback
    if (typeof ric === 'function') ric(run, { timeout: 6000 })
    else setTimeout(run, 1500)
  }

  /** Keep only the playing and the next track decoded. */
  private releaseOld(): void {
    const keep = new Set([this.urls[this.index], this.urls[nextIndex(this.index, this.urls.length)]])
    for (const u of this.urls) if (!keep.has(u)) resourceCache.audioBuffers.delete(u)
  }
}

/** A first-time listener: the playlist has never started on this profile and the campaign has not been played (a veteran who updates is not one). */
export const isFirstTimeListener = (): boolean => {
  try {
    if (getState<unknown>(FIRST_MUSIC_DONE_KEY, false) === true) return false
  } catch { /* an unreadable save counts as a first time */ }
  return true
}
/** The opening track for a first-time listener is ALWAYS atmos-crossing; anyone else starts anywhere in the playlist. */
export const firstTrackIndex = (): number | null => (isFirstTimeListener() ? ATMOS_URLS.indexOf(FIRST_ATMOS_URL) : null)
export const markFirstMusicDone = (): void => {
  try {
    if (getState<unknown>(FIRST_MUSIC_DONE_KEY, false) === true) return
    setState(FIRST_MUSIC_DONE_KEY, true)
    flushPersist()
  } catch { /* storage unavailable */ }
}

export class MusicDeck {
  loop = true
  preload = 'auto'
  private readonly single: MusicLoopPlayer
  private readonly list: PlaylistEngine
  private mode: 'single' | 'list' = 'single'
  private vol = 1
  private srcUrl = ''
  private readonly listeners = new Map<string, Set<{ fn: Listener; once: boolean }>>()

  constructor() {
    this.single = new MusicLoopPlayer()
    this.list = new PlaylistEngine(ATMOS_URLS, { first: firstTrackIndex, onFirstStart: markFirstMusicDone })
    this.list.onReady(() => this.emit('canplaythrough'))
  }

  get paused(): boolean { return this.mode === 'list' ? this.list.isPaused : this.single.paused }
  get volume(): number { return this.vol }
  set volume(v: number) { this.vol = v; this.single.volume = v; this.list.volume = v }
  get playbackRate(): number { return this.single.playbackRate }
  set playbackRate(r: number) { if (this.mode === 'single') this.single.playbackRate = r } // the playlist never changes tempo

  get src(): string { return this.mode === 'list' ? this.srcUrl : this.single.src }
  set src(url: string) {
    if (url.startsWith(PLAYLIST_PREFIX)) {
      this.single.pause()
      this.mode = 'list'
      this.srcUrl = url
    } else {
      this.list.stop()
      this.mode = 'single'
      this.srcUrl = ''
      this.single.src = url
    }
  }

  load(): void { if (this.mode === 'list') this.list.load(); else this.single.load() }
  play(): Promise<void> { return this.mode === 'list' ? this.list.play() : this.single.play() }
  pause(): void { this.single.pause(); this.list.pause() }
  removeAttribute(name: string): void { if (name === 'src') { this.list.stop(); this.single.removeAttribute('src'); this.srcUrl = ''; this.mode = 'single' } }

  addEventListener(type: string, fn: Listener, opts?: { once?: boolean }): void {
    this.single.addEventListener(type, fn, opts)
    let set = this.listeners.get(type)
    if (!set) { set = new Set(); this.listeners.set(type, set) }
    set.add({ fn, once: !!opts?.once })
  }

  private emit(type: string): void {
    const set = this.listeners.get(type)
    if (!set || this.mode !== 'list') return
    for (const l of [...set]) {
      if (l.once) set.delete(l)
      try { l.fn() } catch { /* a listener's own problem */ }
    }
  }
}
