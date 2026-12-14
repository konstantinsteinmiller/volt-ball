// node scripts/mkq.mjs <tag> <versionId> <date,date...>  → scripts/q-<tag>.json (labels, labelsDev, devices, dates)
import { writeFileSync } from 'node:fs'
const [tag, vid, ds] = process.argv.slice(2)
const dates = ds.split(',')
const base = [['team_id', '==', '84d59def-1f3c-491a-97f3-5e96369b5b23'], ['p4d_game_id', '==', 'b5145cb0-d20d-4fd3-ac90-7e2c5748f92f'], ['date', 'in', dates], ['p4d_version_id', '==', vid]]
const sums = ['gameplays', 'starts', 'completes', 'fails', 'lefts'].map((f) => ({ field: f, aggregate: 'sum' }))
const q = (group, select) => ({ from: 'dbt_p4d_game_events_v2', select: [...group.map((f) => ({ field: f })), ...select], where: { expressions: base }, group, order: [{ field: 'gameplays', direction: 'desc' }], limit: 20000 })
const out = {
  [`labels-${tag}`]: q(['category', 'action', 'label'], sums),
  [`labelsDev-${tag}`]: q(['device_category', 'category', 'action', 'label'], [{ field: 'gameplays', aggregate: 'sum' }]),
  [`devices-${tag}`]: q(['device_category'], [{ field: 'gameplays', aggregate: 'sum' }]),
  [`dates-${tag}`]: q(['date'], [{ field: 'gameplays', aggregate: 'sum' }])
}
writeFileSync(`scripts/q-${tag}.json`, JSON.stringify(out, null, 1))
console.log('wrote', Object.keys(out))
