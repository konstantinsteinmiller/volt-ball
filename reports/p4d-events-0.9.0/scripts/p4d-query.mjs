// usage: node q.mjs <queries.json> <outdir>   — queries.json: {name: queryBody | getUrl}
import { Cdp, sleep } from 'file:///C:/Users/konst/Documents/__p/volt-ball/tools/poki-deploy/lib/chrome.mjs'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
const qs = JSON.parse(readFileSync(process.argv[2]))
const out = process.argv[3]; mkdirSync(out, { recursive: true })
const cdp = await Cdp.attach(9333, 'app.poki.dev')
const token = async () => {
  let s = JSON.parse(await cdp.eval(`localStorage['state/persistedSession']`)).state
  if (s.expires < Date.now() + 60000) { await cdp.navigate(await cdp.eval('location.href'), { settleMs: 5000 }); s = JSON.parse(await cdp.eval(`localStorage['state/persistedSession']`)).state }
  return 'Bearer ' + s.accessToken
}
for (const [name, body] of Object.entries(qs)) {
  const auth = await token()
  const isGet = typeof body === 'string'
  const expr = isGet
    ? `fetch(${JSON.stringify(body)},{headers:{authorization:${JSON.stringify(auth)}}}).then(r=>r.text())`
    : `fetch('https://devs-api.poki.io/_data',{method:'POST',headers:{authorization:${JSON.stringify(auth)},'content-type':'application/json'},body:${JSON.stringify(JSON.stringify(body))}}).then(r=>r.text())`
  const t = await cdp.eval(expr, { timeout: 60000 })
  writeFileSync(`${out}/${name}.json`, t)
  console.log(name, t.length, t.slice(0, 300))
}
cdp.close()
