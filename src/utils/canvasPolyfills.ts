/**
 * Canvas API gaps in older browsers. `CanvasRenderingContext2D.roundRect` is missing before Chrome 99, Safari 16 and Firefox 112:
 * on those the painted arena floor (arenaArt) and the battle strip's HP bars threw on their first draw, so a player on such a
 * browser saw a black table and no battle strip (a Poki recording showed exactly that). Installed once, before anything draws.
 */
type Radii = number | DOMPointInit | (number | DOMPointInit)[]

const radiusOf = (r: number | DOMPointInit | undefined): number => (typeof r === 'number' ? r : Math.max(0, Number(r?.x) || 0))

/** The four corner radii (top-left, top-right, bottom-right, bottom-left) from the 1-4 values `roundRect` accepts. */
export const cornerRadii = (radii: Radii | undefined): [number, number, number, number] => {
  const list = (Array.isArray(radii) ? radii : [radii ?? 0]).map(radiusOf)
  const [a = 0, b = a, c = a, d = b] = list
  return list.length === 1 ? [a, a, a, a] : list.length === 2 ? [a, b, a, b] : list.length === 3 ? [a, b, c, b] : [a, b, c, d]
}

export const roundRectFallback = function (this: Pick<CanvasPath, 'moveTo' | 'lineTo' | 'arcTo' | 'closePath'>, x: number, y: number, w: number, h: number, radii?: Radii): void {
  if (w < 0) { x += w; w = -w }
  if (h < 0) { y += h; h = -h }
  const lim = Math.min(w, h) / 2
  const [tl, tr, br, bl] = cornerRadii(radii).map(r => Math.min(r, lim)) as [number, number, number, number]
  this.moveTo(x + tl, y)
  this.lineTo(x + w - tr, y); this.arcTo(x + w, y, x + w, y + tr, tr)
  this.lineTo(x + w, y + h - br); this.arcTo(x + w, y + h, x + w - br, y + h, br)
  this.lineTo(x + bl, y + h); this.arcTo(x, y + h, x, y + h - bl, bl)
  this.lineTo(x, y + tl); this.arcTo(x, y, x + tl, y, tl)
  this.closePath()
}

export const installCanvasPolyfills = (): void => {
  const protos: { roundRect?: unknown }[] = []
  if (typeof CanvasRenderingContext2D !== 'undefined') protos.push(CanvasRenderingContext2D.prototype)
  if (typeof Path2D !== 'undefined') protos.push(Path2D.prototype)
  if (typeof OffscreenCanvasRenderingContext2D !== 'undefined') protos.push(OffscreenCanvasRenderingContext2D.prototype)
  for (const p of protos) if (typeof p.roundRect !== 'function') Object.defineProperty(p, 'roundRect', { value: roundRectFallback, writable: true, configurable: true })
}
