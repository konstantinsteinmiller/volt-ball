/**
 * Paint the Storm Ink production sheets through the Art Desk's Gemini driver.
 *
 *   node scripts/art/volt/paint.mjs              # every job not yet painted
 *   node scripts/art/volt/paint.mjs bg-vault     # only these jobs (re-roll)
 *   node scripts/art/volt/paint.mjs --dry        # write the prompts, paint nothing
 *
 * Text-only (this account's Gemini refuses attachments). Throttle 90 s + up to
 * 60 s jitter between generations, the shared daily cap across ALL projects
 * (~/.art-desk/usage.json), one re-roll per job, and a hard stop on a quota
 * message, a sign-out, a dialog, or 3 failures in a row. Returns land in
 * art-sheets/painted/<job>.<png|jpg>; the prompts in art-sheets/prompts/.
 */
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { homedir } from 'node:os'
import { Gemini } from '../../../art-styles/tools/art-desk/gemini.mjs'
import { imageSize } from '../../../art-styles/tools/art-desk/jobs.mjs'
import { countGeneration, usedToday } from '../../../art-styles/tools/art-desk/usage.mjs'
import { JOBS as SHEET_JOBS } from './prompts.mjs'
import { COVER_JOBS } from './coverPrompts.mjs'
import { FOE_JOBS } from './foePrompts.mjs'
import { FLIGHT_JOBS } from './flightPrompts.mjs'

// cover scenarios are only painted when asked for by name
const JOBS = [...SHEET_JOBS, ...COVER_JOBS, ...FOE_JOBS, ...FLIGHT_JOBS]

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const paintedDir = join(root, 'art-sheets', 'painted')
const promptDir = join(root, 'art-sheets', 'prompts')
const PLAYWRIGHT_ROOT = process.env.PLAYWRIGHT_ROOT ?? resolve(root, '..', 'mega-droid')
const GAP = 90, JITTER = 60, DAILY_CAP = Number(process.env.DAILY_CAP) || 40, RETRIES = 1, MAX_FAILS = 3
mkdirSync(paintedDir, { recursive: true }); mkdirSync(promptDir, { recursive: true })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const logFile = join(paintedDir, 'run.log')
const log = (m, kind) => {
  const line = `${new Date().toISOString().slice(11, 19)} ${kind === 'err' ? '! ' : ''}${m}`
  console.log(line)
  try { appendFileSync(logFile, line + '\n') } catch { /* ignore */ }
}

const found = (id) => ['png', 'jpg', 'webp'].map((e) => join(paintedDir, `${id}.${e}`)).find(existsSync)
const args = process.argv.slice(2)
const dry = args.includes('--dry')
const only = args.filter((a) => !a.startsWith('--'))
const queue = JOBS.filter((j) => (only.length ? only.includes(j.id) : !found(j.id) && !COVER_JOBS.includes(j) && !FOE_JOBS.includes(j) && !FLIGHT_JOBS.includes(j)))
for (const j of queue) writeFileSync(join(promptDir, `${j.id}.md`), `# ${j.id}\n\n\`\`\`text\n${j.prompt}\n\`\`\`\n`)
if (dry) { for (const j of queue) console.log(j.id, j.prompt.length, 'chars'); console.log(`queue ${queue.length}, used today ${usedToday()}/${DAILY_CAP}`); process.exit(0) }

const gem = new Gemini({ root: PLAYWRIGHT_ROOT, profileDir: join(homedir(), '.art-desk', process.env.GEMINI_PROFILE || 'gemini-chrome'), url: 'https://gemini.google.com/app', chrome: null, chromeArgs: [], log })
let fails = 0, n = 0
log(`volt queue (${queue.length}): ${queue.map((j) => j.id).join(' ')}; used today ${usedToday()}/${DAILY_CAP}`)
for (const job of queue) {
  if (usedToday() >= DAILY_CAP) { log(`daily cap reached (${usedToday()}/${DAILY_CAP}); stopping`, 'err'); break }
  if (fails >= MAX_FAILS) { log(`${MAX_FAILS} failures in a row; stopping`, 'err'); break }
  if (n++ > 0) { const wait = Math.round(GAP + Math.random() * JITTER); log(`throttle: waiting ${wait} s`); await sleep(wait * 1000) }
  let done = false
  for (let attempt = 0; attempt <= RETRIES && !done; attempt++) {
    if (attempt > 0) { log(`re-roll ${job.id} after 120 s`); await sleep(120_000) }
    if (usedToday() >= DAILY_CAP) break
    log(`>>> ${job.id} attempt ${attempt + 1}`)
    try {
      const { bytes } = await gem.paint({ refFile: null, prompt: job.prompt, timeoutMs: 420_000, onPhase: (p, quiet) => { if (!quiet) log(`    ${p}`) } })
      countGeneration()
      const size = imageSize(bytes)
      writeFileSync(join(paintedDir, `${job.id}.${size?.type ?? 'png'}`), bytes)
      log(`done ${job.id}: ${size?.w}x${size?.h} ${size?.type}`)
      fails = 0; done = true
    } catch (e) {
      if (e.counted) countGeneration()
      log(`FAILED ${job.id}: [${e.code}] ${e.message}`, 'err')
      if (['QUOTA', 'SIGNED_OUT', 'CONSENT', 'BROWSER'].includes(e.code)) { log('stopping the queue', 'err'); process.exit(2) }
    }
  }
  if (!done) fails++
}
log('volt queue finished')
process.exit(0)
