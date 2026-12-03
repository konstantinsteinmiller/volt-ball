/**
 * The Poki SDK's own checks on `PokiSDK.measure(category, what, action)`, copied from poki-sdk.js (read 3 Dec 2026).
 *
 * A call that fails one is DROPPED and logged with console.error, and P4D's Errors page counts that against the game:
 * 0.5.1 sent `time / L07 / 60-120` (three runs of digits), and the error reached 69 % of the fit test's game loads while
 * the events themselves never arrived. Pure, so the analytics tests can hold every label to it.
 */
export const measureProblem = (category: string, what: string, action: string): string | null => {
  if (category === '' || what === '') return 'category and what are required'
  if ([category, what, action].some((v) => /[^A-Za-z0-9_: .+|-]/.test(v))) return 'only A-Z a-z 0-9 space - _ : . + | are allowed'
  if ([category, what, action].join(' ').split(/\d+|\{n\}/i).length - 1 > 2) return 'at most 2 runs of digits across the three values'
  return null
}
