<script setup lang="ts">
/**
 * Options: effects and music volume, reduced motion, language, and restarting the save
 * (asks first). Volume and language reuse the shared `options.*` strings.
 * Reduced motion calms the engine's shake, flashes and hit-stop.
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
import ConfirmDialog from '@/components/atoms/ConfirmDialog.vue'
import { LANGUAGES, LANGUAGE_AUTONYMS } from '@/utils/enums'
import { pickerOrder } from '@/i18n/languages'
import { fontStackFor } from '@/i18n/localeDirection'
import { prefs, setPref } from '@/use/usePrefs'
import { resetVoltProgress } from '@/game/volt/progress'
import { DIFFICULTIES } from '@/game/volt/difficulty.js'
import { requestTutorialReplay } from '@/game/volt/tutorialSave'
import { loadCores } from '@/game/volt/cores'

const props = defineProps<{ isOpen: boolean }>()
const emit = defineEmits<{ (e: 'close'): void }>()

const { t, locale }: any = useI18n({ useScope: 'global' })
const appI18n: any = (window as any).__i18n
const { setSettingValue, userLanguage, userSoundVolume, userMusicVolume } = useUser()

const confirmReset = ref(false)
/** The golden hero is unlocked by the first golden core (B-side rooms). Read each time the window opens. */
const hasCore = ref(false)
watch(() => props.isOpen, (o) => { if (o) hasCore.value = loadCores().length > 0 }, { immediate: true })
/** Stage 1 again with the first-play coach, every lesson fresh (VoltScene restarts it). */
const replayTutorial = (): void => {
  requestTutorialReplay()
  emit('close')
}
const doReset = (): void => {
  resetVoltProgress()
  confirmReset.value = false
  window.setTimeout(() => window.location.reload(), 150)
}

// the dropdown shows the language actually on screen (the portal locale is never persisted), see main.ts
watch(userLanguage, async (v: string) => {
  if (appI18n) await setI18nLocale(appI18n, v)
  else locale.value = v
})

const difficultyList = computed(() => DIFFICULTIES.map((d) => ({ value: d, label: t(`volt.difficulty.${d}`) })))
const graphicsList = computed(() => (['auto', 'full', 'lite'] as const).map((g) => ({ value: g, label: t(`volt.graphics.${g}`) })))
const languagesList = computed(() =>
  pickerOrder(LANGUAGES).map((l) => ({ value: l.code, label: LANGUAGE_AUTONYMS[l.code] ?? l.code, lang: l.bcp47, font: fontStackFor(l.code) }))
)
</script>

<template lang="pug">
FModal(:model-value="isOpen" :title="t('options.title')" @update:model-value="emit('close')")
  .opt-grid
    FSlider(:model-value="userSoundVolume" :label="t('options.soundEffects')" :min="0" :max="1" :step="0.01" @update:modelValue="setSettingValue('sound', $event)")
    FSlider(:model-value="userMusicVolume" :label="t('options.music')" :min="0" :max="1" :step="0.01" @update:modelValue="setSettingValue('music', $event)")
    FSwitch(:model-value="prefs.reduceMotion" @update:modelValue="setPref('reduceMotion', $event)") {{ t('volt.options.reduceMotion') }}
    FSwitch(:model-value="prefs.ghost" @update:modelValue="setPref('ghost', $event)") {{ t('volt.options.ghost') }}
    FSwitch(v-if="hasCore" :model-value="prefs.golden" @update:modelValue="setPref('golden', $event)") {{ t('volt.options.golden') }}
    .opt-field
      FSelect(:label="t('volt.options.difficulty')" :options="difficultyList" :model-value="prefs.difficulty" @update:model-value="setPref('difficulty', $event)")
    .opt-field
      FSelect(:label="t('volt.options.graphics')" :options="graphicsList" :model-value="prefs.graphics" @update:model-value="setPref('graphics', $event)")
    .opt-field
      FSelect(:label="t('options.language')" :options="languagesList" :model-value="locale" @update:model-value="setSettingValue('language', $event)")
    .opt-actions
      FButton(type="secondary" size="sm" block :label="t('volt.tut.replay')" @click="replayTutorial")
      FButton(type="danger" size="sm" block :label="t('options.resetProgress')" @click="confirmReset = true")
      FButton(type="primary" block :label="t('options.close')" @click="emit('close')")
  ConfirmDialog(
    v-if="confirmReset"
    :title="t('options.resetTitle')"
    :confirm-label="t('options.resetConfirm')"
    danger
    @confirm="doReset"
    @cancel="confirmReset = false"
  ) {{ t('volt.options.resetBody') }}
</template>

<style lang="sass" scoped>
.opt-grid
  display: flex
  flex-direction: column
  gap: clamp(0.35rem, 1.2vh, 0.9rem)
  padding: 0.3rem 0.4rem
  width: min(84vw, 22rem)
  margin: 0 auto
.opt-field
  position: relative
  z-index: 20
  display: flex
  flex-direction: column
  gap: 0.3rem
.opt-actions
  display: flex
  flex-direction: column
  gap: 0.6rem
  padding-top: 0.4rem
</style>
