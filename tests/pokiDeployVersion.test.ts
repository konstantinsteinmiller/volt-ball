import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
// @ts-expect-error plain ESM tool script without types
import { bumpBase, bumpPatch, isNewer, lastUploaded, recordUpload, writeVersion } from '../tools/poki-deploy/lib/version.mjs'

describe('poki deploy: which number the next run uses', () => {
  let home = ''
  const old = { h: process.env.HOME, u: process.env.USERPROFILE }
  beforeEach(() => { home = mkdtempSync(join(tmpdir(), 'poki-ver-')); process.env.HOME = home; process.env.USERPROFILE = home })
  afterEach(() => { process.env.HOME = old.h; process.env.USERPROFILE = old.u; rmSync(home, { recursive: true, force: true }) })

  it('compares x.y.z numerically', () => {
    expect(isNewer('0.3.10', '0.3.9')).toBe(true)
    expect(isNewer('0.3.3', '0.3.3')).toBe(false)
    expect(isNewer('1.0.0', '0.9.99')).toBe(true)
  })
  it('bumps from package.json when nothing newer was uploaded', () => {
    expect(bumpBase('0.3.3', 'g1')).toBe('0.3.3')
    expect(bumpPatch(bumpBase('0.3.3', 'g1'))).toBe('0.3.4')
  })
  it('continues past a number an earlier run uploaded without a passing QA', () => {
    recordUpload('g1', '0.3.4')
    expect(lastUploaded('g1')).toBe('0.3.4')
    expect(bumpPatch(bumpBase('0.3.3', 'g1'))).toBe('0.3.5')
    // another game's uploads never count, and a package.json that caught up wins
    expect(bumpBase('0.3.3', 'g2')).toBe('0.3.3')
    expect(bumpBase('0.4.0', 'g1')).toBe('0.4.0')
  })
  it('rewrites only the version line (restoring the old number leaves the rest of the file alone)', () => {
    const f = join(home, 'package.json')
    const raw = '{\r\n  "name": "x",\r\n  "version": "0.3.3",\r\n  "private": true\r\n}\r\n'
    writeFileSync(f, raw)
    writeVersion(f, '0.3.4')
    writeVersion(f, '0.3.3')
    expect(readFileSync(f, 'utf8')).toBe(raw)
  })
})
