import { describe, expect, it } from 'vitest'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

/**
 * ─── The Rune & Gold UI kit (roadmap #11) ───────────────────────────────────
 *
 * The kit is tokens (rune-tokens.sass), mixins (_rune-kit.sass), global
 * keyframes (rune.sass) and painted pieces (src/assets/ui-kit, cut from the
 * Art Desk paintings by scripts/art/ui-cut.py). These checks keep the parts
 * agreeing with each other, and keep two measured traps from coming back.
 */
const ROOT = resolve(__dirname, '..')
const read = (p: string): string => readFileSync(join(ROOT, p), 'utf8')

const walk = (dir: string, out: string[] = []): string[] => {
  for (const e of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
    const rel = `${dir}/${e.name}`
    if (e.isDirectory()) walk(rel, out)
    else if (/\.(vue|sass|scss)$/.test(e.name)) out.push(rel)
  }
  return out
}

describe('Rune & Gold kit', () => {
  it('every painted piece the kit imports exists (and the four corners are all there)', () => {
    const art = read('src/components/rune/uiKitArt.ts')
    const files = [...art.matchAll(/from '@\/assets\/ui-kit\/([^']+)'/g)].map((m) => m[1]!)
    expect(files).toEqual(expect.arrayContaining(['ribbon.webp', 'ribbon-threat.webp', 'corner-tl.webp', 'corner-tr.webp', 'corner-bl.webp', 'corner-br.webp', 'close.webp', 'stone.webp']))
    for (const f of files) expect(existsSync(join(ROOT, 'src/assets/ui-kit', f)), f).toBe(true)
  })

  it('every --rk-* token a component reads is defined in rune-tokens.sass (or set at runtime)', () => {
    const tokens = read('src/assets/css/rune-tokens.sass')
    const defined = new Set([...tokens.matchAll(/^\s+(--rk-[a-z0-9-]+):/gm)].map((m) => m[1]!))
    // set by warmUiKit() / per component as a local recolour knob
    for (const runtime of ['--rk-stone', '--rk-fill', '--rk-lip', '--rk-hairline', '--rk-candy-ink']) defined.add(runtime)
    const used = new Set<string>()
    for (const f of walk('src')) for (const m of read(f).matchAll(/var\((--rk-[a-z0-9-]+)/g)) used.add(m[1]!)
    const missing = [...used].filter((t) => !defined.has(t))
    expect(missing).toEqual([])
  })

  it('no custom property carries a // comment on its own line (Sass keeps it IN the value)', () => {
    // `--tb: min(38px, 8.4vh) // why` compiled to an invalid value, the toolbar
    // buttons fell back to `width: auto` and shrank one after another (measured).
    const bad: string[] = []
    for (const f of walk('src')) {
      read(f).split('\n').forEach((line, i) => {
        if (/^\s*--[a-z0-9-]+\s*:.*\s\/\/\s/.test(line)) bad.push(`${f}:${i + 1}`)
      })
    }
    expect(bad).toEqual([])
  })

  it('the defeat ribbon uses the re-dyed painting, never a hue-rotate filter (it turned the gold trim blue)', () => {
    const ribbon = read('src/components/rune/RuneRibbon.vue')
    expect(ribbon).toContain('UI_ART.ribbonThreat')
    expect(ribbon).not.toMatch(/hue-rotate/)
  })

  it('the standard button is the glossy material: no sheen band, no shine sweep, no gold hairline (they read as a glow)', () => {
    const btn = read('src/components/atoms/FButton.vue')
    expect(btn).toContain('+rk-glossy')
    expect(btn).toContain('+rk-light-points')
    expect(btn).not.toMatch(/rk-btn__shine|rk-btn__gloss|rk-shimmer|--rk-hairline/)
  })

  it('the kit stylesheet is loaded globally', () => {
    expect(read('src/assets/css/index.sass')).toMatch(/@use '\.\/rune'/)
  })
})

describe('UI sounds (roadmap #12) and their staging (roadmap #8)', () => {
  it('every UI sound has its rendered file, and every one is decoded early (preloadUiSounds)', async () => {
    const { UI_SOUNDS } = await import('@/use/uiSound')
    for (const n of UI_SOUNDS) expect(existsSync(join(ROOT, 'public/audio/sfx', n + '.ogg')), n).toBe(true)
    expect(read('src/use/useSoundPreload.ts')).toMatch(/UI_SOUNDS\.map/)
    expect(read('scripts/sfx/render-ui-sounds.mjs')).toContain("'" + UI_SOUNDS[0] + "'")
  })

  it('the kit is staged: every painted piece is in exactly one of the boot / window / late sets', () => {
    const art = read('src/components/rune/uiKitArt.ts')
    const set = (name: string): string[] => {
      const head = `${name}: readonly string[] = [`
      const at = art.indexOf(head)
      if (at < 0) return []
      const from = at + head.length
      return art.slice(from, art.indexOf(']', from)).split(',').map((x) => x.trim()).filter(Boolean)
    }
    const all = [...set('UI_BOOT_SET'), ...set('UI_WINDOW_SET'), ...set('UI_LATE_SET')]
    expect(new Set(all).size).toBe(all.length)
    expect(all.sort()).toEqual(['close', 'cornerBl', 'cornerBr', 'cornerSBl', 'cornerSBr', 'cornerSTl', 'cornerSTr', 'cornerTl', 'cornerTr', 'crest', 'divider', 'finial', 'medallion', 'plaque', 'ribbon', 'ribbonThreat', 'sprig', 'stone', 'stud'])
  })
})

describe('FButton (kit button)', () => {
  const mountButton = async (props: Record<string, unknown>) => {
    const { mount } = await import('@vue/test-utils')
    const FButton = (await import('@/components/atoms/FButton.vue')).default
    return mount(FButton, { props, slots: { default: 'Go' } })
  }

  it('a tap emits click', async () => {
    const w = await mountButton({})
    await w.trigger('click')
    expect(w.emitted('click')).toHaveLength(1)
    expect(w.classes()).toContain('is-gold')
  })

  it('a disabled button answers with "refused", never click', async () => {
    const w = await mountButton({ isDisabled: true })
    await w.trigger('click')
    expect(w.emitted('click')).toBeUndefined()
    expect(w.emitted('refused')).toHaveLength(1)
    expect(w.attributes('aria-disabled')).toBe('true')
  })

  it('legacy props map onto tones: secondary is sky, rewarded is moss with the film badge', async () => {
    expect((await mountButton({ type: 'secondary' })).classes()).toContain('is-sky')
    const r = await mountButton({ rewarded: true })
    expect(r.classes()).toContain('is-moss')
    expect(r.find('.rk-btn__film').exists()).toBe(true)
  })
})
