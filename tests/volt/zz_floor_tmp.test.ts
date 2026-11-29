// @ts-nocheck
import { it } from 'vitest'
import { makeGame, fight, floorFighter, perchCharger, floorCharger } from './bossBot'
import { applyDifficulty } from '@/game/volt/difficulty.js'

/** a person sees, then presses: every decision lands `lag` steps late */
const slow = (pol, lag = 26) => { let q = []; return (g, st) => { if (st.reset || st.t < 0.01) q = []; q.push(pol(g, st)); return q.length > lag ? q.shift() : { move: 0, beam: true } } }

it('floor', () => {
  for (const diff of (process.env.DIFFS || 'easy,medium').split(',')) {
    applyDifficulty(diff)
    for (const [lv, name] of [[2, 'gunner'], [5, 'diver'], [8, 'warden'], [11, 'overlord']]) for (const [pn, pol] of [['floor', floorFighter], ['perch', perchCharger], ['idle-floor', floorCharger]]) {
      let wins = 0, deaths = 0, time = 0, best = 99
      const N = 8
      for (let s = 1; s <= N; s++) { const r = fight(makeGame(lv, s * 7 + 1), slow(pol), 240); if (r.won) { wins++; time += r.t } deaths += r.deaths.length; best = Math.min(best, r.armor) }
      console.log('R', diff.padEnd(8), name.padEnd(8), pn.padEnd(10), wins + '/' + N, wins ? (time / wins).toFixed(0) + 's' : '-', 'deaths', (deaths / N).toFixed(1), 'bars left min', best)
    }
  }
  applyDifficulty('easy')
}, 900000)
