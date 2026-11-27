/**
 * Paints the Volt Flicker art-style sheets through Art Desk's Gemini driver
 * (tools/art-desk/gemini.mjs, copied from the art-generation-pipeline skill).
 *
 *   node art-styles/tools/paint.mjs                 # everything still missing, sheet-major order
 *   node art-styles/tools/paint.mjs A-player B-player   # only these jobs
 *   node art-styles/tools/paint.mjs --dry           # print the queue and write the prompts
 *
 * Throttle: 90 s + up to 60 s jitter between generations, daily cap 40 across
 * ALL projects (~/.art-desk/usage.json), one re-roll per job, and a hard stop on
 * a quota message, a sign-out, a dialog, or 3 failures in a row.
 *
 * volt-flicker has no Playwright, so Playwright is resolved from another
 * project's node_modules (PLAYWRIGHT_ROOT, default ../mega-droid).
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { homedir } from 'node:os'
import { Gemini } from './art-desk/gemini.mjs'
import { imageSize } from './art-desk/jobs.mjs'
import { countGeneration, today, usedToday } from './art-desk/usage.mjs'
import { buildPrompt, SHEETS, STYLES } from './styles.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const art = resolve(here, '..')
const paintedDir = join(art, 'painted')
const promptDir = join(art, 'prompts')
const refDir = join(art, 'painted', '_refs')
const PLAYWRIGHT_ROOT = process.env.PLAYWRIGHT_ROOT ?? resolve(art, '..', '..', 'mega-droid')
const GAP = 90, JITTER = 60, DAILY_CAP = 40, RETRIES = 1, MAX_FAILS = 3

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const logFile = join(paintedDir, 'run.log')
const log = (m, kind) => {
  const line = `${new Date().toISOString().slice(11, 19)} ${kind === 'err' ? '! ' : ''}${m}`
  console.log(line)
  try { appendFileSync(logFile, line + '\n') } catch { /* ignore */ }
}

mkdirSync(paintedDir, { recursive: true })
mkdirSync(promptDir, { recursive: true })
mkdirSync(refDir, { recursive: true })

const ORDER = ['player', 'enemies', 'bosses-a', 'tiles', 'cover', 'fx', 'ui', 'bg', 'bosses-b']
const jobs = []
for (const sid of ORDER) {
  for (const k of Object.keys(STYLES)) jobs.push({ key: `${k}-${sid}`, style: k, sheet: SHEETS.find((s) => s.id === sid) })
}

const found = (key) => ['png', 'jpg', 'webp'].map((e) => join(paintedDir, `${key}.${e}`)).find(existsSync)
const args = process.argv.slice(2)
const dry = args.includes('--dry')
const only = args.filter((a) => !a.startsWith('--'))
let queue = jobs.filter((j) => (only.length ? only.includes(j.key) : !found(j.key)))

// one SHEET-STYLE reference per job: the same style's finished player sheet (single attachment)
const styleRefFor = async (job) => {
  // This Google account refuses any attachment ("I can't edit images for you yet"), so jobs are text-only.
  if (process.env.STYLE_REF !== '1' || job.sheet.id === 'player') return null
  const player = found(`${job.style}-player`)
  if (!player) return null
  const out = join(refDir, `${job.style}-player.png`)
  if (!existsSync(out)) {
    const { createRequire } = await import('node:module')
    const sharp = createRequire(join(PLAYWRIGHT_ROOT, 'package.json'))('sharp')
    await sharp(player).resize({ width: 1024 }).png().toFile(out)
  }
  return out
}

for (const j of queue) {
  j.prompt = null
}

if (dry) {
  for (const j of queue) {
    const p = buildPrompt(j.style, j.sheet, { hasStyleRef: j.sheet.id !== 'player' })
    writeFileSync(join(promptDir, `${j.key}.md`), `# ${j.key}: ${STYLES[j.style].name} / ${j.sheet.title}\n\n\`\`\`\n${p}\n\`\`\`\n`)
    console.log(j.key, p.length, 'chars')
  }
  console.log(`queue: ${queue.length}, used today: ${usedToday()}/${DAILY_CAP}`)
  process.exit(0)
}

const gem = new Gemini({
  root: PLAYWRIGHT_ROOT,
  profileDir: join(homedir(), '.art-desk', 'gemini-chrome'),
  url: 'https://gemini.google.com/app',
  chrome: null,
  chromeArgs: [],
  log
})

let fails = 0
let n = 0
log(`queue (${queue.length}): ${queue.map((j) => j.key).join(' ')}; used today ${usedToday()}/${DAILY_CAP}`)
for (const job of queue) {
  if (usedToday() >= DAILY_CAP) { log(`daily cap reached (${usedToday()}/${DAILY_CAP}); stopping`, 'err'); break }
  if (fails >= MAX_FAILS) { log(`${MAX_FAILS} failures in a row; stopping`, 'err'); break }
  if (n++ > 0) {
    const wait = Math.round(GAP + Math.random() * JITTER)
    log(`throttle: waiting ${wait} s`)
    await sleep(wait * 1000)
  }
  const refFile = await styleRefFor(job)
  const prompt = buildPrompt(job.style, job.sheet, { hasStyleRef: !!refFile })
  writeFileSync(join(promptDir, `${job.key}.md`), `# ${job.key}: ${STYLES[job.style].name} / ${job.sheet.title}\n\n\`\`\`\n${prompt}\n\`\`\`\n`)
  let done = false
  for (let attempt = 0; attempt <= RETRIES && !done; attempt++) {
    if (attempt > 0) { log(`re-roll ${job.key} after 120 s`); await sleep(120_000) }
    if (usedToday() >= DAILY_CAP) break
    log(`>>> ${job.key} (${refFile ? 'with style ref' : 'text only'}) attempt ${attempt + 1}`)
    try {
      const { bytes } = await gem.paint({ refFile, prompt, timeoutMs: 420_000, onPhase: (p, quiet) => { if (!quiet) log(`    ${p}`) } })
      countGeneration()
      const size = imageSize(bytes)
      const file = join(paintedDir, `${job.key}.${size?.type ?? 'png'}`)
      writeFileSync(file, bytes)
      log(`done ${job.key}: ${size?.w}x${size?.h} ${size?.type}`)
      fails = 0
      done = true
    } catch (e) {
      if (e.counted) countGeneration()
      log(`FAILED ${job.key}: [${e.code}] ${e.message}`, 'err')
      if (['QUOTA', 'SIGNED_OUT', 'CONSENT', 'BROWSER'].includes(e.code)) { log('stopping the queue (problem the next job would hit too)', 'err'); process.exit(2) }
    }
  }
  if (!done) fails++
}
log('queue finished')
process.exit(0)
