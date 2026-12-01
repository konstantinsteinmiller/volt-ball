/**
 * The bridge from the game's analytics tracker (src/game/volt/analytics.js) to Poki's `measure()`.
 *
 * A leaf file of its own, like pokiFunnel.ts: the `import('@/utils/pokiPlugin')` below must stay a plain string literal that Rollup resolves
 * (see pokiFunnel.ts for the history). The plugin is loaded once, early; until it is in, events wait in a queue, and from then on every
 * event goes to the SDK SYNCHRONOUSLY, so the `quit` events sent from `pagehide` leave in the same tick instead of after a promise.
 * `pokiMeasure` itself drops anything sent before the SDK has initialised, so the first events wait for `pokiPlugin()` to resolve.
 */
type Measure = (category: string, what: string, action: string) => void

let measure: Measure | null = null
const queue: [string, string, string][] = []
let started = false

const start = (): void => {
  if (started) return
  started = true
  void import('@/utils/pokiPlugin')
    .then(async ({ pokiPlugin, pokiMeasure }) => {
      await pokiPlugin() // joins the one init promise
      measure = pokiMeasure
      for (const e of queue.splice(0)) pokiMeasure(...e)
    })
    // measurement is decoration: a failure is a console warning, never an error against the game
    .catch((e) => console.warn('[analytics] poki measure unavailable', e))
}

export const emitPokiAnalytics = (category: string, what: string, action: string): void => {
  if (import.meta.env.VITE_APP_POKI !== 'true') return
  start()
  if (measure) measure(category, what, action)
  else if (queue.length < 200) queue.push([category, what, action])
}
