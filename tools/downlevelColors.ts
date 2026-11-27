/**
 * Rewrites the FINISHED css so it contains no modern colour syntax: every oklch() becomes a hex colour and every color-mix() whose
 * inputs are known (theme variables, hex, transparent) becomes a plain rgba colour. Tailwind v4 ships oklch() palettes and
 * color-mix() opacity colours, which
 *  - older WebViews / tablets (Chrome < 111, Safari < 16.2) drop or mis-draw, and
 *  - session-recording and screenshot tools built on html2canvas-style renderers cannot even parse: they THROW on the first
 *    oklch()/color-mix() computed colour and the whole recording stays black.
 * Declarations that still depend on a runtime custom property (color-mix(... var(--accent) ...)) are left untouched.
 */
import postcss, { type Declaration, type Root } from 'postcss'
import { formatHex8, parse, type Color } from 'culori'

const rgba = (c: Color): string => {
  const h = formatHex8(c)
  return h ?? ''
}

/** Replace every var(--name) whose value is known; unknown vars stay. */
const substitute = (value: string, vars: Map<string, string>): string => {
  let out = value
  for (let i = 0; i < 6 && out.includes('var('); i++) {
    const next = out.replace(/var\((--[\w-]+)(?:,\s*([^)]*))?\)/g, (m, name: string) => vars.get(name) ?? m)
    if (next === out) break
    out = next
  }
  return out
}

const toColor = (s: string): Color | undefined => {
  const t = s.trim()
  if (t === 'transparent') return { mode: 'rgb', r: 0, g: 0, b: 0, alpha: 0 }
  return parse(t)
}

/** Mix two colours the way color-mix() does for the srgb / oklab spaces we meet (premultiplied alpha, straight channel mix). */
const mix = (a: Color, pa: number, b: Color, pb: number): Color | undefined => {
  const ra = parse(formatHex8(a) ?? ''), rb = parse(formatHex8(b) ?? '')
  if (!ra || !rb || ra.mode !== 'rgb' || rb.mode !== 'rgb') return undefined
  const sum = pa + pb
  const wa = pa / sum, wb = pb / sum
  const aa = (ra.alpha ?? 1), ab = (rb.alpha ?? 1)
  const alpha = aa * wa + ab * wb
  if (alpha === 0) return { mode: 'rgb', r: 0, g: 0, b: 0, alpha: 0 }
  const ch = (x: number, y: number) => (x * aa * wa + y * ab * wb) / alpha
  return { mode: 'rgb', r: ch(ra.r, rb.r), g: ch(ra.g, rb.g), b: ch(ra.b, rb.b), alpha }
}

const MIX = /color-mix\(\s*in\s+[\w-]+(?:\s+(?:shorter|longer|increasing|decreasing)\s+hue)?\s*,\s*((?!\s*color-mix)[^,()]+?(?:\([^()]*\))?)\s*(?:(\d+(?:\.\d+)?)%)?\s*,\s*((?!\s*color-mix)[^,()]+?(?:\([^()]*\))?)\s*(?:(\d+(?:\.\d+)?)%)?\s*\)/

/** Evaluate innermost color-mix() calls until none is left or one cannot be resolved. */
const evalMixes = (value: string): string => {
  let out = value
  for (let i = 0; i < 8; i++) {
    const m = MIX.exec(out)
    if (!m) break
    const ca = toColor(m[1]!), cb = toColor(m[3]!)
    if (!ca || !cb) break
    let pa = m[2] !== undefined ? parseFloat(m[2]) : undefined
    let pb = m[4] !== undefined ? parseFloat(m[4]) : undefined
    if (pa === undefined && pb === undefined) { pa = 50; pb = 50 } else if (pa === undefined) pa = 100 - pb! ; else if (pb === undefined) pb = 100 - pa
    const c = mix(ca, pa!, cb, pb!)
    if (!c) break
    out = out.slice(0, m.index) + rgba(c) + out.slice(m.index + m[0].length)
  }
  return out
}

const OKLCH = /(?:oklch|oklab|lab|lch)\([^()]*\)/g
const convertLiterals = (value: string): string => value.replace(OKLCH, m => { const c = parse(m); return c ? rgba(c) || m : m })

export const downlevelCss = async (css: string): Promise<string> => {
  const root: Root = postcss.parse(css)
  const vars = new Map<string, string>()
  // 1. literals first (palette variables), remembering each custom property's plain value
  root.walkDecls((d: Declaration) => {
    if (!/oklch|oklab|lab\(|lch\(/.test(d.value)) return
    d.value = convertLiterals(d.value)
  })
  root.walkDecls((d: Declaration) => { if (d.prop.startsWith('--') && !/var\(|color-mix/.test(d.value)) vars.set(d.prop, d.value.trim()) })
  // Tailwind's own registered defaults for the shadow alpha (an @property initial value, invisible to a static pass)
  if (!vars.has('--tw-shadow-alpha')) vars.set('--tw-shadow-alpha', '100%')
  // 2. color-mix with known inputs
  root.walkDecls((d: Declaration) => {
    if (!d.value.includes('color-mix(')) return
    const v = evalMixes(substitute(d.value, vars))
    if (v !== d.value) d.value = v
  })
  // 3. gradient interpolation spaces ("to bottom in oklab"): older engines and html2canvas cannot parse them; plain sRGB is the same look at these sizes
  root.walkDecls((d: Declaration) => {
    if (d.prop === '--tw-gradient-position' || /gradient\(/.test(d.value)) {
      const v = d.value.replace(/\s+in\s+(?:oklab|oklch|srgb-linear|srgb|lab|lch|hsl|hwb|display-p3|xyz)(?:\s+(?:shorter|longer|increasing|decreasing)\s+hue)?/g, '')
      if (v !== d.value) d.value = v
    }
  })
  return root.toString()
}

/** Vite plugin: run on every emitted .css asset of a production build. */
export const downlevelColorsPlugin = () => ({
  name: 'downlevel-colors',
  apply: 'build' as const,
  enforce: 'post' as const,
  async generateBundle(_o: unknown, bundle: Record<string, { type: string; source?: unknown; fileName: string }>) {
    for (const f of Object.values(bundle)) {
      if (f.type !== 'asset' || !f.fileName.endsWith('.css') || typeof f.source !== 'string') continue
      f.source = await downlevelCss(f.source)
    }
  }
})
