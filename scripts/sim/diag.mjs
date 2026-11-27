// Where do the stones and the faith go? Per opponent: damage by source and cast share.
import { BASE_PERSONALITY } from '@/game/ai/ai'
import { OPPONENTS } from '@/game/story/opponents'
import { duelConfig } from '@/game/story/duel'
import { playMatch } from '@/game/match/play'
import { playerLoadoutFor } from '@/game/story/balance'
const N = Number(process.argv[2] ?? 200)
const median = { ...BASE_PERSONALITY, id: 'median-player', mistake: 0.1, castThreshold: 0.5, keepBias: 0.45 }
const tot = { dice: 0, god: 0, rounds: 0, faithIn: 0, casts: 0, matches: 0 }
const gods = {}
const avail = {}
for (const opp of OPPONENTS) {
  const loadout = playerLoadoutFor(opp)
  for (let i = 0; i < N; i++) {
    const cfg = duelConfig(opp, loadout, { seed: `d-${opp.id}-${i}`, starter: i % 2 ? 'P' : 'O' })
    const res = playMatch(cfg, { P: median, O: opp.personality }, `d${i}`)
    tot.matches++; tot.rounds += res.rounds
    for (const g of new Set([...loadout.gods, ...opp.loadout])) avail[g] = (avail[g] ?? 0) + 1
    let phase = 'dice'
    for (const e of res.match.log) {
      if (e.type === 'clash') phase = 'dice'
      if (e.type === 'god:effect') phase = 'god'
      if (e.type === 'stone' && e.delta < 0 && !['sudden', 'sobek-self'].includes(e.why)) { if (['axe', 'arrow'].includes(e.why)) tot.dice -= e.delta; else { tot.god -= e.delta; } }
      if (e.type === 'faith' && e.delta > 0 && ['gold', 'steal', 'start', 'surge', 'shu', 'offer'].includes(e.why)) tot.faithIn += e.delta
      if (e.type === 'god:cast' && !e.cancelled) { tot.casts++; gods[e.god] = (gods[e.god] ?? 0) + 1 }
    }
  }
}
const m = tot.matches
console.log(`per match: rounds ${(tot.rounds / m).toFixed(1)}  stones lost to dice ${(tot.dice / m).toFixed(1)}  to gods/other ${(tot.god / m).toFixed(1)}  faith income ${(tot.faithIn / m).toFixed(1)}  casts ${(tot.casts / m).toFixed(1)}`)
console.log(`per round: dice ${(tot.dice / tot.rounds).toFixed(2)}  gods ${(tot.god / tot.rounds).toFixed(2)}  faith ${(tot.faithIn / tot.rounds).toFixed(2)} (both sides)`)
const sum = Object.values(gods).reduce((a, b) => a + b, 0)
console.log(Object.entries(gods).sort((a, b) => b[1] - a[1]).map(([g, n]) => `${g} ${(100 * n / sum).toFixed(1)}%`).join('  '))
console.log('casts per match when in a loadout: ' + Object.keys(avail).map(g => `${g} ${((gods[g] ?? 0) / avail[g]).toFixed(2)}`).join('  '))
