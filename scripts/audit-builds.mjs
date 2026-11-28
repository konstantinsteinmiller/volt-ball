#!/usr/bin/env node
// Release audit of every portal build: builds each mode into a scratch folder (never `dist/`) and checks what a portal reviewer or a
// player would trip over. Run through the worker budget:
//   node "$HOME/.claude/skills/worker-budget/budget.mjs" run -- node scripts/audit-builds.mjs [mode ...] [--no-build]
//
// Checks per build
//   platform   exactly one platform flag is true in the env files that mode loads
//   entry      index.html at the root, the game's <title>, no source maps
//   purity     no trace of the predecessor game (Merge Golf), no localhost, no .local leaks
//   csp        Poki ships no CSP meta tag (it forbids one); every other portal ships one
//   hosts      every external host in the page and the code is on the mode's allow-list (Poki: none but its SDK)
//   locales    one lazy chunk per shipped language
//   size       total, first-load JS (what index.html pulls before the first throw) and the biggest chunk
//   noise      console.log calls left in the bundle
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))
const SCRATCH = join(ROOT, 'audit-dist')
const args = process.argv.slice(2)
const noBuild = args.includes('--no-build')
const MODES = args.filter((a) => !a.startsWith('--'))
const ALL_MODES = ['poki', 'crazy-web', 'playgama', 'gamepix', 'gamemonetize', 'itch', 'glitch', 'wavedash', 'yandex']
const modes = MODES.length ? MODES : ALL_MODES

// ─── what each mode may talk to ─────────────────────────────────────────────
const COMMON_HOSTS = ['www.w3.org', 'w3.org', 'github.com', 'reactjs.org', 'vuejs.org', 'developer.mozilla.org', 'fonts.googleapis.com', 'fonts.gstatic.com']
const HOSTS = {
  poki: ['poki.com', 'game-cdn.poki.com', 'a.poki-cdn.com', 'poki-gdn.com', 'sdk.poki.com'],
  'crazy-web': ['sdk.crazygames.com', 'crazygames.com'],
  playgama: ['playgama.com', 'bridge.playgama.com', 'playgama.pro', 'cdn.jsdelivr.net'],
  gamepix: ['gamepix.com', 'integration.gamepix.com', 'games.gamepix.com'],
  gamemonetize: ['gamemonetize.com', 'html5.gamemonetize.co', 'api.gamemonetize.com', 'gamemonetize.co', 'googlesyndication.com', '2mdn.net'],
  itch: [],
  glitch: ['glitch.fun', 'api.glitch.fun'],
  wavedash: ['wavedash.gg', 'wavedash.com'],
  yandex: ['yandex.ru', 'yandex.com', 'sdk.games.s3.yandex.net', 's3.yandex.net', 'yastatic.net']
}

const parseEnv = (file) => {
  const out = {}
  if (!existsSync(file)) return out
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
    if (m) out[m[1]] = m[2]
  }
  return out
}

const platformFlags = () => {
  const dir = join(ROOT, 'src/platforms')
  const flags = []
  for (const d of readdirSync(dir)) {
    const f = join(dir, d, 'index.ts')
    if (!existsSync(f)) continue
    const m = readFileSync(f, 'utf8').match(/envFlag:\s*'([A-Z0-9_]+)'/)
    if (m) flags.push(m[1])
  }
  return flags
}

const walk = (d, out = []) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f)
    statSync(p).isDirectory() ? walk(p, out) : out.push(p)
  }
  return out
}
const kb = (n) => `${Math.round(n / 1024)} KB`

const results = []
const flags = platformFlags()

for (const mode of modes) {
  const res = { mode, fail: [], warn: [], info: [] }
  results.push(res)
  const envFiles = [`.env`, `.env.${mode}`, `.env.${mode}.local`, `.env.production`].map((f) => join(ROOT, f))
  const env = Object.assign({}, ...envFiles.map(parseEnv))
  // `vite --mode X` loads .env, .env.local, .env.X, .env.X.local; production-only vars load for the production mode, which these builds are
  const on = flags.filter((f) => env[`VITE_APP_${f}`] === 'true')
  if (on.length !== 1) res.fail.push(`platform flags on: [${on.join(', ')}] (want exactly one)`)
  else res.info.push(`platform ${on[0]}`)

  const out = join(SCRATCH, mode)
  if (!noBuild) {
    rmSync(out, { recursive: true, force: true })
    mkdirSync(out, { recursive: true })
    const r = spawnSync('pnpm', ['exec', 'vite', 'build', '--mode', mode, '--base=./', `--outDir=${out}`, '--emptyOutDir'], { cwd: ROOT, encoding: 'utf8', shell: true })
    if (r.status !== 0) {
      res.fail.push(`build failed: ${(r.stderr || r.stdout).split('\n').slice(-6).join(' | ')}`)
      continue
    }
    const warns = (r.stdout + r.stderr).split('\n').filter((l) => /warning|\(!\)/i.test(l) && !/chunks are larger|dynamically imported by|chunk size limit/i.test(l))
    if (warns.length) res.warn.push(`${warns.length} build warning line(s): ${warns[0].trim().slice(0, 100)}`)
  }
  if (!existsSync(join(out, 'index.html'))) {
    res.fail.push('no index.html at the root of the build')
    continue
  }
  const files = walk(out)
  const html = readFileSync(join(out, 'index.html'), 'utf8')
  const code = files.filter((f) => /\.(js|mjs|css|html)$/.test(f))
  // the CSP meta tag lists every portal on purpose (src/platforms/csp.ts); it is policy, not code, so hosts are judged without it
  const text = code.map((f) => readFileSync(f, 'utf8').replace(/<meta[^>]*http-equiv=["']Content-Security-Policy["'][^>]*>/gi, '')).join('\n')

  if (!/<title>[^<]*Volt Ball/i.test(html)) res.fail.push('index.html title is not the game')
  if (files.some((f) => f.endsWith('.map'))) res.fail.push('source maps shipped')
  const hasCsp = /http-equiv=["']Content-Security-Policy["']/i.test(html)
  if (mode === 'poki' && hasCsp) res.fail.push('Poki build ships a CSP meta tag (Poki forbids it)')
  // vite.config.ts `skipCspMeta`: these portals inject their own policy, a second one would break their ad stack
  if (!['poki', 'poki-playtest', 'yandex', 'gamepix', 'playgama'].includes(mode) && !hasCsp) res.warn.push('no CSP meta tag')

  // purity
  const golf = (text.match(/merge[\s-]?golf|golf[\s-]?army/gi) ?? []).length
  if (golf) res.fail.push(`${golf} mention(s) of the predecessor game in the shipped code`)
  if (/localhost:\d{4}/.test(text)) res.fail.push('a localhost URL is shipped')
  const staleAssets = files.filter((f) => /[\\/]images[\\/](units|arena|attacks|roulette|props|grid|logo)[\\/]|[\\/]enemies[\\/]|atmos-/.test(f))
  for (const m of ['run.ogg', 'boss.ogg']) if (!files.some((f) => f.replace(/\\/g, '/').endsWith('audio/music/' + m))) res.fail.push(`soundtrack file ${m} missing`)
  if (staleAssets.length) res.fail.push(`${staleAssets.length} predecessor asset(s) shipped (e.g. ${staleAssets[0].replace(out, '')})`)

  // hosts
  const allowed = new Set([...COMMON_HOSTS, ...(HOSTS[mode] ?? [])])
  const hosts = new Map()
  for (const m of text.matchAll(/https?:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)) hosts.set(m[1].toLowerCase(), (hosts.get(m[1].toLowerCase()) ?? 0) + 1)
  const foreign = [...hosts.keys()].filter((h) => ![...allowed].some((a) => h === a || h.endsWith('.' + a)))
  // the Playgama Bridge is bundled from npm and carries every platform URL it can run on: informational there
  if (foreign.length && mode === 'playgama') res.info.push(`${foreign.length} hosts inside the bundled Playgama Bridge`)
  else if (foreign.length) (mode === 'poki' ? res.fail : res.warn).push(`external hosts not on the ${mode} allow-list: ${foreign.slice(0, 8).join(', ')}${foreign.length > 8 ? ` (+${foreign.length - 8})` : ''}`)

  // locales: one lazy chunk per language
  const localeChunks = files.filter((f) => /assets[\\/](en|ar|az|bg|ca|cs|da|de|el|eo|es|fi|fr|gl|hi|hr|hu|id|it|ja|kk|ko|lt|lv|nb|nl|pl|pt|pt-PT|ro|ru|sv|th|tr|uk|uz|vi|zh|zh-TW)-[\w-]+\.js$/.test(f))
  // GamePix (vite-plugin-singlefile) inlines everything into index.html: no chunks to count there
  const singleFile = !existsSync(join(out, 'assets')) && html.length > 500_000
  if (singleFile) res.info.push('single-file build')
  else {
    res.info.push(`${localeChunks.length} locale chunks`)
    if (localeChunks.length < 39) res.fail.push(`only ${localeChunks.length} locale chunks (want 39)`)
  }

  // size
  const total = files.reduce((a, f) => a + statSync(f).size, 0)
  const js = files.filter((f) => f.endsWith('.js'))
  const biggest = js.sort((a, b) => statSync(b).size - statSync(a).size)[0]
  const firstLoad = [...html.matchAll(/(?:src|href)=["']\.?\/?(assets\/[^"']+\.(?:js|css))["']/g)].map((m) => join(out, m[1])).filter(existsSync)
  const firstLoadSize = singleFile ? html.length : firstLoad.reduce((a, f) => a + statSync(f).size, 0)
  res.info.push(`total ${kb(total)}, first-load code ${kb(firstLoadSize)}, biggest chunk ${kb(biggest ? statSync(biggest).size : 0)}`)
  if (total > 9 * 1024 * 1024) res.warn.push(`build is ${kb(total)} (budget 9 MB)`)
  if (firstLoadSize > (singleFile ? 3 : 1.6) * 1024 * 1024) res.warn.push(`first-load code ${kb(firstLoadSize)} (budget ${singleFile ? 3 : 1.6} MB)`)

  const logs = (text.match(/console\.log\(/g) ?? []).length
  // three.js keeps exactly one (its own warn/log relay); anything beyond that is ours
  if (logs > 1) res.warn.push(`${logs} console.log call(s) in the bundle (three.js owns one)`)
}

let bad = 0
for (const r of results) {
  const verdict = r.fail.length ? 'FAIL' : r.warn.length ? 'warn' : 'ok'
  if (r.fail.length) bad++
  console.log(`\n${verdict.padEnd(4)}  ${r.mode}   ${r.info.join('  ·  ')}`)
  for (const f of r.fail) console.log(`        FAIL  ${f}`)
  for (const w of r.warn) console.log(`        warn  ${w}`)
}
console.log(`\n${results.length - bad}/${results.length} builds clean`)
process.exitCode = bad ? 1 : 0
