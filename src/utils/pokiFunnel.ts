/**
 * The first-session funnel's Poki `measure()` calls (first shot / merge / hole / 60 s / 180 s / first fail / first retry).
 *
 * This lives in a file of its own, and the obfuscator skips it (vite.config.ts, `exclude`), for one reason: the `import('@/utils/pokiPlugin')`
 * below must reach Rollup as a plain string literal so the `@/` alias is resolved at build time. The obfuscator's `stringArray` pass moves
 * string literals into an indirection table, and an import specifier in the table is never rewritten: the browser then meets the bare
 * `@/utils/pokiPlugin` at runtime ("TypeError: Failed to resolve module specifier") on every funnel step. That is exactly what P4D's Errors
 * page showed for the Poki builds since 4 Nov 2026 (388 game loads on 8 Nov, "estimated impact 58%"), because GolfScene.vue, which used to hold
 * this import, is obfuscated like the rest of the game. A leaf this small costs next to nothing in lost obfuscation; the Poki deploy gate and
 * tests/platforms/dynamicImportLiterals.test.ts keep any other file from doing the same.
 */
export const reportPokiFunnel = (step: string): void => {
  if (import.meta.env.VITE_APP_POKI !== 'true') return
  void import('@/utils/pokiPlugin')
    .then(async ({ pokiPlugin, pokiMeasure }) => {
      await pokiPlugin()
      pokiMeasure('funnel', step, 'reached')
    })
    // measurement is decoration: a failure here is a warning in the console, never an error against the game on P4D's Errors page
    .catch(e => console.warn('[funnel] measure failed', e))
}
