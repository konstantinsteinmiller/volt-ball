// A key the code asks for and the English file lacks renders as the raw key on
// screen ("volt.level.13") in EVERY language, and the parity test cannot see it:
// parity compares the locale files with each other, not with the code. This
// closes the gap from both ends — every literal key in the source exists, and
// every key family built from game data (a stage, a boss, a canvas label, a
// legend action) has an entry for every member of the data.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import en from '@/i18n/locales/en'
import { LEVELS } from '@/game/volt/levels.js'

const has = (key: string): boolean => {
  let node: unknown = en
  for (const part of key.split('.')) {
    if (node === null || typeof node !== 'object') return false
    node = (node as Record<string, unknown>)[part]
  }
  return typeof node === 'string'
}

const walk = (dir: string, out: string[] = []): string[] => {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f)
    if (p.includes(join('i18n', 'locales'))) continue
    if (statSync(p).isDirectory()) walk(p, out)
    else if (/\.(ts|vue|js)$/.test(f)) out.push(p)
  }
  return out
}

describe('every key the code asks for exists in English', () => {
  it('literal t() / te() / spawnLabel() keys', () => {
    const missing: string[] = []
    for (const file of walk(join(__dirname, '../../src'))) {
      const src = readFileSync(file, 'utf8')
      for (const m of src.matchAll(/\b(?:t|te|spawnLabel)\(\s*'([a-zA-Z][\w-]*(?:\.[\w-]+)+)'/g)) {
        const key = m[1] as string
        if (!has(key)) missing.push(`${key}  (${file.split(/[\\/]src[\\/]/)[1]})`)
      }
    }
    expect(missing).toEqual([])
  })

  it('a name for every stage, and a name + title for every boss', () => {
    const missing: string[] = []
    for (const lv of LEVELS) {
      if (!has(`volt.level.${lv.id}`)) missing.push(`volt.level.${lv.id}`)
      if (lv.boss) for (const k of ['name', 'title']) if (!has(`volt.boss.${lv.id}.${k}`)) missing.push(`volt.boss.${lv.id}.${k}`)
    }
    expect(missing).toEqual([])
  })

  it('every legend action a stage lists', () => {
    const ids = new Set(LEVELS.flatMap((lv: { legend?: string[] }) => lv.legend ?? []))
    expect([...ids].filter((id) => !has(`volt.legend.${id}`))).toEqual([])
  })

  it('the result, boss and canvas copy the components build at run time', () => {
    const keys = [
      'volt.result.extracted', 'volt.result.bossDown', 'volt.result.stageClear', 'volt.result.systemPurged',
      'volt.fx.overpowered', 'volt.fx.retry', 'volt.fx.respawn', 'volt.fx.shielded',
      'volt.tut.hold', 'volt.tut.tap', 'volt.legend.hold', 'volt.boss.warning'
    ]
    expect(keys.filter((k) => !has(k))).toEqual([])
  })
})
