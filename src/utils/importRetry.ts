/**
 * A lazy chunk that never arrives (a phone dropping its connection mid-boot; Safari's words: "Importing a module script
 * failed.", P4D's Errors page on 0.8.1) leaves the player on a black page: the game's view or the App shell is a chunk
 * of its own. So such an import is tried again after a short wait, and if it still fails the page is reloaded ONCE
 * (a minute's guard in sessionStorage stops a loop when the build itself is broken, and the error then surfaces as before).
 */

/** The messages browsers give a dynamic import or a CSS preload whose file did not load. */
export const CHUNK_ERROR =
  /Importing a module script failed|Failed to fetch dynamically imported module|error loading dynamically imported module|Unable to preload CSS|Load failed/i

export const isChunkError = (e: unknown): boolean => CHUNK_ERROR.test(String((e as { message?: unknown })?.message ?? e))

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/** `load()` again after 0.5 s, then 1 s, while it fails like a chunk that did not arrive; any other error at once. */
export const importRetry = async <T>(load: () => Promise<T>, { tries = 3, waitMs = 500, wait = sleep } = {}): Promise<T> => {
  for (let i = 1; ; i++) {
    try { return await load() } catch (e) {
      if (i >= tries || !isChunkError(e)) throw e
      await wait(waitMs * i)
    }
  }
}

export const RELOAD_KEY = 'volt.chunkReload'

/** Reload the page, unless this page already did so in the last minute (or storage is out of reach). True when it reloads. */
export const reloadOnce = (
  storage: Pick<Storage, 'getItem' | 'setItem'> | null = globalThis.sessionStorage ?? null,
  now = Date.now(),
  reload = () => globalThis.location?.reload()
): boolean => {
  try {
    if (!storage) return false
    if (now - Number(storage.getItem(RELOAD_KEY) || 0) < 60_000) return false
    storage.setItem(RELOAD_KEY, String(now))
  } catch { return false }
  reload()
  return true
}
