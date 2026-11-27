/**
 * Centre `el` inside its nearest scrolling ancestor — smoothly, or at once for
 * `prefers-reduced-motion`. Returns false when there is nothing to scroll.
 *
 * Unlike `el.scrollIntoView` this never scrolls the page or any outer
 * container, and it survives a scale transform on an ancestor (a modal's
 * pop-in): the offset is read in screen px and divided by the scroller's
 * current scale, so the target `scrollTop` is in layout px at any moment of
 * the animation.
 */

export const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const isScroller = (n: HTMLElement): boolean => {
  const oy = window.getComputedStyle(n).overflowY
  return oy === 'auto' || oy === 'scroll'
}

export const scrollerOf = (el: HTMLElement): HTMLElement | null => {
  for (let n = el.parentElement; n; n = n.parentElement) if (isScroller(n)) return n
  return null
}

/** The `scrollTop` that centres `el` in `scroller` (clamped to the range). */
export const centredScrollTop = (scroller: HTMLElement, el: HTMLElement): number => {
  const sr = scroller.getBoundingClientRect()
  const er = el.getBoundingClientRect()
  const scale = scroller.offsetHeight > 0 && sr.height > 0 ? sr.height / scroller.offsetHeight : 1
  const offset = (er.top - sr.top) / scale
  const elH = er.height / scale
  const top = scroller.scrollTop + offset - (scroller.clientHeight - elH) / 2
  const max = Math.max(0, scroller.scrollHeight - scroller.clientHeight)
  return Math.round(Math.max(0, Math.min(max, top)))
}

export const scrollIntoScroller = (el: HTMLElement, reduced: boolean = prefersReducedMotion()): boolean => {
  const scroller = scrollerOf(el)
  if (!scroller) return false
  const top = centredScrollTop(scroller, el)
  if (typeof scroller.scrollTo === 'function') scroller.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' })
  else scroller.scrollTop = top
  return true
}
