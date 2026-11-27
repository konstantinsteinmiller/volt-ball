// @vitest-environment node
// (esbuild — pulled in by vite.config.ts — refuses to load under jsdom.)
import { describe, expect, it } from 'vitest'
import { resolve } from 'node:path'

// ─── Build: the opt-out metas survive every index.html transform ────────────
//
// The strip-SDK transforms in vite.config.ts edit index.html with regexes. A
// lazy comment match once started at the FIRST `<!--` in <head> and silently
// removed the forced-dark comment, both metas and the favicon from every
// non-Playgama build. Runs the real config's string transforms per mode.
describe('built index.html keeps the forced-dark opt-outs', () => {
  const modes = ['production', 'crazy-web', 'poki', 'playgama', 'gamepix', 'yandex', 'game-distribution', 'gamemonetize']
  it.each(modes)('%s', async (mode) => {
    const { readFileSync } = await import('node:fs')
    const cfgMod = (await import('../../vite.config')).default as unknown
    const cfg = typeof cfgMod === 'function'
      ? await (cfgMod as (e: { mode: string, command: string }) => unknown)({ mode, command: 'build' })
      : cfgMod
    let html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8')
    type P = { name?: string, apply?: unknown, transformIndexHtml?: unknown }
    const plugins = ((cfg as { plugins?: unknown[] }).plugins ?? []).flat(Infinity) as P[]
    for (const p of plugins) {
      if (!p || p.apply === 'serve' || typeof p.transformIndexHtml !== 'function') continue
      if (!/^(strip-|inject-csp)/.test(p.name ?? '')) continue // string-only transforms
      const out = (p.transformIndexHtml as (h: string, c: unknown) => unknown)(html, {})
      if (typeof out === 'string') html = out
    }
    expect(html).toContain('<meta name="color-scheme" content="dark only">')
    expect(html).toContain('<meta name="darkreader-lock">')
    expect(html).toContain('<link rel="icon" type="image/png" href="/images/brand/icon-192.png">')
    expect(html.indexOf('darkreader-lock')).toBeLessThan(html.indexOf('<script'))
    // Poki forbids a CSP meta; the opt-out metas are not CSP and stay.
    if (mode === 'poki') expect(html).not.toContain('Content-Security-Policy')
  }, 60_000)
})
