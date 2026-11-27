/**
 * Node loader hook for the paint tools: lets Node import the game's pure art modules (game/art/portraits.ts, emblems.ts,
 * artSheet.ts) even though they pull in the runtime seam. The seam's two browser-only imports are swapped for stubs, so every
 * import here yields the DRAWING (publicAssetExists is false, the base url is empty): a reference is never a shipped painting.
 *
 *   node --import ./scripts/art/ts-resolve.mjs --import ./scripts/art/tof/node-stubs.mjs scripts/art/tof/paint.mjs <cmd>
 */
import { registerHooks } from 'node:module'

const STUBS = {
  '@/use/usePublicManifest': 'export const publicAssetExists = () => false',
  '@/utils/function': 'export const prependBaseUrl = (u) => u'
}

registerHooks({
  resolve(specifier, context, next) {
    if (STUBS[specifier]) return { url: `data:text/javascript,${encodeURIComponent(STUBS[specifier])}`, shortCircuit: true }
    return next(specifier, context)
  }
})
