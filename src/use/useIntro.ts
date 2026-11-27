// The prologue gate. The shell asks four questions of it (is an intro holding gameplay? has the splash cleared? run this
// when the intro is done; is the first-load interstitial armed?). Volt Ball has no menu and no intro on first launch:
// a first-timer lands straight in Trial 0 (GDD 11), so the gate is idle until the optional prologue cutscene (R-601) is
// wired in. The API is kept so every platform consumer (Poki gameplay bracket, forced-dark modal, first-load ad watcher,
// loader) works unchanged.
import { computed, ref } from 'vue'

/** True while a prologue/cutscene is up and holds gameplay. */
export const introActive = ref(false)
/** True once the splash has cleared. */
export const introSplashGone = ref(false)
export const prologueEngaged = ref(false)
export const introHoldsGameplay = computed(() => introActive.value && !prologueEngaged.value)

export type IntroEndReason = 'complete' | 'skip' | 'returning'
export const introEndReason = ref<IntroEndReason | null>('returning')

const gameplayCallbacks: (() => void)[] = []
const doneCallbacks: (() => void)[] = []

export const finishIntro = (reason: IntroEndReason): void => {
  if (!introActive.value) return
  introActive.value = false
  introEndReason.value = reason
  for (const cb of gameplayCallbacks.splice(0)) cb()
  for (const cb of doneCallbacks.splice(0)) cb()
}

export const notePrologueEngaged = (): void => {
  prologueEngaged.value = true
  for (const cb of gameplayCallbacks.splice(0)) cb()
}

/** Run `cb` now if no intro holds gameplay, otherwise the moment it stops. */
export const whenIntroGameplay = (cb: () => void): void => {
  if (!introHoldsGameplay.value) cb()
  else gameplayCallbacks.push(cb)
}

/** Run `cb` now if no intro is pending, otherwise the moment it ends. */
export const whenIntroDone = (cb: () => void): void => {
  if (!introActive.value) cb()
  else doneCallbacks.push(cb)
}

/** Called by the loader on the splash-resolved edge. */
export const notifyIntroSplashGone = (): void => {
  introSplashGone.value = true
}

/** Kept for App.vue: the prologue never freezes the table, it is a cutscene on top of it. */
export const installIntroPauseGate = (): void => {}

export const __resetIntroForTest = (): void => {
  introActive.value = false
  introSplashGone.value = false
  prologueEngaged.value = false
  introEndReason.value = 'returning'
  gameplayCallbacks.length = 0
  doneCallbacks.length = 0
}
