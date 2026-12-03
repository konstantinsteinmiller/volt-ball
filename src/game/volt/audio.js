import { FIRST_SFX } from './assetPlan.js';
import MUSIC from './music.json';
import { CALLOUTS } from './callouts.js';
const VOICE_GAIN = 1.1; // the words sit just above the effects
export const VOICE_LANGS = ['en', 'de', 'es']; // languages with clips in public/audio/voice/
const MUSIC_GAIN = 0.55; // the loops are mastered at -15 LUFS; the effects sit on top of them
// audio.js — fully procedural WebAudio (no asset files). One-shot electric SFX
// for movement + both skills + combat. Lazily created on first gesture.

const PENTA = [1, 1.125, 1.25, 1.5, 1.6875]; // major pentatonic ratios: combos climb, never clash

// ── The recorded layer (sound lab picks, tools/sound-lab) ────────────────────
// Every cue the user picked ships as public/audio/sfx/<cue>.ogg. Each one-shot
// below plays its recording when it has loaded and falls back to the synthesis
// otherwise (first frames, a failed decode, an old Safari without Vorbis), so the
// game is never silent and never waits on audio. Gains balance the frequent
// sounds under the rare, big ones.
const SFX = ['jump', 'land', 'roll', 'dash', 'wallslide', 'walljump', 'arrive', 'charge', 'charge-full', 'shot', 'shot-max', 'burst', 'fizz',
  'weapon-switch', 'capsule', 'capsule-big', 'tank', 'hurt', 'death', 'enemy-hit', 'enemy-die', 'turret-fire', 'tank-fire', 'shell-impact',
  'charger-rev', 'shatter', 'switch', 'gate', 'boss-warning', 'boss-crack', 'boss-death', 'flutter-laugh'];
const SFX_GAIN = {
  'flutter-laugh': 0.75, roll: 0.22, jump: 0.5, land: 0.55, walljump: 0.55, capsule: 0.55, 'enemy-hit': 0.5, wallslide: 0.4, charge: 0.55, 'charge-full': 0.6,
  shot: 0.65, fizz: 0.5, 'weapon-switch': 0.5, 'turret-fire': 0.5, 'tank-fire': 0.6, 'shell-impact': 0.6, 'charger-rev': 0.55, switch: 0.6
};
let SFX_BASE = '/';
try { SFX_BASE = import.meta.env?.BASE_URL || '/'; } catch { /* plain node */ }

export class Audio2 {
  constructor() {
    this.ctx = null; this.master = null; this.muted = false;
    /** Set by the host: resolves when fetching recordings can no longer slow the start. */
    this.whenIdle = /** @type {null | (() => Promise<void>)} */ (null);
    this._fetching = [];
    this._started = new Promise((r) => { this._start = r; });
  }
  /**
   * Resolves once the sound files and the music asked for so far are in. Nothing is fetched before the first key or tap, so it
   * waits for that too: whatever queues behind it never competes with the audio.
   */
  async cached() {
    await this._started;
    for (let n = -1; n !== this._fetching.length;) { n = this._fetching.length; await Promise.allSettled(this._fetching); }
  }
  _queue(job) { this._fetching.push(this.whenIdle ? this.whenIdle().then(job) : job()); }
  _ensure() {
    if (this.ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
      this.ctx = new AC(); this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination); this.sfx = this.ctx.createGain(); this.sfx.connect(this.master); this._apply();
      this._loadSfx();
      this._loadVoice();
      this._musicInit();
      this._start();
    } catch { return false; } return true;
  }
  // The host drives three inputs: the player's effects volume (0..1), the
  // shell's audio gate (ads, hidden tab, platform pause — nothing may sound
  // under an ad), and resume-on-gesture. The master gain is their product.
  resume() {
    this._ensure(); // the first key or tap brings the soundtrack in
    // (iOS rejects resume() while a call or Siri holds the context, "Cannot resume an interrupted AudioContext" on P4D: the next tap tries again)
    if (this.ctx && (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') && !this.gated) this.ctx.resume()?.catch?.(() => {});
  }
  setVolume(v) { this.volume = Math.max(0, Math.min(1, v)); this.muted = this.volume <= 0; this._apply(); }
  setGated(g) {
    this.gated = !!g; this._apply();
    if (this.gated) this._stopVoice(); // no half a word left over for after the ad
    if (!this.ctx) return;
    if (this.gated && this.ctx.state === 'running') this.ctx.suspend()?.catch?.(() => {});
    else if (!this.gated && this.ctx.state === 'suspended') this.ctx.resume()?.catch?.(() => {});
  }
  setMuted(m) { this.muted = m; this._apply(); }
  /** The music slider (0..1), scaled so its default sits where the music always sat under the default effects volume. */
  setMusicVolume(v) { this.musicScale = Math.max(0, Math.min(1, v)) * 2; this._apply(); }
  // master = the gate (ads, pause); under it the effects bus and the music bus each follow their own slider
  _apply() { this._musicApply(); if (this.master) this.master.gain.value = this.gated ? 0 : 0.5; if (this.sfx) this.sfx.gain.value = this.muted ? 0 : (this.volume ?? 1); }
  dispose() { try { this.ctx && this.ctx.close(); } catch { /* already closed */ } this.ctx = null; this.master = null; this._loops = null; this._nbuf = null; this._voice = null; this._voiceNow = null; }

  // ── Music (roadmap #sound-1) ──────────────────────────────────────────────
  // Two seamless loops, 'run' for stages and 'boss' for arenas, composed offline (scripts/music/volt).
  // Each plays as an AudioBufferSource loop (gapless: <audio loop> leaves a gap at the wrap) through its own
  // gain into the master, so the effects volume, mute and the ad / pause gate silence it like every sfx.
  // A change of stage crossfades; a result card or a death ducks it.
  _musicInit() {
    this._mus = { buf: {}, loading: {}, cur: null, want: this._musWant ?? null, duck: 1 };
    this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = 0; this.musicBus.connect(this.master);
    this._musicApply();
    if (this._mus.want) this.music(this._mus.want);
  }
  _musicApply() { if (this.musicBus) this.musicBus.gain.setTargetAtTime(MUSIC_GAIN * (this.musicScale ?? 0.7) * (this._mus?.duck ?? 1), this.ctx.currentTime, 0.25); }
  /** Which loop should be playing: 'run' | 'boss' | null (silence). Safe before the first gesture. */
  music(kind) {
    if (!this._mus) { this._musWant = kind; return; }
    this._mus.want = kind;
    if (!this.ctx || this._mus.cur?.kind === kind) return;
    if (!kind) { this._musicStop(1.2); return; }
    const go = (buf) => {
      if (this._mus.want !== kind || !this.ctx) return;
      this._musicStop(1.0);
      const m = MUSIC[kind];
      const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.loopStart = 0; src.loopEnd = Math.min(buf.duration, m.seconds);
      const g = this.ctx.createGain(); g.gain.value = 0; src.connect(g).connect(this.musicBus);
      src.start(); g.gain.setTargetAtTime(1, this.ctx.currentTime, 0.3);
      this._mus.cur = { kind, src, g };
    };
    if (this._mus.buf[kind]) { go(this._mus.buf[kind]); return; }
    if (this._mus.loading[kind] || typeof fetch === 'undefined') return;
    const start = () => fetch(`${SFX_BASE}audio/music/${MUSIC[kind].file}`).then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((b) => (b && this.ctx ? this.ctx.decodeAudioData(b) : null))
      .then((buf) => { if (buf) { this._mus.buf[kind] = buf; if (this._mus.want === kind) go(buf); } })
      .catch(() => { /* no music: the game plays on */ });
    this._mus.loading[kind] = true;
    this._queue(start);
  }
  _musicStop(fade) {
    const c = this._mus?.cur; if (!c || !this.ctx) return;
    try { c.g.gain.setTargetAtTime(0, this.ctx.currentTime, fade / 4); c.src.stop(this.ctx.currentTime + fade * 1.6); } catch { /* already stopped */ }
    this._mus.cur = null;
  }
  /** Quieter while a card is up or the hero is down (1 = full). */
  musicDuck(k) { if (this._mus) { this._mus.duck = k; this._musicApply(); } }

  /**
   * Fetch + decode every picked recording once, never in the startup's way
   * (roadmap #hot-1): after the loader has gone, the first seconds' cues first,
   * then the others one by one. Until a file is in, that cue is synthesised.
   */
  _loadSfx() {
    this._sfx = {};
    if (typeof fetch === 'undefined') return;
    const one = (name) => fetch(`${SFX_BASE}audio/sfx/${name}.ogg`).then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((b) => (b && this.ctx ? this.ctx.decodeAudioData(b) : null))
      .then((buf) => { if (buf && this._sfx) this._sfx[name] = buf; })
      .catch(() => { /* this cue keeps its synthesis */ });
    const first = SFX.filter((n) => FIRST_SFX.includes(n)), later = SFX.filter((n) => !FIRST_SFX.includes(n));
    const go = () => Promise.all(first.map(one)).then(() => later.reduce((chain, n) => chain.then(() => one(n)), Promise.resolve()));
    this._queue(go);
  }
  /**
   * Play recording `name` (gain × its balance, playback `rate` for pitch steps).
   * Returns a handle ({ src, g }) — truthy, so the caller skips its synthesis —
   * or null when the recording is not there yet. Muted or gated: a no-op that
   * still counts as played (nothing may sound under an ad).
   */
  _play(name, gain = 1, rate = 1, loop = false) {
    if (this.muted || this.gated) return { src: null, g: null };
    if (!this._ensure() || !this._sfx) return null;
    const buf = this._sfx[name]; if (!buf) return null;
    const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = loop; src.playbackRate.value = rate;
    const g = this.ctx.createGain(); g.gain.value = gain * (SFX_GAIN[name] ?? 0.8);
    src.connect(g).connect(this.sfx); src.start();
    return { src, g };
  }
  // ── The callout voice ─────────────────────────────────────────────────────
  // public/audio/voice/<lang>/<callout>.ogg (tools/voice/cut.mjs). A game set to a language without
  // a voice shows its callouts silently, and only the language in use is ever downloaded. One word
  // at a time, on the effects bus, so the effects slider, mute and the ad gate cover it.
  /** The host passes the game's locale; null voiceLang = this language has no voice. */
  setVoiceLang(locale) {
    const lang = String(locale).split('-')[0];
    const next = VOICE_LANGS.includes(lang) ? lang : null;
    if (next === this.voiceLang) return;
    this._stopVoice(); this.voiceLang = next;
    if (this.ctx) this._loadVoice();
  }
  _loadVoice() {
    const lang = this.voiceLang;
    if (!lang || typeof fetch === 'undefined') return;
    const banks = (this._voice ||= {});
    if (banks[lang]) return;
    const bank = (banks[lang] = {});
    const one = (kind) => fetch(`${SFX_BASE}audio/voice/${lang}/${kind}.ogg`).then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((buf) => (buf && this.ctx ? this.ctx.decodeAudioData(buf) : null))
      .then((buf) => { if (buf) bank[kind] = buf; })
      .catch(() => { /* this word stays silent: its bubble still shows */ });
    const go = () => Object.keys(CALLOUTS).filter((k) => !CALLOUTS[k].silent).reduce((chain, kind) => chain.then(() => one(kind)), Promise.resolve());
    this._queue(go);
  }
  /** Speak a callout as it appears; the one before it gives way, like its bubble does. */
  voice(kind) {
    if (!this.voiceLang || this.muted || this.gated || !this.ctx) return;
    const buf = this._voice?.[this.voiceLang]?.[kind]; if (!buf) return; // not in yet: never a late word
    this._stopVoice();
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const g = this.ctx.createGain(); g.gain.value = VOICE_GAIN;
    src.connect(g).connect(this.sfx); src.start();
    this._voiceNow = { src, g };
  }
  _stopVoice() { this._stopSfx(this._voiceNow); this._voiceNow = null; }

  _stopSfx(h, fade = 0.04) {
    if (!h || !h.src) return;
    try { const t = this.ctx.currentTime; h.g.gain.setTargetAtTime(0, t, fade / 3); h.src.stop(t + fade * 2); } catch { /* already stopped */ }
  }

  // One shared second of white noise: every noise one-shot and loop reads a
  // random window of it instead of filling a fresh buffer per footstep.
  _noiseBuf() {
    if (this._nbuf) return this._nbuf;
    const n = this.ctx.sampleRate, buf = this.ctx.createBuffer(1, n, n), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return (this._nbuf = buf);
  }

  // ── Sustained layers (plan B7) ──
  // Each loop is built once and then only steered: its gain eases toward a
  // target every frame (setTargetAtTime), so nothing clicks and nothing
  // allocates while it plays. All of them sit under the master gain, so the
  // effects volume, mute and the ad gate silence them like every one-shot.
  //   charge  — a saw that rises with the beam charge, then holds a locked pitch
  //   slide   — band-passed noise crackle while wall-sliding
  //   drone   — a low two-oscillator beat while Volt is under 25 % (tension)
  _loopsReady() {
    if (this._loops) return true;
    if (!this._ensure()) return false;
    const c = this.ctx, mk = (node) => { const g = c.createGain(); g.gain.value = 0; node.connect(g).connect(this.sfx); return g; };
    const charge = c.createOscillator(); charge.type = 'sawtooth'; charge.frequency.value = 160;
    const chargeF = c.createBiquadFilter(); chargeF.type = 'lowpass'; chargeF.frequency.value = 1400;
    charge.connect(chargeF); const chargeG = mk(chargeF);
    const slide = c.createBufferSource(); slide.buffer = this._noiseBuf(); slide.loop = true;
    const slideF = c.createBiquadFilter(); slideF.type = 'bandpass'; slideF.frequency.value = 3600; slideF.Q.value = 1.4;
    slide.connect(slideF); const slideG = mk(slideF);
    const d1 = c.createOscillator(); d1.type = 'sine'; d1.frequency.value = 55;
    const d2 = c.createOscillator(); d2.type = 'triangle'; d2.frequency.value = 58.5;
    const droneG = c.createGain(); droneG.gain.value = 0; d1.connect(droneG); d2.connect(droneG); droneG.connect(this.sfx);
    charge.start(); slide.start(); d1.start(); d2.start();
    this._loops = { charge, chargeG, slideG, slideF, droneG, chargeOn: 0, slideOn: 0, drone: 0 };
    return true;
  }
  _ease(param, v, tc = 0.04) { param.setTargetAtTime(v, this.ctx.currentTime, tc); }
  /** Beam charge 0..1, or < 0 when nothing is charging. `locked` = full charge. */
  setCharge(frac, locked = false) {
    if (frac < 0) { this._stopSfx(this._chargeRec); this._chargeRec = null; if (this._loops && this._loops.chargeOn) { this._loops.chargeOn = 0; this._loops.chargeQ = null; this._ease(this._loops.chargeG.gain, 0, 0.03); } return; }
    if (!this._loopsReady()) return;
    const L = this._loops;
    if (!L.chargeOn && !locked) { this._stopSfx(this._chargeRec); this._chargeRec = this._play('charge'); } // the recorded 2.5 s rise
    if (this._chargeRec && this._chargeRec.src) { L.chargeOn = 1; L.chargeQ = locked ? -1 : 0; return; }
    // steer only on a real change (24 steps over the charge): one automation
    // event per step would pile up on the AudioParam timeline
    const q = locked ? -1 : Math.round(frac * 24);
    if (L.chargeOn && q === L.chargeQ) return;
    L.chargeOn = 1; L.chargeQ = q;
    this._ease(L.charge.frequency, locked ? 660 : 160 + (q / 24) * 420, 0.03);
    this._ease(L.chargeG.gain, locked ? 0.07 : 0.03 + (q / 24) * 0.04, 0.05);
  }
  /** The "lock" tone the moment the beam reaches Max Power. */
  chargeLock() { if (this._play('charge-full')) return; this._tone(1320, 0.16, 'square', 0.1); this._tone(1980, 0.22, 'sine', 0.08); }
  setSlide(on) {
    if (!on) { this._stopSfx(this._slideRec, 0.08); this._slideRec = null; if (this._loops && this._loops.slideOn) { this._loops.slideOn = 0; this._ease(this._loops.slideG.gain, 0, 0.05); } return; }
    if (!this._slideRec) this._slideRec = this._play('wallslide', 1, 1, true);
    if (this._slideRec && this._slideRec.src) return; // the recorded scrape loops instead of the noise
    if (!this._loopsReady() || this._loops.slideOn) return;
    this._loops.slideOn = 1; this._ease(this._loops.slideG.gain, 0.05, 0.03);
  }
  /** Tension 0..1 — the low-Volt drone fades in as power runs out. */
  setTension(k) {
    if (k <= 0) { if (this._loops && this._loops.drone > 0) { this._loops.drone = 0; this._ease(this._loops.droneG.gain, 0, 0.4); } return; }
    if (!this._loopsReady()) return;
    const L = this._loops, v = Math.round(k * 20) / 20; // steer only on a real change
    if (v === L.drone) return;
    L.drone = v; this._ease(L.droneG.gain, 0.02 + v * 0.1, 0.25);
  }
  /** Silence every sustained layer at once (pause, menu, death, stage end). */
  quietLoops() { this._stopSfx(this._slideRec); this._slideRec = null; this.setCharge(-1); this.setSlide(false); this.setTension(0); }

  _tone(freq, dur, type = 'square', gain = 0.2, slideTo = null) {
    if (this.muted || this.gated || !this._ensure()) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.sfx); o.start(t); o.stop(t + dur + 0.02);
  }
  _noise(dur, gain = 0.2, freq = 1200, q = 1) {
    if (this.muted || this.gated || !this._ensure()) return;
    const t = this.ctx.currentTime, buf = this._noiseBuf();
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.sfx);
    src.start(t, Math.random() * Math.max(0, buf.duration - dur - 0.01), dur);
  }

  jump() { if (this._play('jump')) return; this._tone(420, 0.14, 'square', 0.14, 720); }
  dash() { if (this._play('dash')) return; this._noise(0.16, 0.16, 1800, 0.6); this._tone(300, 0.18, 'sawtooth', 0.12, 1000); }
  footstep(k = 0.5) { if (this._play('roll', 0.6 + k * 0.6, 0.9 + Math.random() * 0.2)) return; this._noise(0.035, 0.035 + k * 0.03, 2400 + Math.random() * 900, 3); }
  heartbeat(k = 0.5) { // debt: a lub-dub that speeds up and swells toward flatline
    this._tone(62, 0.12, 'sine', 0.22 + k * 0.12, 44);
    setTimeout(() => this._tone(54, 0.14, 'sine', 0.16 + k * 0.1, 38), 150);
  }
  beamFire(isMax) { if (this._play(isMax ? 'shot-max' : 'shot')) return; if (isMax) { this._noise(0.4, 0.28, 700, 0.5); this._tone(120, 0.5, 'sawtooth', 0.22, 1400); } else { this._tone(820, 0.12, 'square', 0.14, 1300); } }
  radial(isBig) { if (this._play('burst', isBig ? 1 : 0.55, isBig ? 1 : 1.25)) return; if (isBig) { this._noise(0.4, 0.24, 500, 0.4); this._tone(90, 0.45, 'sine', 0.2, 260); } else { this._tone(300, 0.18, 'triangle', 0.14, 520); } }
  // `step` climbs a major pentatonic within the 1.5 s combo window (plan B7)
  capsule(big, step = 0) { const m = PENTA[step % PENTA.length] * (1 + ((step / PENTA.length) | 0)); if (this._play(big ? 'capsule-big' : 'capsule', 1, Math.min(2, Math.sqrt(m)))) return; this._tone(880 * m, 0.1, 'square', 0.14, 1320 * m); if (big) this._tone(1320 * m, 0.14, 'sine', 0.12, 1760 * m); }
  hit() { if (this._play('hurt')) return; this._noise(0.25, 0.26, 600, 0.7); this._tone(200, 0.3, 'sawtooth', 0.16, 80); }
  enemyDie(step = 0) { const m = PENTA[step % PENTA.length] * (1 + ((step / PENTA.length) | 0)); if (this._play('enemy-die', 1, Math.min(1.6, Math.sqrt(m)))) return; this._noise(0.18, 0.18, 900 * m, 0.6); this._tone(240 * m, 0.12, 'square', 0.1, 120 * m); }
  enemyHit() { if (this._play('enemy-hit', 1, 0.92 + Math.random() * 0.16)) return; this._noise(0.07, 0.12, 2400, 1.2); this._tone(880, 0.05, 'square', 0.06, 520); } // a metal clank on a survivor
  lastStand() { this._noise(0.4, 0.2, 300, 0.5); this._tone(196, 0.5, 'sawtooth', 0.12, 392); this._tone(784, 0.35, 'triangle', 0.08, 1175); } // a gasp and a rising save
  spring() { if (this._play('jump', 1.1, 0.72)) return; this._tone(180, 0.3, 'sine', 0.16, 620); }
  crystal() { if (this._play('capsule', 0.8, 1.9)) return; this._tone(1320, 0.09, 'triangle', 0.1, 1980); this._tone(1980, 0.12, 'sine', 0.07, 2640); }
  crumble() { if (this._play('shatter', 0.45, 0.7)) return; this._noise(0.3, 0.16, 400, 0.6); }
  strike() { if (this._play('arrive', 0.9, 1.08)) return; this.beamFire(true); }
  chase() { if (this._play('boss-warning', 0.8, 0.9)) return; this.bossIntro(); }
  gridHum(k = 0.5) { if (this._play('capsule', 0.35, 0.8 + k * 0.5)) return; this._tone(220 + k * 220, 0.12, 'triangle', 0.05); } // the tap's rising charge ticks
  arrive() { if (this._play('arrive')) return; this.beamFire(true); }
  wallJump() { if (this._play('walljump')) return; this.jump(); }
  turretFire() { if (this._play('turret-fire')) return; this._tone(300, 0.08, 'square', 0.06, 180); }
  tankFire() { if (this._play('tank-fire')) return; this._noise(0.2, 0.16, 300, 0.6); this._tone(90, 0.25, 'sine', 0.14, 50); }
  shellImpact(big) { if (this._play('shell-impact', big ? 1 : 0.55, big ? 1 : 1.2)) return; if (big) this.blast(); }
  chargerRev() { if (this._play('charger-rev')) return; this._tone(120, 0.4, 'sawtooth', 0.06, 480); }
  switchOn() { if (this._play('switch')) return; this._tone(440, 0.2, 'triangle', 0.1, 880); }
  tankFound() { if (this._play('tank')) return; this.capsule(true, 4); }
  mortar() { this._tone(260, 0.16, 'square', 0.1, 520); this._noise(0.08, 0.08, 1400, 1); }
  feather() { this._tone(1400, 0.09, 'triangle', 0.08, 2100); this._noise(0.06, 0.05, 4200, 2); }
  coil() { this._tone(520, 0.22, 'triangle', 0.09, 880); this._tone(780, 0.18, 'sine', 0.05, 1170); }
  blast() { if (this._play('shell-impact')) return; this._noise(0.3, 0.24, 520, 0.6); this._tone(110, 0.3, 'sawtooth', 0.14, 50); }
  weaponSwitch() { if (this._play('weapon-switch')) return; this._tone(660, 0.06, 'square', 0.08); this._tone(990, 0.08, 'square', 0.07); }
  armorCrack() { if (this._play('boss-crack')) return; this._noise(0.5, 0.3, 1600, 0.6); this._tone(90, 0.6, 'sawtooth', 0.2, 40); }
  bossHit() { this._noise(0.3, 0.24, 500, 0.5); this._tone(160, 0.3, 'square', 0.16, 320); }
  bossDeath() { if (this._play('boss-death')) return; const n = [523, 659, 784, 1047]; n.forEach((f, i) => setTimeout(() => this._tone(f, 0.5, 'triangle', 0.2), i * 110)); this._noise(0.6, 0.3, 400, 0.4); }
  death() { if (this._play('death')) return; this._noise(0.5, 0.3, 400, 0.4); this._tone(220, 0.6, 'sawtooth', 0.22, 36); }
  land(v) { const k = Math.min(1, v / 1400); if (this._play('land', 0.4 + k * 0.7)) return; this._noise(0.08 + k * 0.08, 0.06 + k * 0.14, 260, 0.8); }
  shatter() { if (this._play('shatter')) return; this._noise(0.35, 0.22, 2600, 0.7); this._tone(1800, 0.25, 'triangle', 0.08, 2600); }
  fizz() { if (this._play('fizz')) return; this._noise(0.12, 0.1, 3200, 2); this._tone(140, 0.12, 'square', 0.06, 90); }
  /**
   * The Storm Flutter's mocking cackle (roadmap #11). The recording (sound lab cue `flutter-laugh`: a designed ElevenLabs voice,
   * an evil robotic cartoon bird, with a robot edge; tools/sound-lab/flutter-laugh.mjs) — one laugh in every language. Until it
   * has loaded, a synthesised "HA-HA-HA-HAAA": a buzzing reed through "ah" formants with a falling pitch. Sfx bus: mute and ads
   * silence both.
   */
  laugh() {
    if (this._play('flutter-laugh')) return;
    if (this.muted || this.gated || !this._ensure()) return;
    const ctx = this.ctx, t0 = ctx.currentTime + 0.02;
    const notes = [[620, 0.1], [590, 0.1], [560, 0.1], [600, 0.11], [700, 0.34]];
    let at = t0;
    for (const [f, d] of notes) {
      const o = ctx.createOscillator(), wob = ctx.createOscillator(), wg = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(f * (d > 0.2 ? 0.55 : 0.8), at + d);
      wob.frequency.value = 38; wg.gain.value = f * 0.06; wob.connect(wg).connect(o.frequency); // the throaty flutter
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.16, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + d);
      const mix = ctx.createGain(); mix.gain.value = 1;
      for (const [ff, q, k] of [[850, 5, 1], [1250, 6, 0.6], [2600, 8, 0.25]]) { // the "ah": its formants
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = ff; bp.Q.value = q;
        const kg = ctx.createGain(); kg.gain.value = k * 2.2; o.connect(bp).connect(kg).connect(mix);
      }
      mix.connect(g).connect(this.sfx);
      o.start(at); wob.start(at); o.stop(at + d + 0.03); wob.stop(at + d + 0.03);
      at += d + 0.045;
    }
    // the breath at the start of the laugh
    this._noise(0.08, 0.05, 1800, 0.8);
  }
  bossIntro() { if (this._play('boss-warning')) return; this._tone(110, 0.9, 'sawtooth', 0.14, 55); this._noise(0.6, 0.12, 300, 0.5); }
  win() { if (this._play('gate')) return; const n = [659, 784, 988, 1319]; n.forEach((f, i) => setTimeout(() => this._tone(f, 0.45, 'triangle', 0.18), i * 100)); }

  // ── the first-play coach (tutorial.js) ──
  /** A lesson freezes the world: a tape-stop sigh down into stillness. */
  tutFreeze() { this._tone(620, 0.28, 'sawtooth', 0.05, 110); this._noise(0.22, 0.05, 900, 0.6); }
  /** The world starts again: a quick rising whoosh. */
  tutRelease() { this._noise(0.14, 0.06, 2200, 0.8); this._tone(240, 0.14, 'triangle', 0.06, 880); }
  /** A lesson learned: a bright two-note chime (a fifth, on the game's pentatonic). */
  tutDone() { this._tone(1047, 0.16, 'triangle', 0.1); setTimeout(() => this._tone(1568, 0.28, 'triangle', 0.09), 90); }
  /** The Volt bar is born out of the ball: a crackle and a rising arc. */
  tutBirth() { this._noise(0.5, 0.12, 3000, 1.4); this._tone(180, 0.7, 'sawtooth', 0.07, 900); setTimeout(() => this._tone(1320, 0.12, 'square', 0.05), 520); }
  /** An ink stamp landing (the LIFE = AMMO badge, a hit biting the bar): a soft thunk. */
  tutStamp() { this._tone(150, 0.16, 'sine', 0.2, 60); this._noise(0.06, 0.1, 700, 0.8); }
}
