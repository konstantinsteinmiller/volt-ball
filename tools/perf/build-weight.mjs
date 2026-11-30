#!/usr/bin/env node
// Where a build's bytes go: groups, the 20 biggest files, audio per language, duplicates, files no code mentions, and the
// size the same build would have with the images as last committed. Writes reports/build-size/report.html.
//   pnpm build:crazy-web && node tools/perf/build-weight.mjs [distDir]
import { readdirSync, readFileSync, statSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join, resolve, relative, extname, basename } from 'node:path'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { deflateRawSync } from 'node:zlib'

const root = resolve(import.meta.dirname, '..', '..')
const dist = resolve(root, process.argv[2] ?? 'dist')
const out = join(root, 'reports', 'build-size')
mkdirSync(out, { recursive: true })

const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]))
const files = walk(dist).map((f) => {
  const buf = readFileSync(f), path = relative(dist, f).replaceAll('\\', '/')
  return { path, size: buf.length, zip: Math.min(buf.length, deflateRawSync(buf, { level: 9 }).length), hash: createHash('sha1').update(buf).digest('hex'), buf }
})
const total = files.reduce((a, f) => a + f.size, 0), zipTotal = files.reduce((a, f) => a + f.zip, 0)

const group = (p) => {
  const m = p.match(/^audio\/(music|sfx|voice)\//)
  if (m) return { music: 'Music', sfx: 'Sound effects', voice: 'Voice-over' }[m[1]]
  const img = p.match(/^images\/art\/([^/]+)\//)
  if (img) return ({ bg: 'Art: backdrops', rig: 'Art: enemy and boss rigs', tile: 'Art: tiles', ui: 'Art: interface', prop: 'Art: props', hero: 'Art: hero', boss: 'Art: boss stills', enemy: 'Art: enemy stills', fx: 'Art: effects', pickup: 'Art: pickups', brand: 'Art: brand' })[img[1]] ?? 'Art: other'
  if (p.startsWith('images/')) return 'Other images'
  if (/assets\/.*\.(woff2?|ttf|otf)$/.test(p) || /\.(woff2?|ttf|otf)$/.test(p)) return 'Fonts'
  if (/\.js$/.test(p)) return /assets\/[a-z]{2}(-[A-Za-z]+)?-[\w-]{8}\.js$/.test(p) ? 'Code: translations' : 'Code: JavaScript'
  if (/\.css$/.test(p)) return 'Code: CSS'
  return 'HTML, manifest, other'
}
const groups = new Map()
for (const f of files) {
  const g = group(f.path), v = groups.get(g) ?? { name: g, n: 0, size: 0, zip: 0 }
  v.n++; v.size += f.size; v.zip += f.zip; groups.set(g, v)
}
const sorted = [...groups.values()].sort((a, b) => b.size - a.size)
const biggest = [...files].sort((a, b) => b.size - a.size).slice(0, 20)

// audio by folder (voice languages show here)
const audio = new Map()
for (const f of files.filter((x) => x.path.startsWith('audio/'))) {
  const key = f.path.split('/').slice(1, -1).join('/') || 'audio'
  const v = audio.get(key) ?? { n: 0, size: 0 }; v.n++; v.size += f.size; audio.set(key, v)
}

// the same bytes shipped twice
const byHash = new Map()
for (const f of files) byHash.set(f.hash, [...(byHash.get(f.hash) ?? []), f])
const dupes = [...byHash.values()].filter((v) => v.length > 1 && v[0].size > 4096)

// images and sounds whose name no shipped code, style or manifest mentions (a lead to check, not proof: names can be built at run time)
const text = files.filter((f) => /\.(js|css|html|json)$/.test(f.path)).map((f) => f.buf.toString('utf8')).join('\n')
const unmentioned = files.filter((f) => /^(images|audio)\//.test(f.path) && !text.includes(basename(f.path, extname(f.path)))).sort((a, b) => b.size - a.size)

// what the images would weigh as committed: the working tree may carry recompressed copies
let committedDelta = 0, changed = 0
for (const f of files.filter((x) => /^(images|audio)\//.test(x.path))) {
  if (!existsSync(join(root, 'public', f.path))) continue
  try {
    const head = Number(execFileSync('git', ['cat-file', '-s', `HEAD:public/${f.path}`], { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString())
    if (head !== f.size) { committedDelta += head - f.size; changed++ }
  } catch { /* not committed */ }
}

const data = { total, zipTotal, count: files.length, groups: sorted, biggest: biggest.map(({ path, size, zip }) => ({ path, size, zip })), audio: [...audio], dupes: dupes.map((v) => v.map((f) => ({ path: f.path, size: f.size }))), unmentioned: unmentioned.map(({ path, size }) => ({ path, size })), committed: { total: total + committedDelta, changed } }
writeFileSync(join(out, 'data.json'), JSON.stringify(data, null, 1))
const kb = (n) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(2)} MiB` : `${Math.round(n / 1024)} KiB`)
console.log('total', kb(total), `(${total} bytes)`, 'zipped', kb(zipTotal), 'files', files.length)
console.log('as committed', kb(total + committedDelta), `(${total + committedDelta} bytes)`, `${changed} files differ`)
for (const g of sorted) console.log(g.name.padEnd(28), String(g.n).padStart(4), kb(g.size).padStart(10), `${((g.size / total) * 100).toFixed(1)}%`)
console.log('audio', [...audio].map(([k, v]) => `${k}: ${v.n} files ${kb(v.size)}`).join(' | '))
console.log('top', biggest.map((f) => `${f.path} ${kb(f.size)}`).join('\n    '))
console.log('dupes', dupes.length, dupes.slice(0, 6).map((v) => v.map((f) => f.path).join(' = ')).join('; '))
console.log('unmentioned', unmentioned.length, kb(unmentioned.reduce((a, f) => a + f.size, 0)), unmentioned.slice(0, 15).map((f) => `${f.path} ${kb(f.size)}`).join(', '))

// ── the report ────────────────────────────────────────────────────────────
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const pct = (n) => `${((n / total) * 100).toFixed(1)} %`
const bar = (n, max) => `<div class="bar"><i style="width:${Math.max(1, (n / max) * 100).toFixed(1)}%"></i></div>`
const family = (g) => (g.startsWith('Art') || g === 'Other images' ? 'Images' : g === 'Music' || g === 'Sound effects' || g === 'Voice-over' ? 'Audio' : g.startsWith('Code') ? 'Code' : 'Fonts and other')
const fam = new Map()
for (const g of sorted) fam.set(family(g.name), (fam.get(family(g.name)) ?? 0) + g.size)
const table = (head, rows) => `<div class="wrap"><table><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`
const notes = existsSync(join(out, 'notes.html')) ? readFileSync(join(out, 'notes.html'), 'utf8') : ''
writeFileSync(join(out, 'report.html'), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Volt Ball build weight</title><style>
:root{--bg:#f6f4ef;--card:#fff;--ink:#1d1b16;--mut:#6b675c;--line:#d9d4c6;--acc:#2f6fed}
@media (prefers-color-scheme:dark){:root{--bg:#14161b;--card:#1d2027;--ink:#ecebe6;--mut:#9a9a92;--line:#33363f;--acc:#7aa2ff}}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.5 system-ui,sans-serif;padding:16px}main{max-width:1000px;margin:0 auto}
h2{margin:30px 0 8px;font-size:19px}.wrap{overflow-x:auto}table{border-collapse:collapse;width:100%;background:var(--card);font-size:14px}
td,th{border-bottom:1px solid var(--line);padding:5px 8px;text-align:left;white-space:nowrap}.bar{width:220px;height:10px;background:var(--line);border-radius:5px}.bar i{display:block;height:100%;background:var(--acc);border-radius:5px}
.cards{display:flex;flex-wrap:wrap;gap:12px}.card{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:10px 16px}.card b{display:block;font-size:24px}.n{color:var(--mut);font-size:13px}code{font-size:13px}
</style></head><body><main>
<h1>Volt Ball: CrazyGames build weight</h1>
<div class="cards"><div class="card"><span class="n">This build (working tree)</span><b>${kb(total)}</b>${files.length} files</div>
<div class="card"><span class="n">Zipped</span><b>${kb(zipTotal)}</b></div>
<div class="card"><span class="n">With images as last committed</span><b>${kb(total + committedDelta)}</b>${changed} files differ</div></div>
${notes}
<h2>By family</h2>${table(['Family', 'Size', 'Share', ''], [...fam].sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, kb(v), pct(v), bar(v, total)]))}
<h2>By group</h2>${table(['Group', 'Files', 'Size', 'Zipped', 'Share', ''], sorted.map((g) => [g.name, g.n, kb(g.size), kb(g.zip), pct(g.size), bar(g.size, sorted[0].size)]))}
<h2>The 20 biggest files</h2>${table(['#', 'File', 'Size', 'Share', ''], biggest.map((f, i) => [i + 1, `<code>${esc(f.path)}</code>`, kb(f.size), pct(f.size), bar(f.size, biggest[0].size)]))}
<h2>Audio by folder</h2>${table(['Folder', 'Files', 'Size'], [...audio].map(([k, v]) => [k, v.n, kb(v.size)]))}
<h2>Waste checks</h2><p>Identical files shipped twice: ${dupes.length}. Images or sounds that no shipped code names: ${unmentioned.length} (names built at run time would not show, so this is a lead, not proof).</p>
<p class="n">Sizes are in binary units (1 MiB = 1,048,576 bytes), measured from <code>dist/</code>. Rebuild and rerun: <code>pnpm build:crazy-web &amp;&amp; node tools/perf/build-weight.mjs</code></p>
</main></body></html>`)
console.log(join(out, 'report.html'))
