// @ts-nocheck
// run8: dump the first three stages as the engine loads them (layout facts for the stage-clear bot). Not part of the suite.
import { it } from 'vitest'
import { makeGame } from '../../../../tests/volt/bossBot'
it('dump', () => {
  for (const i of [0, 1, 2]) {
    const g = makeGame(i), w = g.world, r = (o) => [o.x, o.y, o.w, o.h].map(Math.round).join(',')
    console.log(`== ${i} ${w.level.name} w=${w.w} h=${w.h} exit=${r(w.exit)}`)
    console.log('plat', w.platforms.map((p) => r(p) + (p.wall ? 'W' : '') + (p.move ? 'M' : '') + (p.crumble ? 'C' : '')).join(' | '))
    console.log('doors', w.doors.map((d) => d.id + ':' + r(d) + (d.open ? 'o' : '') + (d.steel ? 's' : '')).join(' | '))
    console.log('switches', (w.switches || []).map((s) => JSON.stringify(s)).join(' | ').slice(0, 600))
    console.log('foes', w.enemies.map((e) => `${e.type}@${Math.round(e.x)},${Math.round(e.y)} hp${e.hp}${e.guardian ? 'G' : ''}${e.armored ? 'A' : ''}${e.shielded ? 'S' : ''}`).join(' | '))
    console.log('breakables', (w.breakables || []).map((b) => r(b) + ' hp' + b.hp).join(' | '))
    console.log('mechs', JSON.stringify((w.mechs || []).map((m) => ({ x: m.x, y: m.y }))))
    console.log('traps', (w.traps || []).map(r).join(' | '), 'tanks', JSON.stringify(w.tanks), 'beacons', JSON.stringify((w.beacons || w.checkpoints || []).map((b) => [b.x, b.y])))
    console.log('keys', Object.keys(w).filter((k) => Array.isArray(w[k]) && w[k].length).join(','))
  }
})
