<script setup lang="ts">
import FButton from '@/components/atoms/FButton.vue'
// ─── AdsBlockedModal ────────────────────────────────────────────────────
//
// Shown when the player tapped a "watch ad" button and:
//   1. The active ad provider returned `false` (no reward granted), AND
//   2. That provider has detected an ad-blocker is interfering with its
//      ad-fetch chain.
//
// Same component services every ad backend the game ships with
// (CrazyGames, GameDistribution, LevelPlay-on-native, Noop) — each
// provider populates its own `isAdsBlocked` ref via SDK-specific
// detection (CG's `sdk.ad.hasAdblock()`, GD's SDK_ERROR `Blocked:`
// pattern, etc.) and `useAds.showRewardedAd()` is the single seam that
// flips the modal-visible flag. Mounted unconditionally in App.vue;
// visibility is purely reactive on the flag.
//
// Wording is kid-safe because trials-of-faith targets ages 6+. No mention
// of "ad blocker brand X", no urging to disable site-wide — just a
// gentle "we couldn't show your ad, please allow ads here to earn the
// reward". Adult-audience games can swap copy via a simple text edit.

import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { dismissAdsBlockedModal, isAdsBlockedModalShown } from '@/use/useAds'

const { t } = useI18n()

// Hostname surfaced to the player so they know which site to allowlist.
// Falls back gracefully when running in a non-browser context (SSR,
// Node tests, Workers) where `window.location` is not a string.
const host = computed(() => {
  try {
    return window.location.host || 'this game'
  } catch {
    return 'this game'
  }
})
</script>

<template lang="pug">
  Teleport(to="body")
    Transition(
      name="ads-blocked-modal"
      enter-active-class="transition-opacity duration-200 ease-out"
      leave-active-class="transition-opacity duration-150 ease-in"
      enter-from-class="opacity-0"
      leave-to-class="opacity-0"
    )
      //- z-[150]: must sit ABOVE every win/lose reward overlay (FReward
      //- z-[100]) and in-game menu (UpgradesModal z-[101], FSpeechBubble
      //- z-[100]) so the ad-blocker explainer is never buried under the
      //- screen that triggered the rewarded tap. Stays below the boot
      //- loader (FLogoProgress z-[200]), which never coexists with it.
      div.fixed.inset-0.flex.items-center.justify-center.p-4(
        class="z-[150]"
        v-if="isAdsBlockedModalShown"
        @click="dismissAdsBlockedModal"
      )
        //- Backdrop
        div.absolute.inset-0.ads-blocked-scrim

        //- Card
        div.rk-panel.ads-blocked-card.relative.w-full.max-w-md.text-white.text-center(@click.stop)
          div.mb-2.text-5xl 🛡️
          h2.rk-display-gold.text-2xl.mb-2 {{ t('adsBlocked.title') }}
          p.rk-body.text-base.mb-4 {{ t('adsBlocked.body') }}
          p.rk-body.text-sm.mb-5.opacity-80
            | {{ t('adsBlocked.allowPrefix') }}
            |
            span.font-mono.font-bold(class="text-amber-300") {{ host }}
            |
            | {{ t('adsBlocked.allowSuffix') }}

          FButton(block size="lg" @click="dismissAdsBlockedModal") {{ t('adsBlocked.gotIt') }}
</template>

<style scoped lang="sass">
.ads-blocked-scrim
  background: var(--rk-scrim)
.ads-blocked-card
  padding: 1.5rem 1.4rem 1.3rem
  animation: rk-pop 0.42s var(--rk-ease-spring) both
</style>
