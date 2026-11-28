import { ref } from 'vue'

/** True once the game scene is up and drawn: the loading screen holds until then. */
export const sceneReady = ref(false)
/** 0..100 of the first stage's art, while the loader is still up. */
export const sceneProgress = ref(0)

let opened: (() => void) | null = null
const clear = new Promise<void>((resolve) => { opened = resolve })
/** Resolves once the loading screen has gone: the cue for everything that can wait. */
export const whenLoaderGone = (): Promise<void> => clear
export const markLoaderGone = (): void => { opened?.() }

/** Two frames after boot (the canvas has really been presented) — or a timer, for a page that gets no frames. */
export const markSceneReady = (): void => {
  const done = (): void => { sceneReady.value = true }
  requestAnimationFrame(() => requestAnimationFrame(done))
  window.setTimeout(done, 600)
}
