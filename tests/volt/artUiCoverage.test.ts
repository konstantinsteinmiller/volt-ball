// @ts-nocheck
// The painted Storm Ink kit (src/assets/css/art-ui.sass) must cover every tech plate the game can show. A plate it misses
// keeps the shared template's cyan tech look, another game's UI (owner, 5 Dec 2026: "Level geschafft" after a stage read
// as Mega Droid's design).
import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const ART = readFileSync('src/assets/css/art-ui.sass', 'utf8')
// components no Volt Ball screen renders (checked by hand: nothing imports them)
const UNUSED = new Set(['FHudBadge.vue'])

/** Each `+tech-plate` in a component's style, with the selector it sits under. */
const plates = (file) => {
  const src = readFileSync(file, 'utf8')
  const lines = src.slice(src.indexOf('<style')).split('\n')
  const out = []
  lines.forEach((l, i) => {
    if (!l.includes('+tech-plate')) return
    const ind = l.length - l.trimStart().length
    for (let j = i - 1; j >= 0; j--) {
      const t = lines[j], ti = t.length - t.trimStart().length
      if (t.trim() && ti < ind && /^[.&]/.test(t.trim())) { out.push(t.trim()); return }
    }
  })
  return out
}

describe('the painted UI kit', () => {
  const dirs = ['src/components/volt', 'src/components/atoms', 'src/components/molecules']
  const files = dirs.flatMap((d) => readdirSync(d).filter((f) => f.endsWith('.vue') && !UNUSED.has(f)).map((f) => join(d, f)))
  it('skins every tech plate a Volt Ball screen can show', () => {
    const missing = []
    for (const f of files) for (const sel of plates(f)) {
      const names = [...sel.matchAll(/\.([\w-]+)/g)].map((m) => m[1])
      if (!names.some((n) => ART.includes('.' + n))) missing.push(`${f}: ${sel}`)
    }
    expect(missing).toEqual([])
    expect(files.length).toBeGreaterThan(15)
  })
  it('the stage-clear banner sits on the painted plaque, and the gold room banner loses its tech corner marks', () => {
    expect(ART).toMatch(/\.stage-clear\n\s+filter:[^\n]*\n\s+\.title\n(?:\s+[^\n]*\n){3}\s+background: var\(--art-plaque\)/)
    expect(ART).toMatch(/\.room-banner, \.room-banner\.is-gold/)
  })
})
