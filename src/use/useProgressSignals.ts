import { ref, type Ref } from 'vue'

/**
 * Portal-facing progress signals (GamePix score / level updates, leaderboards, analytics).
 * The game's progress module feeds these; platform plugins only read them, so a plugin never
 * has to import game code.
 */
export const gamesPlayedTotal: Ref<number> = ref(0)
/** Highest trial index the player has cleared (0 = none yet). */
export const maxStageReached: Ref<number> = ref(1)
