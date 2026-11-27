// Source-level pin: the first-load interstitial is armed for GameMonetize AND
// GamePix. The arm is a DCE'd `import.meta.env` branch in the splash, so no
// unit test can import it — and a missing arm fails no other test while the
// build ships with zero first-load ads (GameMonetize's rejection text: "Ads
// should be shown the first time after the game loads").
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const src = readFileSync(resolve(__dirname, '../../src/components/atoms/FLogoProgress.vue'), 'utf8')
const armLine = src.split('\n').findIndex((l) => l.includes('armFirstLoadInterstitial()'))

describe('first-load interstitial arm', () => {
  it('exists and is guarded by both portal flags', () => {
    expect(armLine).toBeGreaterThan(0)
    const guard = src.split('\n').slice(armLine - 3, armLine).join('\n')
    expect(guard).toContain("import.meta.env.VITE_APP_GAMEPIX === 'true'")
    expect(guard).toContain("import.meta.env.VITE_APP_GAME_MONETIZE === 'true'")
  })

  it('is the only first-ad path (the dead first-PLAY module stays gone)', () => {
    expect(() => readFileSync(resolve(__dirname, '../../src/use/useFirstStartInterstitial.ts'))).toThrow()
  })
})
