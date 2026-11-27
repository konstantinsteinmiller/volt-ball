import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'

/**
 * ─── BakedImg never sizes itself from its own backing store ─────────────────
 *
 * paint() sets the canvas backing store to layout size × devicePixelRatio. A
 * canvas with no CSS size takes its layout size FROM that backing store, so
 * every ResizeObserver tick multiplied it by the DPR: the level select's stars
 * (their CSS rule lost in a restyle) ran to 33 million px on a 3× phone and
 * repainted forever. BakedImg now pins an axis the page does not size.
 */
const proto = HTMLCanvasElement.prototype
let restore: (() => void) | null = null

beforeEach(() => {
  // jsdom has no layout: a canvas's client size is its CSS size when set, else its backing size (what browsers do)
  const rects = Element.prototype.getClientRects
  Object.defineProperty(proto, 'clientWidth', { configurable: true, get(this: HTMLCanvasElement) { return this.style.width ? parseFloat(this.style.width) : this.width } })
  Object.defineProperty(proto, 'clientHeight', { configurable: true, get(this: HTMLCanvasElement) { return this.style.height ? parseFloat(this.style.height) : this.height } })
  Element.prototype.getClientRects = function () { return [{}] as unknown as DOMRectList }
  Object.defineProperty(window, 'devicePixelRatio', { configurable: true, value: 3 })
  restore = () => {
    delete (proto as unknown as Record<string, unknown>).clientWidth
    delete (proto as unknown as Record<string, unknown>).clientHeight
    Element.prototype.getClientRects = rects
  }
})
afterEach(() => { restore?.(); restore = null })

describe('BakedImg size', () => {
  it('an unsized canvas is pinned to 32 css px and its backing store stays at 32 × dpr', async () => {
    const { mount } = await import('@vue/test-utils')
    const BakedImg = (await import('@/components/atoms/BakedImg.vue')).default
    const w = mount(BakedImg, { props: { src: '' }, attachTo: document.body })
    await nextTick()
    const c = w.find('canvas').element as HTMLCanvasElement
    expect(c.style.width).toBe('32px')
    expect(c.style.height).toBe('32px')
    expect(c.width).toBe(96)
    w.unmount()
  })

  it('a canvas given a size keeps it (no pin over a real size)', async () => {
    const { mount } = await import('@vue/test-utils')
    const BakedImg = (await import('@/components/atoms/BakedImg.vue')).default
    const w = mount(BakedImg, { props: { src: '', width: 18, height: 18 }, attachTo: document.body })
    await nextTick()
    const c = w.find('canvas').element as HTMLCanvasElement
    expect(c.style.width).toBe('18px')
    expect(c.width).toBe(54)
    w.unmount()
  })
})
