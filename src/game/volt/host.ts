// ─── The engine ⇄ Vue bridge ─────────────────────────────────────────────────
//
// The engine (`game.js`) owns only its canvas. Everything the player reads or
// taps — HUD, boss bar, legend, result card, stage select, touch pad — is Vue
// (`src/components/volt/*`). The engine talks to it through `createUiBridge()`,
// which writes into the two reactive stores below; the components only read
// them and call back into the engine through `voltGame`.
//
// Writes are change-only: the engine calls `update()` / `setActive()` from its
// fixed 120 Hz step, and an unchanged value must not wake Vue's scheduler.

import { reactive, ref, shallowRef } from 'vue'
import type { Game } from './game.js'
import { LEVELS } from './levels.js'
import { recordRushBest, recordVoltBest, type BestResult } from './progress'
import { playResultInterstitial } from '@/use/useBreakInterstitial'

/** How long the "Stage clear" banner holds before the next of the first stages loads (no result card there: game.js SEAMLESS_UNTIL). */
// A CLEAR IS A LAUNCH, NOT A STOP (0.9.0 fit test, report action 2: about 1 in 10 of the players who cleared a stage never pressed a
// key on the next one — the 2.6 s banner over the cleared stage was a full stop). The dynamo's launch carries on into the next
// stage after a beat; the banner rides over its first seconds as a strip (StageClearBanner.vue) while the ball is already rolling.
export const STAGE_CLEAR_HOLD_MS = 450
/** How long the clear's strip (stage clear, the road to the boss, the next skill) stays over the new stage. */
export const CLEAR_STRIP_MS = 3400
/** Does the clear's strip ride on over stage `next` (its index)? Over any stage but a boss's arena. */
export const clearStripRides = (next: number): boolean => !(LEVELS as { boss?: unknown }[])[next]?.boss

export interface CostPreview { amount: number; debt: boolean }
export interface BossHud { armor: number; maxArmor: number; bar?: number; shielded: boolean; alive: boolean }
export interface ResultInfo { boss: boolean; level: number; hasNext: boolean; time: number; volt: number; hits: number; newWeapon?: string | null; best?: BestResult; rush?: boolean; rushBest?: { best: number, improved: boolean } }
export interface WeaponHud { id: string; cost: number; count: number }
export type LegendId = 'move' | 'jump' | 'dash' | 'beam' | 'radial' | 'punch' | 'eject'
export type ActiveMap = Record<'left' | 'right' | 'jump' | 'dash' | 'beam' | 'radial', boolean>

/** The HUD: what the top bar and the boss bar draw. */
export const hud = reactive({
  levelNum: 1,
  levelId: 1,
  /** Volt in percent; may run below 0 (debt) and above 100 (overcharge). */
  volt: 100,
  over: false,
  cost: null as CostPreview | null,
  boss: null as BossHud | null,
  /** The selected weapon; `count` is how many are unlocked (the chip shows from 2). */
  weapon: { id: 'buster', cost: 0, count: 1 } as WeaponHud,
  /** Energy tanks carried (the HUD chip shows from 1). */
  tanks: 0,
  /** The low-Volt helper is up: a first stage, a tank carried, the bar under 30 % (TankHint.vue). */
  tankHint: false,
  /** How many stages the run has (the progress strip). */
  levelTotal: 15,
  /** Bolt, the robot companion, once freed: his call button's state (bolt.js). */
  bolt: null as { cd: number; cost: number; ready: boolean; pulse: number } | null,
  /** How far the hero is on the way to the extraction device, 0..1, or null (no exit). */
  progress: null as number | null,
  /** The Volt line Threshold platforms need on this stage (the meter marks it), or null. */
  threshold: null as number | null,
  /** Bumps on every hit the player takes — the Volt bar shakes on change. */
  hurtTick: 0
})

/** Screens and overlays. */
export const screens = reactive({
  /** Level id of the boss whose intro plate is showing, or null. */
  bossIntro: null as number | null,
  bossBar: false,
  legend: null as LegendId[] | null,
  /** The hero is under the legend: it fades so it never hides the play. */
  legendDim: false,
  /** The legend may not slide away yet (Spark's first half: game.js LEGEND_HOLD). */
  legendHold: false,
  active: { left: false, right: false, jump: false, dash: false, beam: false, radial: false } as ActiveMap,
  result: null as ResultInfo | null,
  /** The first stages hand over without a result card: the banner over the clear, and the stage that loads next (an index). */
  clear: null as { level: number; next: number } | null,
  stageSelect: false,
  /** A label across the play field for a few seconds (i18n key): the B-side's "No-hit challenge!", its locked door; or null. */
  banner: null as string | null,
  /** i18n key of the coaching hint over the boss bar, or null. */
  hint: null as string | null,
  /** The rewarded-continue card after a second death on a normal stage. */
  down: false,
  downBeacon: false, // the decline button leads back to a lit beacon, not to the stage start
  unlocked: 1,
  current: 0
})

/** Which input a lesson coaches (the touch button that glows, the key that pulses). */
export type CoachId = 'right' | 'jump' | 'beam' | 'dash'
/** The first-play coach's DOM side (tutorial.js writes it, change-only). */
export const tutor = reactive({
  /** A first-timer's run is on. */
  active: false,
  /** The lesson on screen, or null (the skip button shows while one is). */
  lesson: null as string | null,
  coach: null as CoachId | null,
  /** The Volt bar: hidden until the energy lesson gives birth to it out of the ball. */
  bar: 'shown' as 'hidden' | 'birth' | 'shown',
  /** The ball on screen (css px) — where the bar is born from. */
  ballX: 0,
  ballY: 0,
  /** The ♥ LIFE = ⚡ AMMO badge under the bar, and which side is lit. */
  badge: null as null | 'both' | 'life' | 'ammo'
})
export type TutorPatch = Partial<typeof tutor>

/** The ball is aboard the ride-in robot (the touch buttons say what they do there). */
export const riding = ref(false)
/** The hero flies the airship (the touch jump button climbs there: it shows the painted RISE icon). */
export const flyingShip = ref(false)

/**
 * Which skill buttons are on screen (game.js skillsShown: the dash and the burst arrive with the lesson that needs them, on Gap
 * Run), and the one that has just appeared (`fresh`, bumped by `freshTick`): its button pops in.
 */
export const skillsUi = reactive({ dash: true, radial: true, fresh: null as null | 'dash' | 'radial', freshTick: 0 })

/** The one-time mechanic tip on screen (tips.js), or null. */
export const tipState = reactive({ id: null as string | null, frozen: false, words: true })

/** The running engine, for components that send input or commands. */
export const voltGame = shallowRef<Game | null>(null)

let bannerTimer = 0

/** The `host.ui` object the engine expects (see game.js header). */
export const createUiBridge = () => ({
  update(m: { levelNum: number; levelId: number; volt: number; over: boolean; cost: CostPreview | null; boss: BossHud | null; weapon?: WeaponHud; threshold?: number | null; tanks?: number; tankHint?: boolean; levelTotal?: number; riding?: number | null; flying?: boolean; progress?: number | null; bolt?: { cd: number; cost: number; ready: boolean; pulse: number } | null }): void {
    const aboard = m.riding != null
    if (riding.value !== aboard) riding.value = aboard
    if (m.flying != null && flyingShip.value !== m.flying) flyingShip.value = m.flying
    if (m.tanks != null && hud.tanks !== m.tanks) hud.tanks = m.tanks
    const th0 = !!m.tankHint
    if (hud.tankHint !== th0) hud.tankHint = th0
    if (m.levelTotal != null && hud.levelTotal !== m.levelTotal) hud.levelTotal = m.levelTotal
    const bo = m.bolt ?? null
    if (!bo) { if (hud.bolt) hud.bolt = null } else if (!hud.bolt || hud.bolt.ready !== bo.ready || hud.bolt.pulse !== bo.pulse || Math.abs(hud.bolt.cd - bo.cd) > 0.25) hud.bolt = { ...bo }
    const pr = m.progress ?? null
    if (hud.progress !== pr) hud.progress = pr
    const th = m.threshold ?? null
    if (hud.threshold !== th) hud.threshold = th
    const w = m.weapon
    if (w && (hud.weapon.id !== w.id || hud.weapon.count !== w.count || hud.weapon.cost !== w.cost)) hud.weapon = { ...w }
    if (hud.levelNum !== m.levelNum) hud.levelNum = m.levelNum
    if (hud.levelId !== m.levelId) hud.levelId = m.levelId
    // a quarter percent (under 2 px on a desktop bar) — finer writes only woke
    // Vue every step for no visible change (profiled: ~10 % of a throttled frame)
    const v = Math.round(m.volt * 4) / 4
    if (hud.volt !== v) hud.volt = v
    if (hud.over !== m.over) hud.over = m.over
    const c = m.cost
    if (!c) { if (hud.cost) hud.cost = null }
    else if (!hud.cost || Math.abs(hud.cost.amount - c.amount) > 0.2 || hud.cost.debt !== c.debt) hud.cost = { amount: c.amount, debt: c.debt }
    const b = m.boss
    if (!b) { if (hud.boss) hud.boss = null }
    else if (!hud.boss || hud.boss.armor !== b.armor || hud.boss.shielded !== b.shielded || hud.boss.alive !== b.alive || hud.boss.maxArmor !== b.maxArmor || hud.boss.bar !== b.bar) hud.boss = { ...b }
  },
  hurt(): void { hud.hurtTick++ },
  showBossIntro(levelId: number): void { screens.bossIntro = levelId; screens.bossBar = true },
  hideBossIntro(): void { screens.bossIntro = null },
  /** A retry after a death: the boss bar without the name plate. */
  showBossBar(): void { screens.bossIntro = null; screens.bossBar = true },
  hideBoss(): void { screens.bossIntro = null; screens.bossBar = false },
  showKeymap(legend: LegendId[] | null): void { screens.legend = legend && legend.length ? [...legend] : null },
  legendDim(v: boolean): void { screens.legendDim = v },
  legendHold(v: boolean): void { screens.legendHold = v },
  setActive(map: ActiveMap): void {
    const a = screens.active
    for (const k in map) {
      const key = k as keyof ActiveMap
      if (a[key] !== map[key]) a[key] = map[key]
    }
  },
  showResult(r: ResultInfo): void {
    // a boss rush has its own record: it must not rewrite the finale's personal bests
    if (r.rush) { screens.result = { ...r, rushBest: recordRushBest(r.time) }; screens.legend = null; return }
    const id = (LEVELS as { id: number }[])[r.level]?.id ?? r.level + 1
    screens.result = { ...r, best: recordVoltBest(id, { time: r.time, volt: r.volt, hits: r.hits }) }
    screens.legend = null
  },
  /**
   * THE FIRST STAGES HAND OVER WITHOUT A FULL STOP (0.6.1 fit test: 51 of 264 players who cleared Spark never started Gap Run —
   * the result card was the quit point). The clear is recorded as the card would (bests, medals on the stage select), a banner
   * says it, and the next stage loads by itself. A paced interstitial that is due plays here, as it would after the card.
   */
  stageClear(r: ResultInfo): void {
    const id = (LEVELS as { id: number }[])[r.level]?.id ?? r.level + 1
    recordVoltBest(id, { time: r.time, volt: r.volt, hits: r.hits })
    const next = r.level + 1
    const strip = { level: r.level, next }
    screens.clear = strip
    screens.legend = null
    const token = ++clearToken
    setTimeout(() => {
      if (token !== clearToken || !screens.clear) return
      void (async () => {
        try { await playResultInterstitial() } finally {
          // still the same hand-over (no stage select, no new stage loaded meanwhile): go on, the ball arriving mid-roll
          if (token === clearToken && screens.clear) {
            const g = voltGame.value as unknown as { loadLevel: (i: number) => void, launchIn?: () => void } | null
            g?.loadLevel(next); g?.launchIn?.()
            // (loadLevel hides every message: the strip goes back up over the new stage, and down by itself)
            // ...but not over a BOSS: its arena opens on its own name plate, and the strip on top of that hid the boss and the
            // lesson that points at it (bot playtest, 12 Dec 2026: the first boss's armor lesson ran behind "Stage clear")
            if (clearStripRides(next)) {
              screens.clear = strip
              const shown = ++clearToken
              setTimeout(() => { if (shown === clearToken) screens.clear = null }, CLEAR_STRIP_MS)
            }
          }
        }
      })()
    }, STAGE_CLEAR_HOLD_MS)
  },
  hideMessage(): void { screens.result = null; screens.clear = null; clearToken++ },
  showHint(key: string): void { screens.hint = key },
  /** Show `key` across the play field for `ms` (null clears it); a newer banner replaces an older one. */
  banner(key: string | null, ms = 3000): void {
    window.clearTimeout(bannerTimer)
    screens.banner = key
    if (key) bannerTimer = window.setTimeout(() => { if (screens.banner === key) screens.banner = null }, ms)
  },
  showDown(beacon = false): void { screens.downBeacon = beacon; screens.down = true },
  hideDown(): void { screens.down = false },
  hideHint(): void { screens.hint = null },
  openModal(_levels: unknown, unlocked: number, current: number): void {
    screens.unlocked = unlocked; screens.current = current; screens.stageSelect = true
  },
  skills(v: { dash: boolean, radial: boolean, fresh?: 'dash' | 'radial' | null }): void {
    if (skillsUi.dash !== v.dash) skillsUi.dash = v.dash
    if (skillsUi.radial !== v.radial) skillsUi.radial = v.radial
    if (v.fresh) { skillsUi.fresh = v.fresh; skillsUi.freshTick++ }
  },
  tip(v: { id: string, frozen: boolean, words?: boolean } | null): void { tipState.id = v?.id ?? null; tipState.frozen = !!v?.frozen; tipState.words = v?.words !== false },
  tutor(patch: TutorPatch): void {
    const t = tutor as Record<string, unknown>
    for (const [k, v] of Object.entries(patch)) {
      // the ball's place only matters for the bar's birth flight: no Vue wake-up for it otherwise
      if ((k === 'ballX' || k === 'ballY') && patch.bar !== 'birth') continue
      if (t[k] !== v) t[k] = v
    }
  },
  closeModal(): void { screens.stageSelect = false },
  isModalOpen(): boolean { return screens.stageSelect }
})

let clearToken = 0

/** Reset every overlay (scene unmount / HMR). */
export const resetScreens = (): void => {
  screens.bossIntro = null; screens.bossBar = false; screens.legend = null; screens.result = null; screens.clear = null; clearToken++; screens.stageSelect = false; screens.hint = null; screens.banner = null; screens.down = false
  hud.cost = null; hud.boss = null
  tipState.id = null; tipState.frozen = false; tipState.words = true
  tutor.active = false; tutor.lesson = null; tutor.coach = null; tutor.bar = 'shown'; tutor.badge = null
  skillsUi.dash = true; skillsUi.radial = true; skillsUi.fresh = null
}
