import { describe, expect, it } from 'vitest'
import { downlevelCss } from '../tools/downlevelColors'

describe('downlevelColors', () => {
  it('turns oklch palettes and theme-var opacity colours into plain colours', async () => {
    const css = ':root{--color-white:#fff;--color-red-500:oklch(63.7% .237 25.331)}.a{color:var(--color-red-500)}@supports (color:color-mix(in lab,red,red)){.b{color:color-mix(in oklab,var(--color-white) 60%,transparent)}}'
    const out = await downlevelCss(css)
    expect(out).not.toMatch(/oklch|color-mix\(in oklab/)
    expect(out).toMatch(/--color-red-500:\s*#[0-9a-f]{6,8}/i)
    expect(out).toMatch(/\.b\{color:#ffffff99\}/i)
  })
  it('leaves runtime-variable mixes alone', async () => {
    const out = await downlevelCss('.c{background:color-mix(in srgb,var(--accent) 70%,#fff)}')
    expect(out).toContain('var(--accent)')
  })
})

describe('downlevelColors gradients and shadows', () => {
  it('drops the oklab interpolation hint and resolves the nested shadow mix', async () => {
    const css = ':root{--color-cyan-400:#00bcff}.g{--tw-gradient-position:to bottom in oklab;background-image:linear-gradient(var(--tw-gradient-stops))}.s{--tw-shadow-color:color-mix(in oklab,color-mix(in oklab,var(--color-cyan-400) 60%,transparent) var(--tw-shadow-alpha),transparent)}'
    const out = await downlevelCss(css)
    expect(out).toContain('--tw-gradient-position:to bottom')
    expect(out).not.toMatch(/in oklab/)
    expect(out).toMatch(/--tw-shadow-color:\s*#00bcff99/i)
  })
})

describe('downlevelColors nested mixes from an oklch palette', () => {
  it('fully resolves a shadow colour built from an oklch theme colour', async () => {
    const out = await downlevelCss(':root{--color-cyan-400:oklch(78.9% .154 211.53)}.s{--tw-shadow-color:color-mix(in oklab, color-mix(in oklab, var(--color-cyan-400) 60%, transparent) var(--tw-shadow-alpha), transparent)}')
    expect(out).not.toMatch(/color-mix|oklch/)
  })
})
