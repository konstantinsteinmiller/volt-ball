// ─── yandexPlugin no-op stub (non-Yandex builds only) ───────────────────────
//
// Replaces `@/utils/yandexPlugin` on non-Yandex builds via `resolve.alias` in
// `vite.config.ts` — same mechanism and reason as `gamepixPlugin.stub.ts` /
// `pokiPlugin.stub.ts`. `platforms/leaderboard.ts` and the platform registry
// import the real module STATICALLY, so without the alias its Yandex ad-SDK
// URLs shipped in every portal's entry chunk (found in the GameMonetize build,
// 2026-10-05). Portal reviewers grep for exactly that.
//
// Every export is typed against the real module, so a name added there fails
// type-check here until it is mirrored. No Yandex URL literal in this file.

import { ref } from 'vue'
import type * as Real from './yandexPlugin'

export type { YandexPlayer, YandexSdk } from './yandexPlugin'

export const isYandexSdkActive: typeof Real.isYandexSdkActive = ref(false)
export const isYandexAdsBlocked: typeof Real.isYandexAdsBlocked = ref(false)
export const yandexLocale: typeof Real.yandexLocale = ref(null)
export const yandexPlugin: typeof Real.yandexPlugin = async () => {}
export const getYandexPlayer: typeof Real.getYandexPlayer = () => null
export const getYandexSdk: typeof Real.getYandexSdk = () => null
export const yandexLoadingReady: typeof Real.yandexLoadingReady = () => {}
export const yandexGameplayStart: typeof Real.yandexGameplayStart = () => {}
export const yandexGameplayStop: typeof Real.yandexGameplayStop = () => {}
export const showRewardedAdYA: typeof Real.showRewardedAdYA = async () => false
export const showMidgameAdYA: typeof Real.showMidgameAdYA = async () => {}

const useYandex: typeof Real.default = () => ({
  isYandexSdkActive,
  isYandexAdsBlocked,
  yandexLocale,
  yandexPlugin,
  yandexLoadingReady,
  yandexGameplayStart,
  yandexGameplayStop,
  showRewardedAdYA,
  showMidgameAdYA,
  getYandexPlayer,
  getYandexSdk
})

export default useYandex
