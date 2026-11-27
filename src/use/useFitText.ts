/**
 * Shrink a label's font just enough that its longest word fits its box.
 *
 * A label that may wrap still overflows when ONE word is wider than the space
 * it has — "OBRAŻENIA", "Väkivaltaisuus" — and in 39 languages some word always
 * is. The element must be allowed to shrink (`min-w-0` in a flex row, a capped
 * width), so its box is the space it really has; then this scales the computed
 * font size by box ÷ content, never below `minPx`, and re-fits whenever the
 * box, the text or the fonts change. Labels that already fit are untouched.
 */
import { onBeforeUnmount, ref, watch } from 'vue'

export const useFitText = (minPx = 7) => {
  const el = ref<HTMLElement | null>(null)
  let ro: ResizeObserver | null = null
  let mo: MutationObserver | null = null
  let frame = 0

  const fit = (): void => {
    frame = 0
    const e = el.value
    if (!e) return
    e.style.fontSize = ''
    const avail = e.clientWidth
    const need = e.scrollWidth
    if (avail <= 0 || need <= avail + 0.5) return
    const base = parseFloat(getComputedStyle(e).fontSize)
    e.style.fontSize = `${Math.max(minPx, Math.floor((base * avail / need) * 10) / 10)}px`
  }
  const schedule = (): void => {
    if (!frame && typeof requestAnimationFrame !== 'undefined') frame = requestAnimationFrame(fit)
  }

  const detach = (): void => {
    ro?.disconnect(); mo?.disconnect()
    ro = null; mo = null
    if (frame) cancelAnimationFrame(frame)
    frame = 0
  }

  watch(el, (e) => {
    detach()
    if (!e || typeof ResizeObserver === 'undefined') return
    ro = new ResizeObserver(schedule)
    ro.observe(e)
    if (e.parentElement) ro.observe(e.parentElement)
    mo = new MutationObserver(schedule)
    mo.observe(e, { characterData: true, childList: true, subtree: true })
    void document.fonts?.ready.then(schedule)
    schedule()
  }, { flush: 'post' })

  onBeforeUnmount(detach)
  return el
}
