<script setup lang="ts">
/**
 * Second death on a normal stage, with a rewarded video ready: the world stays
 * frozen where the player fell and this card offers the choice (roadmap Phase 3).
 *
 *   • Continue here: a rewarded video, then back at the last ground touched
 *     with full Volt. Once per run, and only offered while an ad is ready
 *     (the engine asks `isRewardedReady` before it ever opens the card).
 *   • Restart stage (or Back to the beacon, once one is lit): the normal second-death outcome.
 *
 * A video that is skipped, fails or no-fills grants nothing and restarts the
 * stage, so the card can never strand the player. Boss arenas never offer it:
 * a mid-fight continue would let the armor be chipped across deaths.
 */
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import FModal from '@/components/molecules/FModal.vue'
import FButton from '@/components/atoms/FButton.vue'
import RewardAdBadge from '@/components/atoms/RewardAdBadge.vue'
import { screens, voltGame } from '@/game/volt/host'
import { showRewardedAd } from '@/use/useAds'

const { t } = useI18n()
const busy = ref(false)

const watch = async (): Promise<void> => {
  if (busy.value) return
  busy.value = true
  try {
    const granted = await showRewardedAd()
    if (granted) voltGame.value?.continueRun()
    else voltGame.value?.restartRun()
  } finally {
    busy.value = false
  }
}
const restart = (): void => { if (!busy.value) voltGame.value?.restartRun() }
</script>

<template lang="pug">
  FModal(:model-value="screens.down" :is-closable="false" :title="t('volt.down.title')")
    .down
      FButton(type="warning" size="lg" :is-disabled="busy" @click="watch()")
        span.lbl
          RewardAdBadge
          | {{ t('volt.down.continue') }}
      FButton(type="secondary" icon="replay" :is-disabled="busy" :label="t(screens.downBeacon ? 'volt.down.beacon' : 'volt.down.restart')" @click="restart()")
</template>

<style scoped lang="sass">
.down
  display: flex
  flex-direction: column
  align-items: center
  gap: 1.6vmin
  min-width: min(80vw, 22rem)
.lbl
  display: inline-flex
  align-items: center
  gap: 0.5em
</style>
