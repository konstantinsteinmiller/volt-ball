// The wordless lesson coach's "is a lesson holding the table?" flag. The coach itself arrives with the Trial 0 lessons
// (roadmap R-400..R-418); until then no lesson holds anything. Kept as a module so the audio and pause shell keeps its seam.
import { computed, ref } from 'vue'

/** The lesson currently on screen, if any. */
export const lessonStep = ref<string | null>(null)
export const tutorialActive = computed(() => lessonStep.value !== null)
/** A lesson that waits for the player's first input holds the clock; none do yet. */
export const tutorialHoldsBattle = computed(() => false)
