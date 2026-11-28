#!/usr/bin/env node
// Install the chosen loops: node install.mjs <run-id> <boss-id>   (e.g. run-1 boss-3)
// Copies the OGGs to public/audio/music/{run,boss}.ogg and writes src/game/volt/music.json (loop lengths).
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = join(HERE, '..', '..', '..')
const [runId, bossId] = process.argv.slice(2)
if (!runId || !bossId) { console.error('usage: node install.mjs <run-id> <boss-id>'); process.exit(1) }
mkdirSync(join(ROOT, 'public', 'audio', 'music'), { recursive: true })
const out = {}
for (const [kind, id] of [['run', runId], ['boss', bossId]]) {
  const st = JSON.parse(readFileSync(join(HERE, 'out', `${id}.stats.json`), 'utf8'))
  copyFileSync(join(HERE, 'out', `${id}.ogg`), join(ROOT, 'public', 'audio', 'music', `${kind}.ogg`))
  out[kind] = { file: `${kind}.ogg`, seconds: st.seconds, from: id, name: st.name }
}
writeFileSync(join(ROOT, 'src', 'game', 'volt', 'music.json'), JSON.stringify(out, null, 1) + '\n')
console.log('installed', JSON.stringify(out))
