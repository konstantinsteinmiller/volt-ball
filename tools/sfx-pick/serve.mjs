// The listening report for the candidate takes: serves the page and the audio, and writes the choices to picks.json.
//   node tools/sfx-pick/serve.mjs [port]   then open http://localhost:<port>/
import { createServer } from 'node:http'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CUES } from './cues.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const port = Number(process.argv[2] || 5793)
const picksFile = join(here, 'picks.json')
const TYPES = { '.mp3': 'audio/mpeg', '.html': 'text/html; charset=utf-8', '.json': 'application/json' }

createServer((req, res) => {
  const url = new URL(req.url, 'http://x')
  if (req.method === 'POST' && url.pathname === '/picks') {
    let body = ''
    req.on('data', (c) => (body += c))
    req.on('end', () => {
      try {
        const picks = JSON.parse(body)
        writeFileSync(picksFile, JSON.stringify({ at: new Date().toISOString(), picks }, null, 2))
        res.writeHead(200, { 'content-type': 'application/json' }).end('{"ok":true}')
      } catch { res.writeHead(400).end('bad') }
    })
    return
  }
  if (url.pathname === '/cues.json') return void res.writeHead(200, { 'content-type': TYPES['.json'] }).end(JSON.stringify(CUES.map(({ id, title, note, prompts }) => ({ id, title, note, prompts }))))
  if (url.pathname === '/picks.json') return void res.writeHead(200, { 'content-type': TYPES['.json'] }).end(existsSync(picksFile) ? readFileSync(picksFile) : '{}')
  const rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1))
  if (rel.includes('..') || !/^(index\.html|out\/[\w-]+\.mp3)$/.test(rel)) return void res.writeHead(404).end('not found')
  const f = join(here, rel)
  if (!existsSync(f)) return void res.writeHead(404).end('not found')
  res.writeHead(200, { 'content-type': TYPES[rel.slice(rel.lastIndexOf('.'))] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(readFileSync(f))
}).listen(port, '127.0.0.1', () => console.log(`sfx report: http://localhost:${port}/`))
