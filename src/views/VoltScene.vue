<script setup lang="ts">
/**
 * The game scene. No main menu: the first launch drops straight into stage 1,
 * a returning player lands on the stage they were playing.
 *
 * Owns the canvas and the engine (`src/game/volt/game.js`) and binds it to the
 * shell:
 *   • pause gate    — ads, a hidden tab, a platform pause or ANY open modal
 *                     freeze the engine (`isGamePaused`) and drop held inputs;
 *   • audio gate    — nothing sounds under an ad (`isAudioPaused`); the
 *                     engine's synth follows the player's effects volume;
 *   • save          — progress is one key of the `volt_ball_state` blob;
 *   • portal bracket — gameplayStart/Stop follow the stage being played
 *                     (`setDuelActive`), on top of the shell's own gates;
 *   • i18n          — the canvas labels are translated through vue-i18n.
 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { IS_POKI_BUILD, setRecordingLowCost } from '@/utils/pokiRecording'
import { emitPokiAnalytics } from '@/utils/pokiAnalytics'
import VoltHud from '@/components/volt/VoltHud.vue'
import BossOverlay from '@/components/volt/BossOverlay.vue'
import KeyLegend from '@/components/volt/KeyLegend.vue'
import TouchControls from '@/components/volt/TouchControls.vue'
import TutorialLayer from '@/components/volt/TutorialLayer.vue'
import { markSceneReady, sceneProgress, whenLoaderGone } from '@/use/useSceneReady'
import { backgroundArt, isBackdrop, lateArt, stageArt } from '@/game/volt/assetPlan.js'
import { attachPlaylog, playlogOn } from '@/game/volt/playlog.js'
import { LEVELS } from '@/game/volt/levels.js'
import { unlockedWeapons } from '@/game/volt/weapons.js'
import { loadBolt, loadCores, saveBolt, saveCore } from '@/game/volt/cores'
import { classifyTutorial, loadTips, loadTutorial, replayTutorialRequest, saveTips, saveTutorial } from '@/game/volt/tutorialSave'
import ResultCard from '@/components/volt/ResultCard.vue'
import StageClearBanner from '@/components/volt/StageClearBanner.vue'
import FocusPrompt from '@/components/volt/FocusPrompt.vue'
import StageSelect from '@/components/volt/StageSelect.vue'
import OptionsModal from '@/components/organisms/OptionsModal.vue'
import { Game } from '@/game/volt/game.js'
import { CANVAS_FONT, TUT_TEXT } from '@/game/volt/render.js'
import { fontStackFor } from '@/i18n/localeDirection'
import { createUiBridge, resetScreens, voltGame } from '@/game/volt/host'
import { applyArtUi, artKeys, artReady, loadArt } from '@/game/volt/art.js'
import { loadVoltProgress, saveVoltProgress } from '@/game/volt/progress'
import { isAudioPaused, isGamePaused } from '@/use/useGamePause'
import { setDuelActive } from '@/use/usePortalGameplay'
import { tickBreakInterstitial } from '@/use/useBreakInterstitial'
import { isRewardedReady } from '@/use/useAds'
import { triggerHappytime } from '@/use/useCrazyGames'
import { gamePixHappyMoment } from '@/utils/gamepixPlugin'
import DownCard from '@/components/volt/DownCard.vue'
import { saveDataVersion } from '@/use/useSaveStatus'
import { prefs, setPref } from '@/use/usePrefs'
import { primaryCode } from '@/game/volt/keyBindings'
import { keyLabel, loadKeyboardLayout, type KeyWords } from '@/game/volt/keyLabels'
import { applyDifficulty } from '@/game/volt/difficulty.js'
import useUser from '@/use/useUser'

const { t, locale } = useI18n()
const { userSoundVolume, userMusicVolume } = useUser()
const root = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const showOptions = ref(false)
/** A stage picked before its paintings are in: the game holds under a spinner until they are. */
const stageLoading = ref(false)

const stopWatchers: (() => void)[] = []

onMounted(() => {
  if (!canvas.value || !root.value) return
  void loadKeyboardLayout() // what this keyboard calls its keys (the Keyboard API where there is one; typing teaches the rest)
  // the first-play coach: decided from the hydrated save BEFORE the engine writes its first record
  let tutorialRecord = classifyTutorial()
  applyDifficulty(prefs.difficulty) // the stages are built under the chosen difficulty
  const game = new Game(canvas.value, {
    // gameplay events for Poki's playtests and the Player Fit test (analytics.js); `?analytics=1` on a dev server prints them instead
    analytics: IS_POKI_BUILD ? emitPokiAnalytics : (import.meta.env.DEV && /[?&]analytics=1/.test(location.search)) ? (c: string, w: string, a: string) => console.debug('[analytics]', c, w, a) : undefined,
    tutorial: { load: () => tutorialRecord, save: (r: typeof tutorialRecord) => { tutorialRecord = r; saveTutorial(r) } },
    tips: { load: loadTips, save: saveTips },
    cores: { load: loadCores, save: saveCore },
    bolt: { load: loadBolt, save: saveBolt },
    ui: createUiBridge(),
    // `{key}` in a line is the Bolt key as bound now ("Press {key} to call him"), in this keyboard's letters
    t: (key: string, params?: object) => t(key, { key: keyLabel(primaryCode('bolt'), t as KeyWords), ...(params ?? {}) } as Record<string, unknown>),
    isPaused: () => isGamePaused.value,
    load: () => loadVoltProgress(),
    save: (s: { currentLevel: number; unlockedCount: number; tanks?: number; found?: string[] }) =>
      saveVoltProgress({ version: 1, currentLevel: s.currentLevel, unlockedCount: s.unlockedCount, tanks: s.tanks, found: s.found }),
    onPhase: (phase: string) => setDuelActive(phase === 'playing'),
    onPlayTime: (dt: number) => tickBreakInterstitial(dt),
    canContinue: () => isRewardedReady.value,
    onHappy: () => { triggerHappytime(); gamePixHappyMoment() },
    editor: import.meta.env.DEV,
    // the graphics tier: the player's setting, what was learnt about this device, and the page class the HUD styles read
    quality: () => ({ setting: prefs.graphics, autoLite: prefs.autoLite, autoLowRes: prefs.autoLowRes, autoRes: prefs.autoRes, autoMinimal: prefs.autoMinimal }),
    onSlow: () => setPref('autoLite', true),
    // each resolution step down (2x, 1.5x, 1x) and the minimum tier are remembered for this device (quality.js #perf-3)
    onTooSlow: (step = 1) => { setPref('autoLowRes', true); if (step > prefs.autoRes) setPref('autoRes', step) },
    onTooSlowMin: () => setPref('autoMinimal', true),
    // a slow device also records cheaper on a Poki playtest (pokiRecording.ts)
    onLite: (on: boolean) => { document.documentElement.classList.toggle('volt-lite', on); setRecordingLowCost(on) },
    ghostOn: () => prefs.ghost,
    goldenOn: () => prefs.golden
  })
  voltGame.value = game
  game.audio.whenIdle = whenLoaderGone // recordings never compete with the startup
  // The verification API (`window.__prism`: setVolt, win, …) exists in dev builds and on
  // localhost (so a local production build can still be checked), never on a portal domain.
  if (import.meta.env.DEV || ['localhost', '127.0.0.1'].includes(window.location.hostname)) game.installDebugApi()
  game.held = 'all' // the loader owns the screen until this stage's art is in
  // a tester's session on record, kept on their device (?playlog=1): attached before the first stage loads
  if (playlogOn(window.location.search)) attachPlaylog(game)
  game.boot(root.value)
  applyArtUi() // the painted UI kit over the F-components (art-ui.sass)
  loadStageFirst(game)

  const syncCanvasText = (): void => {
    TUT_TEXT.hold = t('volt.tut.hold'); TUT_TEXT.tap = t('volt.tut.tap'); TUT_TEXT.walljump = t('volt.tut.walljump')
    CANVAS_FONT.stack = fontStackFor(String(locale.value))
    game.audio.setVoiceLang(locale.value) // the callout voice, where this language has one
  }
  syncCanvasText()
  stopWatchers.push(
    watch(locale, syncCanvasText),
    // a new difficulty rebuilds the stage you are on (its armour plates and foe health are set at the load)
    watch(() => prefs.difficulty, (d) => { applyDifficulty(d); game.loadLevel(game.prism_state.currentLevel) }),
    watch(isGamePaused, (paused) => { if (paused) game.releaseAll?.() }),
    watch(isAudioPaused, (gated) => game.audio.setGated(gated), { immediate: true }),
    watch(userSoundVolume, (v) => game.audio.setVolume(Number(v)), { immediate: true }),
    watch(userMusicVolume, (v) => game.audio.setMusicVolume(Number(v)), { immediate: true }),
    // picking a tier applies at once; picking Auto also forgets an earlier slow verdict, so the device is judged afresh
    watch(() => prefs.graphics, (g) => {
      if (g === 'auto') { if (prefs.autoLite) setPref('autoLite', false); if (prefs.autoLowRes) setPref('autoLowRes', false); if (prefs.autoRes) setPref('autoRes', 0); if (prefs.autoMinimal) setPref('autoMinimal', false) }
      game.setQuality()
    }),
    watch(() => prefs.reduceMotion, (r) => { game.juice.reduced = r }, { immediate: true }),
    // a cloud save that lands after boot may carry more unlocks than the local one
    watch(saveDataVersion, () => {
      const p = loadVoltProgress()
      // a save that brings stages this session never cleared proves a returning player: the coach stands down
      const fromCloud = !!p?.unlockedCount && p.unlockedCount > game.prism_state.unlockedCount
      if (fromCloud) game.prism_state.unlockedCount = p!.unlockedCount!
      const rec = loadTutorial()
      if (game.tut.active && (fromCloud || rec?.over)) game.tut.retire()
    }),
    // Options → "Replay tutorial": stage 1 again, every lesson fresh
    watch(replayTutorialRequest, () => { game.tut.replay(); game.tips.replay(); game.loadLevel(0) })
  )
})

/**
 * Roadmap #hot-1: the stage the player is entering (decided by their progress) is
 * in before the loader clears, so nothing pops in; the following stages and the
 * menu art stream in behind the game. A slow network never holds the loader past
 * the cap: the engine draws its procedural stand-ins meanwhile.
 */
const loadStageFirst = (game: any): void => {
  const levels = LEVELS as unknown as Record<string, unknown>[]
  const at = (): number => game.prism_state.currentLevel
  const ctx = (): { weapons: number, tanks: number } => ({ weapons: unlockedWeapons(game.prism_state.unlockedCount).length, tanks: game.prism_state.tanks | 0 })
  const late = new Set(lateArt(levels[at()]))
  const critical = loadArt(stageArt(levels[at()], ctx()).filter((k) => !late.has(k)), (n: number, total: number) => { sceneProgress.value = Math.round((n / total) * 100) })
  void Promise.race([critical, new Promise((r) => setTimeout(r, 9000))]).then(() => {
    game.held = 'sim' // paint the stage under the loader, still frozen
    markSceneReady()
  })
  // ...and play begins when the loader has gone (never later than its own hard cap)
  void Promise.race([whenLoaderGone(), new Promise((r) => setTimeout(r, 22000))]).then(() => { game.beginSpawn(2000) }) // the hero lands 2 s after the loader has gone, not while the game is still catching its breath
  // every later stage change asks for its own art first (cached in the normal run of play). One this session has not
  // preloaded (picked in the stage select) is fetched at high priority while the game waits, so nothing pops in.
  let change = 0
  game.onStage = (i: number): void => {
    const keys = stageArt(levels[i], ctx())
    const mine = ++change
    if (artReady(keys)) {
      if (stageLoading.value) { stageLoading.value = false; game.held = null }
      return
    }
    stageLoading.value = true
    game.held = 'sim'
    void Promise.race([loadArt(keys, undefined, 8, 'high'), new Promise((r) => setTimeout(r, 8000))]).then(() => {
      if (mine !== change) return
      stageLoading.value = false
      game.held = null
    })
  }
  // this stage's far-off art, ahead of everything else in the background
  void critical.then(() => loadArt([...late]))
  // (dev: __noBgArt switches the background tier off, to prove a stage's own list is complete)
  if (import.meta.env.DEV && (window as any).__noBgArt) return
  // the rest in play order; the other stages' backdrops last of all, one at a time at low priority, after sound and music
  const rest: string[] = backgroundArt(levels, at(), artKeys(), ctx())
  void Promise.all([critical, whenLoaderGone()])
    .then(() => loadArt(rest.filter((k) => !isBackdrop(k)), undefined, 3))
    .then(() => game.audio.cached())
    .then(() => loadArt(rest.filter(isBackdrop), undefined, 1, 'low'))
}

onBeforeUnmount(() => {
  for (const s of stopWatchers) s()
  voltGame.value?.dispose()
  voltGame.value = null
  setDuelActive(false)
  resetScreens()
})
</script>

<template lang="pug">
  .volt-scene(ref="root" :class="{ 'is-rec': IS_POKI_BUILD }")
    canvas.volt-canvas(ref="canvas" data-rec-layer="field")
    .stage-loading(v-if="stageLoading" role="progressbar" aria-busy="true")
      i
    VoltHud(@stages="voltGame?.openLevels()" @options="showOptions = true" @editor="voltGame?.toggleEditor()")
    BossOverlay
    KeyLegend
    TouchControls
    TutorialLayer
    ResultCard
    StageClearBanner
    FocusPrompt
    StageSelect
    DownCard
    OptionsModal(:is-open="showOptions" @close="showOptions = false")
</template>

<style scoped lang="sass">
.volt-scene
  position: fixed
  inset: 0
  overflow: hidden
  background: #0e101c
  touch-action: none
  user-select: none
  -webkit-user-select: none

  // Poki's playtest recorder lays a DOM snapshot over the canvas layer: an opaque scene colour would cover the whole playfield
  &.is-rec
    background: transparent

.stage-loading
  position: absolute
  inset: 0
  z-index: 40
  display: grid
  place-items: center
  background: #10121c

  i
    width: 56px
    height: 56px
    border-radius: 50%
    border: 5px solid rgba(255, 226, 58, 0.2)
    border-top-color: #ffe23a
    animation: stage-spin 0.8s linear infinite

@keyframes stage-spin
  to
    transform: rotate(1turn)

.volt-canvas
  position: absolute
  inset: 0
  width: 100%
  height: 100%
  display: block
</style>
