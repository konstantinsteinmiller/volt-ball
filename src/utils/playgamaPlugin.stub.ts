// ─── playgamaPlugin no-op stub (non-Playgama builds only) ───────────────────
//
// Replaces `@/utils/playgamaPlugin` on non-Playgama builds via `resolve.alias`
// in `vite.config.ts` — same mechanism and reason as `yandexPlugin.stub.ts`.
// `platforms/leaderboard.ts` and the platform registry import the real module
// STATICALLY, so a `playgamaPlugin-*.js` chunk (Bridge loader included) rode
// along in every portal's build (found in the GameMonetize build, 2026-10-05).
//
// Every export is typed against the real module, so a name added there fails
// type-check here until it is mirrored.

import { ref } from 'vue'
import type * as Real from './playgamaPlugin'

export const isPlaygamaSdkActive: typeof Real.isPlaygamaSdkActive = ref(false)
export const isPlaygamaAdsBlocked: typeof Real.isPlaygamaAdsBlocked = ref(false)
export const playgamaLocale: typeof Real.playgamaLocale = ref(null)
export const playgamaDetectedId: typeof Real.playgamaDetectedId = ref(null)
export const getPlaygamaBridge: typeof Real.getPlaygamaBridge = () => null
export const normalizePlaygamaLanguage: typeof Real.normalizePlaygamaLanguage = () => null
export const __stopPlaygamaLanguageWatch: typeof Real.__stopPlaygamaLanguageWatch = () => {}
export const playgamaLocaleReady: typeof Real.playgamaLocaleReady = Promise.resolve()
export const playgamaPlugin: typeof Real.playgamaPlugin = async () => {}
export const playgamaLoadingStart: typeof Real.playgamaLoadingStart = () => {}
export const playgamaGameLoadingStop: typeof Real.playgamaGameLoadingStop = () => {}
export const playgamaGameplayStart: typeof Real.playgamaGameplayStart = () => {}
export const playgamaGameplayStop: typeof Real.playgamaGameplayStop = () => {}
export const playgamaSetLoadingProgress: typeof Real.playgamaSetLoadingProgress = () => {}
export const showInterstitialPG: typeof Real.showInterstitialPG = async () => {}
export const showRewardedPG: typeof Real.showRewardedPG = async () => false
export const createPlaygamaSaveStrategy: typeof Real.createPlaygamaSaveStrategy = async () => {
  throw new Error('[playgama] save strategy requested on a non-Playgama build')
}
