<script setup lang="ts">
/**
 * Options: sound and music volume, haptics, reduced motion, language, and restarting the save (asks first).
 * Language, volumes and the restart reuse the shared `options.*` strings; the two toggles are `tof.options.*`.
 */
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import useUser from '@/use/useUser'
import { setI18nLocale } from '@/i18n'
import FModal from '@/components/molecules/FModal.vue'
import FButton from '@/components/atoms/FButton.vue'
import FSlider from '@/components/atoms/FSlider.vue'
import FSelect from '@/components/atoms/FSelect.vue'
import FSwitch from '@/components/atoms/FSwitch.vue'
import RuneRibbon from '@/components/rune/RuneRibbon.vue'
import { LANGUAGES, LANGUAGE_AUTONYMS } from '@/utils/enums'
import { pickerOrder } from '@/i18n/languages'
import { fontStackFor } from '@/i18n/localeDirection'
import { resetProgress } from '@/use/useProgress'
import { prefs, setPref } from '@/use/usePrefs'
import { buzz } from '@/game/audio/haptics'

defineProps<{ isOpen: boolean }>()
const emit = defineEmits<{ (e: 'close'): void }>()

const { t, locale }: any = useI18n({ useScope: 'global' })
const appI18n: any = (window as any).__i18n
const { setSettingValue, userLanguage, userSoundVolume, userMusicVolume } = useUser()

const confirmReset = ref(false)
const doReset = (): void => {
  resetProgress()
  confirmReset.value = false
  window.setTimeout(() => window.location.reload(), 150)
}

// the dropdown shows the language actually on screen (the portal locale is never persisted), see main.ts
watch(userLanguage, async (v: string) => {
  if (appI18n) await setI18nLocale(appI18n, v)
  else locale.value = v
})

const languagesList = computed(() =>
  pickerOrder(LANGUAGES).map((l) => ({ value: l.code, label: LANGUAGE_AUTONYMS[l.code] ?? l.code, lang: l.bcp47, font: fontStackFor(l.code) }))
)

const onHaptics = (v: boolean): void => {
  setPref('haptics', v)
  if (v) buzz('lock')
}
</script>

<template lang="pug">
FModal(:model-value="isOpen" :is-closable="false" :title="t('options.title')" @update:model-value="emit('close')")
  .opt-grid
    FSlider(:model-value="userSoundVolume" :label="t('options.soundEffects')" :min="0" :max="1" :step="0.01" @update:modelValue="setSettingValue('sound', $event)")
    FSlider(:model-value="userMusicVolume" :label="t('options.music')" :min="0" :max="1" :step="0.01" @update:modelValue="setSettingValue('music', $event)")
    FSwitch(:model-value="prefs.haptics" @update:modelValue="onHaptics($event)") {{ t('tof.options.haptics') }}
    FSwitch(:model-value="prefs.reduceMotion" @update:modelValue="setPref('reduceMotion', $event)") {{ t('tof.options.reduceMotion') }}
    FSwitch(:model-value="prefs.colourBlind" @update:modelValue="setPref('colourBlind', $event)") {{ t('tof.options.colourBlind') }}
    .opt-field(class="z-[20]")
      FSelect(:label="t('options.language')" :options="languagesList" :model-value="locale" @update:model-value="setSettingValue('language', $event)")
    .opt-reset
      FButton(tone="ember" size="sm" block :sprigs="false" @click="confirmReset = true") {{ t('options.resetProgress') }}

  Teleport(to="body")
    Transition(name="rk-confirm")
      .reset-veil(v-if="confirmReset" role="alertdialog" aria-modal="true" @click.self="confirmReset = false")
        .reset-card
          RuneRibbon.reset-ribbon(tone="threat" :crest="false") {{ t('options.resetTitle') }}
          p.reset-body {{ t('tof.options.resetBody') }}
          FButton(tone="ember" block @click="doReset") {{ t('options.resetConfirm') }}
          FButton(tone="stone" block :sprigs="false" @click="confirmReset = false") {{ t('options.resetCancel') }}

  template(#footer)
    FButton(@click="emit('close')") {{ t('options.close') }}
</template>

<style lang="sass" scoped>
@use '@/assets/css/rune-kit' as *

.opt-grid
  display: flex
  flex-direction: column
  gap: 0.9rem
  padding: 0.3rem 0.4rem
  max-width: 22rem
  margin: 0 auto
.opt-field
  position: relative
  display: flex
  flex-direction: column
  gap: 0.3rem
.opt-reset
  padding-top: 0.4rem
.reset-veil
  position: fixed
  inset: 0
  z-index: 100000
  display: flex
  align-items: center
  justify-content: center
  padding: 16px
  background: var(--rk-scrim-threat)
.reset-card
  position: relative
  width: min(24rem, 100%)
  max-height: 92vh
  overflow-y: auto
  display: flex
  flex-direction: column
  align-items: center
  gap: 0.7rem
  padding: 1.1rem 1.2rem 1.2rem
  +rk-panel
  box-shadow: inset 0 0 0 0.13em rgba(255, 90, 70, 0.85), inset 0 0 0 0.3em rgba(5, 11, 18, 0.55), var(--rk-glow-threat), var(--rk-depth-3)
.reset-ribbon
  font-size: 1.15rem
  margin-top: 0.1rem
.reset-body
  +rk-body
  font-size: var(--rk-t-sm)
  text-align: center
.rk-confirm-enter-active
  transition: opacity 0.2s
  .reset-card
    animation: rk-pop 0.42s var(--rk-ease-spring) both
.rk-confirm-leave-active
  transition: opacity 0.15s
.rk-confirm-enter-from, .rk-confirm-leave-to
  opacity: 0
</style>
