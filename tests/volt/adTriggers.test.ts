// @vitest-environment node
// roadmap #ad-trigger-1: the level badge asks for a rewarded video, the energy bar (only mid-level) for an interstitial,
// only on builds with an ad provider, and neither shows a counter.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const hud = readFileSync('src/components/volt/VoltHud.vue', 'utf8')

describe('hidden ad triggers on the HUD', () => {
  it('the level badge asks for the rewarded one', () => {
    expect(hud).toContain('.stage-plate(@pointerdown="badgeTap")')
    expect(hud).toMatch(/badgeTap = [^\n]*hasAds[^\n]*registerAdChordTap\('rewarded'\)/)
  })

  it('the energy bar asks for the interstitial, only while a level is played', () => {
    expect(hud).toContain('VoltMeter.volt-row(@pointerdown="barTap")')
    expect(hud).toMatch(/barTap = [^\n]*hasAds[^\n]*phase === 'playing'[^\n]*registerAdChordTap\('interstitial'\)/)
  })

  it('stays off without an ad provider and shows no counter', () => {
    expect(hud).toContain("const hasAds = adProviderName !== 'noop'")
    expect(hud).not.toContain('adChordTapCount')
  })
})
