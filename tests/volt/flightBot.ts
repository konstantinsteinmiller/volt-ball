// @ts-nocheck
// A pilot for the airship stage, over the real Game step: walk to the skimmer, then fly it. It lines up with the most
// pressing foe (or the gap of a storm gate coming), shoots when level with it, and moves out of a laser's line and away from
// rockets and shells.
import { DT, makeGame } from './bossBot'
import { LEVELS } from '@/game/volt/levels.js'
import { flying } from '@/game/volt/flight.js'

export const SKY = LEVELS.findIndex((l) => l.id === 13)

/** `skill` 1: full charges and dodging; 0: sits still in the middle and taps. */
export const fly = (seed = 1, skill = 1, maxT = 150, hook = null) => {
  const g = makeGame(SKY, seed)
  g.introT = 0
  const st = { deaths: 0, hits: 0, minVolt: 999, charge: 0, bossAt: null, wonAt: null }
  const die = g._die.bind(g)
  g._die = () => { st.deaths++; die(); g.introT = 0 }
  let prevJump = false, t = 0
  for (; t < maxT && g.phase === 'playing'; t += DT) {
    const w = g.world, p = g.player, f = w.flight
    let move = 0, up = false, down = false, beam = false
    if (f.stage === 'parked') move = 1
    else if (flying(f)) {
      st.minVolt = Math.min(st.minVolt, p.volt)
      if (f.stage === 'boss') st.bossAt ??= t
      const foes = w.enemies.filter((e) => e.alive && e.air && e.x < f.camX + f.viewW && e.x > p.x)
      const target = foes.sort((a, b) => (a.type === 'fortress') - (b.type === 'fortress') || a.x - b.x)[0]
      let wantY = target ? Math.max(f.cfg.top, Math.min(f.cfg.bottom - p.h, target.y + target.h / 2 - p.h / 2)) : 420
      const wantX = f.camX + 200
      // a storm gate coming: line up with its gap (the capsules in it) before anything else
      const gate = skill && (f.gates || []).find((q) => q.x + q.w > p.x - 10 && q.x - (p.x + p.w) < 420)
      if (gate) wantY = (gate.y0 + gate.y1) / 2 - p.h / 2
      if (skill) {
        // out of any laser line that is warning or burning
        const bad = f.lasers.filter((l) => Math.abs(l.y - (wantY + p.h / 2)) < p.h / 2 + 24 || Math.abs(l.y - p.cy) < p.h / 2 + 18)
        if (bad.length) {
          const free = [220, 300, 380, 460, 540, 620].filter((y) => f.lasers.every((l) => Math.abs(l.y - (y + p.h / 2)) > p.h / 2 + 26))
          if (free.length) wantY = free.sort((a, b) => Math.abs(a - p.y) - Math.abs(b - p.y))[0]
        }
        const near = w.projectiles.find((q) => q.from !== 'player' && q.x > p.x - 30 && q.x < p.x + p.w + 120 && Math.abs(q.y - p.cy) < 70)
        if (near) wantY = Math.max(f.cfg.top, Math.min(f.cfg.bottom - p.h, near.y > p.cy ? p.y - 120 : p.y + 120))
        move = Math.abs(wantX - p.x) > 30 ? Math.sign(wantX - p.x) : 0
        up = p.y > wantY + 12; down = p.y < wantY - 12
        // letting go IS the shot: keep holding until something is level, in reach and the charge is worth it
        const level = target && p.cy > target.y - 12 && p.cy < target.y + target.h + 12
        const need = target ? (target.hp <= 20 ? 0.15 : target.type === 'fortress' ? 2.45 : 1.1) : 9
        const near2 = target && target.x - p.cx < (need < 0.5 ? 600 : 1000)
        st.cool = Math.max(0, (st.cool || 0) - DT)
        if (target && st.cool <= 0) st.holding = true
        if (st.holding) {
          beam = true
          if (level && near2 && g.skills.beamCharge >= need) { beam = false; st.holding = false; st.cool = 0.45 }
        }
      } else {
        up = p.y > 420; beam = (t % 0.5) < 0.25
      }
    } else if (f.stage === 'bail') move = 1
    else move = w.exit.x > p.cx ? 1 : -1
    g.uiMove = move
    g.dbgHold.up = up; g.dbgHold.down = down; g.dbgHold.beam = beam
    if (up && !prevJump && flying(f)) g._jumpInput()
    prevJump = up
    if (g.extraction && Math.floor(t * 10) % 2 === 0) g._pump('attack')
    g._step(DT)
    hook?.(g, t)
  }
  return { won: g.phase === 'won', t: Math.round(t), deaths: st.deaths, minVolt: Math.round(st.minVolt), bossAt: st.bossAt && Math.round(st.bossAt), stage: g.world.flight.stage, fort: g.world.flight.fort ? Math.round(g.world.flight.fort.hp) : null, volt: Math.round(g.player.volt) }
}
