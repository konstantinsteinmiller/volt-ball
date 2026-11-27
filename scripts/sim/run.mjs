// Headless balance simulator (GDD section 12). Plays the real match core with the real AI.
//
//   node --import ./scripts/art/ts-resolve.mjs scripts/sim/run.mjs [--n 400] [--only khenti] [--json out.json]
//
// Reports per opponent: player win rate (a "median player" policy against the opponent's personality), average rounds,
// starter advantage and god pick rates. Targets live in src/game/story/balance.ts and are asserted by tests/game/balance.test.ts.
import { writeFileSync } from 'node:fs'
import { BASE_PERSONALITY } from '@/game/ai/ai'
import { OPPONENTS } from '@/game/story/opponents'
import { duelConfig } from '@/game/story/duel'
import { playMatch } from '@/game/match/play'
import { playerLoadoutFor } from '@/game/story/balance'

const args = process.argv.slice(2)
const arg = (name, def) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args[i + 1] : def
}
const N = Number(arg('n', 400))
const only = arg('only', '')
const jsonOut = arg('json', '')

const median = { ...BASE_PERSONALITY, id: 'median-player', mistake: 0.1, castThreshold: 0.5, keepBias: 0.45 }

const rows = []
const t0 = Date.now()
for (const opp of OPPONENTS) {
  if (only && opp.id !== only) continue
  const loadout = playerLoadoutFor(opp)
  let wins = 0
  let rounds = 0
  let starterWins = 0
  const casts = {}
  for (let i = 0; i < N; i++) {
    const starter = i % 2 === 0 ? 'P' : 'O'
    const cfg = duelConfig(opp, loadout, { seed: `${opp.id}-${i}`, starter })
    const res = playMatch(cfg, { P: median, O: opp.personality }, `sim-${i}`)
    if (res.winner === 'P') wins++
    if (res.winner === starter) starterWins++
    rounds += res.rounds
    for (const e of res.match.log) if (e.type === 'god:cast' && !e.cancelled) casts[e.god] = (casts[e.god] ?? 0) + 1
  }
  rows.push({ id: opp.id, kind: opp.kind, stones: opp.stones, win: wins / N, rounds: rounds / N, starter: starterWins / N, casts })
  console.log(
    `${opp.id.padEnd(16)} ${String(opp.stones).padStart(2)} stones  win ${(100 * wins / N).toFixed(0).padStart(3)}%  rounds ${(rounds / N).toFixed(1).padStart(5)}  starter ${(100 * starterWins / N).toFixed(0)}%`
  )
}
console.log(`\n${N} matches per opponent in ${((Date.now() - t0) / 1000).toFixed(1)} s`)
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(rows, null, 2))
