/**
 * One shared, cached, retrying image loader. Everything the player sees in the golf scene is painted onto CANVASES from these
 * bitmaps (floor, strip backdrop + tower, every icon) instead of living as <img> / CSS background elements: a screen recorder, a
 * DOM-replay or a capture of the canvas then shows the real game, and a late or failed file leaves a coloured fallback behind
 * instead of a black hole.
 */
const cache = new Map<string, Promise<HTMLImageElement | null>>()

const attempt = (src: string): Promise<HTMLImageElement | null> => new Promise(resolve => {
  if (typeof Image === 'undefined') return resolve(null)
  const img = new Image()
  img.decoding = 'async'
  img.onload = () => { void (img.decode?.().catch(() => undefined) ?? Promise.resolve()).then(() => resolve(img)) }
  img.onerror = () => resolve(null)
  img.src = src
})

/** Resolves with the decoded image, or null after 3 tries (never rejects). A failed result is not cached, so the next call retries. */
export const loadBaked = (src: string): Promise<HTMLImageElement | null> => {
  const hit = cache.get(src)
  if (hit) return hit
  const p = (async () => {
    for (let i = 0; i < 3; i++) {
      const img = await attempt(src)
      if (img) return img
      await new Promise(r => setTimeout(r, 400 * (i + 1)))
    }
    cache.delete(src)
    return null
  })()
  cache.set(src, p)
  return p
}

/** Already-loaded image, if any (sync, for per-frame draws). */
const ready = new Map<string, HTMLImageElement>()
export const bakedNow = (src: string): HTMLImageElement | null => {
  const r = ready.get(src)
  if (r) return r
  void loadBaked(src).then(i => { if (i) ready.set(src, i) })
  return null
}

/** Loads (and decodes) `src` into the SAME cache the per-frame draws read, so bakedNow(src) answers on the very first frame. Never rejects. */
export const preloadBaked = async (src: string): Promise<void> => {
  const i = await loadBaked(src)
  if (i) ready.set(src, i)
}

/** Draw `img` inside the box (x, y, w, h) like CSS object-fit: contain, centred. */
export const drawContain = (ctx: CanvasRenderingContext2D, img: CanvasImageSource & { naturalWidth?: number; naturalHeight?: number; width: number; height: number }, x: number, y: number, w: number, h: number): void => {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height
  if (!iw || !ih || w <= 0 || h <= 0) return
  const s = Math.min(w / iw, h / ih)
  ctx.drawImage(img, x + (w - iw * s) / 2, y + (h - ih * s) / 2, iw * s, ih * s)
}

/** Draw `img` over the box like CSS background-size: cover, centred. */
export const drawCover = (ctx: CanvasRenderingContext2D, img: CanvasImageSource & { naturalWidth?: number; naturalHeight?: number; width: number; height: number }, w: number, h: number): void => {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height
  if (!iw || !ih) return
  const s = Math.max(w / iw, h / ih)
  ctx.drawImage(img, (w - iw * s) / 2, (h - ih * s) / 2, iw * s, ih * s)
}
