/**
 * Recorder-safe rendering. Session recorders (Poki playtests, rrweb-style tools) either replace the canvas drawing methods with
 * recording wrappers or snapshot canvases. Both choke on this game's fast path, which blits whole pre-baked canvases and
 * canvas-made patterns every frame: a wrapper has to serialise every canvas it is handed (megabytes per frame), a pattern cannot
 * be serialised at all, and a canvas that was painted once BEFORE the recorder started never reaches the recording. The result
 * was recordings that stay black. When a recorder is detected (or ?safe=1) the game paints the floor, the obstacles and the strip
 * backdrop straight from the loaded IMAGES on the visible canvases every frame, and keeps repainting its static canvases.
 */
const isNative = (f: unknown): boolean => typeof f === 'function' && /\[native code\]/.test(Function.prototype.toString.call(f))

let cached = false
let at = -1e9
const probe = (): boolean => {
  try {
    // NOT forced on Poki: Poki's playtest recorder hooks nothing, it streams canvases with captureStream(). Its black desktop
    // recordings came from it filming the transparent particle overlay (the largest canvas); src/utils/pokiRecording.ts fixes that.
    if (typeof location !== 'undefined' && /[?&]safe=1/.test(location.search)) return true
    if (typeof window === 'undefined') return false
    const w = window as unknown as Record<string, unknown>
    if (w.rrweb || w.__rrweb || w.rrwebRecord || w.__POKI_RECORDER__) return true
    const P = CanvasRenderingContext2D.prototype
    return !isNative(P.drawImage) || !isNative(P.fillRect) || !isNative(HTMLCanvasElement.prototype.getContext) || !isNative(HTMLCanvasElement.prototype.toDataURL)
  } catch { return false }
}
/** True while something is hooking the canvas API. Re-probed at most once a second (a recorder can start late). */
export const recorderSafe = (): boolean => {
  const now = typeof performance !== 'undefined' ? performance.now() : 0
  if (now - at > 1000) { at = now; cached = probe() }
  return cached
}
