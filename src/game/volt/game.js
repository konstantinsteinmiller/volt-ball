// game.js — the engine. Fixed-step loop, raw DOM input (keyboard + mouse-hold +
// gamepad; touch arrives through the host), camera-follow, collisions, Volt
// decay, progress, and the `window.__prism` verification API.
//
// The engine owns NO DOM besides its canvas. Everything the player reads or
// taps is Vue (src/components/volt/*), reached through the `host` bridge:
//
//   host.ui        HUD sink — update · hurt · showBossIntro · hideBossIntro · showResult ·
//                  hideBoss · showKeymap · setActive · showMessage ·
//                  hideMessage · openModal · closeModal · isModalOpen
//   host.t         vue-i18n translate, for the labels the canvas paints
//   host.isPaused  the shell's universal pause gate (ads, tab hidden, menus)
//   host.load/save the progress record inside the one `volt_ball_state` blob
//   host.onPhase   'playing' | 'won' — drives the portal gameplay bracket
//   host.onPlayTime  seconds of active play each frame (the interstitial clock)
//   host.canContinue  is a rewarded continue on offer right now (ad ready)?
//   host.onHappy   a boss went down — the portals' "happy moment" signal

import { watchContextLoss } from './canvasReset.js';
import { updateHazards, resetChase } from './hazards.js';
import { loadHooks, stepHooks } from './hooks.js';
import { inPassage, resetMechs, updateMechs } from './mech.js';
import { TUNING, actionCostMul, REVIVE_IN_PLACE_UNTIL } from './tuning.js';
import { skyDrones } from './portrait.js';
import { clamp, aabbOverlap } from './core.js';
import { World } from './world.js';
import { Player } from './player.js';
import { Skills, updateRadial, updateBeamBlast, beamRects } from './skills.js';
import { updateEnemies, updateBoss, updateMines, resetFoes, bossTakeHit } from './enemies.js';
import { stepShip, updateFlight, resumeFlight, flying, fortressHud } from './flight.js';
import { createFrameWatch } from './frameWatch.js';
import { UNDER_12, WEAK_PHONE_STEP, canvasDpr, createSlowWatch, forcedTier, limitsForStep, nextResStep, readDevice, sparkThinning, startsLite, veryWeakPhone, weakReason, createPaceWatch } from './quality.js';
import { createRecorder, ghostAt, keepGhost, loadGhost } from './ghost.js';
import { PORTRAIT_BOSS_MAX, PORTRAIT_BOSS_PAD, PORTRAIT_BOSS_W, PORTRAIT_FLOOR_ROOM, fitScale } from './viewport.js';

// desktop camera: zoom, and the columns (of 6) the hero rides in: the 2nd heading right, the 5th heading left
const CAM_ZOOM = 0.8;
/** Portrait phones (owner, 2026-12-02): the view pulls back another 30 % so what is coming from the side shows in time. */
const PORTRAIT_ZOOM = 0.7;
const CAM_LANE_R = 0.25, CAM_LANE_L = 0.75;
/** The FIRST boss keeps its wounds from this death in its arena on, and never comes back with fewer plates than the floor. */
// (0.10.3 report, action A: from the FIRST death, and down to one plate: the first boss has three)
export const FIRST_BOSS_KEEPS = 1, FIRST_BOSS_FLOOR = 1;
/** Energy tanks a retry of the FIRST boss starts with at the least, by the deaths in its arena so far. */
export const firstBossTanks = (deaths) => (deaths >= 3 ? 2 : deaths >= 1 ? 1 : 0);
/** A touch screen held sideways: the hero's lanes there. Right of the stick heading right; left of the shot button heading left. */
export const CAM_LANE_TOUCH_R = 0.3, CAM_LANE_TOUCH_L = 0.62;
const CAM_TURN_HOLD = 0.18;   // s a new heading must hold before the frame starts to swing
const CAM_SWING_START = 0.05; // screen widths / s at the start of the swing...
const CAM_SWING_ACCEL = 0.5;  // ...speeding up by this per second...
const CAM_SWING_MAX = 0.45;   // ...up to here
import { EXTRACT, inReach, createExtraction, stepExtraction, pump, dynamoAt, eventPace } from './extract.js';
import { Juice, HIT_FX } from './juice.js';
import { Audio2 } from './audio.js';
import { LEVELS } from './levels.js';
import { CLEAN_FEED, drawScene, drawEnemies, PERF, flybyPath, flybyArt, TAUNT_FROM, HINT_MODE } from './render.js';
import { TouchCharge } from './touchCharge.js';
import { loadArt } from './art.js';
import { actionForCode } from './keyBindings';
import { observeKey } from './keyLabels';
import { Analytics } from './analytics.js';
import { Editor, loadLevelOverride } from './editor.js';
import { Arsenal, unlockedWeapons } from './weapons.js';
import { Tutorial, FIRST_BOSS_AT } from './tutorial.js';
import { Tips } from './tips.js';
import { stepGrind, catchRail, RAIL, railY } from './rails.js';
import { flutterHint } from './flutter.js';
import { ROOM_HELP } from './towers.js';
import { callBolt, updateBolt, BOLT } from './bolt.js';

const FIXED = 1 / 120;

/** What actually works against this boss: the coaching hint after repeated deaths. */
const bossHintKey = (b) =>
  b.archetype === 'overlord' ? 'volt.hint.finale'             // it comes to your height: charge and wait for it
      : 'volt.hint.boss';                                         // gunner, diver: height plus a full charge
const GT = TUNING;
/** Seconds at the foot of a wall-jump climb without topping it before its safety net rises (game.js _wallNets). */
export const NET_AFTER = 20;
/** How far a gentle stage's checkpoint keeps from a live foe's patrol (game.js _foeNear). */
const FOE_SAFE = 220;
/** How far left of the stage a touch screen's camera may look, as a share of the view (the stick's width, about). */
const TOUCH_LEFT_ROOM = 0.24;
const COARSE = () =>!!window.matchMedia?.('(pointer: coarse)').matches; // a touch-first device has no physical layout to learn

/** The sky hook: seconds of play before it comes, how long it crosses, and where in the crossing it throws its bolt. */
const FLYBY = { delay: 5, dur: 4.4, strikeAt: 0.45 };
/**
 * THE DESKTOP ATTRACT LOOP (0.9.0 report, action 7: 44 players never moved from Spark's spawn): on Spark, with no touch pad, `after`
 * seconds of play since the arrival without a single press and a ghost of the ball rolls `reach` units ahead and back, every
 * `period` seconds, while the move and jump keycaps pulse over the real ball (render.js drawAttract). The first press ends it.
 */
export const ATTRACT = { after: 3, period: 2.8, reach: 300 };
/** Seconds the ball rolls on by itself after arriving from a stage clear (game.launchIn). */
export const LAUNCH_ROLL = 0.55;
/** Spark's guardian after the ball has bounced off its curtain on `bumps` tries (`gap` s apart at least): it rolls `step` toward
 *  the ball at `speed`, and the charged-shot icon over it flares for `flare` s (0.9.1 report, action F). */
export const GATE_ROLL = { bumps: 2, gap: 1.5, step: 60, speed: 90, flare: 4 };
/** Seconds the focusing click rolls the ball forward (a step, not a run). */
export const NUDGE_S = 0.3;
/** Stages (1-based play order) whose clear hands over to the next one without a result card (0.6.1 fit test: 19 % of the players
 *  who cleared Spark quit on its card). From stage 4 on, the card with its medals comes back. */
export const SEAMLESS_UNTIL = 3;
/** The minimum tier's frame interval: a frame is drawn only this long after the last (~30 a second on a 60 Hz screen). */
const MIN_TIER_FRAME_MS = 28;
/** #perf-6 step 4's switch (the weak-phone probe turns it off): pace a weak phone that cannot hold 45 fps at a steady 30. */
export const PACE = { weak: true };
PERF.pace = PACE;
/**
 * Which boss crosses the sky of stage `i` (play order), or null. (Stage 1: none; its Storm Flutter snatches a capsule in the world
 * instead, hooks.js SNATCH: it used to cross the sky 2 s after the arrival, owner 5 Dec 2026.) The stage right
 * after a boss arena: the NEXT boss, a short look at what the run is heading for (roadmap #11). After the last boss: none.
 */
export const flybyFor = (i) => {
  if (LEVELS[i]?.id === 1) return null; // (Spark's Storm Flutter comes down into the stage at the arrival instead: hooks.js SNATCH)
  if (i < 1 || !LEVELS[i - 1]?.boss || LEVELS[i]?.boss) return null;
  for (let j = i + 1; j < LEVELS.length; j++) if (LEVELS[j].boss) return LEVELS[j].boss.archetype;
  return null;
};
/** The stage right after the FIRST boss: the Storm Flutter crosses again, and this time it mocks the hero (bubble + cackle). */
export const tauntsAt = (i) => i > 0 && i === LEVELS.findIndex((l) => l.boss) + 1;
/**
 * SPARK'S SECOND CROSSING (owner, 5 Dec 2026): the ball comes within this far of Spark's exit gate and the Storm Flutter sweeps over
 * once more, mocking the hero as on the stage after the first boss (bubble + cackle), then gone off to the right. Once a session.
 */
export const SPARK_TAUNT_AT = 900;
/** From this stage on (the one after the first boss, in play order) a B-side door is open on the first visit; before it, only once
 *  the stage is cleared. (The three stages before the Gunner have no B-side: firstHour.js.) */
export const BSIDE_OPEN_AT = LEVELS.findIndex((l) => l.boss) + 1;
/** Gap Run's place in play order: the stage that introduces the dash (its first charged field). */
export const GAP_RUN_AT = LEVELS.findIndex((l) => l.id === 14);
/** A nibbling bug (firstHour.js: `bite` under a full swarmDrain) never drains the ball below this much Volt. */
export const NIBBLE_FLOOR = 25;
/** Generator Yard's: the stage that introduces the burst (its nest of sleeping bugs). */
export const BURST_AT = LEVELS.findIndex((l) => l.id === 15);
/** How near a charged field or a burst-only switch the ball comes before its button appears (the tips arm from about here). */
export const SKILL_INTRO_REACH = 430;
/**
 * THE SKILL BUTTONS ARRIVE WITH THEIR LESSON (owner, 5 Dec 2026: "hide the dash button until it is introduced in the charged field
 * tutorial, then the button appears and takes the player's interest; the burst the same way"). Each has its own stage now
 * (firstHour.js): the DASH arrives on Gap Run, at its first charged field; the BURST on Generator Yard, at its nest of sleeping bugs.
 * A skill is on screen from the stage after its own on (and on any stage once its own was cleared), not before it; on its own
 * stage from the moment the ball comes up to the thing that needs it (a field, a dash gap, a burst-only switch, or the stage's
 * `skillAt` mark). `shown` is the session's record (a retry keeps what it was shown). Pure: tested.
 */
export const skillsShown = (stage, unlocked, ball, world, shown = { dash: false, radial: false }) => {
  if (stage < 0) return { dash: true, radial: true };
  const near = (x, y) => x - ball.cx < SKILL_INTRO_REACH && Math.abs(y - ball.cy) < 260;
  const at = world.level?.skillAt || {};
  const dash = shown.dash || stage > GAP_RUN_AT || unlocked > GAP_RUN_AT + 1 || (stage === GAP_RUN_AT
    && ((at.dash != null && at.dash - ball.cx < SKILL_INTRO_REACH) || (world.zaps || []).some((z) => near(z.x, z.y + z.h - 40)) || (world.dashGaps || []).some((d) => ball.cx > d.x - 300)));
  const radial = shown.radial || stage > BURST_AT || unlocked > BURST_AT + 1 || (stage === BURST_AT
    && ((at.radial != null && at.radial - ball.cx < SKILL_INTRO_REACH) || (world.switches || []).some((q) => q.burst && near(q.x, q.y))));
  return { dash, radial };
};

export class Game {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{ ui: any, t: (key: string, params?: object) => string, isPaused: () => boolean,
   *           load: () => any, save: (s: any) => void, onPhase?: (phase: string) => void, onPlayTime?: (dt: number) => void, canContinue?: () => boolean, onHappy?: () => void,
   *           quality?: () => { setting?: string, autoLite?: boolean, autoLowRes?: boolean }, onSlow?: () => void, onTooSlow?: (step?: number) => void, onTooSlowMin?: () => void, onLite?: (on: boolean) => void, ghostOn?: () => boolean, goldenOn?: () => boolean, bolt?: { load: () => boolean, save: (on: boolean) => void },
   *           editor?: boolean, tutorial?: { load: () => any, save: (r: any) => void }, analytics?: (category: string, what: string, action: string) => void,
   *           tips?: { load: () => string[], save: (r: string[]) => void },
   *           cores?: { load: () => number[], save: (stage: number) => void } }} host
   */
  constructor(canvas, host) {
    this.host = host; this.ui = host.ui;
    this.an = host.analytics ? new Analytics(host.analytics) : null; // gameplay events for Poki's playtests (analytics.js); null elsewhere
    this.an?.sessionStart(COARSE());
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.dpr = 1;
    this._ac = new AbortController(); // every listener the engine adds dies with dispose()
    watchContextLoss(canvas, this._ac.signal, () => { this._drewAt = -1e9; }); // a lost context comes back blank: every canvas cache is painted again (canvasReset.js)
    this.world = new World(); this.player = new Player(); this.skills = new Skills();
    this.juice = new Juice(); this.juice.tr = (k) => host.t(k); this.audio = new Audio2();
    this.juice.onSay = (k) => this.audio.voice(k); // the callout is heard as it appears
    this.editor = new Editor(this);
    this.setQuality();
    this.acc = 0; this.last = 0; this.running = false;
    this.keys = { left: false, right: false, beam: false, radial: false, up: false, down: false }; this.uiMove = 0;
    this.uiRise = false; // the touch JUMP button held: the airship climbs while it is
    // THE LOCKED CHARGE (touchCharge.js): on a touch pad a charge held past a beat keeps going with the thumb lifted; a tap fires it
    this.touchCharge = new TouchCharge();
    // the touch pad is in use: the wall assists are on (player.js: a wall in reach, the kick that carries across). A key or a pad
    // turns them off again; any touch control turns them on.
    this.touchPlay = COARSE();
    // Every hold source is tracked apart and OR-ed each step, so releasing one
    // (mouse) never cancels another still held (gamepad) and vice versa.
    this.mouse = { beam: false, radial: false };
    this.uiHold = { beam: false, radial: false };
    // a click can begin and end between two steps: every press is kept until one step has seen it
    this.tapped = { beam: false, radial: false };
    this.dbgHold = { beam: false, radial: false, up: false, down: false };
    this.pad = { move: 0, beam: false, radial: false, prevJump: false, prevDash: false, prevStart: false, active: false };
    this.input = { beamHeld: false, radialHeld: false, moveDir: 0 };
    this.stats = { hits: 0 };  // per-run stats for the result card
    this.introT = 0;           // boss intro control-lock (plan D3)
    this.bossDeathT = 0;       // boss defeat spectacle timer (plan D3)
    this.legendUsed = {};
    this.lastJumpAt = -1; this.time = 0; this.phase = 'playing';
    this.cp = null;          // checkpoint: last ground touched (roadmap #3)
    this.cpUsed = false;     // one checkpoint respawn per run; 2nd death = full reset
    this.prism_state = this._load();
    this.an?.sessionFirst(!this._hadSave); // (0.7.5: session / first never arrived — nothing passed it)
    this.arsenal = new Arsenal();   // boss weapons (roadmap Phase 4)
    this.tut = new Tutorial(this, host.tutorial); // the first-play coach (off unless the host hands it a fresh record)
    /** Behind the loader: 'all' draws and moves nothing, 'sim' draws a still stage. */
    this.held = /** @type {null | 'all' | 'sim'} */ (null);
    this._holdArrive = true; // no arrival lightning at load: it is painted with the hero, when beginSpawn lets them land (the bolt used to strike an empty stage under the loader, 2 s early)
    this.heroHidden = false; // the first arrival waits (beginSpawn): the hero is not drawn until the lightning lands
    this.cores = new Set(host.cores?.load?.() ?? []); // stages whose golden core is won (cores.ts)
    this.bolt = { unlocked: !!host.bolt?.load?.(), cd: 0, barkT: 2, pulse: 0 }; // Bolt, the robot companion (bolt.js)
    this.tips = new Tips(this, host.tips);        // one-time lessons for the later mechanics
  }

  weaponCount() { return unlockedWeapons(this.prism_state.unlockedCount).length; }

  /** Q / LB / the HUD chip: next unlocked weapon. A charging buster shot is dropped, never fired. */
  cycleWeapon() {
    if (this.phase !== 'playing') return;
    const before = this.arsenal.current;
    if (this.arsenal.cycle(this.prism_state.unlockedCount) === before) return;
    this._resetSkills(); this.input.beamHeld = false;
    this.audio.resume(); this.audio.weaponSwitch?.();
    this._hud();
  }

  _default() { return { version: 1, currentLevel: 0, unlockedCount: 1, tanks: 0, found: [] }; }
  _load() {
    const s = this.host.load();
    this._hadSave = !!(s && typeof s === 'object' && ((s.unlockedCount | 0) > 1 || (s.currentLevel | 0) > 0 || (s.tanks | 0) > 0 || (s.found && s.found.length)));
    return Object.assign(this._default(), s && typeof s === 'object' ? s : {});
  }
  _save() {
    const s = this.prism_state;
    this.host.save({ version: 1, currentLevel: s.currentLevel, unlockedCount: s.unlockedCount, tanks: s.tanks | 0, found: [...(s.found || [])] });
  }

  /** T / gamepad Y / the HUD tank chip: spend a carried energy tank — Volt back to 100 % (never lowers an overcharge). */
  /** B / Bolt's chip: call the robot dog (he drops in as a spring pad; it costs Volt). */
  callBolt() { const ok = callBolt(this); if (ok) this._hud(); return ok; }

  /** The cage in stage 4 is broken: Bolt joins, for good. */
  _unlockBolt(b) {
    if (this.bolt.unlocked) return;
    this.bolt.unlocked = true; this.host.bolt?.save?.(true); this.boltJoin = this.time;
    this.juice.kick(6); this.juice.flashScreen('#aef2ff', 0.4); this.juice.say('woof'); this.juice.capsule(b.x + b.w / 2, b.y + b.h / 2, true); this.audio.capsule?.(true, 8);
    this._hud();
  }

  /** Real seconds since a lesson or a tip last slowed the world (Infinity: never this session). */
  sinceFreeze() { return this._freezeAt == null ? Infinity : this.tut.clock - this._freezeAt; }

  /** Drink a carried tank: Volt to 100 %. `auto`: the bar was about to flatline and a tank was carried — it saves the life
   *  by itself (fit test 0.5.1: players carried tanks and died of an empty bar anyway; the save shows what a tank is for). */
  useTank(auto = false) {
    const p = this.player, s = this.prism_state;
    if (this.phase !== 'playing' || !p.alive || (s.tanks | 0) <= 0) return false;
    if (p.volt >= GT.voltMax) { this.audio.fizz(); return false; } // a refused input answers
    s.tanks = (s.tanks | 0) - 1;
    p.volt = GT.voltMax; p.debtTimer = GT.debtGrace;
    if (auto) p.invuln = Math.max(p.invuln, 1.2); // a moment to get out of whatever was draining it
    this.an?.tank(auto ? 'auto' : 'manual');
    this.juice.capsule(p.cx, p.cy, true); this.juice.flashScreen('#aef2ff', auto ? 0.45 : 0.25);
    if (auto) this.juice.kick(5);
    this.juice.spawnLabel(auto ? 'volt.fx.tankAuto' : 'volt.fx.tankUsed', p.cx, p.cy - 40, '#7fe9ff', 30);
    this.audio.capsule(true, 4);
    this._save(); this._hud();
    return true;
  }

  // Host-facing controls (touch pad, HUD buttons) — the Vue side calls these.
  setTouchMove(d) { this.uiMove = d; if (d) this.touchPlay = true; }
  /** A touch skill button down (v true) or up: a tap fires the quick shot, a hold past a beat LOCKS the charge (touchCharge.js). */
  setTouchHold(which, v) {
    const k = which === 'beam' ? 'beam' : 'radial';
    this.touchPlay = true;
    if (v) { const r = this.touchCharge.press(k, this._canLock(k)); this.uiHold[k] = r.held; if (r.start) this._tap(k); }
    else this.uiHold[k] = this.touchCharge.release(k);
    this.audio.resume();
  }
  /** Is a press of this skill a charge that may lock? Not the robot's punch / hop-out, a boss weapon, nor the airship's take-off. */
  _canLock(k) {
    const fl = this.world.flight;
    return !this.player.ride && !(fl && fl.stage === 'takeoff') && (k === 'radial' || this.arsenal.isBuster);
  }
  /** Every charge thrown away (death, respawn, boarding, a new stage): a locked touch charge with it, silently (no shot). */
  _resetSkills() {
    this.skills.reset();
    const was = this.touchCharge.drop();
    if (was.beam) this.uiHold.beam = false;
    if (was.radial) this.uiHold.radial = false;
  }
  _tap(which) { if (this.phase === 'playing' && !this.host.isPaused()) this.tapped[which] = true; }
  touchJump() { this.touchPlay = true; this._jumpInput(); }
  setTouchRise(on) { this.uiRise = !!on; }
  touchDash() { this.touchPlay = true; this._dashInput(); }
  toggleEditor() { if (this.host.editor) this.editor.toggle(); }

  boot(root) {
    if (this.host.editor) this.editor.mount(root); // F2 level editor: dev builds only
    this._bindInput(); this.resize();
    window.addEventListener('resize', () => this.resize(), { signal: this._ac.signal });
    // a portal frame or a split screen can change the page's box without a window resize
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => this.resize()); ro.observe(document.documentElement);
      this._ac.signal.addEventListener('abort', () => ro.disconnect());
    }
    // audio stays unlockable for the page's whole life: a call, Siri or another tab leaves the context suspended, and WebKit
    // counts touchend / click (not pointerdown) as the activation. resume() itself skips while an ad holds the gate.
    for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) window.addEventListener(ev, () => this.audio.resume(), { capture: true, passive: true, signal: this._ac.signal });
    // inside a portal iframe, keys go to the portal page until the frame has focus
    // (0.8.6 fit test: 24 % of the desktop players never left the spawn. The click that gives the game its focus also rolls the
    // ball a step, so the first click is already play: FocusPrompt.vue says "click to play")
    if (window.top !== window.self) window.addEventListener('pointerdown', (e) => {
      const unfocused = !document.hasFocus();
      window.focus();
      if (unfocused && e.pointerType === 'mouse' && this.phase === 'playing' && !this.held) this.nudgeT = NUDGE_S;
    }, { capture: true, passive: true, signal: this._ac.signal });
    this.loadLevel(clamp(this.prism_state.currentLevel | 0, 0, LEVELS.length - 1));
    this.start();
  }

  /** Stop the loop, drop every listener, close audio. Safe to call twice. */
  dispose() {
    this.stop(); this._ac.abort(); clearTimeout(this._spawnT); this.audio.dispose?.();
    if (this.editor.el) this.editor.el.remove();
    if (window.__prism && window.__prism.engine === this) delete window.__prism;
  }

  /** The graphics tier from the player's setting and the device (quality.js). Without a host answer: the full look. */
  setQuality() {
    const q = this.host.quality?.();
    // a tier forced by the address stays: the slow-device watch must not overrule it
    this.setting = q && forcedTier(window.location.search) !== null ? 'forced' : q?.setting || 'auto';
    this.slowWatch = null; this.tooSlowWatch = null; this.minWatch = null;
    // a phone or tablet never pays for the full-screen bloom (#perf-2: it is a third of the frame on a busy stage and the glow is not missed on a small screen)
    if (window.matchMedia?.('(pointer: coarse)').matches) GT.bloom = false;
    this.device = q ? readDevice() : { ua: '' };
    this.weakPhone = veryWeakPhone(this.device); this._pace30 = false; this.paceWatch = null;
    this.setLite(q ? startsLite({ ...q, search: window.location.search, device: () => this.device }) : false);
    // a device already found too slow, or a phone known to be very weak, starts at the lower resolution it learnt (never under Full)
    const learnt = Math.max(Number(q?.autoRes) || 0, q?.autoLowRes ? 1 : 0);
    this.setResStep(GT.lite && this.setting !== 'full' ? Math.max(learnt, veryWeakPhone(this.device) ? WEAK_PHONE_STEP : 0) : 0);
    // ...and one found too slow even at its lowest resolution starts in the minimum tier
    this.setMinimal(GT.lite && this.setting !== 'full' && !!q?.autoMinimal);
    if (q) this.an?.perf('boot', weakReason(this.device) || 'none'); // (what the device said about itself: once a session)
  }
  /** The canvas resolution step (quality.js RES_CAPS: the screen's own, 2x, 1.5x, 1x): only for a device too slow with reduced effects. */
  setResStep(step) {
    step = Math.max(0, Math.min(3, step | 0));
    if ((this.resStep | 0) === step && this.resStep != null) return;
    this.resStep = step;
    if (this.cssW) this.resize();
  }
  /** At least one step down (kept for callers that ask yes or no). */
  get lowRes() { return (this.resStep | 0) > 0; }
  setLowRes(on) { this.setResStep(on ? Math.max(1, this.resStep | 0) : 0); }
  /** The minimum tier (render.js): at most 30 frames a second, no screen-wide glows, a quarter of the sparks. */
  setMinimal(on) {
    GT.minimal = !!on;
    this.juice.particles.thin = this.setting === 'full' ? 0 : on ? 3 : sparkThinning(this.device || { ua: '' }, GT.lite);
    this.host.onMinimal?.(GT.minimal);
  }
  setLite(on) {
    GT.lite = !!on; this.juice.particles.thin = this.setting === 'full' ? 0 : sparkThinning(this.device || { ua: '' }, !!on);
    this.host.onLite?.(GT.lite);
  }

  resize() {
    // The screen's own pixel ratio (3 bounds the fill cost; a 2-cap for everyone blurred 3x phones). Only a device
    // too slow even with reduced effects is capped at 2 (quality.js).
    const dpr = canvasDpr(window.devicePixelRatio, this.resStep);
    // A hidden or collapsing iframe (Safari, P4D 0.6.1) reports 0x0: the scale became NaN, the camera's eases kept the NaN for
    // ever and the first gradient threw every frame. Keep the last real size; before the first one, draw 1x1 until it comes.
    let w = window.innerWidth, h = window.innerHeight;
    if (!(w > 0 && h > 0)) { if (this.cssW > 0 && this.cssH > 0) return; w = Math.max(1, w || 0); h = Math.max(1, h || 0); }
    this.dpr = dpr; this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    this.cssW = w; this.cssH = h;
  }

  _bindInput() {
    const opt = { signal: this._ac.signal };
    window.addEventListener('keydown', (e) => {
      const k = e.code;
      if (k === 'F2' && this.host.editor) { this.editor.toggle(); e.preventDefault(); return; } // level editor (#19)
      if (this.editor.enabled) return; // editor open → ignore gameplay keys
      this.touchPlay = false; // a keyboard plays: the touch wall assists are off
      if (!COARSE()) observeKey(e); // what this keyboard calls its keys (keyLabels.ts): a typed Z on the W key says AZERTY
      const act = k === 'Escape' ? 'levels' : actionForCode(k); // the player's own bindings (keyBindings.ts; Escape is never rebound)
      if (this.extraction && !e.repeat) { // the charge-up: shot / burst keys pump hard, the movement keys a third as much
        if (act === 'beam' || act === 'radial') this._pump('attack');
        else if (act === 'left' || act === 'right' || act === 'jump' || act === 'down') { this._pump('move'); e.preventDefault(); }
      }
      // Keymap (smash-hit plan A2). NO Ctrl binding any more: holding Ctrl for the
      // radial while pressing W to jump fired the browser's Ctrl+W and closed the
      // tab — a page cannot block that. Shift is the burst (Shift+W/A/D has no
      // browser meaning), E the shot and R the dash: keyBindings.ts.
      if (act === 'left') this.keys.left = true;
      else if (act === 'right') this.keys.right = true;
      else if (act === 'jump') { this.keys.up = true; if (!e.repeat) this._jumpInput(); }
      else if (act === 'down') this.keys.down = true;
      else if (act === 'dash') { if (!e.repeat) this._dashInput(); }
      else if (act === 'beam') { this.keys.beam = true; if (!e.repeat) this._tap('beam'); this.audio.resume(); }
      else if (act === 'radial') { this.keys.radial = true; if (!e.repeat) this._tap('radial'); this.audio.resume(); }
      else if (act === 'levels') { if (!e.repeat) this.openLevels(); }
      else if (act === 'weapon') { if (!e.repeat) this.cycleWeapon(); }
      else if (act === 'tank') { if (!e.repeat) this.useTank(); }
      else if (act === 'bolt') { if (!e.repeat) this.callBolt(); }
      else return;
      e.preventDefault();
    }, opt);
    window.addEventListener('keyup', (e) => {
      const act = actionForCode(e.code);
      if (act === 'left') this.keys.left = false;
      else if (act === 'right') this.keys.right = false;
      else if (act === 'jump') this.keys.up = false;
      else if (act === 'down') this.keys.down = false;
      else if (act === 'beam') this.keys.beam = false;
      else if (act === 'radial') this.keys.radial = false;
    }, opt);
    // Poki's playtests: where the player leaves from. The tab going to the background is a `leave` (they may come back); the page
    // closing (pagehide) is the `quit` and ends the attempt. pagehide also fires on a mobile tab being discarded.
    if (this.an) {
      window.addEventListener('pagehide', () => { const q = this._anWhere(); this.an.quit(q.progress, q.phase); }, opt);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') this.an.leave(this._anWhere().progress); }, opt);
    }
    // A focus loss while a key/button is held would leave a skill charging
    // forever (keyup never arrives) — drop every held input instead.
    const releaseAll = () => {
      this.keys.left = this.keys.right = this.keys.beam = this.keys.radial = this.keys.up = this.keys.down = false; this.uiRise = false;
      this.mouse.beam = this.mouse.radial = false; this.uiHold.beam = this.uiHold.radial = false;
      this.tapped.beam = this.tapped.radial = false;
      this.touchCharge.drop();
    };
    // (tab-hide is NOT read here: the shell's pause gate owns the Page Visibility
    // API — the Playgama/Playables build may not touch it — and the host calls
    // releaseAll() whenever that gate closes.)
    window.addEventListener('blur', releaseAll, opt);
    this.releaseAll = releaseAll;
    // every click or tap, wherever it lands: three in a row skip a lesson's countdown
    window.addEventListener('pointerdown', () => { this.tut.click(); this.tips.click(); }, { ...opt, capture: true });
    // mouse hold = skills (bound to canvas so HUD clicks don't fire skills)
    this.canvas.addEventListener('mousedown', (e) => {
      if (this.editor.enabled) return; // editor handles canvas clicks
      this.audio.resume();
      if (this.extraction && (e.button === 0 || e.button === 2)) this._pump('attack');
      if (e.button === 0) { this.mouse.beam = true; this._tap('beam'); }
      else if (e.button === 2) { this.mouse.radial = true; this._tap('radial'); }
      e.preventDefault();
    }, opt);
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouse.beam = false;
      else if (e.button === 2) this.mouse.radial = false;
    }, opt);
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault(), opt);
  }

  _pump(kind) {
    if (!pump(this.extraction, kind)) return;
    this.juice.kick(kind === 'attack' ? 2.5 : 1);
    this.audio.capsule(false, Math.min(14, this.extraction.presses)); // each press climbs the scale
  }

  /** The guardian is down and the dynamo is in reach: control is taken and the charge-up begins. */
  _beginExtraction() {
    const w = this.world, p = this.player;
    this.extraction = createExtraction(w, p, this.time, this.rush ? 1 : eventPace(this.prism_state.currentLevel));
    this.extraction.held = { beam: this.uiHold.beam || this.pad.beam, radial: this.uiHold.radial || this.pad.radial, move: this._moveDir() };
    p.invuln = 99; p.dashing = false; p.sliding = false; p.trail.length = 0;
    this._resetSkills(); this.audio.quietLoops(); this.audio.musicDuck(0.6);
    // nothing of the last shot may hang in the air: the world stops stepping during the extraction, so a charged shot or burst left now would stay
    w.projectiles = []; w.strikes = []; w.radial = null; w.beamBlast = null;
    if (w.chase) w.chase.done = true;
    this.tut._end?.(); this.tips._end?.();
    this.juice.kick(4); this.audio.dash?.();
  }

  _stepExtraction(dt) {
    const x = this.extraction, p = this.player;
    // touch buttons and gamepads have no key events: their presses are read as edges here
    const now = { beam: this.uiHold.beam || this.pad.beam, radial: this.uiHold.radial || this.pad.radial, move: this.uiMove || this.pad.move };
    if (now.beam && !x.held.beam) this._pump('attack');
    if (now.radial && !x.held.radial) this._pump('attack');
    if (now.move && now.move !== x.held.move) this._pump('move');
    x.held = now;
    const ev = stepExtraction(x, p, dt);
    p.invuln = 99; p.squash = x.phase === 'charge' ? x.pulse * 0.5 : 0;
    if (ev === 'charge') { p.over = true; this.juice.flashScreen('#fff2a0', 0.35); this.juice.kick(5); this.audio.beamFire(false); }
    if (x.phase === 'charge') {
      this.audio.setCharge(x.p, x.p > 0.98);
      this.juice.kick(0.4 + x.p * 1.4 * dt * 60 * 0.25);
    }
    if (ev === 'form') { this.juice.flashScreen(x.form === 2 ? '#bdf1ff' : '#ead8ff', 0.45); this.juice.kick(7); this.juice.hitstop(0.06); this.audio.chargeLock(); }
    if (ev === 'launch') { this.juice.say('bye'); this.audio.setCharge(-1); this.audio.chargeLock(); this.audio.beamFire(true); this.juice.flashScreen('#fffbe0', 0.7); this.juice.kick(9); this.juice.hitstop(0.09); }
    this.world.update(dt);
    this.juice.update(dt);
    if (ev === 'done') this._win(false);
    this._hud();
  }

  _jumpInput() {
    this.audio.resume(); this._everPressed = true;
    if (this.phase !== 'playing') return;
    if (this.extraction) return; // the dynamo has the ball
    this.player.tryJump(); this.an?.input();
    this.tut.press('jump'); this.tips.press('jump');
    this.jumpFlash = this.time;
  }

  _dashInput() {
    this.audio.resume();
    if (this.phase !== 'playing' || this.extraction) return;
    this.player.tryDash(); this.an?.input();
    this.tut.press('dash'); this.tips.press('dash');
    this.dashFlash = this.time;
  }

  _moveDir() {
    const kd = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0); const d = kd + this.uiMove + this.pad.move;
    if (!d && this.nudgeT > 0) return 1; // the click that gave the game its focus also takes a step (FocusPrompt.vue)
    return d > 0 ? 1 : d < 0 ? -1 : 0;
  }

  /** Which skill buttons are on screen (skillsShown), and the key legend to match; written to the shell change-only. */
  _skills() {
    const m = this._skillMemo ||= { dash: false, radial: false };
    if (m.dash && m.radial && this._skillSent) return; // (both out: nothing can change until the next stage)
    const s = this.rush || this.editor?.enabled ? { dash: true, radial: true } : skillsShown(this.prism_state.currentLevel, this.prism_state.unlockedCount | 0, this.player, this.world, m);
    if (m.dash === s.dash && m.radial === s.radial && this._skillSent) return;
    const fresh = this._skillSent ? (s.dash && !m.dash ? 'dash' : s.radial && !m.radial ? 'radial' : null) : null;
    m.dash = s.dash; m.radial = s.radial; this._skillSent = true;
    this.ui.skills?.({ dash: s.dash, radial: s.radial, fresh });
    if (fresh) { this.audio.tutBirth?.(); this.juice.kick(2); }
    this._showLegend();
  }

  /** The stage's key legend, without a skill whose button has not appeared yet. */
  _showLegend() {
    if (this.rideLegend) return;
    const m = this._skillMemo, lv = LEVELS[this.prism_state.currentLevel];
    const legend = (lv?.legend || []).filter((k) => !m || (k !== 'dash' || m.dash) && (k !== 'radial' || m.radial));
    const key = legend.join(',');
    if (key === this._legendKey) return;
    this._legendKey = key;
    this.ui.showKeymap(legend.length ? legend : null);
  }

  // Standard-mapping gamepad (plan A2): stick/D-pad move, A jump, X beam (hold),
  // B radial (hold), RB/RT dash, Start pause. Polled once per frame, edge-
  // detected for taps; allocation-free apart from the browser's own array.
  _pollPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : null;
    let gp = null;
    if (pads) for (let i = 0; i < pads.length; i++) if (pads[i] && pads[i].connected) { gp = pads[i]; break; }
    const P = this.pad;
    if (!gp) { if (P.active) { P.move = 0; P.beam = P.radial = P.up = P.down = false; P.active = false; } return; }
    P.active = true;
    const b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
    const ax = gp.axes[0] || 0;
    P.move = (b(15) || ax > 0.4) ? 1 : (b(14) || ax < -0.4) ? -1 : 0;
    P.beam = b(2); P.radial = b(1);
    const jump = b(0), dash = b(5) || b(7), start = b(9), swap = b(4) || b(6), tank = b(3);
    P.up = jump || b(12) || (gp.axes[1] || 0) < -0.4; P.down = b(13) || (gp.axes[1] || 0) > 0.4;
    if (tank && !P.prevTank) this.useTank();
    P.prevTank = tank;
    if (swap && !P.prevSwap) this.cycleWeapon();
    P.prevSwap = swap;
    if (jump && !P.prevJump) this._jumpInput();
    if (dash && !P.prevDash) this._dashInput();
    if (start && !P.prevStart) { if (this.ui.isModalOpen()) this.ui.closeModal(); else this.openLevels(); }
    P.prevJump = jump; P.prevDash = dash; P.prevStart = start;
  }

  loadLevel(i, keepRush = false) {
    if (!keepRush) this.rush = null; // any other way into a stage ends a boss rush
    i = clamp(i | 0, 0, LEVELS.length - 1);
    this.prism_state.currentLevel = i;
    this.world.load((this.host.editor && loadLevelOverride(i)) || LEVELS[i]); // editor overrides: dev only // editor override if present (#19)
    if (this.isPortrait?.() && !this.world.flight) this.world.addSkyFoes(skyDrones(this.world)); // a tall view has open sky: fill it
    this.world.player = this.player;
    this.player.reset(this.world.spawn.x, this.world.spawn.y, this.world.facing);
    this.player.costMul = actionCostMul(i + 1); // the first stages' actions are cheaper (tuning.js ACTION_COST_RELIEF)
    this._resetSkills(); this.juice.reset(); this.mechLatch = null; this.rideLegend = false;
    this.arsenal.validate(this.prism_state.unlockedCount); this.arsenal.reset();
    const found = this.prism_state.found || [];
    for (const t of this.world.tanks) if (found.includes(t.id)) t.taken = true; // each tank is found once, ever
    // a B-side whose core is won stays shut; one on a stage never cleared is LOCKED (0.7.5 fit test: the Generator Yard summit door
    // pulled first-time players into a no-hit room past the exit — "clear this stage to open")
    // ...but only on the stages before Conductor (owner, 5 Dec 2026: by Conductor the player has learnt the basics, and its door
    // stands open on the first visit)
    const cleared = this.prism_state.unlockedCount > i + 1 || i >= BSIDE_OPEN_AT;
    for (const d of this.world.warps || []) { d.sealed = this._bsideWon(d); d.locked = !d.sealed && !cleared; }
    this.input.beamHeld = this.input.radialHeld = false;
    this.dbgHold.beam = this.dbgHold.radial = this.dbgHold.up = this.dbgHold.down = false;
    this.time = 0; this.phase = 'playing'; this.host.onPhase?.('playing');
    this.an?.levelStart(i + 1, this.world.capsules.filter((c) => !c.bside && !c.bolt && !c.drop)); // a new attempt (analytics.js)
    this.cp = { x: this.world.spawn.x, y: this.world.spawn.y };
    this.cpUsed = false; this.continued = false; this.ui.hideDown?.();
    this.run = createRecorder(); this.best = this.world.boss || this.world.flight ? null : loadGhost(LEVELS[i].id, this.world);
    this.fortIntroT = 0; this.flightStage = null;
    // THE SKY HOOK (render.js drawFlyby): a few seconds into the stage, a boss sweeps across the sky — once a session per stage
    this.flyby = null;
    const sky = this.rush || this.world.flight || (this._flybys ||= new Set()).has(i) ? null : flybyFor(i);
    if (sky) {
      this._flybys.add(i);
      // (its clock runs from the arrival: it stands still while beginSpawn holds the stage)
      this.flyby = { archetype: sky, taunt: tauntsAt(i), laughed: false, t: -FLYBY.delay, dur: FLYBY.dur, bolt: 0, struck: false, seed: 7 + i, boltX0: 0, boltY0: 0, boltX: 0 };
      void loadArt(flybyArt(sky)).catch(() => {}); // its rig pieces: fetched now, small, never blocking
    }
    // (off in the boss rush and while the F2 editor is open — not in every dev build, which hid them from the owner's own playtests)
    loadHooks(this, this.rush || this.editor?.enabled ? 0 : LEVELS[i].id, this._hooksSeen ||= new Set()); // Spark's attention hooks (hooks.js)
    this.ui.banner?.(null); // (a room's banner never follows the ball into another stage)
    this.bside = null; this.stats = { hits: 0 }; this._openedAt = undefined; this.lookX = null; this.bossW = null; this.bossCam = null; this._cam = null; this.extraction = null; this._nearT = 0; this._exZoom = 0;
    this.bossDeathT = 0;
    // the Storm Flutter's fight (flutter.js): its charged-shot icon rides with it while it rests
    this._flutter = this.world.enemies.find((e) => e.type === 'flutter') || null;
    this._flutterHint = null;
    if (this._flutter) this.world.chargeHints.push(this._flutterHint = { x: 0, y: 0, bounce: true, hidden: true });
    // the first boss venting on the floor: a full-charge icon bobs over it (enemies.js GUNNER_VENT)
    this._ventHint = null;
    if (this.world.boss?.archetype === 'gunner') this.world.chargeHints.push(this._ventHint = { x: 0, y: 0, bounce: true, always: true, hidden: true });
    this._idleT = 0;
    this._room = null; this._helped = new Set(); this._sumSt = {}; this._hitFoe = null; this._lastCurtain = -9; this._curtainBumps = 0; this._lastBump = -9; this._roll = null;
    this.stepT = 0; this.prevMove = 0; this.heartT = 0; this.chargeLocked = false; this.burstLocked = false;
    this.killCombo = 0; this.lastKillAt = -9; this.capCombo = 0; this.lastCapAt = -9;
    this.audio.quietLoops();
    const lv = LEVELS[i];
    // Boss arena: name-plate intro + a short control lock (plan D3) — once: a retry after a death goes straight back in
    // (playtest-flaws: the plate replayed ~2.5 s after every one of 10–21 deaths)
    const retry = !!this.world.boss && i === this.deathLevel && (this.deathsHere | 0) > 0;
    this.introT = this.world.boss ? (retry ? 0.4 : GT.bossIntroTime) : 0;
    this.ui.hideMessage(); this.ui.closeModal(); this.ui.hideHint?.(); this.hintT = 0;
    if (i !== this.deathLevel) { this.deathLevel = i; this.deathsHere = 0; } // a fresh stage starts the count again
    // THE FIRST BOSS, AGAIN (bot playtest, 12 Dec 2026: a first-timer's tanks are gone after the first try, so every retry was
    // harder than the one before, and one run gave up after seven). The second death there brings the coaching hint, the arrow
    // to the perch AND an energy tank for the retry; from the fourth, two. A tank is a second bar, and the save it makes says
    // what it is for. The first two lives are the fight as it is; later bosses, and the boss rush, give nothing.
    // ...AND IT KEEPS ITS WOUNDS from then on: the plates torn off stay off for the retry (never fewer than FIRST_BOSS_FLOOR left,
    // so there is a fight). The same playtest, with the tanks alone: a first-timer tore off two or three of six plates a life and
    // was still at it after five lives and ten minutes. Every try now counts, so the fight always ends.
    // The plates left are its WHOLE bar on the retry (maxArmor too): its pattern goes by the share of plates gone, so it opens
    // calm again and is at its angriest on its last plate — the whole fight, shorter. (Kept as "3 of 6 gone" it opened at full
    // anger, and the same first-timer lost a whole life to it without tearing one plate off.)
    if (retry && i === FIRST_BOSS_AT && !this.rush) {
      const s = this.prism_state, want = Math.min(GT.tankMax, firstBossTanks(this.deathsHere));
      if ((s.tanks | 0) < want) { s.tanks = want; this._save?.(); }
      const b = this.world.boss, left = this._bossLeft;
      if (b && left != null && this.deathsHere >= FIRST_BOSS_KEEPS) { b.armor = b.maxArmor = Math.min(b.maxArmor, Math.max(FIRST_BOSS_FLOOR, left)); b.bar = 1; }
    }
    this._bossLeft = null;
    this._legendKey = null; this._skillSent = false; this._skills(); this._showLegend();
    if (this.world.boss && !retry) { this.ui.showBossIntro(lv.id); this.audio.bossIntro(); }
    else if (this.world.boss) this.ui.showBossBar?.();
    else this.ui.hideBoss();
    if (!this.world.boss && !this._holdArrive) this._arrive();
    this.tut.onLevel(i); this.tips.onLevel(i);
    // ...and from the second death on, the painted arrow shows the high perch a full charge reaches the boss from (after
    // tut.onLevel, which clears the guide: run 2 found it set two lines earlier, and never shown)
    if (retry && this.deathsHere >= (i === FIRST_BOSS_AT ? 1 : 2)) this.tut.pointAt?.('perch', 6);
    this.onStage?.(i); // the shell fetches this stage's art (roadmap #hot-1)
    this.audio.music(this.world.boss ? 'boss' : 'run'); this.audio.musicDuck(1);
    if (this.flightResume && this.world.flight) {
      resumeFlight(this.world, this.player, this.world.flight, this.flightResume);
      this.flightStage = this.flightResume; this.world.boarded = false;
    }
    this.flightResume = null;
    this._save(); this._hud();
  }

  /**
   * ARRIVING MID-ROLL (0.9.0 report, action 2: a clear is a launch, not a stop): after a stage clear hands over (host.stageClear), the
   * ball comes down out of its lightning already rolling the way the stage goes, with a little hop — in motion from the first frame.
   */
  launchIn() {
    const p = this.player;
    if (this.phase !== 'playing' || this.world.boss || this.world.flight) return;
    p.vx = p.facing * GT.runSpeed * 1.15; p.vy = -520; p.onGround = false; p.squash = 0.6; p.launchT = LAUNCH_ROLL;
    this.juice.dash?.(p.cx, p.cy);
  }

  /** The hero's entrance: a lightning strike to the spot, a squash, a crack of thunder. */
  /**
   * The hero's first arrival, `ms` after the loader has gone (owner, 2026-12-01: the landing right out of the loading screen met a
   * game still catching its breath): the stage stands frozen and empty for a moment, then the lightning ball lands.
   */
  beginSpawn(ms = 2000) {
    this.heroHidden = true; this.held = 'sim';
    clearTimeout(this._spawnT);
    this._spawnT = setTimeout(() => { this._holdArrive = false; this.heroHidden = false; if (this.held === 'sim') this.held = null; this._arrive(); }, ms);
  }

  _arrive() {
    const p = this.player;
    p.squash = 1;
    this.juice.arrive(p.cx, p.y + p.h);
    this.audio.arrive?.();
  }

  /** Boss rush: every boss back to back on one clock. A death retries that boss; the clock keeps running. */
  startRush() {
    const order = LEVELS.map((l, i) => (l.boss ? i : -1)).filter((i) => i >= 0);
    this.rush = { order, i: 0, time: 0, hits: 0 };
    this.loadLevel(order[0], true);
    this.juice.combo(this.player.cx, this.player.y - 60, `1 / ${order.length}`);
  }

  /** A rush boss fell: on to the next (true), or the run is complete (false). */
  _rushOn() {
    const r = this.rush;
    r.time += this.time; r.hits += this.stats.hits;
    if (r.i >= r.order.length - 1) return false;
    const volt = Math.min(100, Math.max(60, this.player.volt)); // never start the next one on fumes
    r.i++;
    this.audio.win(); this.host.onHappy?.();
    this.loadLevel(r.order[r.i], true);
    this.player.volt = volt;
    this.juice.combo(this.player.cx, this.player.y - 60, `${r.i + 1} / ${r.order.length}`);
    return true;
  }

  openLevels() { this.releaseHolds(); this.ui.openModal(LEVELS, this.prism_state.unlockedCount, this.prism_state.currentLevel); }
  releaseHolds() { this.keys.beam = this.keys.radial = false; this.mouse.beam = this.mouse.radial = false; this.uiHold.beam = this.uiHold.radial = false; this.tapped.beam = this.tapped.radial = false; }

  /** How far along the stage the hero is, 0 at the start to 1 at the extraction device (null where there is no exit). */
  _progress() {
    const w = this.world, p = this.player;
    if (!w.exit) return null; // (the airship counts too: the ship rides along the same line, the hero's own x)
    const x0 = w.spawn.x, x1 = w.exit.x + w.exit.w / 2;
    if (!(x1 > x0 + 1)) return null;
    return Math.round(clamp((p.cx - x0) / (x1 - x0), 0, 1) * 200) / 200;
  }

  _hud() {
    const lv = LEVELS[this.prism_state.currentLevel];
    const b = this.world.boss;
    this.ui.update({
      levelNum: this.prism_state.currentLevel + 1, levelId: lv.id, volt: this.player.volt, over: this.player.over,
      threshold: this.world.thresholdLine ?? null,
      riding: this.player.ride ? this.player.ride.armor : null,
      flying: flying(this.world.flight),
      cost: this.arsenal.isBuster ? this.skills.previewCost(this.player) : null,
      tanks: this.prism_state.tanks | 0,
      // the low-Volt helper (TankHint.vue): on the first stages, a tank carried and the bar under 30 %, it says what the tank does
      tankHint: !!lv.gentle && (this.prism_state.tanks | 0) > 0 && this.phase === 'playing' && this.player.alive && !this.player.over && !this.player.ride && this.player.volt < 30,
      levelTotal: LEVELS.length,
      progress: this._progress(),
      bolt: this.bolt.unlocked ? { cd: this.bolt.cd, cost: BOLT.cost, ready: this.bolt.cd <= 0 && this.player.volt >= BOLT.cost, pulse: this.bolt.pulse } : null,
      weapon: { id: this.arsenal.current, cost: this.arsenal.weapon.cost || 0, count: unlockedWeapons(this.prism_state.unlockedCount).length },
      boss: b ? { armor: b.armor, maxArmor: b.maxArmor, bar: Math.round((b.bar ?? 1) * 50) / 50, shielded: false, alive: b.alive } : fortressHud(this.world.flight)
    });
  }

  start() { if (this.running) return; this.running = true; this.last = performance.now(); requestAnimationFrame((t) => this._frame(t)); }
  stop() { this.running = false; }

  _frame(t) {
    if (!this.running) return;
    // the next frame is asked for whatever this one does: a throw in a draw call used to end the loop, and the game froze for good
    try { this._tick(t); } catch (e) {
      const msg = String(e?.message ?? e);
      if (!this._frameErrs?.has(msg)) { (this._frameErrs ||= new Set()).add(msg); console.error('[volt] frame failed', e); } // once per kind
    }
    if (this.running) requestAnimationFrame((t2) => this._frame(t2));
  }

  _tick(t) {
    let dt = (t - this.last) / 1000; this.last = t;
    if (!this.held && this.phase === 'playing' && !this.host.isPaused() && (this.frameWatch ||= createFrameWatch()).frame(dt)) GT.bloom = false; // a slow device: drop the full-screen glow
    // ...and one that stays under 25 fps gets the whole reduced tier, remembered for next time (setting Auto only)
    if (!GT.lite && !this.held && this.setting === 'auto' && this.host.quality && this.phase === 'playing' && !this.host.isPaused() && (this.slowWatch ||= createSlowWatch()).frame(dt)) {
      this.setLite(true); this.host.onSlow?.(); this.an?.perf('tier', 'lite');
    }
    // still too slow with reduced effects: the canvas steps down — a screen denser than 2x to 2x (under 20 fps), then 1.5x and 1x
    // (under 15 fps) — and at the lowest step, still under 12 fps, the minimum tier (quality.js #perf-3)
    if (GT.lite && !GT.minimal && !this.held && (this.setting === 'auto' || this.setting === 'lite') && this.host.quality
      && this.phase === 'playing' && !this.host.isPaused()) {
      const next = nextResStep(this.resStep | 0, window.devicePixelRatio);
      if (next != null) {
        if ((this.tooSlowWatch ||= createSlowWatch(limitsForStep(next))).frame(dt)) {
          this.setResStep(next); this.tooSlowWatch = null; this.host.onTooSlow?.(next);
          this.an?.perf('tier', `res${['full', '2', '15', '1'][next]}`);
        }
      } else if ((this.minWatch ||= createSlowWatch(UNDER_12)).frame(dt)) {
        this.setMinimal(true); this.host.onTooSlowMin?.();
        this.an?.perf('tier', 'minimal');
      }
    }
    dt = Math.min(dt, 0.05);
    this._pollPad();
    // behind the loading screen (roadmap #hot-1): nothing is drawn until the stage's art is
    // in ('all'), and nothing moves until the player can see it ('sim')
    if (this.held === 'all') return;
    const active = !this.host.isPaused() && !this.editor.enabled && !this.held; // shell pause gate (ads · tab · menus) + editor
    // Hitstop (roadmap #5): brief full-freeze. Slow-mo (roadmap #10): time scale.
    const j = this.juice;
    if (j.freezeT > 0) j.freezeT -= dt;
    // the coach runs on REAL time (a lesson freeze keeps it animating) and may slow or still the sim
    if (active && this.phase === 'playing') this.tut.frame(dt);
    else if (this.phase !== 'playing') this.tut.timeScale = 1;
    if (active && this.phase === 'playing') this.tips.frame(dt);
    // the last moment a lesson or a tip slowed the world (tutorial.js FREEZE_GAP: no two freezes close together)
    const slowed = this.tut.timeScale * this.tips.timeScale < 0.98;
    if (slowed) this._freezeAt = this.tut.clock;
    let gdt = dt * (active && this.phase === 'playing' ? this.tut.timeScale * this.tips.timeScale : 1);
    // the click that answers a frozen lesson (or lands on a paused game) is not also a shot
    if (!active || this.tut.timeScale * this.tips.timeScale === 0) this.tapped.beam = this.tapped.radial = false;
    if (j.freezeT > 0) gdt = 0;
    else if (j.slowmoT > 0) { j.slowmoT -= dt; gdt = dt * j.slowmoScale; }
    // analytics: ACTIVE play seconds (not paused, not frozen by a lesson, not behind the loader) and the first press of the attempt
    if (active && this.phase === 'playing' && !this.held && !this.heroHidden) { if (this._anyInput()) this._everPressed = true; else this._idleT = (this._idleT || 0) + dt; } // (the attract loop's clock)
    if (this.an && active && this.phase === 'playing' && !this.held) { const on = this._anyInput(); this.an.play(dt, gdt > 0, this._anWhere().progress, on); if (!this.an.sawInput && on) this.an.input(); }
    // (real time, not the world's: it also crosses while a first lesson holds the world still — the player who has not pressed
    // anything yet is the one it is for)
    // ...but it waits while a lesson has the world slowed or stopped: the bird must not cross the lesson's countdown (playtest-flaws)
    if (active && this.phase === 'playing' && !this.held && !slowed) this._sparkTaunt();
    if (this.flyby && active && this.phase === 'playing' && !this.held && !slowed) this._stepFlyby(dt);
    if (this.nudgeT > 0) this.nudgeT -= dt;
    this.acc += gdt;
    const ps = PERF.on ? performance.now() : 0;
    while (this.acc >= FIXED) { if (active && this.phase === 'playing') this._step(FIXED); this.acc -= FIXED; }
    if (PERF.on) PERF.acc.sim = (PERF.acc.sim || 0) + performance.now() - ps;
    if (active && this.phase === 'playing') this.host.onPlayTime?.(gdt); // the ad cadence counts ACTIVE play only
    if (!(active && this.phase === 'playing') && j.freezeT <= 0) this.juice.particles.update(dt);
    // sustained audio layers only live while a stage is being played: a menu,
    // an ad, the editor or the result card silences the charge / slide / drone
    if (!(active && this.phase === 'playing')) this.audio.quietLoops();
    // keymap green-highlight for currently-active inputs (Level 1 legend)
    const tt = this.time;
    const md = this._moveDir();
    const flash = (at) => at != null && tt >= at && tt - at < 0.18; // (a press from before the stage clock was reset is no press now)
    this.ui.setActive({
      left: md < 0,
      right: md > 0,
      jump: flash(this.jumpFlash),
      down: !!this.keys.down,
      dash: this.player.dashing || flash(this.dashFlash),
      beam: this.input.beamHeld,
      radial: this.input.radialHeld
    });
    // #perf-6 (perf-30fps-guide.md step 4): a weak phone on reduced effects that cannot hold 45 fps is paced to a steady 30 (an
    // even 33 ms beat instead of an uneven 30-45, and the spare time is the sim's); found once, kept for the session
    if (PACE.weak && GT.lite && this.weakPhone && !this._pace30) {
      const d = t - (this._paceAt ?? t); this._paceAt = t;
      if ((this.paceWatch ||= createPaceWatch()).frame(d)) this._pace30 = true;
    }
    // the minimum tier (quality.js #perf-3) draws at most ~30 frames a second; the world still steps on its fixed clock
    if ((GT.minimal || (PACE.weak && this._pace30)) && t - (this._drewAt ?? -1e9) < MIN_TIER_FRAME_MS) return;
    this._drewAt = t;
    this.an?.drew(t); // (analytics: the frame rate players really see — perf / fps)
    drawScene(this.ctx, this.cssW, this.cssH, this._rs());
    if (this.overlayDraw && !CLEAN_FEED) this.overlayDraw(this.ctx); // the first-play coach, drawn into this frame (TutorialLayer, #perf-6; never in a clean trailer feed)
    if (this.editor.enabled) {
      const v = this.computeView();
      this.ctx.save();
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.ctx.scale(v.scale, v.scale); this.ctx.translate(-v.camX, -v.camY);
      this.editor.draw(this.ctx, v);
      this.ctx.restore();
    }
  }

  /** Where the attract loop's ghost rolls now (feet), or null while it is not showing (ATTRACT). */
  _attractState() {
    if (this.prism_state.currentLevel !== 0 || this.touchPlay || this._everPressed || this.phase !== 'playing' || this.heroHidden || this.rush) return null;
    const t = (this._idleT || 0) - ATTRACT.after;
    if (t < 0) return null;
    const u = (t / ATTRACT.period) % 1, k0 = u < 0.5 ? u * 2 : (1 - u) * 2, k = k0 * k0 * (3 - 2 * k0);
    // (from where the ball rests: Spark's arrival rides the first cable down, 0.10.3 report, so the ball is not at the spawn)
    const pl = this.player, x = pl.x + pl.w / 2 + ATTRACT.reach * k;
    let y = Infinity; // the top of the ground under it (a step up is a hop)
    for (const p of this.world.platforms) if (!p.wall && p.x <= x && p.x + p.w >= x && p.y >= pl.y - 80 && p.y < y) y = p.y;
    // (past the lip of Spark's cliff the ghost is on the cable the ground runs onto, not on the floor under it)
    for (const r of this.world.rails || []) if (r.walkOn && x >= r.x0 && x <= r.x1) y = Math.min(y, railY(r, x));
    // (`keys`: its keycaps stay away while the coach's "move" keys are over the ball — the two rows used to lie on top of each other)
    return { x, y: Number.isFinite(y) ? y : this.player.y + this.player.h, face: u < 0.5 ? 1 : -1, a: Math.min(1, t / 0.4), keys: this.tut.cur?.id !== 'move' };
  }

  _anyInput() {
    const k = this.keys, P = this.pad;
    return !!(this._moveDir() || k.up || k.beam || k.radial || this.uiHold.beam || this.uiHold.radial || this.mouse.beam || this.mouse.radial || this.uiRise || P.move || P.beam || P.radial);
  }

  /** Spark's second crossing: the Storm Flutter mocks the hero as the exit gate comes into view (SPARK_TAUNT_AT), once a session.
   *  A stage's own `taunts` (firstHour.js: Gap Run, whose gate the bird guards) are crossings of the same kind, at the marks given. */
  _sparkTaunt() {
    if (this.flyby || this.rush || this.editor?.enabled) return;
    const lv = LEVELS[this.prism_state.currentLevel], e = this.world.exit, p = this.player;
    if (!lv || !p.alive) return;
    const done = this._taunted ||= new Set();
    let key = null;
    if (lv.id === 1 && e && p.cx >= e.x - SPARK_TAUNT_AT && !this._sparkTaunted) { this._sparkTaunted = true; key = 'spark'; }
    else for (const x of lv.taunts || []) if (p.cx >= x && p.cx < x + 700 && !done.has(`${lv.id}:${x}`) && !this.world.drops?.some((d) => d.ship)) { key = `${lv.id}:${x}`; break; }
    if (!key) return;
    done.add(key);
    this.flyby = { archetype: 'diver', taunt: true, laughed: false, t: 0, dur: FLYBY.dur, bolt: 0, struck: false, seed: 41, boltX0: 0, boltY0: 0, boltX: 0 };
    void loadArt(flybyArt('diver')).catch(() => {});
  }

  /** The sky hook's clock: it waits out its delay, throws its bolt at the bottom of the swoop, and is gone. */
  _stepFlyby(dt) {
    const f = this.flyby;
    f.t += dt;
    if (f.bolt > 0) f.bolt = Math.max(0, f.bolt - dt);
    if (!f.struck && f.t >= f.dur * FLYBY.strikeAt) {
      f.struck = true;
      const { x, y } = flybyPath(f.t / f.dur, this.cssW, this.cssH);
      f.boltX0 = x; f.boltY0 = y + Math.min(this.cssW, this.cssH) * 0.06; f.boltX = x + this.cssW * 0.12; f.bolt = 0.35;
      this.audio.strike?.(); this.juice.kick(4); this.juice.flashScreen('#cfe6ff', 0.12);
    }
    if (f.taunt && !f.laughed && f.t >= f.dur * TAUNT_FROM) { f.laughed = true; this.audio.laugh?.(); } // the cackle as the bubble pops
    if (f.t >= f.dur) this.flyby = null;
  }

  /** Where the player is, for the events sent as the page goes away: tens of % along the stage, and what the screen shows. */
  _anWhere() {
    const w = this.world, x = this.player.cx, toExit = this._progress(); // (the way to the exit: the B-side room past it does not count)
    return { progress: toExit ?? (w.w > 0 ? x / w.w : 0), phase: this.host.isPaused() ? 'paused' : this.phase };
  }

  isPortrait() { return this.cssH > this.cssW * 1.1; }

  computeView() {
    // The whole view scales with the window (viewport.js): a narrower window zooms out, it never cuts the play field
    // off. On a portrait screen the camera also leads the hero in the way it faces and keeps it in the lower half.
    const portrait = this.isPortrait();
    const fly = this.world.flight;
    if (fly && (flying(fly) || fly.stage === 'bail')) { // the airship stage frames its own sky band, scrolling with the ride
      const c = fly.cfg, s = Math.min(this.cssW / (portrait ? 820 : 1150), this.cssH / (c.bottom - c.top + 260));
      const w = this.cssW / s, h = this.cssH / s, mid = (c.top + c.bottom) / 2 + 40;
      const camY = h >= this.world.h ? mid - h * 0.5 : clamp(mid - h / 2, 0, this.world.h - h);
      return { scale: s, camX: clamp(fly.camX, 0, Math.max(0, this.world.w - w)), camY, w, h };
    }
    let scale = fitScale(this.cssW, this.cssH);
    // a boss room is shown whole, floor to ceiling: the bosses live along the top,
    // and a camera that follows the hero pushed them up under the HUD
    if (!portrait && this.world.boss) scale = Math.min(scale, this.cssH / this.world.h);
    // portrait: a boss room pulls back as far as it takes to hold hero AND boss (viewport.js)
    const fb = this.world.boss && this.world.boss.alive ? this.world.boss : null, b = portrait ? fb : null;
    // (the painted boss is wider than its box: the finale's jetpack left the right edge; a fifth of its width each side is framed too)
    const span = fb ? { lo: Math.min(this.player.x, fb.x - fb.w * 0.2), hi: Math.max(this.player.x + this.player.w, fb.x + fb.w * 1.2) } : null;
    if (b) {
      const need = clamp(span.hi - span.lo + PORTRAIT_BOSS_PAD * 2, PORTRAIT_BOSS_W, PORTRAIT_BOSS_MAX);
      const dtw = this._bwT == null || this.bossW == null ? 1 : clamp(this.time - this._bwT, 0, 0.1); this._bwT = this.time;
      // out quickly (the boss is leaving the screen), back in gently
      this.bossW = this.bossW == null ? need : this.bossW + (need - this.bossW) * (1 - Math.exp(-dtw * (need > this.bossW ? 7 : 2)));
      scale = Math.min(scale, this.cssW / this.bossW);
    }
    if (this.extraction && !this.juice.reduced) { // lean in while it charges (a time-based ease: computeView runs twice a frame)
      const k = this.extraction.phase === 'roll' ? Math.min(1, this.extraction.t / this.extraction.rollTime) : 1;
      scale *= 1 + 0.22 * k * k * (3 - 2 * k);
    }
    // desktop: pulled back ~20 % (CAM_ZOOM); never further than the stage is tall, so no void shows below the floor
    const desk = !portrait && !b && this.cssW >= 900;
    if (desk) scale = Math.max(scale * CAM_ZOOM, Math.min(scale, this.cssH / Math.max(1, this.world.h - (this.world.top || 0))));
    // portrait: 30 % further out (a narrow screen saw too little ahead). The view's bottom stays where it was (camY below), so the
    // extra height is sky above the stage, never a void under the floor. A boss room frames hero and boss on its own.
    if (portrait && !b) scale *= PORTRAIT_ZOOM;
    // the ZIP LINE pulls the view back another 20 % on every device, and eases back in after the jump off (rails.js)
    {
      const zdt = clamp(this.time - (this._zt ?? this.time), 0, 0.1); this._zt = this.time;
      const want = this.player.grind && this.player.grind.rail.zip && !b ? RAIL.zipZoom : 1, z = this._zipZ ?? 1;
      this._zipZ = z + (want - z) * (1 - Math.exp(-zdt * (want < z ? 3 : 1.6)));
      scale *= this._zipZ;
    }
    const visW = this.cssW / scale, visH = this.cssH / scale;
    const p = this.player;
    // A calm camera. It does not chase the hero: it holds still while the hero moves inside a box around the middle
    // (so wall-jumping between two pillars, or turning on the spot, never swings the view), then follows with a slow
    // ease. The look-ahead follows where the hero is GOING (its velocity), is small, and fades in over a second.
    // Time-based and idempotent (called twice a frame, it moves once).
    // a camera that ever took a NaN kept it (an ease from NaN stays NaN, and the snap below compares false): start it afresh
    if (this._cam && !Number.isFinite((this._cam.sx ?? 0) + (this._cam.sy ?? 0) + (this._cam.fx ?? 0) + (this._cam.fy ?? 0) + (this.lookX ?? 0) + (this.bossCam ?? 0) + (this.bossW ?? 0))) {
      this._cam = null; this.lookX = this.bossCam = this.bossW = null;
    }
    if (!Number.isFinite(this._zipZ ?? 1)) this._zipZ = 1;
    const cam = this._cam || (this._cam = {});
    const dtc = cam.t == null ? 0 : clamp(this.time - cam.t, 0, 0.1); cam.t = this.time;
    const ease = (rate) => 1 - Math.exp(-dtc * rate);
    const vx = p.vx || 0, going = Math.abs(vx) > 140 ? Math.sign(vx) : 0;
    const leadWant = going * visW * (portrait ? 0.07 : 0.05) * Math.min(1, Math.abs(vx) / 360);
    this.lookX = this.lookX == null ? 0 : this.lookX + (leadWant - this.lookX) * ease(1.4);
    const dzx = visW * 0.09, dzy = visH * 0.1;
    if (cam.fx == null || Math.abs(p.cx - cam.fx) > visW * 0.9 || Math.abs(p.cy - cam.fy) > visH * 0.9) { cam.fx = p.cx; cam.fy = p.cy; cam.sx = null; } // a respawn or teleport snaps
    if (p.cx > cam.fx + dzx) cam.fx = p.cx - dzx; else if (p.cx < cam.fx - dzx) cam.fx = p.cx + dzx;
    if (p.cy > cam.fy + dzy) cam.fy = p.cy - dzy; else if (p.cy < cam.fy - dzy) cam.fy = p.cy + dzy;
    // during the extraction the view settles on the dynamo
    const ex = this.extraction;
    // the framing: the hero rides in the 2nd of 6 columns while heading right and the 5th while heading left, so most of the
    // screen shows what is ahead. The frame only swings across after a turn has held for a moment, slowly at first and speeding
    // up (no whiplash). Desktop, and portrait phones too (owner, 2026-12-02: the hero drifted to the right edge there).
    // ...and a phone held sideways (two thirds of the fit tests' players): its camera kept the hero just right of the middle, and
    // the shot button, which sits on the floor line at the right, covered what came next — a signpost, a field, the gate's tank
    // (bot playtest, 12 Dec 2026). Its lanes keep clear of the stick on the left and of that button on the right.
    const touchWide = !portrait && !b && COARSE();
    const lane = (desk || touchWide || (portrait && !b)) && !ex;
    const laneR = touchWide ? CAM_LANE_TOUCH_R : CAM_LANE_R, laneL = touchWide ? CAM_LANE_TOUCH_L : CAM_LANE_L;
    let wantX = ex ? ex.dynamo.x : cam.fx + this.lookX;
    if (lane) {
      if (cam.dir == null) { cam.dir = p.facing >= 0 ? 1 : -1; cam.anchor = cam.dir > 0 ? laneR : laneL; cam.av = 0; cam.flipT = 0; }
      if (going && going !== cam.dir) { cam.flipT += dtc; if (cam.flipT > CAM_TURN_HOLD) { cam.dir = going; cam.flipT = 0; cam.av = 0; } } else cam.flipT = 0;
      const to = cam.dir > 0 ? laneR : laneL, gap = to - cam.anchor;
      if (Math.abs(gap) > 1e-4) {
        cam.av = Math.min(CAM_SWING_MAX, (cam.av || 0) + CAM_SWING_ACCEL * dtc);
        const sp = (CAM_SWING_START + cam.av) * Math.min(1, 0.3 + Math.abs(gap) / 0.12); // eases out into the lane
        cam.anchor += Math.sign(gap) * Math.min(Math.abs(gap), sp * dtc);
      } else { cam.anchor = to; cam.av = 0; }
      wantX = p.cx + (0.5 - cam.anchor) * visW;
    }
    const wantY = ex ? ex.dynamo.y - 90 + visH * 0.02 : cam.fy;
    cam.sx = cam.sx == null ? wantX : cam.sx + (wantX - cam.sx) * ease(lane ? 7 : 4.5);
    if (lane) { // whatever the ease says, the hero stays inside its column (one sixth of the width, centred on the lane)
      const left = cam.sx - visW / 2, f = (p.cx - left) / visW, lo = cam.anchor - 1 / 12, hi = cam.anchor + 1 / 12;
      if (f < lo) cam.sx = p.cx - lo * visW + visW / 2; else if (f > hi) cam.sx = p.cx - hi * visW + visW / 2;
    }
    // falling (or shooting up) it hurries: at 3.5 a long drop left the camera 400 units behind and the hero off screen
    cam.sy = cam.sy == null ? wantY : cam.sy + (wantY - cam.sy) * ease(3.5 + Math.max(0, Math.abs(p.vy || 0) - 500) / 110);
    // ...and whatever the ease says, the hero stays inside the frame (a frozen lesson must not hold it at the edge)
    if (!ex) {
      const at = portrait ? 0.62 : 0.5; // where the hero rests on screen
      cam.sy = clamp(cam.sy, p.cy - visH * ((portrait ? 0.74 : 0.7) - at), p.cy + visH * (at - 0.24));
    }
    // a touch screen in landscape may look left of the stage, so a hero at its start stands right of the stick, not under it
    // (run 2: every stage starts 110 units in, behind the faded stick; render.js runs the first floor on out there)
    const leftRoom = !portrait && !fb && COARSE() ? -visW * TOUCH_LEFT_ROOM : 0;
    let camX = clamp(cam.sx - visW / 2, leftRoom, Math.max(0, this.world.w - visW));
    // the middle of the two, but the hero never closer than a thumb's width to an edge. Landscape too (playtest-2: at 1280x720 the
    // room is a little wider than the screen, and a camera on the hero cut the finale's boss, clinging to the far wall, in half)
    if (fb && (b || !ex)) {
      const m = clamp((visW - (span.hi - span.lo)) / 2, 0, 44); // the hero's margin gives way when the two only just fit
      const want = clamp(clamp((span.lo + span.hi) / 2 - visW / 2, p.x + p.w + m - visW, p.x - m), 0, Math.max(0, this.world.w - visW));
      this.bossCam = this.bossCam == null ? want : this.bossCam + (want - this.bossCam) * ease(5);
      camX = this.bossCam;
    }
    // portrait: the hero sits at 62% of the height (the touch pads own the bottom), so more sky shows above
    const top = this.world.top || 0; // a tower climbs above y = 0
    // ...and it may look a little below the level there (thick floors are drawn on downwards), so ground play clears the buttons
    const floorRoom = portrait ? visH * PORTRAIT_FLOOR_ROOM : 0;
    let camY = clamp(cam.sy - visH * (portrait ? 0.62 : 0.5), top, Math.max(top, this.world.h - visH + floorRoom));
    if (this.world.w < visW) camX = (this.world.w - visW) / 2;
    if (this.world.h - top < visH) camY = portrait ? this.world.h - visH + floorRoom : (this.world.h - visH) / 2;
    return { scale, camX, camY, w: visW, h: visH };
  }

  _rs() {
    const view = this.computeView(), p = this.player;
    this._view = view; // the frame's camera, for overlays (computeView eases the lead: never call it twice a frame)
    // the key legend sits bottom-centre: it fades while the hero is under it (playtest)
    const sx = (p.cx - view.camX) / view.w, sy = (p.cy - view.camY) / view.h;
    const dim = sy > 0.76 && Math.abs(sx - 0.5) < 0.3;
    if (dim !== this._legendDim) { this._legendDim = dim; this.ui.legendDim?.(dim); }
    // (when it leaves is the legend's own count of presses: legendRule.ts)
    return { world: this.world, player: p, skills: this.skills, juice: this.juice, view, time: this.time, dpr: this.dpr, extraction: this.extraction,
      heroHidden: this.heroHidden, flyby: this.flyby, golden: this.host.goldenOn?.() === true, bside: this.bside ? this.bside.id : null,
      ghost: this.best && !this.extraction && !GT.lite && this.host.ghostOn?.() !== false ? ghostAt(this.best, this.time) : null, attract: this._attractState() };
  }

  _step(dt) {
    this.time += dt;
    if (this.run && !this.world.boss && !this.extraction && this.player.alive) this.run.add(this.time, this.player.cx, this.player.y + this.player.h, this.player.facing);
    this.world._lastDt = dt;
    if (this.extraction) { this._stepExtraction(dt); return; }
    const view = this.computeView();
    const K = this.keys, M = this.mouse, U = this.uiHold, P = this.pad, D = this.dbgHold;
    const T = this.tapped;
    this.input.beamHeld = K.beam || M.beam || U.beam || P.beam || D.beam || T.beam;
    this.input.radialHeld = K.radial || M.radial || U.radial || P.radial || D.radial || T.radial;
    T.beam = T.radial = false;
    this.input.moveDir = this._moveDir();
    this.input.jumpHeld = K.up || this.uiRise || !!P.up || !!D.up;
    this.input.wallAssist = this.touchPlay && !P.active; // (player.js: touch wall jumps)
    HINT_MODE.locked.beam = this.touchCharge.locked('beam'); HINT_MODE.locked.radial = this.touchCharge.locked('radial'); // the world's HOLD hint says TAP
    this.input.downHeld = K.down || !!P.down || !!D.down;
    // Boss intro: the arena is shown, the name plate slides in, and control is
    // locked for a beat so the first volley never lands before the player reads it.
    if (this.introT > 0) {
      this.introT -= dt;
      this.input.moveDir = 0; this.input.beamHeld = this.input.radialHeld = false; this.player.jumpBuffer = 0;
      if (this.introT <= 0) this.ui.hideBossIntro();
    }
    // Boss defeat spectacle: chain explosions over the corpse, then the result.
    // the boss hint fades after a while, or as soon as the first armor plate cracks
    if (this.hintT > 0 && this.introT <= 0) {
      this.hintT -= dt;
      const b = this.world.boss;
      if (this.hintT <= 0 || (b && b.armor < b.maxArmor)) { this.hintT = 0; this.ui.hideHint?.(); }
    }
    if (this.bossDeathT > 0) {
      this.bossDeathT -= dt;
      this.audio.quietLoops();
      const b = this.world.boss;
      if (b && Math.random() < dt * 14) this.juice.explode(b.x + Math.random() * b.w, b.y + Math.random() * b.h);
      // the screen washes white over the last third, and the result card rises out of it
      const k = 1 - this.bossDeathT / GT.bossDeathTime;
      if (k > 0.66) this.juice.flashScreen('#f4fdff', Math.min(1, (k - 0.66) / 0.3));
      this.juice.update(dt); this.world.update(dt);
      updateBeamBlast(this.world, dt); updateRadial(this.world, this.juice); // let the killing shot decay
      if (this.bossDeathT <= 0) this._win(true);
      return;
    }

    const wasGround = this.player.onGround, fallV = this.player.vy;
    this.world.syncThreshold(this.player);
    const fl = this.world.flight;
    if (flying(fl)) {
      this.arsenal.current = 'buster'; // the ship fires the buster's shot, nothing else
      if (fl.stage !== 'takeoff') stepShip(this.world, this.player, fl, this.input, dt, fl.stage === 'cruise' ? fl.cfg.speed : 0);
    } else if (!stepGrind(this, dt)) { this.player.update(dt, this.input, this.world); catchRail(this); this._curtainBounce(); }
    // (a jump off a cable is a jump: its sound, its puff, the coach's lesson — the player's own update had wiped the flag. Spark's
    // arrival rides the first cable, 0.10.3 report, so the first jump of a run is often this one)
    if (this.player.railJumped) { this.player.railJumped = false; this.player.justJumped = true; }
    updateBolt(this, dt);
    updateHazards(this, dt); // springs, crumbling slabs, updrafts, sky strikes, the blackout chase
    updateMechs(this, dt);   // the ride-in robot: boarding, fists, hopping out
    const pl = this.player;
    if (pl.justJumped) { this.audio.jump(); this.juice.jumpPuff(pl.cx, pl.y + pl.h); this.an?.firstJump?.(); }
    if (pl.justWallJumped) { this.audio.wallJump(); this.juice.wallSpark(pl.wallJumpX ?? pl.cx, pl.cy, 10); this._wjChain = (this._wjChain | 0) + 1; this.an?.wallJump(this._wjChain); }
    else if (pl.onGround) this._wjChain = 0;
    if (pl.justDashed) { this.audio.dash(); this.juice.dash(pl.cx, pl.cy); }
    // landing: spark dust scaled by impact speed + squash (plan B2)
    if (!wasGround && pl.onGround && fallV > 300) { this.juice.land(pl.cx, pl.y + pl.h, fallV); pl.squash = Math.min(1, fallV / 1400); this.audio.land(fallV); }
    // wall slide: a spark stream at the contact point (plan B2)
    if (pl.sliding) { this.slideT = (this.slideT || 0) - dt; if (this.slideT <= 0) { this.slideT = 0.035; this.juice.wallSpark(pl.wallDir > 0 ? pl.x + pl.w : pl.x, pl.cy + 6, 2); } }
    this.audio.setSlide(pl.sliding && pl.alive);
    // footsteps: a tick + a mote of dust per stride, the cadence follows speed (plan B7)
    const spd = Math.abs(pl.vx);
    if (pl.onGround && !pl.dashing && spd > 80) {
      this.stepT -= dt * spd / 300;
      if (this.stepT <= 0) { this.stepT = 0.3; this.audio.footstep(Math.min(1, spd / 600)); this.juice.footDust(pl.cx, pl.y + pl.h); }
    } else this.stepT = 0.06;
    // run dust on a sharp turn (plan B2)
    const md = this.input.moveDir;
    if (md !== 0) {
      if (pl.onGround && md === -this.prevMove && spd > 120) this.juice.turnDust(pl.cx, pl.y + pl.h, md);
      this.prevMove = md;
    }

    // the shot button drives the buster's charge beam, or the selected boss weapon
    const sctx = { player: this.player, world: this.world, juice: this.juice, audio: this.audio, view };
    const latch = this.mechLatch;
    if (this.player.ride || (fl && fl.stage === 'takeoff')) { /* the buttons work the robot; nothing charges on the way up */ } else if (latch?.beam || latch?.radial) {
      // a button still held from the ride must be pressed again before it charges anything
      const b = this.input.beamHeld, r = this.input.radialHeld;
      this.input.beamHeld = b && !latch.beam; this.input.radialHeld = r && !latch.radial;
      this.skills.update(dt, this.input, sctx);
      this.input.beamHeld = b; this.input.radialHeld = r;
    } else if (this.arsenal.isBuster) this.skills.update(dt, this.input, sctx);
    else {
      const held = this.input.beamHeld; this.input.beamHeld = false;
      this.skills.update(dt, this.input, sctx); // the radial stays on its own button
      this.input.beamHeld = held;
      this.arsenal.update(dt, held, sctx);
    }
    // the charge tone rises with the beam and locks onto a pitch at Max Power (plan B7)
    const sk = this.skills;
    if (sk.beamActive && sk.beamCharge >= GT.beamDeadzone) {
      const locked = sk.beamCharge >= GT.beamMaxHold - 0.01; // the full charge locks onto its pitch
      if (locked && !this.chargeLocked) this.audio.chargeLock();
      this.chargeLocked = locked;
      this.audio.setCharge((sk.beamCharge - GT.beamDeadzone) / (GT.beamMaxHold - GT.beamDeadzone), locked);
    } else { this.chargeLocked = false; this.audio.setCharge(-1); }
    // the burst says when it is full, like the shot does
    const burstFull = sk.radialActive && sk.radialCharge >= GT.radialMaxHold - 0.01;
    if (burstFull && !this.burstLocked) this.audio.chargeLock();
    this.burstLocked = burstFull;
    // charged beam band → trigger switches it reaches (LOS, blocked by walls)
    if (this.world.beamBlast) this._beamSwitches();
    // the session's first shot, and where (analytics: first_shot / S01 / p30)
    if (!this._firstShot && (this.world.beamBlast || this.world.projectiles.some((q) => q.from === 'player'))) { this._firstShot = true; this.an?.firstShot(this._anWhere().progress); }

    // a lesson may hold the WORLD while the hero stays free (the first charge, the first steps):
    // foes, shots, movers and the drain wait; nothing can touch the ball meanwhile
    const heldWorld = this.tut.holdWorld;
    if (!heldWorld) {
      this.world.update(dt);
      updateEnemies(this.world, dt, this.player);
      // enemy attacks are heard: a gun's first shot of a volley, a tank's lob, a charger's wind-up
      for (const e of this.world.enemies) {
        if (!e.alive) continue;
        if ((e.recoil || 0) > (e._rec || 0) + 0.5 && (e.type !== 'shooter' || e.child || e.burst === GT.turretBurst - 1)) { if (e.type === 'tank') this.audio.tankFire?.(); else this.audio.turretFire?.(); }
        e._rec = e.recoil || 0;
        if ((e.windup || 0) > 0 && !((e._wind || 0) > 0)) this.audio.chargerRev?.();
        e._wind = e.windup || 0;
      }
      if (this.introT <= 0) updateBoss(this.world, dt, this.player);
      updateMines(this.world, dt);
      if (this.world.flight) { updateFlight(this.world, this.player, this.world.flight, dt, view.w); this._flightEvents(); }
      this._foeEvents(); this._bossDoors(); this._flutterEvents(); this._ventIcon();
      this._foePhysics(dt);
      // the Diver's gust shoves a ball that is not dashing
      if (this.world.wind && !this.player.dashing && this.player.alive) this.player.x = clamp(this.player.x + this.world.wind.vx * dt, 24, this.world.w - 24 - this.player.w);
      if (this.world.rampage) { // half its health gone: it says so before it goes wild
        const r = this.world.rampage; this.world.rampage = null;
        this.juice.flashScreen('#ff5a4a', 0.45); this.juice.kick(7); this.juice.hitstop(0.12);
        this.juice.spawnLabel('volt.fx.rampage', r.x, r.y - 90, '#ff8a6a', 44);
        this.audio.bossIntro();
      }
      if (this.world.slam) { const sl = this.world.slam; this.world.slam = null; this.juice.kick(GT.shakeCap); this.juice.hitstop?.(0.05); this.juice.puff?.(HIT_FX, sl.x, sl.y - 20, 90, 0.4); this.audio.hit?.(); }
      if (this.world.bossChips && this.world.bossChips.length) { for (const f of this.world.bossChips.splice(0)) bossTakeHit(this.world, this.juice, this.audio, this.player, f, GT.bossRefundOther); } // blasts and shots that wore it down
    }
    updateRadial(this.world, this.juice);
    updateBeamBlast(this.world, dt);
    // mortar bursts → effects
    if (this.world.pulverised?.length) { // hostile shots a full charge destroyed
      for (const q of this.world.pulverised) { this.juice.pulverise(q.x, q.y, q.big); }
      this.audio.enemyHit?.();
      this.world.pulverised.length = 0;
    }
    if (this.world.impacts.length) { // an enemy shell bursting on a wall: a puff, sparks and a thud
      for (const b of this.world.impacts) { this.juice.puff(HIT_FX, b.x, b.y, b.big ? 90 : 46, 0.3); this.audio.shellImpact?.(b.big); if (b.big) this.juice.kick(3); }
      this.world.impacts.length = 0;
    }
    if (this.world.blasts.length) {
      for (const b of this.world.blasts) { this.juice.blast?.(b.x, b.y, b.r); this.audio.blast?.(); }
      this.world.blasts.length = 0;
    }

    // passive Volt decay (may push into debt; not clamped at 0)
    if (this.player.alive && !heldWorld && !this.player.ride) this.player.volt = Math.max(-GT.voltMax, this.player.volt - GT.voltDecayPerSec * dt);

    // while a lesson holds the world nothing can touch the ball (shielded for the contact pass only:
    // a standing invuln would make the renderer blink the ball through the whole lesson)
    const inv = this.player.invuln;
    if (heldWorld) this.player.invuln = 99;
    this._collide();
    if (heldWorld) this.player.invuln = inv;
    this.tut.postStep(); this.tips.postStep();

    // VOLT DEBT (feature #4): below 0 you run on borrowed power; a grace timer
    // counts down to flatline. Climb back to ≥0 (capsules) to reset it.
    const p = this.player;
    if (p.alive) {
      if (p.volt < 0) { p.debtTimer -= dt; if ((p.volt <= -GT.voltMax || p.debtTimer <= 0) && !this.useTank(true) && !this._reviveHere()) p.alive = false; }
      else p.debtTimer = GT.debtGrace;
    }
    // Debt is legible (plan A1): a heartbeat that quickens toward flatline (the red
    // vignette pulses with it in render.js), and under 25 % a low drone fades in.
    if (p.alive && p.volt < 0) {
      this.heartT -= dt;
      if (this.heartT <= 0) { const k = 1 - clamp(p.debtTimer / GT.debtGrace, 0, 1); this.heartT = 0.6 - k * 0.3; this.audio.heartbeat(k); }
    } else this.heartT = 0;
    const vf = p.volt / GT.voltMax;
    this.audio.setTension(p.alive && vf < 0.25 ? clamp((0.25 - vf) / 0.25, 0, 1) : 0);
    if (p.alive && vf < 0.25 && !this._wasLow) this.juice.say('low');
    this._wasLow = vf < 0.25;
    // the guardian just fell: the way out is open
    if (this._wasLocked && this.world.exit && !this.world.exitLocked) { this.juice.say('open'); this._openedAt = this.time; this.an?.gate('open'); }
    this._wasLocked = !!(this.world.exit && this.world.exitLocked);

    // OVERPOWERED (roadmap #20): overcharge >110% → a little faster, one-shot contact for TWO foes, no damage;
    // burns overDrain%/s until it drops below 100 % (or two kills spend it).
    if (p.alive) {
      if (!p.over && !p.ride && p.volt > GT.overEnter) { // (a capsule picked up aboard waits for the hop out)
        p.over = true; p.overKills = 0;
        this.juice.say('cranked');
        this.juice.flashScreen('#fff2a0', 0.5); this.juice.kick(GT.shakeBeamMax);
        this.audio.beamFire(true);
      }
      if (p.over) { p.volt = Math.max(p.volt - GT.overDrain * dt, -GT.voltMax); if (p.volt < GT.overExit) p.over = false; }
    }

    // checkpoint: remember the last ground touched (roadmap #3)
    // (never a Threshold slab or a mover: a respawn at 40 % would stand on nothing)
    // (and on a gentle stage never ground in a live foe's reach: the respawn there walked back into the foe — playtest-flaws, 33
    // deaths in a row beside Gap Run's gate guardian. The last safe ground stays the checkpoint until that foe is gone)
    if (p.alive && p.onGround && !p.ride && !inPassage(this.world, p.cx) && !(p._ground && (p._ground.minVolt || p._ground.move || p._ground.crumble || p._ground.spring))
      && !(this.world.level?.gentle && this._foeNear(p.cx, p.cy))) this.cp = { x: p.x, y: p.y };

    this.juice.update(dt);

    this._bsides();
    this._wallNets(FIXED);
    if (this.world.hook || this.world.critter || this.world.snatch || this.world.drops?.length) stepHooks(this, FIXED, this._hooksSeen);
    if (!this.player.alive) { this._die(); return; }
    if (this.world.boss && this.world.boss.dead) { this.bossDeathT = GT.bossDeathTime; this.player.invuln = 99; this.ui.hideBoss(); return; }
    // the way out: once the guardian is down, coming near the dynamo (or into it) starts the extraction
    const near = inReach(this.world, this.player);
    this._nearT = near ? (this._nearT || 0) + dt : 0;
    const settled = this.time - (this._openedAt ?? -99) >= EXTRACT.afterKill; // the kill shot has played out
    if (near && settled && (this._nearT >= EXTRACT.delay || aabbOverlap(this.player.box, this.world.exit))) { this._beginExtraction(); return; }
    // sealed by its guardian, the gate is a shut door (world.sealedGate): bumped, it answers (a knock and a spark), once in a while
    const gate = this.world.sealedGate(), pb = this.player;
    if (gate && aabbOverlap({ x: pb.x - 3, y: pb.y, w: pb.w + 6, h: pb.h }, gate)) {
      if (this.time - (this._lockKnock ?? -9) > 1.2) { this._lockKnock = this.time; this.juice.kick(2); this.audio.fizz?.(); this.juice.switchSpark?.(pb.cx > gate.x ? gate.x + gate.w : gate.x, pb.cy); }
      this.an?.gate('knock');
    }
    // the ball beyond a live guardian (between it and its gate): the curtain should make this impossible — measured, not assumed
    if (gate && this.world.enemies.some((e) => e.guardian && e.alive && e.type !== 'flutter' && pb.x > e.x + e.w + 8 && Math.abs(pb.cy - (e.y + e.h / 2)) < 300)) this.an?.gate('past');
    if (this.world.level?.towers) { this._climbRooms(dt); this._summits(); }
    if (this.world.level?.marks) this._marks();
    this._switchHelp(dt);
    this._fieldFuses(dt);
    this._voltFuses(dt);
    this._plugHelp(dt);
    this._gateRoll(dt);
    this._hud();
    this._skills();
  }

  /**
   * THE CURTAIN'S SOFT BOUNCE (0.9.0 report, action 1): a ball pressed against a guardian's lightning curtain is pushed back off
   * it with a crackle — no damage — so it stands facing the guardian, a shot away.
   */
  _curtainBounce() {
    const p = this.player, w = this.world;
    if (!p.alive || p.ride) return;
    for (const c of w.curtains()) {
      if (p.y + p.h <= c.y || p.y >= c.y + c.h) continue;
      if (p.x + p.w < c.x - 2 || p.x > c.x + c.w + 2) continue;
      const side = p.cx < c.x + c.w / 2 ? -1 : 1;
      p.vx = side * 300; if (!p.onGround) p.vy = Math.min(p.vy, -120); p.dashing = false;
      p.facing = -side; // (turned to the guardian behind it)
      if (this.time - this._lastCurtain > 0.5) {
        this._lastCurtain = this.time;
        this.juice.switchSpark?.(c.x + c.w / 2, p.cy); this.juice.kick(2); this.audio.fizz?.();
        this.an?.gate('curtain');
        // (a bump counts once per try: holding into the curtain bounces the ball off it every half second)
        if (this.time - this._lastBump > GATE_ROLL.gap) { this._lastBump = this.time; if (++this._curtainBumps === GATE_ROLL.bumps) this._rollGuardian(c, side); }
      }
    }
  }

  /**
   * THE GUARDIAN STEPS UP (0.9.1 report, action F: 59 players still ended on Spark's gate floor). A ball that has bounced off the
   * curtain GATE_ROLL.bumps times has not found the shot: the tank rolls one step toward it, the curtain with it, and the
   * charged-shot icon over it flares, so the tank fills the view right where the shot goes.
   */
  _rollGuardian(c, side) {
    const w = this.world, e = w.enemies.find((q) => q.alive && q.curtain);
    if (!e || this._roll) return;
    this._roll = { e, to: e.x + side * GATE_ROLL.step, hint: w.chargeHints?.find((h) => h.bounce) };
    if (this._roll.hint) this._roll.hint.flareT = GATE_ROLL.flare;
    this.juice.kick(3);
  }

  _gateRoll(dt) {
    const r = this._roll;
    if (!r) return;
    if (r.hint && r.hint.flareT > 0) r.hint.flareT = Math.max(0, r.hint.flareT - dt);
    if (!r.e.alive || r.done) return;
    const d = r.to - r.e.x, s = Math.sign(d) * Math.min(Math.abs(d), GATE_ROLL.speed * dt);
    r.e.x += s; if (r.hint) r.hint.x += s;
    if (Math.abs(r.to - r.e.x) < 0.5) { r.e.x = r.to; r.done = true; }
  }

  /**
   * A SEALED SWITCH'S HELP (0.9.1 report, action E: a third of the players who reached Gap Run's vault stood 30 s at it). On the first
   * stages a burst switch the ball has spent ROOM_HELP seconds near without lighting starts to beat through its wall: a wide ring and
   * the discharge's own button over it (render.js drawSwitches), so the idea — the discharge goes through walls — is shown, not guessed.
   */
  _switchHelp(dt) {
    const w = this.world, p = this.player;
    if (!w.level?.gentle || !p.alive) return;
    for (const sw of w.switches) {
      if (!sw.burst || sw.on || sw.help) continue;
      if (Math.abs(p.cx - sw.x) < 380 && Math.abs(p.cy - sw.y) < 280) sw.nearT = (sw.nearT || 0) + dt;
      if (sw.nearT >= (sw.helpAfter ?? ROOM_HELP)) { sw.help = true; this.juice.switchSpark(sw.x, sw.y); this.audio.switchOn?.(); }
    }
    // ...and a switch with `auto` (firstHour.js: Generator Yard's door) is thrown by the storm itself that many seconds after its
    // help came, for a ball that is still standing there: a bolt out of the sky into the switch. Nobody is left at a door for good.
    for (const sw of w.switches) {
      if (!sw.auto || sw.on || !sw.help) continue;
      if (Math.abs(p.cx - sw.x) < 380 && Math.abs(p.cy - sw.y) < 280) sw.nearT += dt;
      if (sw.nearT < (sw.helpAfter ?? ROOM_HELP) + sw.auto) continue;
      w.triggerSwitch(sw);
      this.juice.strike?.(sw.x, sw.y); this.juice.switchSpark(sw.x, sw.y); this.juice.kick(4); this.audio.strike?.();
      this.an?.stuckWall?.(this._anWhere().progress);
    }
  }

  /**
   * A CHARGED FIELD SHORTS OUT (firstHour.js: no obstacle is a wall): a field with `fuse` counts the seconds the ball stands before
   * it, on its near side and within a short run of it, without having crossed. At `fuse` it dies with a crackle and is gone for the
   * attempt. A dash through it at any time is still the way everyone else takes.
   */
  _fieldFuses(dt) {
    const w = this.world, p = this.player;
    if (!w.zaps?.length || !p.alive) return;
    if (!w.zaps.some((z) => z.fuse)) return;
    for (const z of w.zaps) {
      if (!z.fuse || z.dead) continue;
      if (p.cx > z.x + z.w) { z.fuse = 0; continue; } // crossed: it stays for good
      if (z.x - (p.x + p.w) < 420 && Math.abs(z.y + z.h - (p.y + p.h)) < 200) z.waitT = (z.waitT || 0) + dt;
      if ((z.waitT || 0) < z.fuse) continue;
      z.dead = true;
      this.juice.switchSpark(z.x + z.w / 2, z.y + z.h / 2); this.juice.kick(3); this.audio.fizz?.();
      this.an?.stuckWall?.(this._anWhere().progress);
    }
    if (w.zaps.some((z) => z.dead)) w.zaps = w.zaps.filter((z) => !z.dead);
  }

  /** A VOLT BAR WITH A FUSE GIVES WAY (secondAct.js, Threshold's twist: the surge wall that stops a charged ball, the gold floor
   *  whose way on is down): while the ball waits near it with the bar still lit, its `fuse` burns; at the end it blows for good, as
   *  Gap Run's fields do. Past it (to its right, or dropped under it) the fuse is off. */
  _voltFuses(dt) {
    const w = this.world, p = this.player;
    if (!p.alive || !w.level?.voltFuses) return;
    for (const q of w.platforms) {
      if (!q.fuse || !q.minVolt || q.blown) continue;
      // past it (beyond it, or dropped under it — under the bar itself, not in some pit on the way to it): it stays as it is
      if (p.cx > q.x + q.w + 20 || (p.y > q.y + q.h + 10 && p.cx > q.x - 20)) { q.fuse = 0; continue; }
      const gap = Math.max(q.x - (p.x + p.w), p.x - (q.x + q.w), 0);
      if (!q.off && gap < 420 && p.y + p.h > q.y - 300 && p.y + p.h < q.y + q.h + 60) q.waitT = (q.waitT || 0) + dt;
      if ((q.waitT || 0) < q.fuse) continue;
      q.blown = true; q.minVolt = 999; q.off = true;
      this.juice.switchSpark(q.x + q.w / 2, q.y + Math.min(q.h, 60) / 2); this.juice.kick(3); this.audio.fizz?.();
      this.an?.stuckWall?.(this._anWhere().progress);
    }
  }

  /** A CRYSTAL ACROSS THE WAY GIVES (the same rule: firstHour.js, Spark's first shot): a plug with `auto` counts the seconds the
   *  ball stands before it; at `auto` a bolt out of the sky shatters it. A shot at any time is the way everyone else takes. */
  _plugHelp(dt) {
    const w = this.world, p = this.player;
    if (!p.alive) return;
    for (const b of w.breakables) {
      if (!b.auto || !b.alive) continue;
      if (b.x - (p.x + p.w) < 360 && b.x > p.x && Math.abs(b.y + b.h - (p.y + p.h)) < 220) b.waitT = (b.waitT || 0) + dt;
      if ((b.waitT || 0) < b.auto) continue;
      w.damageBreakable(b, 1e6, 'storm');
      this.juice.strike?.(b.x + b.w / 2, b.y + b.h / 2); this.juice.flashScreen?.('#cfe6ff', 0.14); this.juice.kick(5); this.audio.strike?.();
      this.an?.stuckWall?.(this._anWhere().progress);
    }
    // ...and a gate's guardian with `patience` (Spark's tank, Generator Yard's turret): the seconds the ball stands before it
    // without having hurt it. Every hit that lands starts the count again: the bolt is only for a player who never found the shot
    for (const e of w.enemies) {
      if (!e.patience || !e.alive) continue;
      if (e.hp < (e.seenHp ?? e.maxHp)) { e.waitT = 0; e.seenHp = e.hp; }
      if (Math.abs(e.x + e.w / 2 - p.cx) < 560 && Math.abs(e.y + e.h - (p.y + p.h)) < 220) e.waitT = (e.waitT || 0) + dt;
      if ((e.waitT || 0) < e.patience) continue;
      e.patience = 0;
      w.damageEnemy(e, 1e6, 'max');
      this.juice.strike?.(e.x + e.w / 2, e.y + e.h / 2); this.juice.flashScreen?.('#cfe6ff', 0.14); this.juice.kick(5); this.audio.strike?.();
      this.an?.stuckWall?.(this._anWhere().progress);
    }
  }

  /** The Storm Flutter's news this step (flutter.js queues it on world.flutterEv): the fight's beats, its hits, its strikes. */
  /** The Gunner on the floor (its vent, or stuck after its slam): the full-charge icon over it says this is the moment. */
  _ventIcon() {
    const h = this._ventHint, b = this.world.boss;
    if (!h) return;
    h.hidden = !(b && b.alive && b.state === 'grounded');
    if (!h.hidden) { h.x = b.x + b.w / 2; h.y = b.y - 70; }
  }

  _flutterEvents() {
    const w = this.world, f = this._flutter;
    if (!f) return;
    const h = this._flutterHint;
    if (h) { const at = flutterHint(f); h.hidden = !at; if (at) { h.x = at.x; h.y = at.y; } }
    if (!w.flutterEv?.length) return;
    const p = this.player;
    for (const ev of w.flutterEv.splice(0)) {
      if (ev.kind === 'enter') {
        // it comes down out of the storm: its name across the field, the fight's music
        this.ui.banner?.('volt.boss.6.name', 2600);
        this.audio.bossIntro?.(); this.juice.kick(5); this.audio.music('boss');
        this.an?.mini('enter');
      } else if (ev.kind === 'point') {
        this.juice.flashScreen('#bdf1ff', 0.4); this.juice.kick(7); this.juice.hitstop(0.1); this.audio.chargeLock?.();
        this.juice.puff(HIT_FX, ev.x, ev.y, 110, 0.4);
        // the point knocks two capsules out of it, and they fly to the ball (0.9.1 report, action D: the fight drained the bar)
        for (let i = 0; i < 2; i++) w.dropCapsule(ev.x + (i ? 24 : -24), ev.y - 20, false).homeT = 0.45 + i * 0.12;
        this.an?.mini(`p${ev.left}`);
      } else if (ev.kind === 'won') {
        // beaten: a burst of capsules flies to the ball, and it is off over the gate
        this.juice.flashScreen('#fff2a0', 0.6); this.juice.kick(9); this.juice.hitstop(0.14);
        for (let i = 0; i < 6; i++) w.dropCapsule(ev.x + (i - 2.5) * 30, ev.y - 30 - (i % 2) * 24, false).homeT = 0.35 + i * 0.07;
        w.dropCapsule(ev.x, ev.y - 70, true).homeT = 0.9;
        this.audio.capsule(true, 6); this.audio.music('run'); this.host.onHappy?.();
        this.an?.mini('won');
      } else if (ev.kind === 'strike') {
        if (p.hit(ev.dmg, 'enemy')) { this.juice.hit(p.cx, p.cy); this.audio.hit(); this.stats.hits++; this.ui.hurt(); }
      } else if (ev.kind === 'bolt') { this.juice.kick(3); this.audio.strike?.(); }
      else if (ev.kind === 'feathers') this.audio.turretFire?.();
      else if (ev.kind === 'rest' && ev.x != null) { w.dropCapsule(ev.x, ev.y - 26, false).homeT = 0.7; this.juice.kick(2); } // its landing shakes one loose
      else if (ev.kind === 'dive') this.audio.dash?.();
    }
  }

  /**
   * A CLIMB'S ROOMS (towers.js): which room the ball is in (analytics: room / S04 / r2), and each room's HELP once the ball has spent
   * ROOM_HELP seconds of play in it without getting out (0.9.0 report, action 4): a conduit's lift powers itself, a ferry's spikes go dark.
   */
  _climbRooms(dt) {
    const w = this.world, p = this.player;
    let at = null;
    for (const t of w.level.towers) {
      if (!t.rooms || p.cx < t.x + 120 || p.cx > t.x + t.w - 160) continue;
      const v = t.floorY - (p.y + p.h);
      const i = t.rooms.findIndex((r) => v >= r.v0 - 4 && v < r.v1 - 4);
      if (i >= 0) { at = { t, i, r: t.rooms[i] }; break; }
    }
    if (!at) { this._room = null; return; }
    if (!this._room || this._room.r !== at.r) { this._room = { r: at.r, t: 0 }; this.an?.room(at.i + 1); }
    if (!p.alive || this._helped.has(at.r.rid) || !at.r.help) return;
    this._room.t += dt;
    if (this._room.t < ROOM_HELP) return;
    this._helped.add(at.r.rid);
    const hp = at.r.help;
    if (hp.power) {
      w.powered[hp.power] = true;
      for (const s of w.switches) if (s.power === hp.power && !s.on) { s.on = true; s.onAt = w.time; this.juice.switchSpark(s.x, s.y); }
    }
    if (hp.traps) for (const tr of w.traps) if (tr.room === at.r.rid) { tr.period = 0; tr.armed = false; tr.dark = true; }
    this.audio.switchOn?.(); this.juice.kick(3);
  }

  /**
   * THE SUMMIT'S WAY OUT (towers.js SUMMIT_DOOR; 0.9.2 report, action A). Once the ball stands in a summit, the shutter slides over
   * the hatch it came up through (and the fan's column under it stops at the shutter), so holding right can no longer drop it back
   * into the room below; a ball back below the summit (a life respawned lower down) finds it open again. The B-side door lights up
   * when the ball comes near it. Analytics: `room / S04 / out` when the ball leaves the tower by the summit (the doorway or the
   * lip), `round` by the way round, `fallback` the first time a ball drops back down the summit's hatch (the shutter should make
   * that impossible: it is the proof).
   */
  _summits() {
    const w = this.world, p = this.player, st = this._sumSt || (this._sumSt = {});
    if (w.bsideOn) return;
    for (const t of w.level.towers) {
      const farX = t.x + 160 + 600, sy = t.summitY, s = st[t.id] || (st[t.id] = { up: false, side: 0 });
      if (sy == null) continue;
      const inRooms = p.cx > t.x + 160 && p.cx < farX, feet = p.y + p.h;
      const d = t.shutter && w.doors.find((q) => q.id === t.shutter);
      if (p.alive && inRooms && feet <= sy - 2) {
        s.up = true;
        if (d && d.open) {
          d.open = false; d._openAt = undefined;
          for (const u of w.updrafts || []) if (u._y == null && u.x < d.x + d.w && u.x + u.w > d.x && u.y < d.y && u.y + u.h > d.y) { u._y = u.y; u._h = u.h; u.h = u.y + u.h - (d.y + d.h); u.y = d.y + d.h; }
          this.juice.kick(3); this.audio.blast?.();
        }
      } else if (p.cx > t.x && p.cx < farX && p.y > sy + 24) {
        if (s.up && p.alive && inRooms) this.an?.room('fallback');
        s.up = false;
        if (d && !d.open) {
          d.open = true;
          for (const u of w.updrafts || []) if (u._y != null) { u.y = u._y; u.h = u._h; u._y = u._h = null; }
        }
      }
      // leaving the tower: inside its rooms one step, outside its far wall the next
      const side = inRooms ? 1 : p.cx > farX + 40 && p.cx < t.x + t.w + 240 ? 2 : 0;
      if (s.side === 1 && side === 2) this.an?.room(feet <= sy + 30 ? 'out' : 'round');
      if (side) s.side = side;
      for (const wp of w.warps || []) if (wp.secret && !wp.lit && wp.tower === t.id && Math.hypot(p.cx - (wp.x + wp.w / 2), p.cy - (wp.y - wp.h / 2)) < 280) { wp.lit = w.time; this.audio.switchOn?.(); }
    }
  }

  /** Markers along a stage (level.marks: the beats of the three stages before the Gunner): the first time the ball passes one,
   *  `room / S02 / y1` and its time. */
  _marks() {
    const p = this.player;
    for (const m of this.world.level.marks) if (p.alive && p.cx >= m.x && !this.world.bsideOn) this.an?.mark(m.id);
  }

  _beamSwitches() {
    const b = this.world.beamBlast, rects = beamRects(b);
    for (const sw of this.world.switches) if (!sw.on && rects.some((r) => aabbOverlap({ x: sw.x - 12, y: sw.y - 12, w: 24, h: 24 }, r))) { this.world.triggerSwitch(sw); this.juice.switchSpark(sw.x, sw.y); this.audio.switchOn?.(); }
  }

  /**
   * THE B-SIDE ROOMS (bsides.js). Walk into a summit door and you stand at the start of a room that lies to the right of the
   * stage, at full Volt. Any hit, or no Volt left, and you are back at the door (the stage's hit count is not touched); the golden
   * core at the far end is kept for good and sends you back with it.
   */
  _bsides() {
    const w = this.world, p = this.player;
    if (!w.warps || !w.warps.length) return;
    if (!this.bside) {
      if (!p.alive || p.ride || !p.onGround || this.extraction) return;
      for (const d of w.warps) {
        const on = aabbOverlap(p.box, { x: d.x - 6, y: d.y - d.h, w: d.w + 12, h: d.h });
        if (d.locked && Math.abs(p.cx - (d.x + d.w / 2)) < 140 && Math.abs(p.y + p.h - d.y) < 60 && !(this._lockSaidT > this.time)) {
          this._lockSaidT = this.time + 4; this.ui.banner?.('volt.bside.locked', 3000); // "clear this stage to open"
        }
        if (!on) { if (d._hold) d._hold = false; continue; } // (a door that has just sent you back waits until you have stepped away)
        if (d._hold || d.sealed || d.locked) continue;
        const r = w.bsides.find((b) => b.id === d.to);
        if (r) { this._enterBSide(d, r); return; }
      }
      return;
    }
    const b = this.bside;
    // THE WAY BACK (0.7.5 report): the door at the room's entry walks you out, no hit needed (the stage's hit count is untouched)
    const r = w.bsides.find((o) => o.id === b.id), back = r && r.back;
    if (back) {
      const atBack = p.alive && aabbOverlap(p.box, { x: back.x, y: back.y - back.h, w: back.w, h: back.h });
      if (!atBack) b.backReady = true;
      else if (b.backReady && p.onGround) { this._leaveBSide(false, true); return; }
    }
    for (const c of w.cores) {
      if (c.taken || c.bside !== b.id || !aabbOverlap(p.box, { x: c.x - 24, y: c.y - 24, w: 48, h: 48 })) continue;
      c.taken = true; this.cores.add(c.stage); this.host.cores?.save?.(c.stage);
      this.juice.kick(7); this.juice.flashScreen('#ffd23a', 0.6); this.juice.say('core'); this.audio.capsule?.(true, 12); this.audio.extractCharge?.();
      this._leaveBSide(true);
      return;
    }
    if (this.stats.hits > b.hits0 || !p.alive || p.volt <= 0) this._leaveBSide(false);
  }

  /**
   * THE WALL-JUMP SAFETY NET (0.7.5 report, actions 1b and 3: 145 of Spark's 217 stuck players were stuck in its chimney). On a
   * gentle stage, NET_AFTER seconds of play at the foot of a wall-jump climb without topping it and a spring pad rises out of the
   * floor there, "boing", the lessons' arrow bobbing over it. It springs the ball to the top, and it stays for the attempt.
   */
  _wallNets(dt) {
    const w = this.world, p = this.player;
    if (!w.nets || !w.nets.length) return;
    const feet = p.y + p.h;
    for (const n of w.nets) {
      if (n.done || !(w.level?.gentle || n.always)) continue; // (`always`: a net on a stage that is not gentle — Threshold's cliff)
      const by = p.cx > n.x - 140 && p.cx < n.x + n.w + 160;
      if (by && feet < n.top + 6 && p.onGround) { n.done = true; continue; } // they topped it: no net here this attempt (standing up there: a jump off a stone nearby that only arcs as high is not a climb)
      if (p.alive && !p.ride && by && feet > n.top + 40 && feet <= n.y + 4) n.t += dt;
      if (n.t >= (n.after ?? NET_AFTER)) this._raiseNet(n); // (a climb's chimney: ROOM_HELP)
    }
  }

  _raiseNet(n) {
    const w = this.world, p = this.player;
    n.done = true;
    const vy = Math.sqrt(2 * GT.gravity * (n.y - n.top + 70)); // the climb's height and a bit: a double jump still follows
    const pad = { x: n.x + n.w / 2 - 34, y: n.y - 12, w: 68, h: 12, wall: false, bound: false, spring: Math.round(vy), net: true, rose: this.time };
    n.pad = pad; w.platforms.push(pad);
    // a ball standing where it rises is lifted onto it (and springs at once)
    if (p.x + p.w > pad.x && p.x < pad.x + pad.w && p.y + p.h > pad.y - 2 && p.y + p.h <= n.y + 4) { p.y = pad.y - p.h; p.vy = 0; }
    this.juice.kick?.(3); this.juice.puff?.(['rig/bomb-blast'], pad.x + pad.w / 2, pad.y, 60, 0.3); this.audio.spring?.();
    this.an?.stuckWall(this._anWhere().progress);
  }

  /** True once the golden core of the room behind door `d` is won (saved for good: cores.ts). */
  _bsideWon(d) {
    const core = (this.world.cores || []).find((c) => c.bside === d.to);
    return !!core && this.cores.has(core.stage);
  }

  _enterBSide(d, r) {
    const w = this.world, p = this.player;
    this.bside = { id: r.id, door: d, hits0: this.stats.hits };
    w.resetBSide(r.id); w.bsideOn = r.id;
    p.x = r.enter.x - p.w / 2; p.y = r.enter.y - p.h + 42; p.vx = p.vy = 0; p.onGround = false; p.dashing = false;
    p.volt = GT.voltMax; p.over = false; p.invuln = 0.6;
    this._resetSkills(); this.cp = { x: p.x, y: p.y }; this._cam = null;
    this.juice.flashScreen('#ffd23a', 0.45); this.juice.say('bside'); this.juice.kick(4); this.audio.dash?.();
    this.an?.bside('enter');
    this.ui.banner?.('volt.bside.nohit', 5000); // the "No-hit challenge!" label, 5 s, on every entry (roadmap #12)
  }

  _leaveBSide(won, walked = false) {
    const w = this.world, p = this.player, b = this.bside, d = b.door;
    this.stats.hits = b.hits0; // a B-side never counts against the stage's untouched medal
    this.bside = null; w.bsideOn = null;
    d._hold = true;
    this.an?.bside(won ? 'won' : walked ? 'back' : 'out');
    this.ui.banner?.(null);
    // cleared: the door shuts behind you for good (owner, 3 Dec 2026: thrown out after the core, the open door stood right there)
    if (won) d.sealed = true;
    p.alive = true; p.x = d.x - p.w - 24; p.y = d.y - p.h; p.vx = p.vy = 0; p.dashing = false; p.onGround = false;
    p.volt = Math.max(p.volt, won ? 100 : 70); p.invuln = 1;
    this._resetSkills(); w.projectiles = w.projectiles.filter((q) => q.from === 'player'); this.cp = { x: p.x, y: p.y }; this._cam = null;
    if (!won && !walked) { this.juice.flashScreen('#ff5a4a', 0.4); this.juice.say('nohit'); this.audio.hit?.(); }
    else if (walked) this.audio.dash?.();
  }

  /** MegaMan boss doors: open as the hero walks up; the entry one slams shut behind him while the room's foe lives. */
  _bossDoors() {
    const w = this.world, p = this.player;
    for (const d of w.doors) {
      if (!d.auto) continue;
      if (d.lockOn) {
        const foe = w.enemies.find((e) => e.id === d.lockOn), on = !!(foe && foe.alive);
        if (on && !d.locked && p.cx > d.x + d.w + 150) { d.locked = true; d.open = false; d._openAt = undefined; this.juice.kick(7); this.audio.blast?.(); this.juice.say('boom'); }
        if (!on && d.locked) d.locked = false;
      }
      if (d.locked) continue;
      const near = p.alive && Math.abs(p.cx - (d.x + d.w / 2)) < 130 && p.cy > d.y - 20 && p.cy < d.y + d.h + 60;
      if (near && !d.open) { d.open = true; this.audio.switchOn?.(); }
      else if (!near && d.open) { d.open = false; d._openAt = undefined; }
    }
  }

  /** What the later foes ask of the engine: swarm bites, bombs bursting, the foreman waking, a door giving way. */
  _foeEvents() {
    const w = this.world, p = this.player;
    // (a bite is a share of swarmDrain: the first hour's bugs nibble — enemies.js updateSwarm, firstHour.js)
    for (; w.swarmBites > 1e-6; w.swarmBites -= Math.min(1, w.swarmBites)) { // a tick of drain, not a knock: a dash or the robot's shell shrugs it off
      if (!p.alive || p.ride || p.over || p.dashing) continue;
      if (w.swarmBites < 1 && p.volt <= NIBBLE_FLOOR) continue; // a nibble never takes the last of the bar: those bugs are a lesson, not a death
      p.volt = Math.max(-GT.voltMax, p.volt - GT.swarmDrain * Math.min(1, w.swarmBites)); p.hitFlash = 0.7;
      this.stats.hits++; this.ui.hurt(); this.juice.wallSpark(p.cx, p.cy, 6); this.audio.hit();
    }
    for (const b of w.bombs.splice(0)) {
      this.juice.puff(['rig/bomb-blast'], b.x, b.y - 20, 130, 0.35); this.juice.kick(3); this.audio.shellImpact?.(true);
      if (p.alive && Math.hypot(p.cx - b.x, p.cy - b.y) < GT.bombRadius && p.hit(GT.bombDrain, 'enemy')) { this.juice.hit(p.cx, p.cy); this.audio.hit(); this.stats.hits++; this.ui.hurt(); }
    }
    for (const b of (w.booms || []).splice(0)) this._boom(b);
    for (const e of (w.bites || []).splice(0)) {
      if (p.alive && !p.over && p.hit(GT.mimicDrain, 'enemy')) { this.stats.hits++; this.ui.hurt(); this.juice.hit(p.cx, p.cy); this.audio.hit(); p.vx = Math.sign(p.cx - (e.x + e.w / 2) || 1) * 200; p.vy = -200; }
    }
    for (const e of w.enemies) if (e.shower) { // a popped capacitor lets all its charge go
      e.shower = false;
      for (let i = 0; i < 5; i++) w.dropCapsule(e.x + e.w / 2 + (i - 2) * 34, e.y + e.h / 2 - (i % 2) * 24, i === 2).homeT = 0.5 + i * 0.1;
      this.juice.flashScreen('#aef2ff', 0.2);
    }
    if (w.bruteWoke) { w.bruteWoke = null; this.audio.bossIntro(); this.juice.kick(5); }
    if (w.opened) { const d = w.opened; w.opened = null; this.juice.kick(4); this.juice.switchSpark(d.x + d.w / 2, d.y + d.h / 2); this.audio.switchOn?.(); }
  }

  /** A fuse runner going off: the ball, every foe around it and any crystal feel it. */
  _boom(b) {
    const w = this.world, p = this.player, R = b.r || GT.runnerBlast;
    this.juice.puff(['rig/bomb-blast'], b.x, b.y - 10, R * 1.5, 0.4); this.juice.kick(b.r ? 8 : 5); if (b.r) this.juice.blast?.(b.x, b.y, R); this.audio.shellImpact?.(true);
    if (p.alive && Math.hypot(p.cx - b.x, p.cy - b.y) < R && p.hit(GT.runnerDrain, 'enemy')) { this.juice.hit(p.cx, p.cy); this.audio.hit(); this.stats.hits++; this.ui.hurt(); }
    for (const o of w.enemies) if (o !== b.by && o.alive && Math.hypot(o.x + o.w / 2 - b.x, o.y + o.h / 2 - b.y) < R + o.w / 2) w.damageEnemy(o, b.dmg || 60, b.kind || 'strike', b.x);
    for (const k of w.breakables) if (k.alive && !k.steel && Math.hypot(k.x + k.w / 2 - b.x, k.y + k.h / 2 - b.y) < R + k.w) w.damageBreakable(k, 800);
  }

  /** What the airship stage asks of the engine: boarding, the fortress, lasers landing, the bail-out and the crash. */
  _flightEvents() {
    const w = this.world, p = this.player, f = w.flight;
    if (w.boarded) { w.boarded = false; this.audio.mechBoard?.(); this.audio.dash(); this.juice.kick(4); this.juice.flashScreen('#aef2ff', 0.2); this._resetSkills(); this.flightStage = 'cruise'; }
    if (w.fortressArrived) {
      w.fortressArrived = false; this.flightStage = 'boss';
      this.ui.showBossIntro(w.level.id); this.audio.bossIntro(); this.audio.music('boss'); this.juice.kick(6); this.fortIntroT = 2.2;
    }
    if (this.fortIntroT > 0 && (this.fortIntroT -= 1 / 120) <= 0) this.ui.hideBossIntro();
    if (w.laserHit) {
      const l = w.laserHit; w.laserHit = null;
      if (p.hit(l.dmg, 'hazard')) { this.stats.hits++; this.ui.hurt(); this.juice.hit(p.cx, p.cy); this.audio.hit(); }
    }
    if (w.bailed) {
      w.bailed = false; this.flightStage = null;
      this.ui.hideBoss(); this.audio.music('run'); this.audio.beamFire(true);
      this.juice.flashScreen('#fff2a0', 0.6); this.juice.kick(GT.shakeCap); this.juice.say('bye'); this._resetSkills();
      for (let i = 0; i < 9; i++) this.juice.explode(f.fall.x + Math.random() * 320, f.fall.y + Math.random() * 200);
      // the follow camera takes over from where the flight's own stood, and eases to the ball
      const v = this._view; if (v) this._cam = { t: this.time, fx: p.cx, fy: p.cy, sx: v.camX + v.w / 2, sy: v.camY + v.h * 0.5 };
    }
    for (const c of w.crashes.splice(0)) {
      for (let i = 0; i < (c.big ? 12 : 5); i++) this.juice.explode(c.x + (Math.random() - 0.5) * (c.big ? 300 : 90), c.y - Math.random() * (c.big ? 130 : 50));
      this.juice.puff(['rig/bomb-blast'], c.x, c.y - 30, c.big ? 380 : 150, 0.6); this.juice.kick(c.big ? GT.shakeCap : 6); this.audio.shellImpact?.(true); this.audio.shatter();
    }
    // the fortress shedding bits as it takes hits
    if (f.stage === 'boss' && f.fort?.alive && f.fort.hp < f.fort.maxHp * 0.5 && Math.random() < 0.05) this.juice.explode(f.fort.x + Math.random() * f.fort.w, f.fort.y + Math.random() * f.fort.h);
  }

  /** What a foe does to the ball's position: the magnet's pull and the spider's leash. A dash beats both. */
  _foePhysics(dt) {
    const w = this.world, p = this.player;
    const pull = w.pull || 0; w.pull = 0;
    if (pull && p.alive && !p.dashing && !p.ride) p.x = clamp(p.x + pull * dt, 0, w.w - p.w);
    const t = w.tether;
    if (!t) return;
    t.t -= dt;
    if (!t.foe.alive || !p.alive || p.dashing || p.ride || t.t <= 0) {
      w.tether = null;
      if (p.alive) { this.juice.wallSpark(p.cx, p.cy, 8); this.audio.switchOn?.(); }
      return;
    }
    const ax = t.foe.x + t.foe.w / 2, dx = p.cx - ax;
    t.len = Math.max(GT.tetherLen * 0.7, t.len - dt * 26); // the leash reels in
    if (Math.abs(dx) > t.len) { p.x = ax + Math.sign(dx) * t.len - p.w / 2; if (Math.sign(p.vx) === Math.sign(dx)) p.vx = 0; }
  }

  _collide() {
    const p = this.player, w = this.world;

    // enemy + boss projectiles vs player
    for (let i = w.projectiles.length - 1; i >= 0; i--) {
      const pr = w.projectiles[i];
      if (pr.from === 'player') continue;
      if (aabbOverlap({ x: pr.x - pr.r, y: pr.y - pr.r, w: pr.r * 2, h: pr.r * 2 }, p.box)) {
        if (pr.leash && !p.dashing && !p.ride && !p.over && pr.leash.alive) this.world.tether = { foe: pr.leash, t: GT.tetherTime, len: Math.max(GT.tetherLen, Math.abs(p.cx - (pr.leash.x + pr.leash.w / 2))) };
        if (p.hit(pr.dmg, 'enemy')) { this.juice.hit(p.cx, p.cy); this.audio.hit(); this.stats.hits++; this.ui.hurt(); }
        w.projectiles.splice(i, 1);
      }
    }
    // player projectiles vs switches (LOS taps)
    for (const pr of w.projectiles) {
      if (pr.from !== 'player') continue;
      for (const sw of w.switches) if (!sw.on && aabbOverlap({ x: pr.x - pr.r, y: pr.y - pr.r, w: pr.r * 2, h: pr.r * 2 }, { x: sw.x - 12, y: sw.y - 12, w: 24, h: 24 })) { w.triggerSwitch(sw); this.juice.switchSpark(sw.x, sw.y); this.audio.switchOn?.(); pr.life = 0; }
    }
    // capsule magnetism (plan B5): nearby capsules accelerate into the player
    const mR = GT.capsuleMagnetR, dt = 1 / 120;
    for (const c of w.capsules) {
      if (c.taken || c.snatch) continue; // (snatch: the Storm Flutter's, hooks.js)
      const dx = p.cx - c.x, dy = p.cy - c.y, d = Math.hypot(dx, dy);
      let homing = false;
      if (c.homeT != null) { c.homeT -= dt; homing = c.homeT <= 0; }
      if ((d < mR || homing) && d > 1) { c.mv = (c.mv || 0) + GT.capsuleMagnetAcc * dt; c.x += (dx / d) * c.mv * dt; c.y += (dy / d) * c.mv * dt; c.pulled = true; }
      else c.mv = 0;
    }
    // capsules
    for (const c of w.capsules) {
      if (!c.taken && !c.snatch && aabbOverlap(p.box, { x: c.x - c.w / 2, y: c.y - c.h / 2, w: c.w, h: c.h })) {
        c.taken = true;
        const gain = (c.big ? GT.capsuleBig : GT.capsuleSmall) * (c.mult || 1);
        // stages before OVERPOWERED is taught refuel to 100 % and no further (an overcharge already held is kept)
        // (`over` on a capsule: Threshold's cache before its guardian, where OVERPOWERED is first met — secondAct.js)
        if (w.level && w.level.noOvercharge && !c.over) p.volt = Math.min(p.volt + gain, Math.max(p.volt, GT.voltMax));
        else p.addVolt(gain);
        this.juice.capsule(c.x, c.y, c.big);
        if (c.big) this.juice.say('yum');
        this.capCombo = this.time - this.lastCapAt < GT.comboWindow ? this.capCombo + 1 : 0; this.lastCapAt = this.time;
        this.audio.capsule(c.big, this.capCombo); // the arpeggio climbs within the combo window (plan B7)
      }
    }
    // energy tanks: found once, carried (up to tankMax), saved at once
    for (const t of w.tanks) {
      if (t.taken || !aabbOverlap(p.box, { x: t.x - t.w / 2, y: t.y - t.h / 2, w: t.w, h: t.h })) continue;
      t.taken = true;
      const s = this.prism_state;
      s.found = [...new Set([...(s.found || []), t.id])];
      s.tanks = Math.min(GT.tankMax, (s.tanks | 0) + 1);
      this.juice.capsule(t.x, t.y, true); this.juice.flashScreen('#aef2ff', 0.3); this.juice.kick(2);
      this.juice.say('shiny'); this.audio.tankFound?.();
      this.audio.capsule(true, 2); this.audio.capsule(true, 4);
      this._save();
    }
    // traps
    for (const t of w.traps) if (t.armed && !p.ride && aabbOverlap(p.box, t)) { if (p.hit(GT.trapDrain, 'trap')) { this.juice.hit(p.cx, p.cy); this.audio.hit(); this.stats.hits++; this.ui.hurt(); } }
    // charged fields (the dash lesson, mechPassages.js zap): a body that entered DASHING crosses while it keeps moving; anything
    // else that touches the field is bitten hard and thrown back the way it came
    let inZap = null;
    for (const z of w.zaps) if (aabbOverlap(p.box, z)) { inZap = z; break; }
    if (!inZap) p.zapPass = null;
    else if (p.dashing) { p.zapPass = inZap; inZap.flash = 1; }
    else if (p.zapPass === inZap && Math.abs(p.vx) > 120) inZap.flash = Math.max(inZap.flash, 0.6);
    else if (!p.ride && p.alive) {
      const back = p.cx < inZap.x + inZap.w / 2 ? -1 : 1;
      // (run 2: bites ~26 % each, again almost at once — the tablet kid died 5 times in 37 s here. Now the first bite of a field
      // is half as hard, and a bite is followed by 1.2 s in which the field only throws the ball back)
      // (a `soft` field does no harm at all: Gap Run's first one is the dash's safe place to be tried, firstHour.js; `drain`: its own bite)
      const bite = inZap.drain ?? GT.zapDrain;
      if (!inZap.soft && p.hit(inZap.bitten ? bite : bite * 0.5, 'zap')) {
        inZap.bitten = true; p.invuln = Math.max(p.invuln, 1.2);
        this.juice.hit(p.cx, p.cy); this.audio.hit(); this.stats.hits++; this.ui.hurt(); this.juice.kick(5);
      }
      // out of the field either way (invulnerable or not): never stuck inside it
      p.x = back < 0 ? inZap.x - p.w - 2 : inZap.x + inZap.w + 2; p.vx = back * 420; p.vy = Math.min(p.vy, -380); p.dashing = false;
      inZap.flash = 1;
    }
    for (const z of w.zaps) if (z.flash > 0) z.flash = Math.max(0, z.flash - FIXED * 2.5);
    // enemies (contact)
    for (const e of w.enemies) {
      if (!e.alive || (e.noContact && !p.over)) continue;
      if (aabbOverlap(p.box, e)) {
        // A FOE ON A STORM CABLE has no footing (Spark's first ride, owner 13 Dec 2026): the ball that touches it — riding into
        // it, or dropping onto it from a jump — knocks it off the wire and takes no harm. The kill pays as every kill does (below)
        if (e.onRail) { e.alive = false; this.juice.kick(3); continue; }
        if (p.over) {
          // OVERPOWERED: one-shot enemies on contact, take no damage (roadmap #20)
          // (a guardian is not a pushover: the gate stays sealed). Two kills spend the charge: back to a normal 100 %.
          if (e.guardian || e.type === 'brute') { p.vx = -Math.sign(e.x + e.w / 2 - p.cx) * 300; }
          else {
            e.alive = false; this.juice.kick(2); this.juice.enemyDie(e.x + e.w / 2, e.y + e.h / 2);
            if (++p.overKills >= GT.overKills) { p.over = false; p.volt = GT.voltMax; this.juice.flashScreen('#fff2a0', 0.35); this.audio.fizz?.(); }
          }
        } else if (p.hit(e.contact ?? GT.enemyContactDrain, 'enemy')) {
          this.stats.hits++; this.ui.hurt(); this._hitFoe = e; this._hitFoeAt = this.time;
          this.juice.hit(p.cx, p.cy); this.audio.hit(); const kn = Math.sign(p.cx - (e.x + e.w / 2)) || 1; p.vx = kn * GT.enemyContactKnock; p.vy = -260;
        }
      }
    }
    // boss body contact (immune while OVERPOWERED)
    // a diving / dashing boss body hits harder than a bump: its lane was telegraphed, so standing in it is the mistake
    // (a boss stuck on the floor after its slam is not a hazard: that is the moment to get close)
    const bs = w.boss && w.boss.alive ? w.boss.state : null;
    const hard = bs === 'dive' || bs === 'dash' || bs === 'plunge' || bs === 'rush';
    const calm = bs === 'grounded' || bs === 'sink'; // (stuck after a slam, or the Gunner settling to vent: get close)
    const drain = hard ? (w.boss.archetype === 'overlord' ? GT.overlordDashDrain : GT.bossDiveDrain) * (bs === 'plunge' ? GT.slamMult : 1) : GT.enemyContactDrain;
    if (w.boss && w.boss.alive && !calm && !p.over && aabbOverlap(p.box, w.boss)) { if (p.hit(drain, 'boss')) { this.juice.hit(p.cx, p.cy); this.audio.hit(); p.vy = -260; this.stats.hits++; this.ui.hurt(); } }
    // dead enemies → chain-lightning from the player to the corpse + burst (once)
    // every damaging hit: a knockback nudge away from the player, and a number for big hits (plan B5)
    for (const e of w.enemies) if ((e.hitTick | 0) !== (e._seenHit | 0)) {
      e._seenHit = e.hitTick; e._hpShownAt = this.time; // its health bar shows for a moment
      e.nudge = (Math.sign(e.x + e.w / 2 - p.cx) || 1) * Math.min(14, 4 + (e.lastDmg || 0) * 0.2);
      if (e.alive) { this.audio.enemyHit?.(); this.juice.puff(HIT_FX, e.x + e.w / 2, e.y + e.h / 2, 38, 0.22); } // every hit that does not kill clanks and sparks
      if ((e.lastDmg || 0) >= GT.dmgNumberMin) {
        this.juice.spawnNumber(Math.round(Math.min(e.lastDmg, e.maxHp)), e.x + e.w / 2, e.y - 6);
        if (e.alive) { this.juice.puff(HIT_FX, e.x + e.w / 2, e.y + e.h / 2, 60, 0.3); this.juice.hitstop(0.04); } // a big hit on a survivor
      }
    }
    for (const e of w.enemies) if (!e.alive && !e._fx) {
      e._fx = true; const ex = e.x + e.w / 2, ey = e.y + e.h / 2;
      this.juice.chainBolt(p.cx, p.cy, ex, ey);
      this.killCombo = this.time - this.lastKillAt < GT.comboWindow ? this.killCombo + 1 : 0; this.lastKillAt = this.time;
      this.juice.enemyDie(ex, ey, e.type, e.h); this.audio.enemyDie(this.killCombo); this._dropCapsules(e);
      // a CHAIN (another kill inside the window) pays at once: its count, and a capsule that flies to you
      if (this.killCombo > 0) { this.juice.combo(ex, ey - 30, this.killCombo + 1); w.dropCapsule(ex, ey - 24, false).homeT = 0.3; }
      this.juice.hitstop(GT.hitstopKill); // every kill lands with a beat (plan B5)
    }
    // shattered breakables → crystal shards (once)
    for (const b of w.breakables) if (!b.alive && !b._fx) { b._fx = true; this.juice.crystalShatter(b); this.audio.shatter(); if (b.cage) this._unlockBolt(b); if (b.power) { this.juice.kick(6); this.juice.switchSpark(b.x + b.w / 2, b.y + b.h / 2); this.audio.switchOn?.(); } }
  }

  // Dead enemies drop energy capsules — at least a small one; stronger enemies
  // (tanks/turrets) give big ones so killing them refuels the Volt they cost.
  _dropCapsules(e) {
    if (e.noDrop) return; // a boss's helpers are no energy farm
    const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
    if (e.air) { // in the sky everything shot down feeds the ship (a loose capsule would be left behind)
      if (e.type === 'fortress') return;
      const cap = this.world.dropCapsule(cx, cy, e.type === 'bombard' || e.type === 'rocketeer'); cap.homeT = 0.25; cap.mult = 1.18; // the airship pays 18 % more per kill
      return;
    }
    const bigs = e.maxHp >= 1500 ? 2 : e.maxHp >= 100 ? 1 : 0;
    const smalls = e.maxHp >= 100 ? 1 : 1; // everyone drops at least one small
    // dropCapsule lifts drops clear of any solid so they can't end up buried.
    const push = (big) => this.world.dropCapsule(cx + (Math.random() * 2 - 1) * 22, cy + (Math.random() * 2 - 1) * 14, big);
    for (let i = 0; i < bigs; i++) push(true);
    for (let i = 0; i < smalls; i++) push(false);
  }

  // CHECKPOINT RESPAWN (roadmap #3): instead of a full restart, flicker back to
  // the last ground touched at 40% Volt — level progress (dead enemies, opened
  // gates) is kept, so death costs momentum, not the whole run.
  /** The last grid tap lit on this run, or null. Once one is lit the stage never restarts before it. */
  _beacon() { return this.world.boss ? null : this.world.grids?.find((t) => t.last) || null; }

  /** Back at a lit beacon: world progress kept, charged as a tap charges, the quick respawn re-armed. */
  _toBeacon(tap) {
    const p = this.player, x = tap.x - p.w / 2, y = tap.y - p.h;
    this.world.projectiles = this.world.projectiles.filter((pr) => pr.from === 'player');
    p.reset(x, y, this.world.facing); resetChase(this.world, x); resetMechs(this.world, x); resetFoes(this.world); this.world.wholeAgain?.();
    p.volt = GT.gridMin; p.invuln = 1.5;
    this.cp = { x, y }; this.cpUsed = false;
    this.phase = 'playing'; this.host.onPhase?.('playing');
    this._arrive();
    this.juice.say('oof');
  }

  /** THE FIRST STAGE NEVER TAKES A LIFE (owner, 3 Dec 2026; 0.6.1 fit test: 54 % of players left Spark uncleared). The bar ran
   *  dry and no tank is left (useTank went first): the ball comes back to life on the spot — the same Volt as a gentle respawn,
   *  a moment of mercy, no death, no walk back. Returns false where it does not apply (later stages, a boss, the airship). */
  _reviveHere() {
    const p = this.player, i = this.prism_state.currentLevel;
    if (this.phase !== 'playing' || !p.alive || i + 1 > REVIVE_IN_PLACE_UNTIL || this.world.boss || this.world.flight || this.rush) return false;
    const cause = this._deathCause();
    this.an?.revive(cause, this._anWhere().progress);
    p.volt = GT.gentleVolt; p.debtTimer = GT.debtGrace; p.invuln = Math.max(p.invuln, 1.5);
    this.world.projectiles = this.world.projectiles.filter((pr) => pr.from === 'player'); // clear incoming fire
    this.juice.capsule(p.cx, p.cy, true); this.juice.flashScreen('#aef2ff', 0.35); this.juice.kick(4);
    this.juice.spawnLabel('volt.fx.respawn', p.cx, p.cy - 40, '#7fe9ff', 30);
    this.audio.capsule?.(true, 4);
    this._hud();
    return true;
  }

  /** A live foe whose patrol (or body) comes within FOE_SAFE of (x, y). */
  _foeNear(x, y) {
    for (const e of this.world.enemies) {
      if (!e.alive || e.child) continue;
      const lo = Math.min(e.x, e.x1 ?? e.x) - FOE_SAFE, hi = Math.max(e.x + e.w, (e.x2 ?? e.x) + e.w) + FOE_SAFE;
      if (x > lo && x < hi && Math.abs(e.y + e.h / 2 - y) < 260) return true;
    }
    return false;
  }

  _die() {
    if (this.phase !== 'playing') return;
    const p = this.player;
    const cause = this._deathCause();
    this.an?.death(cause, this._anWhere().progress);
    if (cause === 'enemy' && this._hitFoe?.dropped && this.time - (this._hitFoeAt ?? -99) < 4) this.an?.hook('dropdeath'); // a foe the airship dropped
    const dx = p.cx, dy = p.cy;
    // a bar that ran dry with no hit says nothing by itself: say it (playtest-flaws: 16 empty-bar deaths in a row, no word why)
    if (cause === 'volt') { this.juice.spawnLabel('volt.fx.emptyBar', dx, dy - 50, '#ff8a5c', 30); this.ui.hurt(); }
    this.audio.death(); this.audio.silenceHum && this.audio.silenceHum();
    if (this.world.flight && this.flightStage) {
      const at = this.flightStage;
      this.deathsHere = (this.deathsHere | 0) + 1;
      this.juice.death(dx, dy);
      this.flightResume = at;
      this.loadLevel(this.prism_state.currentLevel);
      this.player.invuln = 1.5;
      this.juice.say('oof');
      return;
    }
    // Boss arenas NEVER checkpoint (roadmap #3 is for platforming stages): a
    // mid-fight respawn would let you chip the boss down across deaths, since its
    // armor/relays/children/projectiles persist. And on a normal level you get
    // exactly ONE checkpoint respawn — a second death restarts the level fresh
    // at full Volt. Both cases reload the arena so nothing persists.
    // Second death on a normal stage, a rewarded ad ready, no continue used yet
    // this run: freeze on the spot and let the player choose (roadmap Phase 3) —
    // a video to continue right here at full Volt, or restart the stage.
    // THE FIRST STAGES FORGIVE (fit test 0.5.1: a second death sent a first-timer back to the start of a 16 400-unit stage 1,
    // and 94 % never cleared it). On a `gentle` stage every life comes back at the furthest of the last ground touched and the
    // last lit beacon: never a restart, never the continue screen.
    if (this.world.level?.gentle && !this.world.boss) {
      const lit = this._beacon();
      if (lit && (!this.cp || lit.x >= this.cp.x)) { this.juice.death(dx, dy); this._toBeacon(lit); return; }
      this.cpUsed = false; // → the checkpoint respawn below, every time
    }
    if (!this.world.boss && this.cpUsed && !this.continued && this.host.canContinue?.()) {
      this.juice.death(dx, dy);
      this.phase = 'down'; this.host.onPhase?.('down');
      this.ui.showDown?.(!!this._beacon());
      return;
    }
    const tap = this.cpUsed && this._beacon();
    if (tap) { this.juice.death(dx, dy); this._toBeacon(tap); return; }
    if (this.world.boss || this.cpUsed) {
      this.deathsHere = (this.deathsHere | 0) + 1;
      if (this.rush) { this.rush.time += this.time; this.rush.hits += this.stats.hits; }
      this._bossLeft = this.world.boss ? this.world.boss.armor : null; // (what the boss had left: the first boss keeps its wounds, loadLevel)
      this.loadLevel(this.prism_state.currentLevel, !!this.rush);
      // coaching after the second death in the same boss arena: what actually works
      if (this.world.boss && this.deathsHere >= (this.prism_state.currentLevel === FIRST_BOSS_AT && !this.rush ? 1 : GT.bossHintDeaths)) { this.ui.showHint?.(bossHintKey(this.world.boss)); this.hintT = GT.bossHintTime; }
      this.juice.death(dx, dy);
      this.player.invuln = 1.0; // brief mercy invuln on the fresh start
      this.juice.say('oof');
      return;
    }
    // first death on a normal level → seamless checkpoint respawn
    this.juice.death(dx, dy);
    this.cpUsed = true;
    const cp = this.cp || this.world.spawn;
    this.world.projectiles = this.world.projectiles.filter((pr) => pr.from === 'player'); // clear incoming fire
    p.reset(cp.x, cp.y, this.world.facing); resetChase(this.world, cp.x); resetMechs(this.world, cp.x); resetFoes(this.world); this.world.wholeAgain?.();
    // (a stage with a Volt floor, Threshold: back above its line, or the gold the ball fell from is not there to stand on)
    p.volt = Math.max(this.world.level?.gentle ? GT.gentleVolt : GT.checkpointVolt, this.world.thresholdLine ? this.world.thresholdLine + 10 : 0);
    p.invuln = 1.0; // brief mercy invuln on respawn
    this._arrive();
    this.juice.say('oof');
  }

  /** What ended the life, for analytics: the world's edge, the last thing that hurt (within 8 s), or an empty tank of Volt. */
  _deathCause() {
    const p = this.player;
    if (p.y > this.world.h + 100) return 'fall';
    return p.lastHitSrc && performance.now() - p.lastHitAt < 8000 ? p.lastHitSrc : 'volt';
  }

  /** The rewarded video was watched: back at the last ground touched, full Volt, once per run. */
  continueRun() {
    if (this.phase !== 'down') return;
    const p = this.player, cp = this.cp || this.world.spawn;
    this.continued = true;
    this.world.projectiles = this.world.projectiles.filter((pr) => pr.from === 'player');
    p.reset(cp.x, cp.y, this.world.facing); resetChase(this.world, cp.x); resetMechs(this.world, cp.x); resetFoes(this.world); this.world.wholeAgain?.();
    p.volt = GT.voltMax; p.invuln = 1.5;
    this.phase = 'playing'; this.host.onPhase?.('playing');
    this._arrive();
    this.ui.hideDown?.();
    this.juice.say('oof');
  }
  /** Declined (or the ad failed): the normal second-death outcome, the lit beacon or a fresh stage. */
  restartRun() {
    if (this.phase !== 'down') return;
    this.ui.hideDown?.();
    const tap = this._beacon();
    if (tap) { this._toBeacon(tap); return; }
    this.loadLevel(this.prism_state.currentLevel);
    this.player.invuln = 1.0;
  }

  _win(boss) {
    if (this.phase !== 'playing') return;
    this.an?.levelEnd('complete');
    if (this.rush) {
      if (this._rushOn()) return;
      const r = this.rush; this.rush = null;
      this.phase = 'won'; this.host.onPhase?.('won'); this.host.onHappy?.();
      this.juice.win(this.player.cx, this.player.cy); this.audio.win();
      this.ui.showResult({ boss: true, rush: true, level: this.prism_state.currentLevel, hasNext: false, time: r.time | 0, volt: Math.max(0, Math.round(this.player.volt)), hits: r.hits, newWeapon: null });
      return;
    }
    this.phase = 'won'; this.host.onPhase?.('won'); this.deathsHere = 0; this.audio.musicDuck(0.35);
    this.tut.onWin(this.prism_state.currentLevel); this.tips.onLevel(-1);
    if (boss) this.host.onHappy?.(); // a boss kill is the game's happy moment (CrazyGames happytime, GamePix happyMoment)
    this.juice.win(this.player.cx, this.player.cy); this.audio.win();
    const i = this.prism_state.currentLevel;
    const had = unlockedWeapons(this.prism_state.unlockedCount).length;
    if (i + 1 >= this.prism_state.unlockedCount) this.prism_state.unlockedCount = Math.min(LEVELS.length, i + 2);
    const nowW = unlockedWeapons(this.prism_state.unlockedCount);
    const newWeapon = nowW.length > had ? nowW[nowW.length - 1].id : null; // a boss's weapon joins the arsenal
    this._save();
    // the fastest clear becomes the ghost of the next visit (never a run that was bought back with a video)
    if (!boss && this.run && !this.continued) keepGhost(LEVELS[i].id, this.world, this.run.finish(this.extraction?.stageTime ?? this.time, this.world));
    const hasNext = i + 1 < LEVELS.length;
    // the Vue result card owns its copy + buttons; the engine reports facts only
    // the charge-up is not part of the stage time
    const info = { boss, level: i, hasNext, time: (this.extraction?.stageTime ?? this.time) | 0, volt: Math.max(0, Math.min(100, Math.round(this.player.volt))), hits: this.stats.hits, newWeapon };
    // the first stages hand over without a result card (host.stageClear: a banner, then the next stage by itself)
    if (!boss && hasNext && i + 1 <= SEAMLESS_UNTIL && this.ui.stageClear) { this.an?.clear(i + 2); this.ui.stageClear(info); }
    else this.ui.showResult(info);
  }

  // ── verification API ──
  installDebugApi() {
    const self = this;
    window.__prism = {
      perf: PERF, tuning: TUNING,
      get engine() { return self; }, get world() { return self.world; }, get player() { return self.player; }, get tut() { return self.tut; },
      snapshot() {
        const p = self.player, b = self.world.boss;
        return {
          level: self.prism_state.currentLevel, levelNum: self.prism_state.currentLevel + 1, name: LEVELS[self.prism_state.currentLevel].name,
          phase: self.phase, time: +self.time.toFixed(2),
          player: { x: +p.x.toFixed(1), y: +p.y.toFixed(1), vx: +p.vx.toFixed(0), vy: +p.vy.toFixed(0), onGround: p.onGround, wallDir: p.wallDir, dashing: p.dashing, alive: p.alive },
          volt: +p.volt.toFixed(1), enemiesAlive: self.world.enemiesAlive(),
          boss: b ? { armor: b.armor, alive: b.alive, dead: b.dead } : null,
          projectiles: self.world.projectiles.length, beamBlast: !!self.world.beamBlast, radial: !!self.world.radial,
          dead: self.phase === 'dead', down: self.phase === 'down', won: self.phase === 'won', unlocked: self.prism_state.unlockedCount
        };
      },
      loadLevel: (i) => self.loadLevel(i),
      tick: (dt = 1 / 120, n = 1) => { const a = !self.host.isPaused(); for (let k = 0; k < n; k++) if (a && self.phase === 'playing') self._step(dt); },
      pin: (x, y) => { const p = self.player; p.x = x; p.y = y; p.vx = 0; p.vy = 0; },
      setMove: (d) => { self.uiMove = d; },
      jump: () => self._jumpInput(), dash: () => self.player.tryDash(),
      hold: (which, v) => { self.dbgHold[which === 'beam' || which === 'up' || which === 'down' ? which : 'radial'] = v; },
      weapon: () => self.arsenal.current, cycleWeapon: () => self.cycleWeapon(),
      tanks: () => self.prism_state.tanks | 0, useTank: () => self.useTank(), callBolt: () => self.callBolt(),
      skipIntro: () => { self.introT = 0; self.ui.hideBossIntro(); },
      addVolt: (d) => self.player.addVolt(d), setVolt: (v) => { self.player.volt = v; },
      win: () => self._win(!!self.world.boss), rush: () => self.startRush(), die: () => { self.player.volt = 0; self.player.alive = false; },
      // draws foes into any canvas exactly as the game does (the ground-contact audit measures where their feet land)
      drawFoes: (ctx, enemies, time = 0) => drawEnemies(ctx, { enemies }, time, null, null)
    };
    return window.__prism;
  }
}
