// The dedicated mute button's state, one place for every screen that shows it. Same rule as the sibling games' FMuteButton:
// on a desktop the button zeroes the stored music and sound volumes (and restores them), on a phone it is a hard silence toggle
// (the OS volume rocker owns the device level, so the engine suspends instead). The mute lives in the existing volume settings,
// so it is saved with them and the Options sliders show it.
import { computed } from 'vue'
import { mobileCheck } from '@/utils/function'
import { isMobileLandscape, isMobilePortrait } from '@/use/useUser'
import { isMuted, toggleMute } from '@/use/useCrazyMuteSync'
import { isMobileAudioMuted, toggleMobileAudioMute } from '@/use/useMobileAudioMute'

export const useMuteButton = () => {
  const hard = computed(() => mobileCheck() && (isMobilePortrait.value || isMobileLandscape.value))
  const muted = computed(() => (hard.value ? isMobileAudioMuted.value : isMuted.value))
  const toggle = (): void => (hard.value ? toggleMobileAudioMute() : toggleMute())
  return { muted, toggle }
}
