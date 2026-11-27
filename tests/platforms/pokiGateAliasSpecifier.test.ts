import { afterEach, describe, expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
// @ts-expect-error — a plain .mjs release tool with no type declarations
import { runGates } from '../../tools/poki-deploy/lib/gates.mjs'

/**
 * The Poki deploy gate that looks for a bare `@/…` module specifier in a built chunk: the shape of the bug P4D's Errors page reported for
 * the obfuscated builds ("TypeError: Failed to resolve module specifier '@/utils/pokiPlugin'", 388 game loads on 2026-11-08).
 */
const made: string[] = []
afterEach(() => { for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true }) })

const dist = (chunk: string): string => {
  const d = mkdtempSync(join(tmpdir(), 'poki-gate-'))
  made.push(d)
  mkdirSync(join(d, 'assets'))
  writeFileSync(join(d, 'index.html'), '<html><head><script src="https://game-cdn.poki.com/scripts/v2/poki-sdk.js"></script></head></html>')
  writeFileSync(join(d, 'assets', 'GolfScene-abc.js'), chunk)
  return d
}
const gate = (d: string) => (runGates({ dist: d, zip: null }).results as { level: string; name: string; detail?: string }[]).find(r => r.name.startsWith('no unresolved'))!

describe('the Poki deploy gate for a surviving @/ specifier', () => {
  it('fails a chunk that still holds the dynamic import of the alias', () => {
    const g = gate(dist('const a=["foo","@/utils/pokiPlugin","bar"];import(a[1]).then(m=>m.pokiPlugin())'))
    expect(g.level).toBe('fail')
    expect(g.detail).toContain('GolfScene-abc.js')
    expect(g.detail).toContain('@/utils/pokiPlugin')
  })

  it('passes a chunk whose imports were resolved to relative chunk files, and ordinary strings with an @', () => {
    const g = gate(dist('import("./pokiFunnel-9f2.js").then(m=>m.reportPokiFunnel("x"));const mail="a@b.c",at="@name",path="/x/@/y"'))
    expect(g.level).toBe('pass')
  })
})
