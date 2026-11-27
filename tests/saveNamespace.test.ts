import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const OLD = ['merge-idle-war', 'merge_idle_war', 'MergeIdleWar', 'merge-golf-army', 'Merge Golf Army', 'merge_golf_army']
const OLD_PREFIX = /['"`](epic_|spinner_|ca_|mga_)[a-z]/

const walk = (dir: string, out: string[] = []): string[] => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) { if (name !== 'merge-golf-army') walk(p, out) }
    else if (/\.(ts|vue|mjs)$/.test(name)) out.push(p)
  }
  return out
}

describe('save namespace', () => {
  const files = [...walk('src'), ...walk('scripts')].filter(f => !f.endsWith('saveNamespace.test.ts'))
  it('no source file mentions the predecessor game id', () => {
    const hits = files.filter(f => OLD.some(o => readFileSync(f, 'utf8').includes(o)))
    expect(hits).toEqual([])
  })
  it('no persisted key uses a predecessor prefix (epic_/spinner_/ca_)', () => {
    const hits = files.filter(f => !f.includes('i18n') && OLD_PREFIX.test(readFileSync(f, 'utf8')))
    expect(hits).toEqual([])
  })
})
