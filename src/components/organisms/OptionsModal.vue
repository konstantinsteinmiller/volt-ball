<script setup lang="ts">
/**
 * Options: a General tab (volumes, reduced motion, language, restart) and, on a desktop, a Controls tab: the keyboard layout
 * (detected, or picked) and one row per action to rebind its key. Effects and music volume, reduced motion, language, and restarting the save
 * (asks first). Volume and language reuse the shared `options.*` strings.
 * Reduced motion calms the engine's shake, flashes and hit-stop.
 */
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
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
import { ACTIONS, bindKey, bindingsChanged, codesFor, isBindable, primaryCode, resetBindings, type Action } from '@/game/volt/keyBindings'
import { keyboard, keyLabel, LAYOUTS, setAutoLayout, setManualLayout, type KeyWords, type Layout } from '@/game/volt/keyLabels'
import { artUrl } from '@/game/volt/art.js'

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

// ─── Controls (desktop): keyboard layout + key rebinding ────────────────────
// Keys are PHYSICAL (keyBindings.ts); the layout only decides what they are CALLED (keyLabels.ts). Auto-detect on: the detected layout
// names them; off: the one picked here does. A phone or tablet has no Controls tab: its pad needs no keys.
const touchFirst = ref(false)
onMounted(() => { touchFirst.value = !!window.matchMedia?.('(pointer: coarse)').matches })
const tab = ref<'general' | 'controls'>('general')
const words = t as KeyWords
const layoutList = LAYOUTS.map((l) => ({ value: l, label: l.toUpperCase() }))
const detectedName = computed(() => (keyboard.detected ?? 'qwerty').toUpperCase())
const pickLayout = (v: string): void => { if ((LAYOUTS as string[]).includes(v)) setManualLayout(v as Layout) }
/** What a row is called: the three directions share the word "Move" and an arrow. */
const ARROW: Partial<Record<Action, string>> = { left: '◀', right: '▶', down: '▼' }
const actionName = (a: Action): string => (ARROW[a] ? `${t('volt.legend.move')} ${ARROW[a]}` : t(`volt.options.actions.${a}`))
/** The other keys that still work an action (arrows, W, J …), dim beside its main key (never the main key's own word again: the
 *  two Shift keys are one "Shift"). */
const alternates = (a: Action): string => {
  const main = keyLabel(primaryCode(a), words)
  return [...new Set(codesFor(a).slice(1).map((c) => keyLabel(c, words)))].filter((l) => l !== main).join(' · ')
}
/** ...and the mouse button that does the same (the shot: left, the burst: right), as the painted mouse. Never rebound. */
const MOUSE: Partial<Record<Action, { src: string | null; name: string }>> = {
  beam: { src: artUrl('ui/mouse-left'), name: 'volt.keys.mouseLeft' },
  radial: { src: artUrl('ui/mouse-right'), name: 'volt.keys.mouseRight' }
}

/** The action waiting for its new key, if any. */
const capturing = ref<Action | null>(null)
const onCapture = (e: KeyboardEvent): void => {
  const a = capturing.value
  if (!a) return
  // Ours alone: the game's own key handler must not also act on this press (nor the modal on Escape).
  e.preventDefault()
  e.stopImmediatePropagation()
  if (e.code === 'Escape') { stopCapture(); return }
  if (!isBindable(e.code)) return
  bindKey(a, e.code)
  stopCapture()
}
const stopCapture = (): void => {
  capturing.value = null
  window.removeEventListener('keydown', onCapture, true)
}
const startCapture = (a: Action): void => {
  if (capturing.value === a) { stopCapture(); return }
  capturing.value = a
  window.addEventListener('keydown', onCapture, true)
}
watch(tab, stopCapture)
watch(() => props.isOpen, (o) => { if (!o) { stopCapture(); tab.value = 'general' } })
onUnmounted(stopCapture)
</script>

<template lang="pug">
FModal(:model-value="isOpen" :title="t('options.title')" @update:model-value="emit('close')")
  .opt-tabs(v-if="!touchFirst" role="tablist")
    button.opt-tab(type="button" role="tab" :aria-selected="tab === 'general'" :class="{ 'is-on': tab === 'general' }" @click="tab = 'general'") {{ t('options.title') }}
    button.opt-tab(type="button" role="tab" :aria-selected="tab === 'controls'" :class="{ 'is-on': tab === 'controls' }" @click="tab = 'controls'") {{ t('volt.options.controls') }}
  .opt-grid.is-keys(v-if="tab === 'controls' && !touchFirst")
    FSwitch(:model-value="keyboard.auto" @update:modelValue="setAutoLayout($event)") {{ t('volt.options.keyboard.auto') }}
    p.opt-note(v-if="keyboard.auto") {{ t('volt.options.keyboard.detected', { layout: detectedName }) }}
    .opt-field(v-else)
      FSelect(:label="t('volt.options.keyboard.layout')" :options="layoutList" :model-value="keyboard.manual" @update:model-value="pickLayout")
    .opt-head
      span {{ t('volt.options.keyboard.bindings') }}
      button.reset-keys(type="button" :disabled="!bindingsChanged()" @click="resetBindings()") {{ t('volt.options.keyboard.reset') }}
    p.opt-note.is-press(v-if="capturing") {{ t('volt.options.keyboard.press') }}
    ul.bindings
      li.bind-row(v-for="a in ACTIONS" :key="a" :class="{ 'is-waiting': capturing === a }")
        span.bind-name {{ actionName(a) }}
        span.bind-alt(v-if="alternates(a)") {{ alternates(a) }}
        template(v-if="MOUSE[a]")
          img.bind-mouse(v-if="MOUSE[a].src" :src="MOUSE[a].src" :alt="t(MOUSE[a].name)" :title="t(MOUSE[a].name)" draggable="false")
          span.bind-alt(v-else) {{ t(MOUSE[a].name) }}
        button.bind-key(type="button" :class="{ waiting: capturing === a }" @click="startCapture(a)") {{ capturing === a ? '…' : keyLabel(primaryCode(a), words) }}
    .opt-actions
      FButton(type="primary" block :label="t('options.close')" @click="emit('close')")
  .opt-grid(v-else)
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
.opt-tabs
  display: flex
  gap: 0.4rem
  width: min(84vw, 22rem)
  margin: 0 auto 0.5rem
.opt-tab
  flex: 1
  padding: 0.35rem 0.5rem
  border-radius: 0.5rem
  border: 2px solid #141a33
  background: rgba(20, 30, 60, 0.7)
  color: #bcd2ff
  font-family: inherit
  font-size: clamp(0.7rem, 2.4vmin, 0.85rem)
  text-transform: uppercase
  cursor: pointer
  &.is-on
    background: #3f86ff
    color: #fff
.opt-grid.is-keys
  width: min(88vw, 26rem)
.opt-note
  margin: 0
  padding: 0 0.2rem
  color: #fff
  opacity: 0.75
  font-size: clamp(0.65rem, 2.2vmin, 0.8rem)
  line-height: 1.25
  &.is-press
    opacity: 1
    color: #ffd23a
.opt-head
  display: flex
  align-items: center
  justify-content: space-between
  gap: 0.5rem
  padding: 0.2rem 0.2rem 0
  color: #fff
  font-size: clamp(0.7rem, 2.4vmin, 0.85rem)
  text-transform: uppercase
.bindings
  display: flex
  flex-direction: column
  gap: 4px
  max-height: min(40vh, 18rem)
  overflow-y: auto
  margin: 0
  padding: 0 4px
  list-style: none
.bind-row
  display: flex
  align-items: center
  gap: 8px
  padding: 3px 6px
  border-radius: 8px
  background: rgba(0, 0, 0, 0.22)
  &.is-waiting
    background: rgba(255, 210, 58, 0.18)
.bind-name
  flex: 1
  text-align: left
  color: #fff
  font-size: clamp(0.7rem, 2.4vmin, 0.85rem)
  line-height: 1.2
.bind-alt
  color: #fff
  opacity: 0.45
  font-size: clamp(0.6rem, 2vmin, 0.72rem)
  white-space: nowrap
.bind-mouse
  height: 2em
  width: auto
  flex: none
.bind-key
  min-width: 2.6em
  height: 1.9em
  padding: 0 0.55em
  border-radius: 0.4em
  background: #f4f7ff
  border: 2px solid #141a33
  box-shadow: 0 0.18em 0 #141a33
  color: #141a33
  font-family: inherit
  font-size: 0.8rem
  white-space: nowrap
  cursor: pointer
  &.waiting
    background: #ffd84a
    animation: key-wait 0.9s ease-in-out infinite
.reset-keys
  padding: 2px 10px
  border-radius: 8px
  border: 2px solid #141a33
  background: #6f8cff
  color: #fff
  font-family: inherit
  font-size: 0.7rem
  text-transform: uppercase
  cursor: pointer
  &:disabled
    opacity: 0.45
    cursor: default
@keyframes key-wait
  50%
    transform: scale(1.08)
</style>
