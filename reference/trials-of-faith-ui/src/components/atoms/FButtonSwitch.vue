<script setup lang="ts" generic="T extends string | number">
// Fancy multi-option pill switch with the same gold gradient + 3D drop-shadow
// look as the rest of the arena UI. Renders one button per option; the active
// one is highlighted. Click events bubble up via `click` so the parent can
// decide whether to actually change the model value (e.g. gating a choice
// behind a rewarded video). An option can be `disabled` (e.g. its rewarded ad
// cannot fill right now) and carry its own `ariaLabel`.

interface Option {
  value: T
  disabled?: boolean
  ariaLabel?: string
}

interface Props {
  modelValue: T
  options: Option[]
  /** Tighter padding + type for compact HUDs. */
  compact?: boolean
  /** Accessible name of the whole group. */
  groupLabel?: string
}

withDefaults(defineProps<Props>(), { compact: false, groupLabel: undefined })
const emit = defineEmits<{
  (e: 'update:modelValue', value: T): void
  (e: 'click', value: T): void
}>()

const onClick = (value: T) => {
  emit('click', value)
  emit('update:modelValue', value)
}
</script>

<template lang="pug">
  div.button-switch.relative.inline-block(role="group" :aria-label="groupLabel")
    //- 3D drop-shadow base
    //- Corner radius scales with the pill's height (compact ~20px, regular
    //- ~30px) so both sizes keep the same rounded-rect silhouette instead of
    //- the compact one collapsing into a capsule.
    div.absolute.inset-0(class="bg-[#1a2b4b]" :class="compact ? 'rounded-lg translate-y-0.5' : 'rounded-xl translate-y-1'")
    //- Pill body
    div.relative.flex.overflow-hidden.shadow-lg(
      class="bg-gradient-to-b from-[#0f1a30] to-[#1a2b4b] border-[#0f1a30]"
      :class="compact ? 'rounded-lg border' : 'rounded-xl border-2'"
    )
      //- Flex wrapper + stretched button: a block wrapper would give the
      //- inline button a line box sized by the inherited font, leaving a gap
      //- above/below the highlight wherever the button's own type is smaller.
      div.relative.button-wrap.flex(v-for="option in options" :key="option.value")
        button.relative.flex.items-center.justify-center.cursor-pointer.transition-all.font-black.game-text.leading-none(
          class="active:scale-95 disabled:cursor-default disabled:opacity-40 disabled:active:scale-100"
          :class="[\
            compact ? 'px-2 py-1 text-[10px]' : 'px-3 py-1.5 text-xs sm:text-sm',\
            modelValue === option.value \
              ? 'bg-gradient-to-b from-[#ffcd00] to-[#f7a000] text-white shadow-inner' \
              : 'text-white/60 hover:text-white'\
          ]"
          :disabled="option.disabled"
          :aria-label="option.ariaLabel"
          :aria-pressed="modelValue === option.value"
          @click="onClick(option.value)"
        )
          slot(name="default" :option="option" :is-active="modelValue === option.value") {{ option.value }}
        slot(name="hint" :option="option" :is-active="modelValue === option.value")
</template>
