// opens the logged-in poki-deploy Chrome (or adopts it) with an app.poki.dev tab
import { launch, sleep } from 'file:///C:/Users/konst/Documents/__p/volt-ball/tools/poki-deploy/lib/chrome.mjs'
const r = await launch()
console.log('chrome', JSON.stringify(r))
const list = await (await fetch('http://127.0.0.1:9333/json/list')).json()
if (!list.some((t) => t.url.includes('app.poki.dev'))) {
  const t = await (await fetch('http://127.0.0.1:9333/json/new?https://app.poki.dev/hyperg8/games/b5145cb0-d20d-4fd3-ac90-7e2c5748f92f/game-events/progress-events', { method: 'PUT' })).json()
  console.log('tab', t.id)
  await sleep(8000)
}
console.log((await (await fetch('http://127.0.0.1:9333/json/list')).json()).map((t) => t.url).join('\n'))
