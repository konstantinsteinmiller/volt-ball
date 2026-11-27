<script setup lang="ts">
import BakedImg from '@/components/atoms/BakedImg.vue'
import { useI18n } from 'vue-i18n'
import { mobileCheck } from '@/utils/function'
import { isMobilePortrait, isMobileLandscape } from '@/use/useUser'
import { isMuted, toggleMute } from '@/use/useCrazyMuteSync'
import { isMobileAudioMuted, toggleMobileAudioMute } from '@/use/useMobileAudioMute'
import icoSoundOn from '@/assets/ui-icons/sound-on.webp'
import icoSoundOff from '@/assets/ui-icons/sound-off.webp'

const { t } = useI18n({ useScope: 'global' })
</script>

<template lang="pug">
  //- Sized like the other utility buttons it stacks with (36px on a phone,
  //- 44px from `sm` up): the stacks sit beside the merge grid, and a wider
  //- button here would push the grid's cell narrower than it needs to be.
  //- The speaker is drawn here (SVG), never an emoji: emoji glyphs come from the OS font and look different on every device.
  div.flex.flex-col.items-end.gap-1
    //- Desktop: volume-based mute (Web Audio gain works here).
    button.rounded-full.backdrop-blur-sm.transition-all.cursor-pointer.flex.items-center.justify-center(
      v-if="!mobileCheck()"
      class="w-9 h-9 sm:w-11 sm:h-11 active:scale-95 pointer-events-auto"
      :aria-label="t('options.soundEffects')"
      :aria-pressed="isMuted"
      @click="toggleMute"
    )
      BakedImg.mute-ico(:src="isMuted ? icoSoundOff : icoSoundOn" alt="" draggable="false")
    //- Mobile: hard silence toggle. The OS volume rocker owns the device level,
    //- so this suspends all engine audio + blocks new music/SFX instead of
    //- changing volume — letting players run their own music app.
    button.rounded-full.backdrop-blur-sm.transition-all.cursor-pointer.flex.items-center.justify-center(
      v-else-if="isMobilePortrait || isMobileLandscape"
      class="w-9 h-9 sm:w-11 sm:h-11 active:scale-95 pointer-events-auto"
      :aria-label="t('options.soundEffects')"
      :aria-pressed="isMobileAudioMuted"
      @click="toggleMobileAudioMute"
    )
      BakedImg.mute-ico(:src="isMobileAudioMuted ? icoSoundOff : icoSoundOn" alt="" draggable="false")
</template>

<style scoped>
.mute-ico { width: 100%; height: 100%; object-fit: contain; filter: drop-shadow(0 2px 2px rgba(0, 0, 0, .55)); pointer-events: none; }
</style>
