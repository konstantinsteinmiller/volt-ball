// Remove the predecessor game's translation namespaces from en.ts and every locale file (keeps each file's header comment).
// They are not used by the live game any more (the parked predecessor code under src/assets is excluded from the build).
//   node --import ./scripts/art/ts-resolve.mjs scripts/i18n/prune.mjs [--dry]
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

const REMOVE = [
  'golf', 'prism', 'welcomeBack', 'warEgg', 'battle', 'hints', 'powerups', 'secondChance', 'ads', 'achievements', 'missions',
  'boon', 'upgrades', 'battlePass', 'dailyRewards', 'skins', 'tierReveal', 'criticalMerge', 'intro', 'recycle', 'endless',
  'result', 'stage', 'tip', 'startTouch', 'startDesktop', 'startSubhint', 'leaderboard', 'cancel'
]

const dir = new URL('../../src/i18n/locales/', import.meta.url)
const key = (k) => (/^[A-Za-z_$][\w$]*$/.test(k) ? `'${k}'` : `'${k.replace(/'/g, "\\'")}'`)
const ser = (v, ind) =>
  typeof v === 'string'
    ? JSON.stringify(v)
    : '{\n' + Object.entries(v).map(([k, x]) => `${ind}  ${key(k)}: ${ser(x, ind + '  ')}`).join(',\n') + `\n${ind}}`

let bytesBefore = 0
let bytesAfter = 0
for (const f of readdirSync(dir)) {
  if (!f.endsWith('.ts')) continue
  const url = new URL(f, dir)
  const text = readFileSync(url, 'utf8')
  const mod = (await import(url.href + '?x=' + Math.random())).default
  const head = text.slice(0, text.indexOf('export default'))
  for (const k of REMOVE) delete mod[k]
  const next = `${head}export default ${ser(mod, '')}\n`
  bytesBefore += text.length
  bytesAfter += next.length
  if (!process.argv.includes('--dry')) writeFileSync(url, next)
}
console.log(`locales: ${Math.round(bytesBefore / 1024)} KB -> ${Math.round(bytesAfter / 1024)} KB`)
