// Paint a list of Art Desk jobs, and while the account's image limit is reached, try again every hour until all are in.
//   node scripts/art/volt/paint-retry.mjs [--first HH:MM] [--every 60] [--tries 24] <job> [job ...]
// A job counts as done when its painted file is newer than this run's start (so a repaint of an existing sheet counts too).
// It stops early when waiting cannot help (signed out, a consent or other dialog: someone has to answer it).
// Each attempt goes through the worker budget; the waiting itself holds no slot.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const painted = join(root, 'art-sheets', 'painted')
const args = process.argv.slice(2)
const opt = (name, fallback) => { const i = args.indexOf(`--${name}`); return i < 0 ? fallback : args.splice(i, 2)[1] }
const first = opt('first', null), every = Number(opt('every', 60)), tries = Number(opt('tries', 24))
const jobs = args
const since = Date.now()
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const stamp = () => new Date().toTimeString().slice(0, 5)
const done = (id) => ['png', 'jpg', 'webp'].some((e) => { const f = join(painted, `${id}.${e}`); return existsSync(f) && statSync(f).mtimeMs > since })

if (first) {
  const [h, m] = first.split(':').map(Number)
  const at = new Date(); at.setHours(h, m, 0, 0)
  if (at.getTime() > Date.now()) { console.log(`${stamp()} first try at ${first}`); await pause(at.getTime() - Date.now()) }
}
const log = join(painted, 'run.log')
for (let n = 1; n <= tries; n++) {
  const pending = jobs.filter((id) => !done(id))
  if (!pending.length) break
  console.log(`${stamp()} try ${n}/${tries}: ${pending.join(' ')}`)
  const mark = existsSync(log) ? readFileSync(log, 'utf8').length : 0
  spawnSync(process.execPath, [join(homedir(), '.claude/skills/worker-budget/budget.mjs'), 'run', '--', process.execPath, join(root, 'scripts/art/volt/paint.mjs'), ...pending], { cwd: root, stdio: 'ignore' })
  const said = existsSync(log) ? readFileSync(log, 'utf8').slice(mark) : ''
  const left = jobs.filter((id) => !done(id))
  console.log(`${stamp()} painted ${jobs.length - left.length}/${jobs.length}`)
  if (!left.length) break
  const blocked = said.match(/\[(SIGNED_OUT|CONSENT|BROWSER)\][^\n]*/)
  if (blocked) { console.log(`${stamp()} stopping, someone has to act: ${blocked[0]}`); process.exit(2) }
  const why = said.match(/\[[A-Z_]+\][^\n]*/)
  console.log(`${stamp()} ${why ? why[0] : 'not all painted'}; next try in ${every} min`)
  if (n < tries) await pause(every * 60_000)
}
const left = jobs.filter((id) => !done(id))
console.log(left.length ? `${stamp()} gave up, still missing: ${left.join(' ')}` : `${stamp()} all painted: ${jobs.join(' ')}`)
process.exit(left.length ? 1 : 0)
